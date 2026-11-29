import assert from 'node:assert/strict';
import {navigationButton} from './navigation-helper.mjs';
import {selectSearchOption} from './search-select-helper.mjs';
const {chromium}=await import(process.env.PLAYWRIGHT_MODULE??'file:///C:/Users/mathe/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright/index.mjs');
const origin=process.env.AVVI_TEST_URL??'http://127.0.0.1:3107';
assert.ok(['127.0.0.1','localhost'].includes(new URL(origin).hostname));
const browser=await chromium.launch({headless:true,executablePath:process.env.CHROME_PATH??'C:/Program Files/Google/Chrome/Application/chrome.exe'});
const page=await browser.newPage({viewport:{width:1440,height:1000},timezoneId:'America/Sao_Paulo'}),errors=[];
let key='avvi.data.snapshot.v1';
page.on('pageerror',error=>errors.push(error.message));
const details=()=>page.getByTestId('appointment-details-window'),state=()=>page.evaluate(key=>JSON.parse(localStorage.getItem(key)).data,key);
async function add(name){
 await page.getByTestId('appointment-seed-0').click();
 await page.getByRole('menuitem',{name:'Novo agendamento neste horário',exact:true}).click();
 assert.equal(await details().getByLabel('Hora',{exact:true}).inputValue(),'09:00');
 await details().getByLabel('Nome do paciente',{exact:true}).fill(name);await details().getByLabel('Telefone',{exact:true}).fill('(98) 99999-1234');await selectSearchOption(details(),'Serviço','Serviço simultâneo QA');
 await details().getByRole('button',{name:'Salvar agendamento',exact:true}).click();await details().waitFor({state:'hidden'});
 await page.waitForFunction(({key,name})=>JSON.parse(localStorage.getItem(key)).data.patients.some(p=>p.name===name),{key,name});
 const d=await state(),appointment=d.appointments.find(a=>d.patients.find(p=>p.id===a.patientId)?.name===name);
 assert.equal(appointment.professionalId,'pro');assert.ok(appointment.startsAt.endsWith('09:00:00'));return appointment;
}
try {
 await page.clock.setFixedTime(new Date('2026-11-29T12:00:00Z'));
 await page.route('**/api/access',route=>route.fulfill({json:{user:{login:'admin',role:'admin'}}}));
 await page.goto(origin);await page.getByRole('status',{name:'Status do salvamento',exact:true}).filter({hasText:'Prévia local'}).waitFor();
 await page.evaluate(key=>{const snapshot=JSON.parse(localStorage.getItem(key)),d=snapshot.data;for(const entity of Object.keys(d))d[entity]=[];
  d.professionals=['pro','p2','p3','p4','p5'].map(id=>({id,name:id==='pro'?'Profissional QA':'Outra '+id,active:true,showInAgenda:true,closedShifts:[]}));
  d.services=[{id:'service',name:'Serviço simultâneo QA',price:100,priceType:'fixed',durationMinutes:60,active:true}];
  d.patients=Array.from({length:10},(_,i)=>({id:'patient-'+i,name:'Paciente simultâneo '+i,phone:'',notes:''}));
  d.appointments=d.patients.map((patient,i)=>({id:'seed-'+i,patientId:patient.id,professionalId:i<6?'pro':['p2','p3','p4','p5'][i-6],serviceId:'service',startsAt:'2026-11-29T09:00:00',endsAt:'2026-11-29T10:00:00',status:'Agendado',eventType:'Novo Agendamento',notes:'Preservar '+i}));
  localStorage.setItem(key,JSON.stringify(snapshot));
 },key);
 await page.reload();await navigationButton(page,'Agenda').click();await page.getByTestId('appointment-seed-0').waitFor();
 await page.getByRole('button',{name:'Ver outros pacientes às 09:00 com Profissional QA',exact:true}).click();
 const list=page.getByRole('dialog',{name:'Agendamentos deste horário',exact:true});await list.getByText(/6 pacientes/).waitFor();
 for(let i=0;i<4;i++)await list.getByTestId('appointment-seed-'+i).waitFor();await list.getByRole('button',{name:'Próximos pacientes do horário',exact:true}).click();await list.getByTestId('appointment-seed-5').click();await page.getByRole('menuitem',{name:'Ver agendamento',exact:true}).click();
 await details().getByLabel('Hora',{exact:true}).fill('08:30');await details().getByRole('button',{name:'Salvar agendamento',exact:true}).click();await details().waitFor({state:'hidden'});
 assert.ok((await state()).appointments.find(a=>a.id==='seed-5').startsAt.endsWith('08:30:00'),'Editing allows partial overlaps');
 const created=await add('Nova paciente simultânea QA');assert.equal((await state()).appointments.length,11);
 await page.reload();await navigationButton(page,'Agenda').click();assert.equal((await state()).appointments.length,11);assert.ok((await state()).appointments.some(a=>a.id===created.id));
 // Standard operators share the same allowance, with separate browser storage.
 const user={id:'parallel-operator',login:'parallel-operator',role:'standard',tabs:['Agenda'],revision:1},userKey='avvi.data.snapshot.user.parallel-operator.1.v1';
 await page.evaluate(({key,userKey})=>localStorage.setItem(userKey,localStorage.getItem(key)),{key,userKey});key=userKey;
 await page.route('**/api/access',route=>route.fulfill({json:{user}}));await page.reload();await page.getByTestId('appointment-seed-0').waitFor();
 await add('Outra paciente simultânea QA');assert.equal((await state()).appointments.length,12);
 await page.reload();await page.getByTestId('appointment-seed-0').waitFor();assert.equal((await state()).appointments.length,12);
 const data=await state();assert.equal(data.appointments.filter(a=>a.professionalId==='pro').length,8);assert.equal(data.appointments.find(a=>a.id==='seed-0').notes,'Preservar 0');assert.equal(data.financial_entries.length+data.revenues.length+data.fixed_costs.length,0);
 await page.setViewportSize({width:390,height:844});await page.waitForFunction(()=>document.documentElement.scrollWidth<=innerWidth+1);
 await page.getByRole('button',{name:'Ver outros pacientes às 09:00 com Profissional QA',exact:true}).click();await list.getByText(/8 pacientes/).waitFor();await page.screenshot({path:'.avvi-local/agenda-simultaneous-mobile.png'});await list.getByRole('button',{name:'Fechar lista de agendamentos',exact:true}).click();
 await page.evaluate(key=>{const snapshot=JSON.parse(localStorage.getItem(key)),first=snapshot.data.appointments.find(a=>a.id==='seed-0');snapshot.data.appointments.push({...first,id:'all-day',startsAt:'2026-11-29T08:00:00',endsAt:'2026-11-29T21:00:00'});localStorage.setItem(key,JSON.stringify(snapshot));},key);
 await page.reload();await page.getByRole('button',{name:'Agendar',exact:true}).click();await details().waitFor();assert.equal(await details().getByLabel('Hora',{exact:true}).inputValue(),'08:00','Agendar opens even when every slot is occupied');await details().getByRole('button',{name:'Fechar',exact:true}).click();
 assert.deepEqual(errors,[]);
 console.log('PASS: more than three professionals and eight same-professional overlapping visits; occupied-time creation menu, partial-overlap edit, all patients available with pagination, admin/standard creation and reload, unchanged records/finances, mobile. Fictional local data only.');
}catch(error){await page.screenshot({path:'.avvi-local/agenda-simultaneous-debug.png'});throw error;}finally{await browser.close();}
