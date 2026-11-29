import {selectSearchOption} from './search-select-helper.mjs';
import {matchesPostgrestFilters,projectPostgrestRow} from './postgrest-filters-helper.mjs';
// Isolated Next server + real data gateway/Supabase SDK; no production credentials or records.
import assert from 'node:assert/strict';
import http from 'node:http';
import {spawn,spawnSync} from 'node:child_process';
import {scryptSync,createHash} from 'node:crypto';
import {navigationButton} from './navigation-helper.mjs';
const {chromium}=await import(process.env.PLAYWRIGHT_MODULE??'playwright');
if(!process.env.AVVI_TEST_ADMIN_PASSWORD&&!process.env.AVVI_TEST_ADMIN_SESSION)throw new Error('Configure AVVI_TEST_ADMIN_PASSWORD ou AVVI_TEST_ADMIN_SESSION para o servidor isolado.');
const origin='http://localhost:3119',cloud='http://127.0.0.1:3997',records=new Map(),writes=[];
const date=new Intl.DateTimeFormat('sv-SE',{timeZone:'America/Sao_Paulo'}).format(new Date());
const password='isolated-operator-password',salt='isolated-operator-salt';
const operator={id:'agenda-operator',login:'agenda-operator',name:'Operadora QA',role:'standard',tabs:process.env.AVVI_TEST_FULL_STANDARD==='true'?['Agenda','Estoque','Follow Up','Custos','Cadastro de Serviços','Cadastro de Pacientes','Ultraformer MPT','Cadastro de Profissionais','Anamnese','Nota Fiscal','Estoque: movimentação','Contas']:['Agenda'],salt,password_hash:scryptSync(password,salt,64).toString('hex'),password_ciphertext:null,version:1};
function put(entity,data){records.set(entity+':'+(data.id??data.month),{entity,record_id:data.id??data.month,data:structuredClone(data),updated_at:new Date().toISOString()});}
for(const id of ['ana','bia','third','fourth'])put('professionals',{id,name:'Profissional '+id,commissionPercent:70,active:true,showInAgenda:true,closedShifts:[]});
put('patients',{id:'patient',name:'Paciente QA',phone:'',email:'qa@example.test',notes:'',futureCredit:0});
put('procedures',{id:'product',name:'Produto QA',price:300,averageCost:50,active:true});
put('services',{id:'service',name:'Serviço QA',price:300,durationMinutes:60,priceType:'fixed',active:true});
put('services',{id:'evaluation',name:'Avaliação QA',price:0,durationMinutes:30,priceType:'fixed',active:true});
put('inventory',{id:'stock',procedureId:'product',quantity:10});
put('gifts',{id:'gift',name:'Brinde QA',quantity:4});
let failReads=false,failWrites=false,dropAcknowledgement=false,payloadReads=0;
const mock=http.createServer(async(req,res)=>{
 try{
  const url=new URL(req.url,cloud),method=req.method??'GET';let body='';for await(const chunk of req)body+=chunk;
  res.setHeader('Access-Control-Allow-Origin','*');res.setHeader('Access-Control-Allow-Headers','*');res.setHeader('Access-Control-Allow-Methods','*');res.setHeader('Content-Type','application/json');
  if(method==='OPTIONS'){res.end();return;}
  if(url.pathname==='/rest/v1/avvi_user_accounts'){res.end(JSON.stringify([operator]));return;}
  if(url.pathname==='/rest/v1/rpc/avvi_sync_revisions'){
   if(failReads){res.statusCode=503;res.end(JSON.stringify({code:'QA503',message:'Isolated read failure'}));return;}
   const entities=JSON.parse(body).requested_entities;
   res.end(JSON.stringify(entities.map(entity=>({entity,fingerprint:createHash('sha256').update(JSON.stringify([...records.values()].filter(row=>row.entity===entity).map(row=>[row.record_id,row.updated_at]).sort())).digest('hex')}))));return;
  }
  if(url.pathname!=='/rest/v1/avvi_records'){res.end('{}');return;}
  if(method==='GET'&&failReads||method!=='GET'&&failWrites){res.statusCode=503;res.end(JSON.stringify({code:'QA503',message:'Isolated network failure'}));return;}
  const matches=row=>matchesPostgrestFilters(row,url);
  if(method==='GET'){
   payloadReads++;
   const result=[...records.values()].filter(matches),offset=Number(url.searchParams.get('offset')??0),limit=Number(url.searchParams.get('limit')??500);
   const page=result.slice(offset,offset+limit).map(row=>projectPostgrestRow(row,url.searchParams.get('select')));
   res.end(JSON.stringify(req.headers.accept?.includes('vnd.pgrst.object')?(page[0]??null):page));return;
  }
  if(method==='POST'){
   const rows=JSON.parse(body),batch=Array.isArray(rows)?rows:[rows];writes.push(structuredClone(batch));
   for(const row of batch){
    const key=row.entity+':'+row.record_id;
    if(row.entity==='_package_checkout_lock'&&records.has(key)){res.statusCode=409;res.end(JSON.stringify({code:'23505'}));return;}
    records.set(key,structuredClone(row));
   }
   if(dropAcknowledgement&&batch.some(row=>row.entity!=='_package_checkout_lock')){dropAcknowledgement=false;res.statusCode=503;res.end(JSON.stringify({code:'QA503',message:'Saved but acknowledgement lost'}));return;}
   res.statusCode=201;res.end('[]');return;
  }
  if(method==='DELETE'){for(const [id,row]of records)if(matches(row))records.delete(id);res.statusCode=204;res.end();return;}
  throw new Error('Unexpected mock method');
 }catch(error){res.statusCode=500;res.end(JSON.stringify({message:error.message}));}
});
await new Promise(resolve=>mock.listen(3997,'127.0.0.1',resolve));
let logs='';
const server=spawn(process.execPath,['node_modules/next/dist/bin/next','dev','--port','3119','--hostname','localhost'],{windowsHide:true,env:{...process.env,NODE_ENV:'development',NEXT_PUBLIC_SUPABASE_URL:cloud,NEXT_PUBLIC_SUPABASE_ANON_KEY:'sb_publishable_isolated_qa',SUPABASE_SERVICE_ROLE_KEY:'sb_secret_isolated_qa',NEXT_PUBLIC_AVVI_PROTECTED_DATABASE:'true',AVVI_SESSION_SECRET:'isolated-agenda-saving-session-secret-2026',AVVI_LOCAL_HISTORICAL_PREVIEW:'false'},stdio:['ignore','pipe','pipe']});
server.stdout.on('data',data=>{logs=(logs+data).slice(-8000);});server.stderr.on('data',data=>{logs=(logs+data).slice(-8000);});
let browser;
const wait=async(check,message)=>{for(let i=0;i<240;i++){if(await check())return;await new Promise(r=>setTimeout(r,250));}throw Error(message);};
try{
 await wait(async()=>{if(server.exitCode!==null)throw Error('Isolated preview exited: '+logs);try{return(await fetch(origin,{signal:AbortSignal.timeout(2000)})).ok;}catch{return false;}},'Isolated preview did not start: '+logs);
 browser=await chromium.launch({headless:true,...(process.env.CHROME_PATH?{executablePath:process.env.CHROME_PATH}:{})});
 const errors=[];
 async function session(login,secret){
  const context=await browser.newContext({viewport:{width:1440,height:1000}}),page=await context.newPage(),traffic=[];page.on('request',request=>{if(request.url().includes('/api/access/data'))traffic.push({url:request.url(),method:request.method(),revision:request.headers()['if-none-match']});});page.on('pageerror',e=>{errors.push(e.message);console.error('Browser error:',e.message);});
  const signedAdmin=login==='admin'&&process.env.AVVI_TEST_ADMIN_SESSION;
  if(signedAdmin)await context.addCookies([{name:'avvi_access',value:process.env.AVVI_TEST_ADMIN_SESSION,url:origin,httpOnly:true,sameSite:'Strict'}]);
  await Promise.all([page.waitForResponse(response=>response.url()===origin+'/api/access'&&response.request().method()==='GET',{timeout:60000}),page.goto(origin)]);
  if(!signedAdmin){await page.getByLabel('Login',{exact:true}).fill(login);await page.getByLabel('Senha',{exact:true}).fill(secret);await page.getByRole('button',{name:'Entrar',exact:true}).click();}
  try{await navigationButton(page,'Agenda').waitFor();}catch(error){console.error('LOGIN ALERT:',await page.getByRole('alert').allTextContents());console.error(logs);throw error;}
  return {page,context,traffic,status:()=>page.getByRole('status',{name:'Status do salvamento',exact:true})};
 }
 const saved=async s=>{try{await s.status().filter({hasText:'Dados salvos na nuvem'}).waitFor({timeout:30000});}catch(error){console.error('Saving alerts:',await s.page.getByRole('alert').allTextContents());throw error;}};
 const refresh=async s=>{await s.page.bringToFront();await s.page.evaluate(()=>window.dispatchEvent(new Event('focus')));};
 async function book(s,professional,hour,name,service='service'){
  const {page}=s,slot=page.locator(`[data-agenda-slot][data-professional-id="${professional}"][data-hour="${hour}"]`);
  await slot.getByRole('button').click();await page.getByRole('menuitem',{name:'Novo agendamento',exact:true}).click();
  const details=page.getByTestId('appointment-details-window');await details.getByLabel('Nome do paciente',{exact:true}).fill(name);await details.getByLabel('Telefone',{exact:true}).fill('(98) 99999-1234');
  if(service)await selectSearchOption(details,'Serviço',service==='evaluation'?'Avaliação QA':'Serviço QA');
  await details.getByRole('button',{name:'Salvar agendamento',exact:true}).click();await details.waitFor({state:'hidden'});
 }
 const appointmentFor=name=>[...records.values()].find(row=>row.entity==='appointments'&&records.get('patients:'+row.data.patientId)?.data.name===name)?.data;
 // First connection failure, no cached copy: a restricted user's new booking must survive reconnect.
 failReads=true;const standard=await session(operator.login,password);await standard.status().filter({hasText:'pendente'}).waitFor();
 await book(standard,'ana',8,'Paciente durante primeira falha',null);
 failReads=false;await standard.page.getByRole('button',{name:'Tentar novamente',exact:true}).click();
 await saved(standard);assert.ok(appointmentFor('Paciente durante primeira falha'),'First-connection booking reached cloud');
 assert.equal(writes.flat().some(row=>['fixed_costs','monthly_goals'].includes(row.entity)),false,'No seeded restricted data should block the booking');
 console.log('PASS: Agenda-only operator recovers a booking after initial cloud failure with no browser cache.');
 // Separate browser contexts represent two users already looking at the same agenda.
 const observer=await session('admin',process.env.AVVI_TEST_ADMIN_PASSWORD);await saved(observer);assert.equal(observer.traffic.filter(request=>request.method==='GET'&&request.url.includes('?entity=')).length,0,'Initial hydration uses one snapshot instead of 22 entity requests');assert.equal(observer.traffic.filter(request=>request.method==='GET'&&request.url.includes('?sync=1')).length,1,'Initial hydration must not be downloaded twice');
 let idleRequests=0;const countIdle=request=>{if(request.url().includes('/api/access/data'))idleRequests++;};observer.page.on('request',countIdle);
 await observer.page.waitForTimeout(1200);const settled=idleRequests;await observer.page.waitForTimeout(7000);assert.equal(idleRequests,settled,'An idle agenda must not keep querying the cloud every three seconds');observer.page.off('request',countIdle);
 const manualRefresh=observer.page.waitForResponse(response=>response.url().includes('/api/access/data?sync=1'));await observer.page.getByRole('button',{name:'Atualizar dados',exact:true}).click();await manualRefresh;
 // An unchanged page reload validates compact summaries and reuses its acknowledged cache.
 const beforeReloadReads=payloadReads;
 await observer.page.reload();await saved(observer);
 assert.equal(payloadReads,beforeReloadReads,'Reload must not download all categories when nothing changed');
 assert.ok(observer.traffic.filter(request=>request.url.includes('?sync=1')).at(-1).revision,'Reload sends its saved revision');
 // Normal restricted create + patient + paid closure, failed writes/reload/retry, then cloud readback.
 await standard.page.reload();await saved(standard);
 await standard.page.waitForTimeout(300);
 const ownReadsBefore=standard.traffic.filter(request=>request.method==='GET'&&request.url.includes('?sync=1')).length;
 await book(standard,'ana',10,'Paciente pago QA');await saved(standard);
 await standard.page.waitForTimeout(500);
 assert.equal(standard.traffic.filter(request=>request.method==='GET'&&request.url.includes('?sync=1')).length,ownReadsBefore,'A confirmed save must not immediately download its own changed appointment category again');
 const visit=appointmentFor('Paciente pago QA');assert.ok(visit);
 await refresh(observer);await observer.page.getByTestId('appointment-'+visit.id).waitFor({timeout:20000});
 assert.equal(await observer.page.getByTestId('appointment-'+visit.id).count(),1,'One shared booking, without reloading the other user');
 const card=standard.page.getByTestId('appointment-'+visit.id);await card.click();await standard.page.getByRole('menuitem',{name:'Fechar conta',exact:true}).click();
 const checkout=standard.page.getByRole('dialog',{name:/Fechamento de conta/i});
 await checkout.getByRole('button',{name:'Produtos',exact:true}).click();await checkout.getByRole('combobox',{name:'Adicionar produto ao consumo'}).fill('Produto QA');await checkout.getByRole('option').first().click();await checkout.getByRole('button',{name:'Adicionar produto',exact:true}).click();await checkout.getByLabel('Receber por Pix',{exact:true}).check();
 failWrites=true;await checkout.getByRole('button',{name:'Fechar Conta',exact:true}).click();await checkout.waitFor({state:'hidden'});await standard.status().filter({hasText:'pendente'}).waitFor();
 await standard.page.getByRole('status',{name:'Confirmação do fechamento',exact:true}).filter({hasText:'ainda não confirmado'}).waitFor();
 assert.equal(records.get('appointments:'+visit.id).data.accountClosed,undefined);
 const failedAttempts=standard.traffic.filter(request=>request.method==='POST').length;await standard.page.waitForTimeout(16500);assert.equal(standard.traffic.filter(request=>request.method==='POST').length,failedAttempts,'Failed saves must not retry every 15 seconds and download the agenda again');
 await standard.page.reload();await standard.status().filter({hasText:'pendente'}).waitFor();failWrites=false;
 await standard.page.getByRole('button',{name:'Tentar novamente',exact:true}).click();await saved(standard);
 const closed=records.get('appointments:'+visit.id).data;assert.equal(closed.accountClosed,true);assert.equal(closed.closedAccount.payments[0].amount,300);assert.equal(records.get('inventory:stock').data.quantity,9);
 await refresh(observer);await observer.page.getByTestId('appointment-'+visit.id).filter({hasText:'Finalizado'}).waitFor({timeout:20000});
 assert.ok(records.has('financial_entries:'+closed.closedAccount.generatedEntryId));assert.ok(records.has('revenues:receita-entry-'+closed.closedAccount.id));
 await standard.page.reload();await saved(standard);assert.equal(records.get('inventory:stock').data.quantity,9);
 await standard.page.getByTestId('appointment-'+visit.id).click();await standard.page.getByRole('menuitem',{name:'Ver fechamento',exact:true}).click();await standard.page.getByTestId('closed-account-received').filter({hasText:'300,00'}).waitFor();await standard.page.getByRole('button',{name:'Fechar detalhes do fechamento',exact:true}).click();
 assert.equal((await standard.context.request.post(origin+'/api/access/data',{data:{upserts:[{entity:'revenues',record_id:'forged',data:{id:'forged',total:999}}]}})).status(),403);
 console.log('PASS: Agenda-only standard creates patient/booking, closes paid account with automatic stock/ledger/revenue, keeps failed closure across reload and retries without duplicate stock use; unrelated finance writes stay denied.');
 // A server can save the whole closure and lose only its HTTP acknowledgement.
 // Refreshing the restricted financial projection before retry must not leave
 // a forbidden standalone financial rewrite blocking every later closure.
 await book(standard,'fourth',11,'Paciente confirmação perdida QA');await saved(standard);
 const ackVisit=appointmentFor('Paciente confirmação perdida QA');await standard.page.getByTestId('appointment-'+ackVisit.id).click();await standard.page.getByRole('menuitem',{name:'Fechar conta',exact:true}).click();
 await checkout.getByRole('button',{name:'Produtos',exact:true}).click();await checkout.getByRole('combobox',{name:'Adicionar produto ao consumo'}).fill('Produto QA');await checkout.getByRole('option').first().click();await checkout.getByRole('button',{name:'Adicionar produto',exact:true}).click();await checkout.getByLabel('Receber por Pix',{exact:true}).check();
 dropAcknowledgement=true;await checkout.getByRole('button',{name:'Fechar Conta',exact:true}).click();await checkout.waitFor({state:'hidden'});await standard.status().filter({hasText:'pendente'}).waitFor();
 assert.equal(records.get('appointments:'+ackVisit.id).data.accountClosed,true,'Only the acknowledgement was lost');
 await standard.page.bringToFront();const ackRefresh=standard.page.waitForResponse(response=>response.url().includes('/api/access/data?sync=1')&&response.status()===200);await standard.page.evaluate(()=>window.dispatchEvent(new Event('focus')));await ackRefresh;
 await standard.page.getByRole('button',{name:'Tentar novamente',exact:true}).click();await saved(standard);
 await standard.page.getByRole('status',{name:'Confirmação do fechamento',exact:true}).filter({hasText:'confirmado na nuvem'}).waitFor();
 const ackClosed=records.get('appointments:'+ackVisit.id).data;await standard.page.reload();await saved(standard);assert.equal(records.get('appointments:'+ackVisit.id).data.closedAccount.id,ackClosed.closedAccount.id);assert.equal(records.get('inventory:stock').data.quantity,8,'Acknowledgement retries must not consume twice');
 await standard.page.getByTestId('appointment-'+ackVisit.id).click();await standard.page.getByRole('menuitem',{name:'Ver fechamento',exact:true}).click();await standard.page.getByRole('dialog').getByRole('button',{name:'Excluir fechamento',exact:true}).click();await saved(standard);assert.equal(records.get('inventory:stock').data.quantity,9);
 console.log('PASS: closure saved before a lost acknowledgement survives restricted cloud refresh/retry/reload without a forbidden financial rewrite or duplicate stock.');
 // A standard operator can edit a saved closure, split payment, store excess credit,
 // consume a gift and generate a card fee without broad access to financial tabs.
 await standard.page.getByTestId('appointment-'+visit.id).click();await standard.page.getByRole('menuitem',{name:'Ver fechamento',exact:true}).click();
 await standard.page.getByRole('dialog').getByRole('button',{name:'Estorno',exact:true}).click();await checkout.waitFor();
 await checkout.getByRole('button',{name:'Brindes',exact:true}).click();await checkout.getByLabel('Adicionar brinde ao fechamento',{exact:true}).selectOption('gift');await checkout.getByRole('button',{name:'Adicionar brinde',exact:true}).click();
 await checkout.getByLabel('Valor pago por Pix',{exact:true}).fill('200');await checkout.getByLabel('Receber por Visa',{exact:true}).check();await checkout.getByLabel('Valor pago por Visa',{exact:true}).fill('150');
 await checkout.getByText('Guardar valor pago a mais como crédito',{exact:true}).click();await checkout.getByRole('button',{name:'Fechar Conta',exact:true}).click();await checkout.waitFor({state:'hidden'});await saved(standard);
 const edited=records.get('appointments:'+visit.id).data;assert.equal(edited.closedAccount.id,closed.closedAccount.id);assert.equal(edited.closedAccount.creditAdded,50);assert.equal(records.get('patients:'+edited.patientId).data.futureCredit,50);assert.equal(records.get('inventory:stock').data.quantity,9);assert.equal(records.get('gifts:gift').data.quantity,3);assert.ok(records.get('fixed_costs:taxa-maquininha-'+edited.closedAccount.id).data.value>0);
 await standard.page.reload();await saved(standard);await standard.page.getByTestId('appointment-'+visit.id).click();await standard.page.getByRole('menuitem',{name:'Ver fechamento',exact:true}).click();await standard.page.getByRole('dialog').getByRole('button',{name:'Excluir fechamento',exact:true}).click();await saved(standard);
 assert.equal(records.get('appointments:'+visit.id).data.accountClosed,false);assert.equal(records.get('inventory:stock').data.quantity,10);assert.equal(records.get('gifts:gift').data.quantity,4);assert.equal(records.get('patients:'+edited.patientId).data.futureCredit,0);
 await refresh(observer);await observer.page.getByTestId('appointment-'+visit.id).filter({hasText:'Agendado'}).waitFor({timeout:20000});
 for(const [entity,id]of [['revenues','receita-entry-'],['fixed_costs','taxa-maquininha-'],['financial_entries','procedure-account-']])assert.equal(records.has(entity+':'+id+edited.closedAccount.id),false);
 console.log('PASS: standard edits saved closure, saves split Pix/card payment, card fee, gift and future credit; reversal restores stock/gift/credit and removes linked financial records.');
 // Editing the booking must preserve saved invoice metadata/attachments.
 const invoice={issued:true,visibility:'visible',filename:'nota-qa.pdf',pdfPath:'abcdef/12345678-1234-1234-1234-123456789abc.pdf'};
 put('appointments',{...records.get('appointments:'+visit.id).data,invoice});await standard.page.reload();await saved(standard);
 await standard.page.getByTestId('appointment-'+visit.id).click();await standard.page.getByRole('menuitem',{name:'Ver agendamento',exact:true}).click();
 const editDetails=standard.page.getByTestId('appointment-details-window');await editDetails.getByLabel('Observações',{exact:true}).fill('Observação editada QA');await editDetails.getByRole('button',{name:'Salvar agendamento',exact:true}).click();await editDetails.waitFor({state:'hidden'});await saved(standard);
 assert.deepEqual(records.get('appointments:'+visit.id).data.invoice,invoice);assert.equal(records.get('appointments:'+visit.id).data.notes,'Observação editada QA');
 // Simultaneous appointments have no clinic-wide or per-professional cap.
 const admin=await session('admin',process.env.AVVI_TEST_ADMIN_PASSWORD);await saved(admin);
 for(const pro of ['ana','bia','third']){await book(admin,pro,14,'Paciente paralelo '+pro);await saved(admin);}
 const sharedVisit=appointmentFor('Paciente paralelo bia');
 await refresh(standard);await standard.page.getByTestId('appointment-'+sharedVisit.id).waitFor({timeout:20000});
 // Creating another booking in the old browser must retain the other user's rows.
 await book(standard,'fourth',18,'Paciente compartilhado padrão');await saved(standard);
 const standardVisit=appointmentFor('Paciente compartilhado padrão');
 await refresh(admin);await admin.page.getByTestId('appointment-'+standardVisit.id).waitFor({timeout:20000});
 assert.ok(records.has('appointments:'+sharedVisit.id));
 assert.ok(records.has('appointments:'+standardVisit.id));
 console.log('PASS: two users share new bookings and closures/reversals on return/manual refresh without reload or continuous polling; later saves preserve the other user’s bookings.');
 await admin.page.reload();await saved(admin);
 const fourthSlot=admin.page.locator('[data-agenda-slot][data-professional-id="fourth"][data-hour="14"]');await fourthSlot.getByRole('button').click();await admin.page.getByRole('menuitem',{name:'Novo agendamento',exact:true}).click();
 const details=admin.page.getByTestId('appointment-details-window');await details.getByLabel('Nome do paciente',{exact:true}).fill('Paciente excedente');await details.getByLabel('Telefone',{exact:true}).fill('(98) 99999-1234');await selectSearchOption(details,'Serviço','Serviço QA');await details.getByRole('button',{name:'Salvar agendamento',exact:true}).click();await details.waitFor({state:'hidden'});await saved(admin);assert.ok(appointmentFor('Paciente excedente'));
 const fourth={id:'fourth-overflow',professionalId:'fourth',patientId:'patient',startsAt:date+'T14:00:00',endsAt:date+'T15:00:00',eventType:'Novo Agendamento',status:'Agendado',notes:''};
 for(const s of [standard,admin])assert.equal((await s.context.request.post(origin+'/api/access/data',{data:{upserts:[{entity:'appointments',record_id:fourth.id,data:fourth}]}})).status(),200);
 const adminVisit=appointmentFor('Paciente paralelo ana');await admin.page.getByTestId('appointment-'+adminVisit.id).click();await admin.page.getByRole('menuitem',{name:'Fechar conta',exact:true}).click();const adminCheckout=admin.page.getByRole('dialog',{name:/Fechamento de conta/i});
 await adminCheckout.getByRole('button',{name:'Produtos',exact:true}).click();await adminCheckout.getByRole('combobox',{name:'Adicionar produto ao consumo'}).fill('Produto QA');await adminCheckout.getByRole('option').first().click();await adminCheckout.getByRole('button',{name:'Adicionar produto',exact:true}).click();await adminCheckout.getByLabel('Receber por Pix',{exact:true}).check();await adminCheckout.getByRole('button',{name:'Fechar Conta',exact:true}).click();await adminCheckout.waitFor({state:'hidden'});await saved(admin);
 assert.equal(records.get('appointments:'+adminVisit.id).data.accountClosed,true);assert.equal(records.get('inventory:stock').data.quantity,9);
 // An acknowledgement can be lost after the cloud wrote the booking: retry is idempotent.
 dropAcknowledgement=true;await book(admin,'fourth',16,'Paciente resposta perdida');await admin.status().filter({hasText:'pendente'}).waitFor();await admin.page.getByRole('button',{name:'Tentar novamente',exact:true}).click();await saved(admin);
 assert.equal([...records.values()].filter(row=>row.entity==='patients'&&row.data.name==='Paciente resposta perdida').length,1);assert.ok(appointmentFor('Paciente resposta perdida'));
 await admin.page.reload();await saved(admin);assert.deepEqual(errors,[]);
 // A remote refresh must preserve an offline local draft and remove cloud deletions.
 failWrites=true;await book(standard,'fourth',19,'Paciente pendente compartilhado');await standard.status().filter({hasText:'pendente'}).waitFor();
 put('patients',{id:'remote-patient',name:'Paciente remoto QA',phone:'',notes:''});
 put('appointments',{id:'remote-visit',patientId:'remote-patient',professionalId:'bia',startsAt:date+'T12:00:00',endsAt:date+'T12:30:00',eventType:'Novo Agendamento',status:'Agendado',notes:''});
 await refresh(standard);await standard.page.getByTestId('appointment-remote-visit').filter({hasText:'Paciente remoto QA'}).waitFor({timeout:20000});
 await standard.page.getByText('Paciente pendente compartilhado',{exact:true}).first().waitFor();
 assert.equal(appointmentFor('Paciente pendente compartilhado'),undefined,'Pending draft was not falsely acknowledged');
 failWrites=false;await standard.page.getByRole('button',{name:'Tentar novamente',exact:true}).click({timeout:1000}).catch(async error=>{if(!await standard.status().filter({hasText:'Dados salvos na nuvem'}).count())throw error;});await saved(standard);
 assert.ok(appointmentFor('Paciente pendente compartilhado'));assert.ok(records.has('appointments:remote-visit'));
 records.delete('appointments:remote-visit');
 await refresh(standard);await standard.page.getByTestId('appointment-remote-visit').waitFor({state:'hidden',timeout:20000});
 await refresh(observer);await observer.page.getByTestId('appointment-remote-visit').waitFor({state:'hidden',timeout:20000});
 await book(standard,'bia',12,'Paciente após exclusão remota');await saved(standard);
 assert.equal(records.has('appointments:remote-visit'),false,'A later save must not resurrect a remote deletion');
 console.log('PASS: remote inserts/patient names update while a local save is pending; retry retains both records; remote deletions disappear and are not resurrected.');
 // A cancelled record hidden from the grid must not swallow historical bookings.
 const past='2025-10-10';
 put('appointments',{id:'past-cancelled',patientId:'patient',professionalId:'ana',startsAt:past+'T09:00:00',endsAt:past+'T10:00:00',eventType:'Novo Agendamento',status:'Cancelado',notes:'Preservar histórico QA'});
 async function pastDate(s){
  const day=s.page.getByRole('button',{name:'Selecionar dia 10/10/2025',exact:true});
  for(let i=0;!await day.count();i++){assert.ok(i<36);await s.page.getByRole('button',{name:'Mês anterior',exact:true}).click();}
  await day.click();
 }
 for(const s of [standard,admin]){await s.page.reload();await saved(s);await pastDate(s);}
 assert.equal(await standard.page.getByTestId('appointment-past-cancelled').count(),0);
 await book(standard,'ana',9,'Paciente passado padrão');await saved(standard);
 const pastStandard=appointmentFor('Paciente passado padrão');assert.equal(pastStandard.startsAt,past+'T09:00:00');
 await refresh(admin);await admin.page.getByTestId('appointment-'+pastStandard.id).waitFor({timeout:20000});
 await book(admin,'bia',10,'Paciente passado administrador');await saved(admin);
 const pastAdmin=appointmentFor('Paciente passado administrador');assert.equal(pastAdmin.startsAt,past+'T10:00:00');
 await refresh(standard);await standard.page.getByTestId('appointment-'+pastAdmin.id).waitFor({timeout:20000});
 for(const s of [standard,admin]){
  await s.page.reload();await saved(s);await pastDate(s);
  await s.page.getByTestId('appointment-'+pastStandard.id).waitFor();await s.page.getByTestId('appointment-'+pastAdmin.id).waitFor();
 }
 assert.equal(records.get('appointments:past-cancelled').data.status,'Cancelado');
 // Agenda-only standard users can explicitly keep the unpaid part as debt.
 await standard.page.getByTestId('appointment-'+pastStandard.id).click();await standard.page.getByRole('menuitem',{name:'Fechar conta',exact:true}).click();
 const debtCheckout=standard.page.getByRole('dialog',{name:'Fechamento de conta',exact:true});
 await debtCheckout.getByRole('button',{name:'Produtos',exact:true}).click();await debtCheckout.getByRole('combobox',{name:'Adicionar produto ao consumo',exact:true}).fill('Produto QA');
 await debtCheckout.getByRole('option',{name:'Produto QA',exact:true}).click();await debtCheckout.getByRole('button',{name:'Adicionar produto',exact:true}).click();
 await debtCheckout.getByLabel('Receber por Pix',{exact:true}).check();await debtCheckout.getByLabel('Valor pago por Pix',{exact:true}).fill('100');
 await debtCheckout.getByText('Deixar o restante como dívida',{exact:true}).click();
 await debtCheckout.getByRole('button',{name:'Fechar Conta',exact:true}).click();await debtCheckout.waitFor({state:'hidden'});await saved(standard);
 const debtAccount=records.get('appointments:'+pastStandard.id).data.closedAccount;
 assert.equal(debtAccount.balanceDue,200);assert.equal(debtAccount.payments[0].amount,100);
 assert.equal(records.get('revenues:receita-entry-'+debtAccount.id).data.total,100);
 await refresh(admin);await admin.page.getByTestId('appointment-'+pastStandard.id).filter({hasText:'Finalizado'}).waitFor({timeout:20000});
 await admin.page.getByTestId('appointment-'+pastStandard.id).click();await admin.page.getByRole('menuitem',{name:'Ver fechamento',exact:true}).click();
 await admin.page.getByRole('dialog',{name:'Detalhes do fechamento',exact:true}).getByText('Saldo em aberto:',{exact:true}).locator('..').filter({hasText:'200,00'}).waitFor();
 await admin.page.getByRole('button',{name:'Fechar detalhes do fechamento',exact:true}).click();
 console.log('PASS: standard user saves partial-payment debt through protected API; only received money becomes revenue and administrator sees the remaining debt in the shared closure.');
 // Reactivating the old cancellation allows simultaneous appointments.
 const restore=await admin.context.request.post(origin+'/api/access/data',{data:{upserts:[{entity:'appointments',record_id:'past-cancelled',data:{...records.get('appointments:past-cancelled').data,status:'Confirmado'}}]}});
 assert.equal(restore.status(),200);assert.equal(records.get('appointments:past-cancelled').data.status,'Confirmado');
 await admin.context.request.post(origin+'/api/access/data',{data:{upserts:[{entity:'appointments',record_id:'past-cancelled',data:{...records.get('appointments:past-cancelled').data,status:'Cancelado'}}]}});
 // A shared refresh between selection and click must open the form, then explain
 // the conflict on save, rather than turning Novo agendamento into a silent no-op.
 await standard.page.locator('[data-agenda-slot][data-professional-id="ana"][data-hour="11"]').getByRole('button').click();
 put('appointments',{id:'past-remote',professionalId:'ana',startsAt:past+'T11:00:00',endsAt:past+'T12:00:00',eventType:'Registrar Ausência',status:'Agendado',notes:''});
 await standard.page.evaluate(()=>window.dispatchEvent(new Event('focus')));await standard.page.getByTestId('appointment-past-remote').waitFor({timeout:20000});
 await standard.page.getByRole('menuitem',{name:'Novo agendamento',exact:true}).click();
 const pastForm=standard.page.getByTestId('appointment-details-window');await pastForm.waitFor();
 await pastForm.getByLabel('Nome do paciente',{exact:true}).fill('Paciente conflito histórico QA');await pastForm.getByLabel('Telefone',{exact:true}).fill('(98) 99999-1234');
 await selectSearchOption(pastForm,'Serviço','Serviço QA');
 await pastForm.getByRole('button',{name:'Salvar agendamento',exact:true}).click();
 await pastForm.getByRole('alert').filter({hasText:/ausente/}).waitFor();
 assert.equal(appointmentFor('Paciente conflito histórico QA'),undefined);
 assert.equal([...records.values()].some(row=>row.entity==='patients'&&row.data.name==='Paciente conflito histórico QA'),false);
 await pastForm.getByRole('button',{name:'Fechar',exact:true}).click();
 // An old standard browser must recover automatic stock use from the current
 // shared balance, rather than retrying the same forbidden absolute quantity.
 await book(standard,'fourth',18,'Paciente estoque concorrente QA');await saved(standard);
 const concurrentVisit=appointmentFor('Paciente estoque concorrente QA');
 await standard.page.getByTestId('appointment-'+concurrentVisit.id).click();await standard.page.getByRole('menuitem',{name:'Fechar conta',exact:true}).click();
 await checkout.waitFor();await checkout.getByRole('button',{name:'Produtos',exact:true}).click();await checkout.getByRole('combobox',{name:'Adicionar produto ao consumo',exact:true}).fill('Produto QA');await checkout.getByRole('option',{name:'Produto QA',exact:true}).click();await checkout.getByRole('button',{name:'Adicionar produto',exact:true}).click();
 await checkout.getByRole('button',{name:'Brindes',exact:true}).click();await checkout.getByLabel('Adicionar brinde ao fechamento',{exact:true}).selectOption('gift');await checkout.getByRole('button',{name:'Adicionar brinde',exact:true}).click();await checkout.getByLabel('Receber por Pix',{exact:true}).check();
 const beforeStock=records.get('inventory:stock').data.quantity,beforeGift=records.get('gifts:gift').data.quantity;
 failWrites=true;await checkout.getByRole('button',{name:'Fechar Conta',exact:true}).click();await checkout.waitFor({state:'hidden'});await standard.status().filter({hasText:'pendente'}).waitFor();
 put('inventory',{...records.get('inventory:stock').data,quantity:beforeStock+5});put('gifts',{...records.get('gifts:gift').data,quantity:beforeGift+3});
 // Reload reproduces the persistent warning on the clinic computer. The local
 // checkout must be retained and repaired, not discarded to clear the warning.
 await standard.page.reload();await standard.status().filter({hasText:'pendente'}).waitFor();failWrites=false;
 await standard.page.getByRole('button',{name:'Tentar novamente',exact:true}).click();await saved(standard);
 assert.equal(records.get('appointments:'+concurrentVisit.id).data.accountClosed,true);
 assert.equal(records.get('inventory:stock').data.quantity,beforeStock+4);assert.equal(records.get('gifts:gift').data.quantity,beforeGift+2);
 const navigationRequests=[];admin.page.on('request',request=>{if(request.isNavigationRequest())navigationRequests.push(request.url());});
 await refresh(admin);await admin.page.getByTestId('appointment-'+concurrentVisit.id).filter({hasText:'Finalizado'}).waitFor({timeout:12000});
 await standard.page.reload();await saved(standard);await pastDate(standard);assert.equal(records.get('inventory:stock').data.quantity,beforeStock+4);
 // Keep a form open in the other account while a normal booking is saved.
 await admin.page.locator('[data-agenda-slot][data-professional-id="third"][data-hour="17"]').getByRole('button').click();await admin.page.getByRole('menuitem',{name:'Novo agendamento',exact:true}).click();
 const untouchedForm=admin.page.getByTestId('appointment-details-window');await untouchedForm.getByLabel('Nome do paciente',{exact:true}).fill('Rascunho que deve permanecer');
 const navigationBefore=navigationRequests.length;
 await book(standard,'fourth',19,'Paciente após recuperação QA');await saved(standard);
 const subsequent=appointmentFor('Paciente após recuperação QA');await refresh(admin);await admin.page.getByTestId('appointment-'+subsequent.id).waitFor({timeout:12000});
 assert.equal(await untouchedForm.getByLabel('Nome do paciente',{exact:true}).inputValue(),'Rascunho que deve permanecer');assert.equal(navigationRequests.length,navigationBefore,'Shared updates must never reload the page');await untouchedForm.getByRole('button',{name:'Fechar',exact:true}).click();
 console.log('PASS: a stuck standard checkout survives reload, rebases product/gift consumption over another user’s stock changes, reaches the administrator and stops blocking subsequent bookings; automatic updates preserve open forms without page reload.');
 // Reproduce the clinic screenshot: a previously persisted pending closure now
 // overlaps an explicit absence. It must remain recoverable without poisoning saves.
 const blockedId='local-conflict',blockedAccount='local-conflict-account';
 const sourceVisit=records.get('appointments:'+concurrentVisit.id).data;
 put('appointments',{id:'pending-absence',professionalId:sourceVisit.professionalId,startsAt:sourceVisit.startsAt,endsAt:sourceVisit.endsAt,eventType:'Registrar Ausência',status:'Agendado',notes:''});
 const conflictVisit=JSON.parse(JSON.stringify(sourceVisit).replaceAll(sourceVisit.closedAccount.id,blockedAccount).replaceAll(sourceVisit.id,blockedId));
 conflictVisit.patientId='local-conflict-patient';conflictVisit.closedAccount.patientId='local-conflict-patient';
 const conflictEntry=JSON.parse(JSON.stringify(records.get('financial_entries:'+sourceVisit.closedAccount.generatedEntryId).data).replaceAll(sourceVisit.closedAccount.id,blockedAccount).replaceAll(sourceVisit.id,blockedId));conflictEntry.patientId='local-conflict-patient';
 const conflictRevenue=JSON.parse(JSON.stringify(records.get('revenues:receita-entry-'+sourceVisit.closedAccount.id).data).replaceAll(sourceVisit.closedAccount.id,blockedAccount));
 const stockBeforeConflict=records.get('inventory:stock').data.quantity,giftBeforeConflict=records.get('gifts:gift').data.quantity;
 await standard.page.evaluate(({visit,entry,revenue})=>{const key='avvi.data.snapshot.user.agenda-operator.1.v1',snapshot=JSON.parse(localStorage.getItem(key)),data=snapshot.data;data.appointments.push(visit);data.patients.push({id:'local-conflict-patient',name:'Paciente pendência antiga QA',phone:'',notes:'',futureCredit:0});data.financial_entries.push(entry);data.revenues.push(revenue);data.inventory.find(row=>row.id==='stock').quantity--;data.gifts.find(row=>row.id==='gift').quantity--;localStorage.setItem(key,JSON.stringify(snapshot));},{visit:conflictVisit,entry:conflictEntry,revenue:conflictRevenue});
 await standard.page.reload();const conflictPanel=standard.page.getByRole('alert',{name:'Agendamentos pendentes de revisão',exact:true});await conflictPanel.getByText(/Paciente pendência antiga QA/).waitFor();
 assert.equal(records.has('appointments:'+blockedId),false);assert.equal(records.has('patients:local-conflict-patient'),false);assert.equal(records.has('revenues:receita-entry-'+blockedAccount),false);assert.equal(records.get('inventory:stock').data.quantity,stockBeforeConflict);assert.equal(records.get('gifts:gift').data.quantity,giftBeforeConflict);
 await pastDate(standard);await book(standard,'fourth',17,'Paciente salvo apesar da pendência QA');
 await wait(async()=>!!appointmentFor('Paciente salvo apesar da pendência QA'),'A conflicting old draft blocked an unrelated new booking');
 const independentVisit=appointmentFor('Paciente salvo apesar da pendência QA');await refresh(admin);await admin.page.getByTestId('appointment-'+independentVisit.id).waitFor({timeout:12000});
 await standard.page.getByTestId('appointment-'+independentVisit.id).click();await standard.page.getByRole('menuitem',{name:'Fechar conta',exact:true}).click();await checkout.waitFor();
 await checkout.getByRole('button',{name:'Produtos',exact:true}).click();await checkout.getByRole('combobox',{name:'Adicionar produto ao consumo',exact:true}).fill('Produto QA');await checkout.getByRole('option',{name:'Produto QA',exact:true}).click();await checkout.getByRole('button',{name:'Adicionar produto',exact:true}).click();await checkout.getByLabel('Receber por Pix',{exact:true}).check();await checkout.getByRole('button',{name:'Fechar Conta',exact:true}).click();await checkout.waitFor({state:'hidden'});
 await wait(async()=>records.get('appointments:'+independentVisit.id)?.data.accountClosed,'A conflicting old draft blocked an unrelated account closure');
 await refresh(admin);await admin.page.getByTestId('appointment-'+independentVisit.id).filter({hasText:'Finalizado'}).waitFor({timeout:12000});
 assert.equal(records.get('inventory:stock').data.quantity,stockBeforeConflict-1);assert.equal(records.has('revenues:receita-entry-'+blockedAccount),false);
 await standard.page.reload();await conflictPanel.waitFor();await conflictPanel.getByRole('button',{name:'Revisar horário',exact:true}).click();
 const conflictForm=standard.page.getByTestId('appointment-details-window');await conflictForm.waitFor();assert.equal(await conflictForm.getByLabel('Nome do paciente',{exact:true}).inputValue(),'Paciente pendência antiga QA');
 await conflictForm.getByRole('button',{name:'Fechar',exact:true}).click();
 standard.page.once('dialog',dialog=>dialog.dismiss());await conflictPanel.getByRole('button',{name:'Descartar esta tentativa',exact:true}).click();await conflictPanel.waitFor();
 standard.page.once('dialog',dialog=>dialog.accept());await conflictPanel.getByRole('button',{name:'Descartar esta tentativa',exact:true}).click();await conflictPanel.waitFor({state:'hidden'});await saved(standard);
 assert.equal(records.has('appointments:'+concurrentVisit.id),true);assert.equal(records.get('appointments:'+concurrentVisit.id).data.accountClosed,true);assert.equal(records.has('appointments:'+blockedId),false);assert.equal(records.get('inventory:stock').data.quantity,stockBeforeConflict-1);assert.equal(records.get('gifts:gift').data.quantity,giftBeforeConflict);
 await standard.page.reload();await saved(standard);assert.equal(await conflictPanel.count(),0);
 console.log('PASS: an old absence-slot closure stays in an explicit review panel across reload, without orphan patient/stock/revenue; unrelated bookings reach the administrator, review opens the original patient, canceling discard preserves it and explicit discard retains cloud bookings and clears the persistent warning.');
 if(process.env.AVVI_TEST_FULL_STANDARD==='true'){
  put('procedures',{id:'audit-product',name:'Botox estoque QA',price:80,averageCost:30,active:true});
  put('inventory',{id:'audit-stock',procedureId:'audit-product',quantity:5});
  await refresh(standard);
  await navigationButton(standard.page,'Estoque').click();
  const quantity=standard.page.getByLabel('Quantidade de Botox estoque QA',{exact:true});
  await quantity.waitFor();
  assert.equal(await quantity.isEditable(),false,'Stock movement permission must not make the balance editable');
  await quantity.press('ArrowUp');
  await quantity.press('9');
  assert.equal(await quantity.inputValue(),'5');
  assert.equal(records.get('inventory:audit-stock').data.quantity,5);
  assert.equal(await standard.page.getByRole('button',{name:/Adicionar uma unidade|Retirar uma unidade/}).count(),0);
  for(const [verb,title,amount,expected] of [['Adicionar ao estoque de','Adicionar ao estoque','3',8],['Remover do estoque de','Remover do estoque','2',6]]){
   await standard.page.getByRole('button',{name:verb+' Botox estoque QA',exact:true}).click();
   const modal=standard.page.getByRole('dialog',{name:title,exact:true});
   if(verb.startsWith('Remover')){
    await modal.getByLabel('Quantidade',{exact:true}).fill('99');
    await modal.getByRole('button',{name:title,exact:true}).click();
    await modal.getByRole('alert').filter({hasText:'ultrapassa o saldo'}).waitFor();
   }
   await modal.getByLabel('Quantidade',{exact:true}).fill(amount);
   await modal.getByRole('button',{name:title,exact:true}).click();
   await modal.waitFor({state:'hidden'});
   assert.equal(await quantity.inputValue(),String(expected));
  }
  await standard.page.getByRole('button',{name:'Retirar produto da lista do estoque',exact:true}).click();
  const removalList=standard.page.getByRole('dialog',{name:'Retirar produtos da lista do estoque',exact:true});
  await removalList.getByRole('button',{name:'Retirar Botox estoque QA da lista do estoque',exact:true}).click();
  await quantity.waitFor({state:'hidden'});
  await wait(async()=>records.get('inventory:audit-stock').data.visibleInStock===false,'Hidden product was not saved');
  await removalList.getByRole('button',{name:/^Fechar/}).click();
  await navigationButton(standard.page,'Produto').click();
  const picker=standard.page.getByRole('dialog',{name:'Adicionar produto ao estoque',exact:true});
  await picker.getByRole('combobox').fill('Botox estoque QA');
  await picker.getByRole('option',{name:'Botox estoque QA',exact:true}).click();
  await picker.getByRole('button',{name:'Adicionar produto',exact:true}).click();
  await wait(async()=>records.get('inventory:audit-stock').data.visibleInStock===true,'Restored product was not saved');
  await standard.page.reload();await saved(standard);await navigationButton(standard.page,'Estoque').click();
  assert.equal(await quantity.inputValue(),'6');
  await standard.page.getByRole('button',{name:'Histórico de Botox estoque QA',exact:true}).click();
  const history=standard.page.getByRole('dialog',{name:'Histórico de Botox estoque QA',exact:true});
  const today=new Intl.DateTimeFormat('pt-BR',{dateStyle:'short',timeZone:'America/Sao_Paulo'}).format(new Date());
  for(const [label,amount] of [['Adição ao estoque','3'],['Remoção do estoque','2']]){
   const row=history.getByTestId(/^stock-movement-/).filter({hasText:label});
   await row.getByText(operator.name,{exact:true}).waitFor();
   assert.equal(await row.getByText(today,{exact:true}).count(),1);
   assert.equal(await row.getByText(amount,{exact:true}).count(),1);
  }
  assert.equal(records.get('inventory:audit-stock').data.movements.length,2);
  console.log('PASS: new stock controls record server-stamped quantity/date/profile, hide and restore without losing history, and survive a reload.');
 }
 // Open an evaluation with no balance, then fund that patient in the mock
 // cloud and confirm a credit-only account through the protected gateway.
 const creditPatient={id:'credit-qa',name:'Paciente crédito QA',phone:'98999999999',futureCredit:0};
 put('patients',creditPatient);
 const creditVisit={id:'credit-visit',professionalId:'ana',patientId:creditPatient.id,startsAt:date+'T20:30:00',endsAt:date+'T21:00:00',status:'Agendado',eventType:'Novo Agendamento',serviceId:'evaluation',notes:''};
 put('appointments',creditVisit);
 await admin.page.reload();await saved(admin);
 await navigationButton(admin.page,'Agenda').click();
 const openCreditCheckout=async()=>{
  await admin.page.getByTestId('appointment-credit-visit').click();
  await admin.page.getByRole('menuitem',{name:'Fechar conta',exact:true}).click();
  return admin.page.getByRole('dialog',{name:'Fechamento de conta',exact:true});
 };
 let creditCheckout=await openCreditCheckout();
 await creditCheckout.getByLabel('Preço de Avaliação QA na conta',{exact:true}).fill('50');
 assert.equal(await creditCheckout.getByRole('button',{name:'Usar crédito futuro',exact:true}).isDisabled(),true);
 await creditCheckout.getByRole('button',{name:'Cancelar',exact:true}).click();
 put('patients',{...creditPatient,futureCredit:70,futureCreditDeposits:[{id:'patient-credit-5453e8ae-7fe0-4ad7-932a-a893a3f79828',date,amount:70,method:'Pix'}]});
 await admin.page.reload();await saved(admin);
 await navigationButton(admin.page,'Agenda').click();
 creditCheckout=await openCreditCheckout();
 const useCredit=creditCheckout.getByRole('button',{name:'Usar crédito futuro',exact:true});
 const creditPrice=creditCheckout.getByLabel('Preço de Avaliação QA na conta',{exact:true});
 const creditAmount=creditCheckout.getByLabel('Valor pago por Crédito futuro',{exact:true});
 await creditPrice.fill('75');
 await useCredit.click();
 assert.equal(await creditAmount.inputValue(),'70');
 assert.match(await creditCheckout.getByTestId('checkout-remaining').innerText(),/5,00/);
 await creditCheckout.getByLabel('Receber por Crédito futuro',{exact:true}).uncheck();
 await creditPrice.fill('50');
 await useCredit.click();
 assert.equal(await creditAmount.inputValue(),'50');
 assert.equal(await useCredit.isDisabled(),true);
 await creditCheckout.getByRole('button',{name:'Fechar Conta',exact:true}).click();await creditCheckout.waitFor({state:'hidden'});await saved(admin);
 assert.equal(records.get('patients:'+creditPatient.id).data.futureCredit,20);
 const creditAccount=records.get('appointments:credit-visit').data.closedAccount;
 assert.deepEqual(creditAccount.payments.map(payment=>[payment.method,payment.amount]),[['Crédito Futuro',50]]);
 const creditRevenue=records.get('revenues:receita-entry-'+creditAccount.id).data;
 assert.equal(creditRevenue.total,0);assert.equal(creditRevenue.clientCreditUsedTotal,-50);
 console.log('PASS: future-credit button is disabled with zero balance; with paid credit, checkout consumes only the due amount and saves the remainder.');
 const comboName='Combo preenchimento de glúteo QA', filler='Preenchedor Belarine QA', cannula='Cânula QA';
 for(const [id,name,amount] of [['filler',filler,12],['cannula',cannula,8]]){
  put('procedures',{id,name,price:80,averageCost:25,active:true});
  put('inventory',{id,procedureId:id,quantity:amount,visibleInStock:true});
 }
 await admin.page.reload();await saved(admin);await navigationButton(admin.page,'Cadastro de Produtos').click();
 const productFields=['Categoria','Preço padrão','Custo do produto','Imposto (%)','Custo da clínica'];
 await admin.page.getByRole('button',{name:'Adicionar produto',exact:true}).click();
 const productForm=admin.page.getByRole('dialog',{name:'Adicionar produto',exact:true});
 await productForm.waitFor();
 for(const label of productFields)assert.equal(await productForm.getByText(label).count(),1,`Produto avulso mantém o campo ${label}`);
 await productForm.getByRole('button',{name:'Cancelar',exact:true}).click();
 await admin.page.getByRole('button',{name:'Adicionar combo',exact:true}).click();
 let comboDialog=admin.page.getByRole('dialog',{name:'Adicionar combo',exact:true});
 await comboDialog.waitFor();
 for(const label of productFields)assert.equal(await comboDialog.getByText(label).count(),0,`Novo combo deve ocultar ${label}`);
 for(const label of ['Custo dos componentes','Custo médio calculado','Produtos do combo'])assert.equal(await comboDialog.getByText(label).count(),1,`Novo combo mantém ${label}`);
 await comboDialog.getByLabel('Nome',{exact:true}).fill(comboName);
 await comboDialog.getByLabel('Observações',{exact:true}).fill('Composição de teste');
 assert.equal(await comboDialog.getByRole('button',{name:'Salvar combo',exact:true}).isDisabled(),true);
 for(const name of [filler,cannula]){
  await selectSearchOption(comboDialog,'Selecionar produto do combo',name);
  await comboDialog.getByRole('button',{name:'Incluir produto no combo',exact:true}).click();
 }
 await comboDialog.getByLabel('Quantidade de '+filler+' no combo',{exact:true}).fill('3');
 await comboDialog.getByRole('button',{name:'Salvar combo',exact:true}).click();await comboDialog.waitFor({state:'hidden'});await saved(admin);
 const comboRow=admin.page.getByRole('row').filter({hasText:comboName});
 assert.match(await comboRow.innerText(),/3× Preenchedor Belarine QA/);
 const comboId=[...records.values()].find(row=>row.entity==='procedures'&&row.data.name===comboName).record_id;
 assert.equal(records.get('procedures:'+comboId).data.notes,'Composição de teste');
 assert.equal(records.get('procedures:'+comboId).data.averageCost,100);
 await admin.page.reload();await saved(admin);await navigationButton(admin.page,'Cadastro de Produtos').click();
 await admin.page.getByRole('button',{name:'Combos',exact:true}).click();
 await comboRow.waitFor();
 assert.equal(await admin.page.getByText(cannula,{exact:true}).count(),0,'Combo filter hides standalone product rows');
 put('appointments',{...creditVisit,id:'combo-visit',startsAt:date+'T18:00:00',endsAt:date+'T18:30:00',servicePrice:100});
 await standard.page.reload();await saved(standard);await navigationButton(standard.page,'Agenda').click();
 await standard.page.getByTestId('appointment-combo-visit').click();
 await standard.page.getByRole('menuitem',{name:'Fechar conta',exact:true}).click();
 const comboCheckout=standard.page.getByRole('dialog',{name:'Fechamento de conta',exact:true});
 await comboCheckout.getByRole('button',{name:'Produtos',exact:true}).click();
 await selectSearchOption(comboCheckout,'Adicionar produto ao consumo',comboName);
 await comboCheckout.getByLabel('Quantidade do produto a adicionar',{exact:true}).fill('2');
 await comboCheckout.getByRole('button',{name:'Adicionar produto',exact:true}).click();
 assert.match(await comboCheckout.getByTestId('checkout-products').innerText(),/6× Preenchedor Belarine QA · 2× Cânula QA/);
 await comboCheckout.getByLabel('Receber por Pix',{exact:true}).check();
 await comboCheckout.getByRole('button',{name:'Fechar Conta',exact:true}).click();await comboCheckout.waitFor({state:'hidden'});await saved(standard);
 assert.equal(records.get('inventory:filler').data.quantity,6);
 assert.equal(records.get('inventory:cannula').data.quantity,6);
 assert.equal(records.has('inventory:'+comboId),false);
 put('procedures',{...records.get('procedures:'+comboId).data,price:500,taxPercent:10,clinicCost:30,averageCost:180});
 await admin.page.reload();await saved(admin);await navigationButton(admin.page,'Cadastro de Produtos').click();
 await admin.page.getByRole('button',{name:'Combos',exact:true}).click();
 await comboRow.getByText(/180,00/).waitFor();
 await comboRow.getByTitle('Editar',{exact:true}).click();
 comboDialog=admin.page.getByRole('dialog',{name:'Editar combo',exact:true});
 await comboDialog.waitFor();
 for(const label of productFields)assert.equal(await comboDialog.getByText(label).count(),0,`Combo existente deve ocultar ${label}`);
 assert.equal(await comboDialog.getByText(/180,00/).count(),0);
 await comboDialog.getByLabel('Quantidade de '+filler+' no combo',{exact:true}).fill('4');
 assert.equal(await comboDialog.getByText(/125,00/).count(),2);
 await comboDialog.getByRole('button',{name:'Salvar combo',exact:true}).click();await comboDialog.waitFor({state:'hidden'});await saved(admin);
 assert.equal(records.get('procedures:'+comboId).data.comboItems[0].quantity,4);
 const savedCombo=records.get('procedures:'+comboId).data;
 assert.deepEqual([savedCombo.price,savedCombo.taxPercent,savedCombo.clinicCost,savedCombo.productCost,savedCombo.averageCost],[0,0,0,125,125]);
 await refresh(standard);
 await standard.page.getByTestId('appointment-combo-visit').click();
 await standard.page.getByRole('menuitem',{name:'Ver fechamento',exact:true}).click();
 await standard.page.getByRole('dialog').getByRole('button',{name:'Excluir fechamento',exact:true}).click();await saved(standard);
 assert.equal(records.get('inventory:filler').data.quantity,12);
 assert.equal(records.get('inventory:cannula').data.quantity,8);
 console.log('PASS: create, filter and edit product combos in the catalog, choose a combo in checkout, deduct multiplied physical quantities and reverse the original composition after catalog changes.');
 const dateShift=offset=>new Date(Date.parse(date+'T12:00:00Z')+offset*86400000).toISOString().slice(0,10);
 const yesterday=dateShift(-1);
 put('professionals',{id:'usage-pro',name:'Profissional consumo QA',active:true});
 put('patients',{id:'usage-patient',name:'Paciente consumo QA',phone:'',futureCredit:0});
 put('procedures',{id:'usage-filler',name:'Preenchedor filtro QA',category:'Especificação Belarine QA',price:100,averageCost:20,active:true});
 put('procedures',{id:'usage-cannula',name:'Cânula filtro QA',category:'Cânula descartável QA',price:10,averageCost:5,active:true});
 put('inventory',{id:'usage-filler',procedureId:'usage-filler',quantity:42,visibleInStock:false});
 const usageVisit=(id,day,stockConsumption)=>({id,patientId:'usage-patient',professionalId:'usage-pro',startsAt:day+'T23:59:00',endsAt:day+'T23:59:59',
  status:'Finalizado',eventType:'Novo Agendamento',accountClosed:true,stockConsumption,
  closedAccount:{id:'account-'+id,date:day,appointmentId:id,patientId:'usage-patient',professionalId:'usage-pro',products:[],procedureLines:[],payments:[{amount:100,method:'Pix'}]}});
 put('appointments',usageVisit('usage-today',date,[{procedureId:'usage-filler',quantity:6},{procedureId:'usage-cannula',quantity:2}]));
 put('appointments',usageVisit('usage-yesterday',yesterday,[{procedureId:'usage-filler',quantity:4}]));
 put('appointments',usageVisit('usage-before',dateShift(-2),[{procedureId:'usage-filler',quantity:20}]));
 put('appointments',usageVisit('usage-after',dateShift(1),[{procedureId:'usage-filler',quantity:7}]));
 for(let index=0;index<21;index++)put('appointments',usageVisit('usage-page-'+index,'2020-02-01',[{procedureId:'usage-filler',quantity:1}]));
 put('financial_entries',{id:'usage-duplicate',sourceAccountId:'account-usage-today',date,professionalId:'usage-pro',patientId:'usage-patient',
  products:[{procedureId:'usage-filler',quantity:6,unitCost:20}],payments:[{method:'Pix',amount:100}]});
 await standard.page.reload();await saved(standard);await navigationButton(standard.page,'Estoque').click();
 const usagePanel=standard.page.getByRole('region',{name:'Produtos utilizados por período',exact:true});
 const start=usagePanel.getByLabel('Data inicial',{exact:true}),end=usagePanel.getByLabel('Data final',{exact:true});
 assert.equal(await start.inputValue(),date);assert.equal(await end.inputValue(),date);
 const usageTable=usagePanel.getByRole('table',{name:'Produtos utilizados no período',exact:true});
 const fillerRows=()=>usageTable.getByRole('row').filter({hasText:'Preenchedor filtro QA'});
 const cannulaRows=()=>usageTable.getByRole('row').filter({hasText:'Cânula filtro QA'});
 assert.equal(await fillerRows().count(),1);
 assert.equal(await fillerRows().getByRole('cell',{name:'6',exact:true}).count(),1);
 await fillerRows().getByText('Profissional consumo QA',{exact:true}).waitFor();
 await fillerRows().getByText('Paciente consumo QA',{exact:true}).waitFor();
 await fillerRows().getByText('Especificação Belarine QA',{exact:true}).waitFor();
 assert.equal(await cannulaRows().getByRole('cell',{name:'2',exact:true}).count(),1);
 const beforeFilterRequests=standard.traffic.length;
 await start.fill(yesterday);
 assert.equal(await fillerRows().count(),2);
 const totalFiller=await fillerRows().getByRole('cell').allTextContents();
 assert.ok(totalFiller.includes('4')&&totalFiller.includes('6'));
 await end.fill(yesterday);
 assert.equal(await fillerRows().count(),1);
 assert.equal(await fillerRows().getByRole('cell',{name:'4',exact:true}).count(),1);
 assert.equal(await cannulaRows().count(),0);
 await start.fill(date);
 await usagePanel.getByRole('alert').filter({hasText:'A data final deve ser igual ou posterior'}).waitFor();
 assert.equal(await usageTable.count(),0);
 await end.fill(dateShift(1));await start.fill(dateShift(1));
 assert.equal(await fillerRows().getByRole('cell',{name:'7',exact:true}).count(),1);
 await start.fill('2020-01-01');await end.fill('2020-01-01');
 await usagePanel.getByText('Nenhum produto utilizado no período selecionado.',{exact:true}).waitFor();
 await end.fill('2020-02-01');await start.fill('2020-02-01');
 assert.equal(await usageTable.locator('tbody tr').count(),20);
 const usagePagination=usagePanel.getByRole('navigation',{name:'Paginação dos produtos utilizados',exact:true});
 await usagePagination.getByRole('button',{name:'Próxima',exact:true}).click();
 assert.equal(await usageTable.locator('tbody tr').count(),1);
 await usagePanel.getByRole('button',{name:'Hoje',exact:true}).click();
 assert.equal(await start.inputValue(),date);assert.equal(await end.inputValue(),date);
 assert.equal(await fillerRows().count(),1);
 assert.equal(await usagePagination.count(),0);
 assert.equal(standard.traffic.length,beforeFilterRequests,'Filtering usage dates must not download cloud data again');
 assert.equal(records.get('inventory:usage-filler').data.quantity,42);
 await standard.page.setViewportSize({width:390,height:844});
 await standard.page.waitForFunction(()=>document.documentElement.scrollWidth<=innerWidth+1,null,{timeout:5000});
 assert.equal(await standard.page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),true);
 await standard.page.setViewportSize({width:1440,height:1000});
 console.log('PASS: stock usage defaults to today, shows product specifications/professional/patient/physical quantities, filters inclusive dates with validation and empty state, resets to today and uses loaded data without changing stock.');
 // Today navigation regression.
 for(const session of [admin,standard]){
  await navigationButton(session.page,'Agenda').click();
  const calendar=session.page.locator('[aria-label="Calendário da agenda"]');
  await session.page.getByTitle('Mês anterior',{exact:true}).click();
  assert.notEqual(await calendar.getAttribute('data-selected-date'),date);
  const todayButton=session.page.getByRole('button',{name:'Hoje',exact:true});
  await todayButton.click();
  assert.equal(await calendar.getAttribute('data-selected-date'),date);
  await session.page.getByTitle('Próximo mês',{exact:true}).click();
  await todayButton.focus();await todayButton.press('Enter');
  assert.equal(await calendar.getAttribute('data-selected-date'),date);
  assert.equal(await todayButton.evaluate(element=>getComputedStyle(element).backgroundColor),'rgb(184, 134, 43)');
  await session.page.setViewportSize({width:390,height:844});
  await session.page.getByTitle('Dia anterior',{exact:true}).click();
  await todayButton.click();
  assert.equal(await calendar.getAttribute('data-selected-date'),date);
  await session.page.waitForFunction(()=>document.documentElement.scrollWidth<=innerWidth+1,null,{timeout:5000});
  await session.page.setViewportSize({width:1440,height:1000});
 }
 console.log('PASS: Agenda Hoje button returns from past/future months to the clinic current date by click/keyboard, uses burned gold and works for admin/standard on desktop and mobile.');
 assert.deepEqual(errors,[]);
 console.log('PASS: admin/standard save past appointments through real gateway, reuse cancelled time, share both ways without reload and persist after reload; cancellation history and simultaneous reactivation preserved; remote conflict while menu is open produces an explicit error and no orphan patient.');
 console.log('PASS: administrator saving and reload, unlimited simultaneous professionals in browser and server for both roles, lost acknowledgement retries without duplicate patients/bookings. Isolated mock cloud only.');
}catch(error){console.error(error.message);throw error;}finally{
 mock.closeAllConnections();
 if(browser)await browser.close();
 if(process.platform==='win32')spawnSync('taskkill',['/pid',String(server.pid),'/T','/F'],{windowsHide:true,stdio:'ignore'});else server.kill();
 server.kill();server.stdout.destroy();server.stderr.destroy();server.unref();
 await new Promise(resolve=>mock.close(resolve));
}
