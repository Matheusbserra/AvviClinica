import assert from 'node:assert/strict';
import {navigationButton} from './navigation-helper.mjs';
const {chromium}=await import(process.env.PLAYWRIGHT_MODULE??'file:///C:/Users/mathe/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright/index.mjs');
const origin=process.env.AVVI_TEST_URL??'http://127.0.0.1:3107';assert.ok(['127.0.0.1','localhost'].includes(new URL(origin).hostname));
const browser=await chromium.launch({headless:true,executablePath:process.env.CHROME_PATH??'C:/Program Files/Google/Chrome/Application/chrome.exe'}),page=await browser.newPage({viewport:{width:1440,height:1000},timezoneId:'America/Sao_Paulo'}),errors=[];
let key='avvi.data.snapshot.v1';const menu=()=>page.getByRole('menu',{name:'Ações do agendamento',exact:true});
const icon=()=>menu().getByRole('menuitem',{name:/^Abrir WhatsApp de/});
const state=()=>page.evaluate(key=>JSON.parse(localStorage.getItem(key)).data,key);
page.on('pageerror',error=>errors.push(error.message));
try {
 await page.clock.setFixedTime(new Date('2026-12-07T12:00:00Z'));
 await page.addInitScript(()=>{window.__whatsappOpens=[];window.open=(...args)=>{window.__whatsappOpens.push(args);return null;};});
 await page.route('**/api/access',route=>route.fulfill({json:{user:{login:'admin',role:'admin'}}}));
 await page.goto(origin);await page.getByRole('status',{name:'Status do salvamento',exact:true}).filter({hasText:'Prévia local'}).waitFor();
 await page.evaluate(key=>{const snapshot=JSON.parse(localStorage.getItem(key)),d=snapshot.data;for(const entity of Object.keys(d))d[entity]=[];
  d.professionals=[{id:'qa',name:'Profissional QA',active:true,showInAgenda:true,closedShifts:[]}];d.services=[{id:'service',name:'Serviço QA',price:100,durationMinutes:30,priceType:'fixed',active:true}];
  const statuses=['Agendado','Aguardando confirmação','Confirmado','Compareceu','Faltou','Cancelado','Reagendado','Finalizado'];
  d.patients=Array.from({length:12},(_,i)=>({id:'p'+i,name:'Paciente WhatsApp QA '+i,phone:i===1?'+1 (415) 555-0100':i===2?'5598999990000':i===8?'':i===9?'12':'(98) 99999-0000',notes:''}));
  const visit=(id,patientId,hour,status='Agendado',extra={})=>({id,patientId,professionalId:'qa',serviceId:'service',startsAt:'2026-12-07T'+String(hour).padStart(2,'0')+':00:00',endsAt:'2026-12-07T'+String(hour).padStart(2,'0')+':30:00',status,eventType:'Novo Agendamento',notes:'Preservar '+id,...extra});
  d.appointments=statuses.map((status,i)=>visit('state-'+i,'p'+i,8+i,status,i===7?{accountClosed:true,closedAccount:{id:'closed',appointmentId:'state-7',patientId:'p7',professionalId:'qa',date:'2026-12-07',procedureLines:[{id:'line',manualProcedure:'Serviço QA',quantity:1,servicePrice:100}],products:[],payments:[{method:'Pix',amount:100}]}}:{}));
  d.appointments.push(visit('empty','p8',16),visit('invalid','p9',16),visit('missing','absent-patient',18),visit('absence',undefined,19,'Agendado',{eventType:'Registrar Ausência'}),visit('overlap','p10',17),visit('overlap-other','p11',17));
  localStorage.setItem(key,JSON.stringify(snapshot));
 },key);
 await page.reload();await navigationButton(page,'Agenda').click();await page.getByRole('button',{name:'Mostrar agendamentos cancelados',exact:true}).click();const before=await state();
 for(let i=0;i<8;i++){
  await page.getByTestId('appointment-state-'+i).click();await icon().waitFor();assert.equal(await icon().isEnabled(),true);
  assert.equal(await icon().innerText(),'','WhatsApp is icon-only');
  assert.equal(await icon().locator('img').getAttribute('src'),'/whatsapp.svg');assert.equal(await icon().locator('svg').count(),0,'Use one clean brand glyph without overlapping icons');await icon().locator('img').evaluate(img=>img.decode());
  assert.equal(await icon().evaluate(el=>el.parentElement.querySelector('p').textContent),String(8+i).padStart(2,'0')+':00 – '+String(8+i).padStart(2,'0')+':30','Icon sits beside the appointment time');
  const time=await icon().locator('..').locator('p').boundingBox(),button=await icon().boundingBox();assert.ok(button.x>time.x+time.width-1);
  assert.equal((await menu().innerText()).includes('(98)'),false,'No phone is printed in the menu');
  if(i===7){await menu().getByRole('menuitem',{name:'Ver fechamento',exact:true}).waitFor();await menu().evaluate(async el=>{await Promise.all(el.getAnimations().map(animation=>animation.finished));});await page.screenshot({path:'.avvi-local/agenda-whatsapp-closed.png'});}
  await icon().click();await menu().waitFor({state:'hidden'});
  const calls=await page.evaluate(()=>window.__whatsappOpens),expected=i===1?'https://wa.me/14155550100?text=':'https://wa.me/5598999990000?text=';
  assert.deepEqual(calls.at(-1),[expected,'_blank','noopener,noreferrer']);assert.equal(calls.length,i+1);
 }
 await page.getByTestId('appointment-state-2').click();await icon().focus();await icon().press('Enter');await menu().waitFor({state:'hidden'});
 for(const id of ['empty','missing']){await page.getByTestId('appointment-'+id).click();assert.equal(await icon().isDisabled(),true);assert.match(await icon().getAttribute('title'),/sem telefone válido/);await menu().press('Home');assert.equal(await icon().evaluate(el=>el===document.activeElement),false,'Disabled WhatsApp is skipped by keyboard navigation');await page.keyboard.press('Escape');}
 await page.getByRole('button',{name:'Ver outros pacientes às 16:00 com Profissional QA',exact:true}).click();const list=page.getByRole('dialog',{name:'Agendamentos deste horário',exact:true});await list.getByTestId('appointment-invalid').click();assert.equal(await icon().isDisabled(),true);await page.keyboard.press('Escape');await list.getByRole('button',{name:'Fechar lista de agendamentos',exact:true}).click();
 await page.getByTestId('appointment-absence').click();assert.equal(await icon().count(),0);await page.keyboard.press('Escape');
 await page.getByRole('button',{name:'Ver outros pacientes às 17:00 com Profissional QA',exact:true}).click();await list.getByTestId('appointment-overlap-other').click();assert.equal(await icon().getAttribute('aria-label'),'Abrir WhatsApp de Paciente WhatsApp QA 11');await icon().click();await list.waitFor({state:'hidden'});
 assert.deepEqual(await state(),before,'Opening WhatsApp never edits appointments, patients, closures or finances');assert.equal(new URL(page.url()).origin,origin);
 const user={id:'whatsapp-agenda-operator',login:'whatsapp-agenda-operator',role:'standard',tabs:['Agenda'],revision:1},userKey='avvi.data.snapshot.user.whatsapp-agenda-operator.1.v1';
 await page.evaluate(({key,userKey})=>localStorage.setItem(userKey,localStorage.getItem(key)),{key,userKey});key=userKey;await page.route('**/api/access',route=>route.fulfill({json:{user}}));await page.setViewportSize({width:390,height:844});await page.reload();await page.getByTestId('appointment-state-2').click();await icon().waitFor();const box=await menu().boundingBox();assert.ok(box.x>=0&&box.x+box.width<=390&&box.y>=0&&box.y+box.height<=844);await menu().evaluate(async el=>{await Promise.all(el.getAnimations().map(animation=>animation.finished));});await page.screenshot({path:'.avvi-local/agenda-whatsapp-mobile.png'});await icon().click();await menu().waitFor({state:'hidden'});assert.equal((await page.evaluate(()=>window.__whatsappOpens)).length,1);assert.deepEqual(await state(),before);assert.deepEqual(errors,[]);
 console.log('PASS: icon-only WhatsApp beside menu time in all eight statuses including cancelled/closed; correct local/DDI contact, blank message, isolated new window, keyboard, no/invalid/missing phones, absences, overlapping patients, admin/standard/mobile and unchanged data. window.open mocked; no real contact or message.');
}catch(error){await page.screenshot({path:'.avvi-local/agenda-whatsapp-debug.png'});throw error;}finally{await browser.close();}
