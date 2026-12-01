import fs from 'node:fs';
import {pathToFileURL} from 'node:url';
import {isDeepStrictEqual} from 'node:util';
import ts from 'typescript';

const code=ts.transpileModule(fs.readFileSync(new URL('../lib/costRegistration.ts',import.meta.url),'utf8'),{compilerOptions:{target:ts.ScriptTarget.ES2022,module:ts.ModuleKind.ES2022}}).outputText;
export const {classifiedCostType,costTypeChanges,costRegistrationTypes}=await import('data:text/javascript;base64,'+Buffer.from(code).toString('base64'));

export async function applyCostTypeChanges(plan,{read,write,backup}) {
 const withoutType=cost=>Object.fromEntries(Object.entries(cost).filter(([key])=>key!=='costType'));
 if(plan.some(({before,after})=>!costRegistrationTypes.includes(after.costType)||!isDeepStrictEqual(withoutType(after),withoutType(before))))throw Error('O plano só pode alterar o tipo do custo.');
 const current=await read(),byId=new Map(current.map(cost=>[cost.id,cost]));
 if(plan.some(({before})=>!isDeepStrictEqual(byId.get(before.id),before)))throw Error('Os custos mudaram desde a revisão. Nenhuma alteração foi enviada.');
 if(!plan.length)return {changed:0};
 await backup(current);
 for(let start=0;start<plan.length;start+=500)await write(plan.slice(start,start+500).map(({after})=>({entity:'fixed_costs',record_id:after.id,data:after})));
 const saved=new Map((await read()).map(cost=>[cost.id,cost]));
 if(plan.some(({after})=>!isDeepStrictEqual(saved.get(after.id),after)))throw Error('A classificação não foi confirmada integralmente; consulte a cópia de segurança antes de repetir.');
 return {changed:plan.length};
}

if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
 try {
  const login=process.env.AVVI_COSTS_LOGIN,password=process.env.AVVI_COSTS_PASSWORD;
  if(!login||!password)throw Error('Configure o acesso aos custos no ambiente.');
  const origin='https://avvi-clinica.vercel.app';
  const auth=await fetch(origin+'/api/access',{method:'POST',headers:{origin,'Content-Type':'application/json'},body:JSON.stringify({login,password}),signal:AbortSignal.timeout(30000)});
  if(!auth.ok)throw Error('Acesso aos custos retornou HTTP '+auth.status);
  const cookie=auth.headers.get('set-cookie')?.split(';')[0];if(!cookie)throw Error('Sessão indisponível.');
  async function call(body){const response=await fetch(origin+'/api/access/data'+(body?'':'?entity=fixed_costs'),{method:body?'POST':'GET',headers:{cookie,origin,'Content-Type':'application/json'},...(body?{body:JSON.stringify(body)}:{}),signal:AbortSignal.timeout(30000)});if(!response.ok)throw Error('Custos HTTP '+response.status);const result=await response.json();if(!body&&!Array.isArray(result.records))throw Error('Resposta de custos inválida.');return body?result:result.records;}
  const costs=await call(),plan=costTypeChanges(costs),stamp=new Date().toISOString().replace(/[:.]/g,'-'),directory='.avvi-local/backups';
  fs.mkdirSync(directory,{recursive:true});const report=directory+'/cost-types-plan-'+stamp+'.json';
  fs.writeFileSync(report,JSON.stringify({at:new Date().toISOString(),plan}),{flag:'wx',mode:0o600});
  const counts={};for(const cost of costs){const type=classifiedCostType(cost);counts[type]=(counts[type]??0)+1;}
  let applied={changed:0};if(process.argv.includes('--apply'))applied=await applyCostTypeChanges(plan,{read:call,write:upserts=>call({upserts,removed:[]}),backup:records=>fs.writeFileSync(directory+'/cost-types-before-'+stamp+'.json',JSON.stringify({at:new Date().toISOString(),records}),{flag:'wx',mode:0o600})});
  console.log(JSON.stringify({reviewed:costs.length,planned:plan.length,...applied,applied:process.argv.includes('--apply'),counts,report}));
 }catch(error){console.error(error.message);process.exitCode=1;}
}
