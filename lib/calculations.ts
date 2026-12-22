import type { Appointment, Service, FinancialEntry, FixedCost, RevenueEntry } from "./types";

export type FinancialSummary = {
  grossRevenue: number;
  paymentTotal: number;
  machineFee: number;
  discount: number;
  productCost: number;
  received: number;
  baseProfit: number;
  professionalValue: number;
  companyValue: number;
};

export function currency(value: number) {
  return new Intl.NumberFormat("pt-BR", {
    style: "currency",
    currency: "BRL"
  }).format(value || 0);
}

export function percent(value: number) {
  return `${Number.isFinite(value) ? value.toFixed(1) : "0.0"}%`;
}

export function monthKey(date: string) {
  return date.slice(0, 7);
}

type CalculatedEntry = Pick<FinancialEntry, "quantity" | "servicePrice" | "productCost" | "machineFee" | "commercialDiscount" | "professionalPercent" | "discountSplit" | "payments" | "procedureLines" | "accountClosed" | "products">;

const cents = (amount: number | undefined) => Math.round((Number(amount) || 0) * 100);
const sum = (values: number[]) => values.reduce((total, value) => total + value, 0);

function distributeCents(total: number, weights: number[]) {
  const weightTotal = sum(weights);
  let weighted = 0;
  let assigned = 0;
  return weights.map((weight, index) => {
    weighted += weight;
    const share = Math.round(total * (weightTotal ? weighted / weightTotal : (index + 1) / weights.length));
    const value = share - assigned;
    assigned = share;
    return value;
  });
}

export function calculateEntryBreakdown(entry: CalculatedEntry) {
  const lines = entry.procedureLines?.length ? entry.procedureLines : [{
    quantity: entry.quantity,
    servicePrice: entry.servicePrice,
    productCost: entry.productCost,
    professionalPercent: entry.professionalPercent,
    discount: 0
  }];
  const gross = lines.map(line => cents(line.servicePrice * line.quantity));
  const grossRevenue = sum(gross);
  const payments = entry.payments ?? [];
  const paymentTotal = sum(payments.map(payment => cents(payment.amount)));
  const machineFee = cents(entry.machineFee) + sum(payments.map(payment => cents(payment.fee)));
  const commercialDiscount = cents(entry.commercialDiscount);
  const paymentDiscount = sum(payments.map(payment => cents(payment.discount)));
  const discount = commercialDiscount + paymentDiscount;
  const hasRecordedPayment = entry.accountClosed || payments.length > 0;
  const received = hasRecordedPayment ? paymentTotal : Math.max(0, grossRevenue - discount);
  const weights = gross.map(amount => Math.max(0, amount));
  const storedDiscount = lines.map(line => cents(line.discount));
  const itemDiscount = sum(storedDiscount) === commercialDiscount ? storedDiscount : distributeCents(commercialDiscount, weights);
  const extraDiscount = distributeCents(paymentDiscount, weights);
  const discounts = itemDiscount.map((amount, index) => amount + extraDiscount[index]);
  const netWeights = gross.map((amount, index) => Math.max(0, amount - discounts[index]));
  const receipts = distributeCents(received, netWeights.some(Boolean) ? netWeights : weights);
  const fees = distributeCents(machineFee, weights);
  const sharedCost = distributeCents(sum((entry.products ?? []).map(product => cents(product.unitCost * product.quantity))), weights);
  const costs = lines.map((line, index) => cents(line.productCost * line.quantity) + sharedCost[index]);
  const profits = receipts.map((amount, index) => amount - costs[index] - fees[index]);
  const baseProfit = sum(profits);
  const rates = lines.map(line => Math.min(100, Math.max(0, Number(line.professionalPercent ?? entry.professionalPercent) || 0)));
  const commissions = profits.map((profit, index) => {
    const rate = rates[index] / 100;
    if (entry.discountSplit === "Empresa assume") return (profit + discounts[index]) * rate;
    if (entry.discountSplit === "Profissional assume") return (profit + discounts[index]) * rate - discounts[index];
    return profit * rate;
  });
  const professionalValue = received > 0 ? Math.max(0, Math.round(sum(commissions))) : 0;
  let runningCommission = 0;
  const rows = lines.map((_, index) => {
    const previous = Math.round(runningCommission);
    runningCommission += commissions[index];
    return {
      gross: gross[index] / 100,
      received: receipts[index] / 100,
      cost: costs[index] / 100,
      fee: fees[index] / 100,
      discount: discounts[index] / 100,
      profit: profits[index] / 100,
      professionalPercent: rates[index],
      professionalValue: professionalValue ? (Math.round(runningCommission) - previous) / 100 : 0
    };
  });
  const summary: FinancialSummary = {
    grossRevenue: grossRevenue / 100,
    paymentTotal: (hasRecordedPayment ? paymentTotal : grossRevenue) / 100,
    machineFee: machineFee / 100,
    discount: discount / 100,
    productCost: (sum(costs) + machineFee) / 100,
    received: received / 100,
    baseProfit: baseProfit / 100,
    professionalValue: professionalValue / 100,
    companyValue: (baseProfit - professionalValue) / 100
  };
  return { summary, rows };
}

export function calculateEntry(entry: CalculatedEntry): FinancialSummary {
  return calculateEntryBreakdown(entry).summary;
}

export function summarizeMonth(revenues: RevenueEntry[], fixedCosts: FixedCost[], key: string) {
  const monthRevenues = revenues.filter((revenue) => monthKey(revenue.paymentDate) === key);
  const monthCosts = fixedCosts.filter((cost) => monthKey(cost.dueDate) === key && cost.status !== "Pendente");
  const totals = monthRevenues.reduce(
    (acc, revenue) => {
      acc.revenue += revenue.total;
      acc.fees += 0;
      acc.discounts += Math.abs(revenue.discount || 0);
      acc.products += 0;
      acc.professionals += 0;
      acc.company += revenue.total;
      return acc;
    },
    { revenue: 0, fees: 0, discounts: 0, products: 0, professionals: 0, company: 0 }
  );
  const expenses = monthCosts.reduce((sum, cost) => sum + cost.value, 0);
  return { ...totals, expenses, result: totals.revenue - expenses };
}



// A historical import with unknown payments is not proof of a free account.
export function zeroClosedAppointment(appointment: Appointment, entries: FinancialEntry[] = [], services: Service[] = []) {
  const legacy = entries.find(entry => entry.id === appointment.financialEntryId && !entry.sourceAccountId);
  const account = appointment.closedAccount ?? legacy;
  if (appointment.accountClosed === false || (!appointment.accountClosed && !account?.accountClosed)) return false;
  if (account && Array.isArray(account.payments)) return Math.round(account.payments.reduce((sum, payment) => sum + payment.amount, 0) * 100) === 0;
  // Imported free evaluations/returns have an explicit zero service price even
  // though the source did not export payment methods. Do not count them as paid visits.
  if (appointment.historicalImport?.paymentsUnknown) {
    const lines = appointment.services?.length ? appointment.services : appointment.serviceId ? [{ name: services.find(service => service.id === appointment.serviceId)?.name ?? "", price: appointment.servicePrice ?? services.find(service => service.id === appointment.serviceId)?.price }] : [];
    return lines.length > 0 && lines.every(line => line.price === 0 && /avaliacao|retorno/.test(line.name.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase()));
  }
  if (appointment.services?.length) return appointment.services.every(line => line.price === 0);
  const price = appointment.servicePrice ?? services.find(service => service.id === appointment.serviceId)?.price;
  return price === 0;
}
export function excludeZeroAccounts(appointments: Appointment[], entries: FinancialEntry[], services: Service[] = []) {
  const excluded = appointments.filter(appointment => zeroClosedAppointment(appointment, entries, services));
  const appointmentIds = new Set(excluded.map(item => item.id));
  const entryIds = new Set(excluded.flatMap(item => [item.closedAccount?.id, item.closedAccount?.generatedEntryId, item.financialEntryId]).filter(Boolean));
  const excludedEntry = (entry: FinancialEntry) => appointmentIds.has(entry.appointmentId ?? "") || entryIds.has(entry.id) || entryIds.has(entry.sourceAccountId) || (entry.accountClosed === true && Array.isArray(entry.payments) && Math.round(entry.payments.reduce((sum, payment) => sum + payment.amount, 0) * 100) === 0);
  for (const entry of entries) if (excludedEntry(entry)) entryIds.add(entry.id);
  return { appointments: appointments.filter(item => !appointmentIds.has(item.id)), entries: entries.filter(entry => !excludedEntry(entry)), entryIds };
}
