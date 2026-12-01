import type {FixedCost} from "./types";
import {matchesSearch} from "./search";

export const costFilterFields = [
 {key:"costType",label:"Tipo de custo",all:"Todos os tipos",empty:"Sem tipo"},
 {key:"category",label:"Categoria",all:"Todas as categorias",empty:"Sem categoria"},
 {key:"professionalName",label:"Profissional",all:"Todas as profissionais",empty:"Sem profissional"},
 {key:"supplier",label:"Fornecedor",all:"Todos os fornecedores",empty:"Sem fornecedor"},
 {key:"status",label:"Status",all:"Todos os status",empty:"Sem status"},
 {key:"paymentMethod",label:"Forma de pagamento",all:"Todas as formas",empty:"Sem forma de pagamento"}
] as const;
export type CostFilterField = typeof costFilterFields[number]["key"];
export type CostFilters = Record<CostFilterField,string> & {query:string};
export const emptyCostFilters:CostFilters={query:"",costType:"",category:"",professionalName:"",supplier:"",status:"",paymentMethod:""};

export function costFilterValue(cost:FixedCost,field:CostFilterField) {
 const value=(cost[field]??"").trim();
 if(value||!cost.professionalReceiptId)return value;
 if(field==="costType")return "Pagamento Profissional";
 if(field==="professionalName")return cost.name.match(/^Pagamento profissional\s*-\s*(.+)$/i)?.[1].trim()??"";
 return value;
}
// JSON values keep the all-items option distinct from costs without a value.
export function costFilterOptions(costs:readonly FixedCost[],field:CostFilterField) {
 return [...new Set(costs.map(cost=>costFilterValue(cost,field)))].sort((a,b)=>field==="costType"&&a!==b&&(a==="Outros"||b==="Outros")?(a==="Outros"?1:-1):a.localeCompare(b,"pt-BR")).map(label=>({value:JSON.stringify(label),label}));
}
export function filterCosts(costs:readonly FixedCost[],filters:CostFilters,start:string,end:string) {
 return costs.filter(cost=>Boolean(cost.dueDate)&&(!start||cost.dueDate>=start)&&(!end||cost.dueDate<=end)&&
  costFilterFields.every(({key})=>!filters[key]||JSON.stringify(costFilterValue(cost,key))===filters[key])&&
  matchesSearch([cost.name,cost.notes,...costFilterFields.map(({key})=>costFilterValue(cost,key))].filter(Boolean).join(" "),filters.query));
}
