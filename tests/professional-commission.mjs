import assert from "node:assert/strict";
import fs from "node:fs";
import ts from "typescript";

const source = ts.transpileModule(fs.readFileSync("lib/calculations.ts", "utf8"), {
  compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.ES2022 }
}).outputText;
const { calculateEntry, calculateEntryBreakdown } = await import("data:text/javascript;base64," + Buffer.from(source).toString("base64"));

const entry = {
  quantity: 1, servicePrice: 1000, productCost: 200, professionalPercent: 30,
  accountClosed: true, commercialDiscount: 100, machineFee: 0,
  discountSplit: "Empresa e profissional dividem",
  payments: [{ amount: 900, fee: 30, discount: 0 }]
};

assert.equal(calculateEntry(entry).baseProfit, 670);
assert.equal(calculateEntry(entry).professionalValue, 201, "30% of the actual R$670 profit");
assert.equal(calculateEntry({ ...entry, professionalPercent: 70 }).professionalValue, 469, "70% of R$670 must not become R$489");
assert.equal(calculateEntry({ ...entry, discountSplit: "Empresa assume" }).professionalValue, 231);
assert.equal(calculateEntry({ ...entry, discountSplit: "Profissional assume" }).professionalValue, 131);
assert.equal(calculateEntry({ ...entry, accountClosed: undefined, payments: [{ amount: 0, fee: 0, discount: 0 }] }).professionalValue, 0);

const mixed = {
  ...entry, commercialDiscount: 0, payments: [{ amount: 1400, fee: 0, discount: 0 }],
  procedureLines: [
    { quantity: 1, servicePrice: 1000, productCost: 800, professionalPercent: 30 },
    { quantity: 1, servicePrice: 400, productCost: 0, professionalPercent: 50 }
  ]
};
assert.equal(calculateEntry(mixed).professionalValue, 260, "Each percentage applies to that procedure's profit");
assert.equal(calculateEntry({ ...mixed, procedureLines: mixed.procedureLines.map(line => ({ ...line, professionalPercent: 30 })) }).professionalValue, 180);

const partial = {
  ...mixed, commercialDiscount: 100, payments: [{ amount: 880.01, fee: 18.01, discount: 0 }],
  products: [{ quantity: 1, unitCost: 11.01 }],
  procedureLines: [
    { quantity: 2, servicePrice: 500, productCost: 200, professionalPercent: 30, discount: 100 },
    { quantity: 1, servicePrice: 400, productCost: 50, professionalPercent: 50, discount: 0 }
  ]
};
const { summary, rows } = calculateEntryBreakdown(partial);
const sum = key => rows.reduce((total, row) => total + Math.round(row[key] * 100), 0) / 100;
assert.deepEqual(rows.map(row => row.discount), [100, 0]);
assert.equal(sum("received"), summary.received);
assert.equal(sum("profit"), summary.baseProfit);
assert.equal(sum("professionalValue"), summary.professionalValue);
assert.equal(sum("fee"), summary.machineFee);
assert.equal(sum("cost") + sum("fee"), summary.productCost);
assert.equal(summary.professionalValue, 162.79);
assert.equal(Math.round((summary.professionalValue + summary.companyValue) * 100), Math.round(summary.baseProfit * 100));
console.log("PASS: commission on actual profit, explicit discount responsibility, per-procedure rates, zero and partial payments, and matching receipt totals.");
