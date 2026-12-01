import type {FixedCost,Professional} from "./types";

export const costRegistrationTypes = [
 "Alimentação", "Compra de produtos", "Imposto", "Marketing", "Manutenção",
 "Tráfego", "Taxa de maquininha", "Energia", "Contador", "Vale / adiantamento",
 "Pagamento profissional", "Compras do dia a dia", "Brindes", "Outros"
] as const;

export function costProfessionalNames(professionals:readonly Pick<Professional,"id"|"name">[]) {
 return [...new Set(["Neriane Paola",...professionals.map(professional=>professional.id==="ana"?"Ana Vivian":professional.name.trim()).filter(Boolean)])].sort((a,b)=>a.localeCompare(b,"pt-BR"));
}

function normalized(value:string) {
 // Some historical imports contain UTF-8 text decoded as Latin-1 twice.
 for(let attempt=0;attempt<2&&/[ÃÂ]/.test(value);attempt++) {
  const bytes=Uint8Array.from([...value].map(char=>char.charCodeAt(0)));
  const decoded=new TextDecoder().decode(bytes);
  if(decoded.includes("�"))break;
  value=decoded;
 }
 return value.normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLocaleLowerCase("pt-BR").replace(/[^a-z0-9]+/g," ").trim();
}
export function classifiedCostType(cost:Pick<FixedCost,"id"|"name"|"notes"|"costType"|"supplier"|"professionalReceiptId">):typeof costRegistrationTypes[number] {
 const type=normalized(cost.costType??""),name=normalized(cost.name),text=normalized(`${cost.name} ${cost.notes??""}`);
 if(cost.id.startsWith("taxa-maquininha-")||/maquinin|maquina.*cartao|taxa.*maquina/.test(type+" "+text))return "Taxa de maquininha";
 if(/\b(contador|contabil|contabilidade)\b/.test(text))return "Contador";
 if(/\b(energia|luz)\b/.test(name))return "Energia";
 if(/\b(adiantamento|vale|passagem|transporte|uber)\b/.test(type+" "+text))return "Vale / adiantamento";
 if(/\b(trafego|impulsionamento)\b|\b(meta|facebook|google) ads\b/.test(text))return "Tráfego";
 if(/\b(imposto|inss|fgts|receita federal|simples nacional)\b/.test(text)||/^(pagamento )?das\b/.test(name))return "Imposto";
 if(/\b(manutencao|conserto|reparo|reforma|pedreiro|pedreito|mao de obra)\b|limpeza.*ar condicionado/.test(text))return "Manutenção";
 if(/\b(marketing|markenting|mkt|social media|videomaker|filmagem|fotos?|fotografo|fotografia)\b/.test(text))return "Marketing";
 if(/\b(mimo|mimos|brinde|brindes|presente|presentes)\b/.test(type+" "+name)||/compra bonificacao|ovo da pascoa/.test(name))return "Brindes";
 if(!/\b(curso|mentoria|aluguel|locacao)\b/.test(name)&&/\b(anestesico|dexametasona|tormiv|lidocaina|seringa|seringas|preenchedor|preenchedores)\b|agua termal/.test(name))return "Compra de produtos";
 if(/\b(aluguel|locacao|internet|recarga claro|lavieen|advogado|seguro|seguranca|curso|mentoria|decoracao|natal|mimo|mimos|bonificacao|pascoa|zapsign|zapsing|htmed)\b|lixo infectante/.test(name)||/locadora/.test(normalized(cost.supplier??"")))return "Outros";
 if(/\b(alimentacao|almoco|almco|lanche|lanches|bolo|bolinho|biscoito|biscoitinhos|barrinha|salgado|salgadinhos|suco|cafe|leite|pao|paes|brownie|browne)\b/.test(text))return "Alimentação";
 if(cost.professionalReceiptId||/pagamento profissional|pagamento (mika|mikaelly|ana|tamna|samia|beatriz|mariana|lucas|paola|neriane)\b/.test(text))return "Pagamento profissional";
 if(/papel higienico|guardanapo|saco de lixo|material de limpeza|materiais de limpeza|compra na kalunga|kit lavabo|compra no mateus|^mateus$/.test(name)||type==="compras do dia a dia")return "Compras do dia a dia";
 if(/\b(preenchedor|preenchedores|seringa|seringas|agulha|agulhas|canula|canulas|descartaveis|insumos|bellarine|belarine|botox|rennova|sculptra|pdrn|algodao|farmacia|dexametasona|tormiv|manipulado|bcaa|cartucho|microagulhamento|lidocaina|anestesico|kalunga|papelaria)\b|compra de produtos?|gluteo max|mix hospitalar|papel higienico|guardanapo|saco de lixo/.test(text))return "Compra de produtos";
 const aliases:Record<string,typeof costRegistrationTypes[number]>={alimentacao:"Alimentação",almoco:"Alimentação",biscoito:"Alimentação","biscoito ou barrinha":"Alimentação","compra de produto":"Compra de produtos","compra de produtos":"Compra de produtos",seringa:"Compra de produtos",seringas:"Compra de produtos",preenchedores:"Compra de produtos",descartaveis:"Compra de produtos",imposto:"Imposto","imposto das simples nacional":"Imposto",marketing:"Marketing",manutencao:"Manutenção",trafego:"Tráfego","taxa maquininha":"Taxa de maquininha","taxa de maquininha":"Taxa de maquininha",energia:"Energia",luz:"Energia",contador:"Contador","vale adiantamento":"Vale / adiantamento","passagem vale":"Vale / adiantamento","passagem vale transporte":"Vale / adiantamento","pagamento profissional":"Pagamento profissional"};
 return aliases[type]??"Outros";
}
export function costTypeChanges(costs:readonly FixedCost[]) {
 return costs.flatMap(before=>{const costType=classifiedCostType(before);return costType===before.costType?[]:[{before,after:{...before,costType}}];});
}
