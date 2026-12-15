import assert from 'node:assert/strict';
import {navigationButton} from './navigation-helper.mjs';
const {chromium}=await import(process.env.PLAYWRIGHT_MODULE??'file:///C:/Users/mathe/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright/index.mjs');
const origin=process.env.AVVI_TEST_URL??'http://127.0.0.1:3107';
assert.ok(['127.0.0.1','localhost'].includes(new URL(origin).hostname),'Isolated preview only');
const browser=await chromium.launch({headless:true,executablePath:process.env.CHROME_PATH??'C:/Program Files/Google/Chrome/Application/chrome.exe'});
const page=await browser.newPage({viewport:{width:1440,height:1000},timezoneId:'America/Sao_Paulo'}),key='avvi.data.snapshot.v1',errors=[];
page.on('pageerror',error=>errors.push(error.message));
const view=()=>page.getByTestId('costs-view'),filters=()=>view().getByRole('region',{name:'Filtros de custos',exact:true});
const dialog=()=>page.getByRole('dialog',{name:/^(Cadastro de custo|Editar custo|Editar parcela)$/});
const month=()=>filters().getByLabel('Escolher mês',{exact:true});
const summary=async(count,total)=>{assert.equal(await view().getByTestId('costs-count').innerText(),count+' custo(s) no filtro');assert.equal((await view().getByTestId('costs-total').innerText()).replace(/\s/g,' '),'R$ '+total);};
const costs=storageKey=>page.evaluate(key=>JSON.parse(localStorage.getItem(key)).data.fixed_costs,storageKey);
try {
 await page.clock.setFixedTime(new Date('2026-12-14T12:00:00Z'));
 await page.route('**/api/access',route=>route.fulfill({json:{user:{login:'admin',role:'admin'}}}));
 await page.goto(origin);await page.getByRole('status',{name:'Status do salvamento',exact:true}).filter({hasText:'Prévia local'}).waitFor();
 await page.evaluate(key=>{const snapshot=JSON.parse(localStorage.getItem(key));for(const entity of Object.keys(snapshot.data))snapshot.data[entity]=[];localStorage.setItem(key,JSON.stringify(snapshot));},key);
 await page.reload();await navigationButton(page,'Custos').click();await summary(0,'0,00');
 await view().getByRole('button',{name:'Cadastro de custo',exact:true}).click();
 await dialog().getByLabel('Nome do custo',{exact:true}).fill('Compra de dez mil QA');
 // A stale recurrence setting must not multiply the credit purchase.
 await dialog().getByLabel('Replicar para próximos meses',{exact:true}).fill('9');
 await dialog().getByLabel('Tipo',{exact:true}).selectOption('Compra de produtos');
 await dialog().getByLabel('Forma de pagamento',{exact:true}).selectOption('Crédito');
 await dialog().getByLabel(/^Valor total da compra/).fill('10000');
 await dialog().getByLabel('Parcelas no crédito',{exact:true}).fill('10');
 await dialog().getByLabel('Primeiro vencimento',{exact:true}).fill('2026-12-31');
 await dialog().getByText('10x de R$ 1.000,00',{exact:true}).waitFor();
 assert.equal(await dialog().getByLabel('Replicar para próximos meses',{exact:true}).count(),0);
 await dialog().getByRole('button',{name:'Salvar custo',exact:true}).click();await dialog().waitFor({state:'hidden'});await summary(1,'1.000,00');
 let saved=await costs(key);assert.equal(saved.length,10);assert.ok(saved.every(cost=>cost.value===1000&&cost.creditInstallments===1&&cost.replicateMonths===0));
 const expected=['2026-12-31','2027-01-31','2027-02-28','2027-03-31','2027-04-30','2027-05-31','2027-06-30','2027-07-31','2027-08-31','2027-09-30'];
 assert.deepEqual(saved.map(cost=>cost.dueDate),expected);
 for(let i=0;i<10;i++){await month().fill(expected[i].slice(0,7));await summary(1,'1.000,00');await view().getByText(`Parcela ${i+1}/10`,{exact:true}).waitFor();}
 await month().fill('2027-10');await summary(0,'0,00');
 await month().fill('');await summary(10,'10.000,00');
 await page.reload();await navigationButton(page,'Custos').click();await summary(1,'1.000,00');assert.equal((await costs(key)).length,10);
 // Independent edits and readback under the same restricted profile used on other computers.
 const user={id:'cost-credit-qa',login:'cost-credit-qa',role:'standard',tabs:['Custos'],revision:1},userKey='avvi.data.snapshot.user.cost-credit-qa.1.v1';
 await page.evaluate(({key,userKey})=>localStorage.setItem(userKey,localStorage.getItem(key)),{key,userKey});
 await page.route('**/api/access',route=>route.fulfill({json:{user}}));await page.reload();await navigationButton(page,'Custos').click();await summary(1,'1.000,00');
 await month().fill('2027-01');await view().getByRole('button',{name:'Editar',exact:true}).click();
 assert.equal(await dialog().getByLabel(/^Valor da parcela/).inputValue(),'1000');
 await dialog().getByLabel('Status',{exact:true}).selectOption('Pago');await dialog().getByRole('button',{name:'Salvar custo',exact:true}).click();
 await summary(1,'1.000,00');saved=await costs(userKey);assert.equal(saved.length,10);assert.equal(saved[1].status,'Pago');assert.equal(saved[2].status,'Pendente');
 await page.reload();await navigationButton(page,'Custos').click();assert.equal((await costs(userKey))[1].status,'Pago');await summary(1,'1.000,00');
 // Ordinary monthly recurrence still repeats the full expense rather than dividing it.
 await view().getByRole('button',{name:'Cadastro de custo',exact:true}).click();await dialog().getByLabel('Nome do custo',{exact:true}).fill('Aluguel recorrente QA');
 await dialog().getByLabel(/^Valor/).fill('200');await dialog().getByLabel('Vencimento',{exact:true}).fill('2026-12-14');await dialog().getByLabel('Replicar para próximos meses',{exact:true}).fill('1');
 await dialog().getByRole('button',{name:'Salvar custo',exact:true}).click();await summary(2,'1.200,00');await month().fill('2027-01');await summary(2,'1.200,00');await month().fill('2027-02');await summary(1,'1.000,00');
 assert.equal((await costs(userKey)).length,12);
 assert.deepEqual(errors,[]);
 console.log('PASS: the requested R$10,000 / 10 credit purchase, ten separate monthly totals, no extra recurrence, month-end dates, total-period sum, reload, restricted Costs profile, independent paid status and ordinary monthly recurrence. Fictional local costs only.');
}catch(error){await page.screenshot({path:'.avvi-local/cost-installments-debug.png'});throw error;}finally{await browser.close();}
