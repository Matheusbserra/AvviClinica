import type { FixedCost } from "./types";

export function costInstallmentValues(value: number, count: number): number[] {
  if (!Number.isFinite(value) || !Number.isInteger(count) || count < 1 || count > 36) return [];
  const cents = Math.round(value * 100);
  if (!Number.isSafeInteger(cents)) return [];
  const base = Math.trunc(cents / count);
  const remainder = cents - base * count;
  return Array.from({ length: count }, (_, index) =>
    (base + (index < Math.abs(remainder) ? Math.sign(remainder) : 0)) / 100
  );
}

export function costDueMonth(date: string, offset: number): string {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) throw new Error("Informe um vencimento válido.");
  const [year, month, day] = date.split("-").map(Number);
  const original = new Date(Date.UTC(year, month - 1, day));
  if (original.toISOString().slice(0, 10) !== date) throw new Error("Informe um vencimento válido.");
  const result = new Date(Date.UTC(year, month - 1 + offset, 1));
  const lastDay = new Date(Date.UTC(result.getUTCFullYear(), result.getUTCMonth() + 1, 0)).getUTCDate();
  result.setUTCDate(Math.min(day, lastDay));
  return result.toISOString().slice(0, 10);
}

// Each saved value is the amount due in that month, including for older clients.
export function createCostRecords(cost: FixedCost, id: () => string): FixedCost[] {
  // Editing changes only this installment, never regenerates the purchase.
  if (cost.id) return [cost];
  const base = { ...cost, id: id() };
  const count = cost.paymentMethod === "Crédito" ? Number(cost.creditInstallments) : 1;
  if (count !== 1) {
    const values = costInstallmentValues(Number(cost.value), count);
    if (!values.length) throw new Error("Informe um valor válido e de 1 a 36 parcelas inteiras.");
    return values.map((value, index) => ({
      ...base,
      id: index === 0 ? base.id : `${base.id}-installment-${index + 1}`,
      value,
      dueDate: costDueMonth(cost.dueDate, index),
      status: index === 0 ? cost.status : "Pendente",
      replicateMonths: 0,
      creditInstallments: 1,
      installment: { groupId: base.id, number: index + 1, count, totalValue: Math.round(cost.value * 100) / 100 }
    }));
  }
  const repeats = cost.paymentMethod === "Crédito" ? 0 : Math.min(60, Math.max(0, Math.trunc(Number(cost.replicateMonths) || 0)));
  if (cost.paymentMethod === "Crédito") base.replicateMonths = 0;
  return [base, ...Array.from({ length: repeats }, (_, index) => ({
    ...base, id: id(), dueDate: costDueMonth(cost.dueDate, index + 1), replicateMonths: 0
  }))];
}
