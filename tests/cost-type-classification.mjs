import assert from 'node:assert/strict';
import {classifiedCostType,costTypeChanges,costRegistrationTypes,applyCostTypeChanges} from '../scripts/reclassify-cost-types.mjs';
const cost=(name,costType='',notes='',extra={})=>({id:'cost-'+name,name,costType,notes,category:'Custos variáveis',value:123.45,dueDate:'2026-11-29',status:'Pago',paymentMethod:'Pix',replicateMonths:0,creditInstallments:1,...extra});
const examples=[
 [cost('Bolinho','Administrador'),'Alimentação'],[cost('BOLO E SALGADOS','AlimentaÃ§Ã£o'),'Alimentação'],
 [cost('Produto QA','DescartÃ¡veis'),'Compra de produtos'],[cost('Seringa de Cristal','Seringa'),'Compra de produtos'],[cost('ANESTESICO LAVIEEN','ManutenÃ§Ã£o'),'Compra de produtos'],
 [cost('Investidos em tráfego pago','Marketing'),'Tráfego'],[cost('Campanha','Marketing','Campanhas Meta Ads.'),'Tráfego'],[cost('EQUIPE MKT','ManutenÃ§Ã£o'),'Marketing'],[cost('Foto profissional Ana','Marketing'),'Marketing'],
 [cost('Limpeza Ar condicionado','150,00'),'Manutenção'],[cost('Pedreiro','Pagamento Profissional'),'Manutenção'],[cost('Manutenção Ultraformer','ManutenÃ§Ã£o'),'Manutenção'],
 [cost('Pagamento Contador','Pagamento Profissional'),'Contador'],[cost('Eduardo','Contador'),'Contador'],[cost('LUZ','Luz'),'Energia'],
 [cost('Passagem Paola','Pagamento Profissional'),'Vale / adiantamento'],[cost('Pagamento profissional','Pagamento mais adiantamento 1/2 decimo terceiro'),'Vale / adiantamento'],
 [cost('Pagamento profissional - Ana','','',{professionalReceiptId:'receipt'}),'Pagamento profissional'],[cost('Pagamento Mikaelly'),'Pagamento profissional'],
 [cost('FGTS','Imposto'),'Imposto'],[cost('Receita Federal'),'Imposto'],[cost('DAS Simples Nacional'),'Imposto'],
 [cost('Maquina de Cartão','Taxas'),'Taxa de maquininha'],[cost('Taxa depósito','','',{id:'taxa-maquininha-test'}),'Taxa de maquininha'],
 [cost('Compra de Produto','Compra de Produto','Importado das despesas do sistema anterior. Categoria original: Despesas Variáveis.'),'Compra de produtos'],
 [cost('Compra no Mateus','Limpeza'),'Compras do dia a dia'],[cost('PAPEL HIGIENICO + GUARDANAPO','Limpeza'),'Compras do dia a dia'],[cost('Seringas do dia a dia','Compra de Produto'),'Compra de produtos'],
 [cost('Mimo Samia','Mimo'),'Brindes'],[cost('Gloss Labial','Mimos clinica'),'Brindes'],[cost('Ovo da páscoa colaboradoras','BonificaÃ§Ã£o'),'Brindes'],[cost('Decoração Natal','Decoração'),'Outros'],
 [cost('ALUGUEL SALA','Outros'),'Aluguel'],[cost('Locação Ultraformer','Outros'),'Aluguel'],[cost('Ultraformer 21/02','Outros','',{supplier:'Empresa locadora QA'}),'Aluguel'],[cost('Manutenção Ultraformer','Manutenção','',{supplier:'Locadora QA'}),'Manutenção'],
 [cost('Empresa de lixo infectante','Empresa'),'Outros'],[cost('Lavieen','Aluguel'),'Aluguel'],[cost('INTERNET','Internet'),'Outros'],[cost('Seguro Profissional - RC','SeguranÃ§a'),'Outros'],[cost('Nome sem classificação','150,00'),'Outros']
];
for(const [record,type]of examples){assert.equal(classifiedCostType(record),type,record.name);assert.ok(costRegistrationTypes.includes(type));}
const records=examples.map(([record],index)=>({...record,id:'c-'+index}));
const missingType=cost('Bolinho sem campo tipo');delete missingType.costType;records.push(missingType);
const before=structuredClone(records),plan=costTypeChanges(records),withoutType=record=>Object.fromEntries(Object.entries(record).filter(([key])=>key!=='costType'));
assert.deepEqual(records,before);for(const {before,after}of plan){assert.deepEqual(withoutType(after),withoutType(before),'Only the type may change, including absent historical fields');}
assert.equal(costTypeChanges(records.map(record=>({...record,costType:classifiedCostType(record)}))).length,0,'Repeating the classification is idempotent');
let current=structuredClone(records),backups=0,writes=0;
const read=async()=>structuredClone(current),write=async rows=>{writes++;for(const row of rows){assert.equal(row.entity,'fixed_costs');current=current.map(record=>record.id===row.record_id?structuredClone(row.data):record);}},backup=async rows=>{backups++;assert.deepEqual(rows,records);};
assert.deepEqual(await applyCostTypeChanges(plan,{read,write,backup}),{changed:plan.length});assert.equal(backups,1);assert.equal(writes,1);assert.equal(current.reduce((sum,c)=>sum+c.value,0),records.reduce((sum,c)=>sum+c.value,0));
current=structuredClone(records);current[0].value=999;await assert.rejects(()=>applyCostTypeChanges(plan,{read,write:()=>assert.fail(),backup:()=>assert.fail()}),/mudaram/);
await assert.rejects(()=>applyCostTypeChanges([{before:records[0],after:{...records[0],costType:'Outros',value:999}}],{read:()=>assert.fail(),write:()=>assert.fail(),backup:()=>assert.fail()}),/só pode alterar/);
current=structuredClone(records);await assert.rejects(()=>applyCostTypeChanges(plan,{read,write:async()=>{},backup:async()=>{}}),/confirmada/);
assert.deepEqual(await applyCostTypeChanges([],{read,write:()=>assert.fail(),backup:()=>assert.fail()}),{changed:0});
console.log('PASS: historical cost classification by description/type, mojibake accents, traffic vs marketing, supplies vs rental, staff vs advances, import metadata not mistaken for tax, Outros fallback; only type changes, idempotence, backup, stale-plan denial and readback confirmation. Fictional data only.');
