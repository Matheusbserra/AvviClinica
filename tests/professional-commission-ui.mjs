import assert from "node:assert/strict";
import fs from "node:fs/promises";
import { navigationButton } from "./navigation-helper.mjs";

const { chromium } = await import(process.env.PLAYWRIGHT_MODULE ?? "playwright");
const origin = process.env.AVVI_TEST_URL ?? "http://127.0.0.1:3107";
assert.ok(["127.0.0.1", "localhost"].includes(new URL(origin).hostname));
const browser = await chromium.launch({ headless: true, executablePath: process.env.CHROME_PATH });
const page = await browser.newPage();
const key = "avvi.data.snapshot.v1";
try {
  await page.route("**/*", route => {
    const url = new URL(route.request().url());
    if (url.origin !== origin) return route.abort();
    if (url.pathname === "/api/access") {
      return route.fulfill({ json: { user: { login: "admin", role: "admin" } } });
    }
    return route.continue();
  });
  await page.goto(origin);
  await page.getByRole("status", { name: "Status do salvamento" }).filter({ hasText: "Prévia local" }).waitFor();
  await page.evaluate(key => {
    const snapshot = JSON.parse(localStorage.getItem(key));
    for (const entity of Object.keys(snapshot.data)) snapshot.data[entity] = [];
    snapshot.data.professionals = [{ id: "pro", name: "Profissional QA", commissionPercent: 30, active: true }];
    snapshot.data.patients = [{ id: "patient", name: "Paciente QA", phone: "", cpf: "", birthDate: "", notes: "" }];
    snapshot.data.procedures = [{ id: "product", name: "Produto QA", price: 1000, averageCost: 200, active: true }];
    localStorage.setItem(key, JSON.stringify(snapshot));
  }, key);
  await page.reload();
  await navigationButton(page, "Lançamento de Procedimentos").click();
  const form = page.getByRole("heading", { name: "Novo Lançamento", exact: true }).locator("xpath=ancestor::section[1]");
  await form.getByLabel("Nome do paciente", { exact: true }).fill("Paciente QA");
  await form.getByLabel(/^Procedimento/).selectOption("product");
  await form.getByLabel(/^Profissional/).selectOption("pro");
  const commission = form.getByLabel("% profissional", { exact: true });
  assert.equal(await commission.inputValue(), "30", "Selecting the professional after the product sets their rate");
  await commission.fill("70");
  await form.getByLabel(/^Forma/).selectOption("Crédito");
  await form.getByLabel(/Desconto comercial/).fill("100");
  assert.equal(Number(await form.getByLabel(/^Taxa maquininha/).inputValue()), 28.17);
  const amount = label => form.getByText(label, { exact: true }).locator("..").innerText();
  assert.match(await amount("Lucro"), /671,83/);
  assert.match(await amount("Valor profissional"), /470,28/);
  await form.getByRole("button", { name: "Salvar lançamento", exact: true }).click();
  await page.waitForFunction(key => JSON.parse(localStorage.getItem(key)).data.financial_entries.length === 1, key);
  await navigationButton(page, "Pagamento Profissional").click();
  const row = page.getByRole("row").filter({ hasText: "Paciente QA" });
  assert.match(await row.innerText(), /470,28/);
  await row.getByRole("checkbox").check();
  const download = page.waitForEvent("download");
  await page.getByRole("button", { name: "Gerar recibo", exact: true }).click();
  const receipt = await download;
  assert.match(receipt.suggestedFilename(), /^pagamento-profissional-/);
  const receiptPath = await receipt.path();
  const receiptPdf = await fs.readFile(receiptPath, "latin1");
  assert.match(receiptPdf, /470,28/, "The PDF must show the same commission as the payment screen");
  assert.match(receiptPdf, /328,17/, "Displayed total cost includes products, discount and card fee");
  assert.match(receiptPdf, /671,83/, "The discount already applied to receipts must not reduce profit again");
  assert.match(receiptPdf, /74,65%/, "Profit margin uses the amount received");
  assert.equal((receiptPdf.match(/671,83/g) ?? []).length, 1, "Only the detail table shows the profit amount");
  assert.doesNotMatch(receiptPdf, /C.lculos do resumo|Margem =|Repasse =/, "The PDF omits the formulas panel");
  assert.ok(receiptPdf.indexOf("Custos dos produtos") > receiptPdf.indexOf("Paciente QA"), "The compact summary follows the detail table");
  if (process.env.AVVI_TEST_PDF_PATH) await fs.copyFile(receiptPath, process.env.AVVI_TEST_PDF_PATH);
  await page.waitForFunction(key => JSON.parse(localStorage.getItem(key)).data.professional_receipts[0]?.total === 470.28, key);
  const data = await page.evaluate(key => JSON.parse(localStorage.getItem(key)).data, key);
  assert.equal(data.financial_entries[0].payments[0].fee, 28.17);
  assert.equal(data.financial_entries[0].procedureLines[0].professionalPercent, 70);
  assert.equal(data.fixed_costs.find(cost => cost.professionalReceiptId === data.professional_receipts[0].id).value, 470.28);
  await page.evaluate(key => {
    const snapshot = JSON.parse(localStorage.getItem(key));
    snapshot.data.professional_receipts[0].total = 490.28;
    localStorage.setItem(key, JSON.stringify(snapshot));
  }, key);
  await page.reload();
  await navigationButton(page, "Pagamento Profissional").click();
  const reprint = page.waitForEvent("download");
  await page.getByTitle("Abrir PDF novamente", { exact: true }).click();
  const pdf = await fs.readFile(await (await reprint).path(), "latin1");
  assert.match(pdf, /490,28/, "Reopening an older receipt preserves its issued amount");
  console.log("PASS: 70% of net profit, current card fee, identical payment, receipt and expense values, and preserved historical reprints. Fictional local data.");
} finally {
  await browser.close();
}
