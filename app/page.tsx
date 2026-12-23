"use client";
import { canMoveStock } from "@/lib/access";

import { Fragment } from "react";
import type { Dispatch, ElementType, ReactNode, SetStateAction } from "react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Image from "next/image";
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis
} from "recharts";
import { addMinutes, addDays, endOfMonth, format, getDate, parseISO } from "date-fns";
import { ptBR } from "date-fns/locale";
import {
  Activity,
  BarChart3,
  Building2,
  CalendarDays,
  CalendarSearch,
  Calculator,
  CheckCircle2,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  CircleDollarSign,
  ClipboardList,
  Download,
  Eye,
  EyeOff,
  FileText,
  Goal,
  LayoutDashboard,
  LogOut,
  Plus,
  HandCoins,
  ReceiptText,
  Save,
  Settings,
  Stethoscope,
  Pencil,
  Trash2,
  UserPlus,
  UserRound,
  Users,
  WalletCards,
  MessageCircle,
  X
} from "lucide-react";
import jsPDF from "jspdf";
import { appointments as seedAppointments, financialEntries as seedFinancialEntries, fixedCosts as seedFixedCosts, patients as seedPatients, procedures as seedProcedures, professionals as seedProfessionals, receipts as seedReceipts } from "@/lib/seed";
import { catalogProcedures } from "@/lib/catalogProcedures";
import { FollowUpView, FollowUpNavigation } from "@/app/components/FollowUpView";
import { ProfessionalShifts } from "@/app/components/ProfessionalShifts";
import { appointmentAvailabilityError, isAbsence, newAbsences, slotTime } from "@/lib/agendaAvailability";
import type { AgendaSlot } from "@/lib/agendaAvailability";
import { AgendaView } from "@/app/components/AgendaView";
import { AppointmentConsultationView } from "@/app/components/AppointmentConsultationView";
import { PatientPhotos } from "@/app/components/PatientPhotos";
import { AnamneseView } from "@/app/components/AnamneseView";
import { PatientHistory } from "@/app/components/PatientHistory";
import { PatientRegistrationEditor } from "@/app/components/PatientRegistrationEditor";
import { PatientPackagesView } from "@/app/components/PatientPackagesView";
import { ClinicalDialog } from "@/app/components/ClinicalDialog";
import { PackagesView } from "@/app/components/PackagesView";
import type { ServicePackage } from "@/lib/servicePackages";
import { packageSessionError, isPackageSessionTreatment } from "@/lib/packageSessions";
import { SearchSelect } from "@/app/components/SearchSelect";
import { matchesSearch } from "@/lib/search";
import { costFilterFields, costFilterOptions, costFilterValue, emptyCostFilters, filterCosts } from "@/lib/costFilters";
import { classifiedCostType, costProfessionalNames, costProfessionalValue, costRegistrationTypes } from "@/lib/costRegistration";
import { costInstallmentValues, createCostRecords } from "@/lib/costInstallments";
import { birthdayInPeriod } from "@/lib/patientBirthdays";
import { History } from "lucide-react";
import { UltraformerView } from "@/app/components/UltraformerView";
import { InventorySection } from "@/app/components/GiftInventoryView";
import { applyCheckoutUltraformer } from "@/lib/ultraformer";
import { applyCheckoutGifts } from "@/lib/gifts";
import { AccountSummary } from "@/app/components/AccountSummary";
import { AccountCheckout } from "@/app/components/AccountCheckout";
import type { CheckoutDraft, CheckoutResult } from "@/app/components/AccountCheckout";
import { checkoutAllowsNoProducts, distributeCheckoutDiscount, restoreCheckoutItems } from "@/lib/checkout";
import { originalAppointmentNotes } from "@/lib/appointmentNotes";
import { checkoutCommission, moneyRound } from "@/lib/checkout";
import { InvoiceView } from "@/app/components/InvoiceView";
import { ThemeToggle } from "@/app/components/ThemeToggle";
import { procedureEntryFromAccount } from "@/lib/accountProcedures";
import { changeProcedureLineCostTotal, changeProcedureLineQuantity, overrideProcedureLineTotal, procedureLineCostTotal, procedureLineTotal } from "@/lib/procedureEntryPricing";
import { applyCheckoutInventory, applyStockMovement, appointmentStockConsumption, checkoutStockProducts, stockConsumptionFor, validComboItems } from "@/lib/inventory";
import { importedServices } from "@/lib/importedServices";
import { appointmentServices, totalServiceMinutes } from "@/lib/appointmentServices";
import type { AppointmentService } from "@/lib/types";
import { serviceKey } from "@/lib/services";
import { importedClients } from "@/lib/importedClients";
import { importedRevenues } from "@/lib/importedRevenues";
import { importedCosts } from "@/lib/importedCosts";
import { applyProcedureCostOverrides } from "@/lib/procedureCosts";
import { calculateEntry, calculateEntryBreakdown, currency, excludeZeroAccounts, monthKey, percent, summarizeMonth } from "@/lib/calculations";
import { isSupabaseConfigured, supabase } from "@/lib/supabase";
import { appDataTableMissing, selectInitialEntityStates, selectCloudState, syncEntityDiffs, setDatabaseAccess, saveStockMovement } from "@/lib/database";
import type { Appointment, AppointmentStatus, DiscountSplit, FinancialEntry, FixedCost, FixedCostStatus, Patient, PaymentItem, PaymentMethod, Procedure, ProcedureLine, Professional, ProfessionalPaymentReceipt, Receipt, RevenueEntry, Service, InventoryItem, ProductUsage, ClosedAccount, FollowUpRule, FollowUpContact, FollowUpLog, GiftStockItem, UltraformerTip, AnamneseRecord, ProfessionalStrategy, ViewMode } from "@/lib/types";
import type { MonthlyGoals as StoredMonthlyGoals } from "@/lib/database";
import { hasSnapshotChanges, snapshotChanges, snapshotEntities } from "@/lib/persistence";
import { recoverSharedSnapshot } from "@/lib/sharedSnapshot";
import { notifySharedSave, requestSharedRefresh, watchSharedUpdates } from "@/lib/sharedUpdates";
import { saveableAgendaSnapshot, omitPendingAppointments } from "@/lib/agendaSync";
import type { AgendaSyncConflict } from "@/lib/agendaSync";
import type { DataSnapshot, LocalSnapshot } from "@/lib/persistence";
import { readBrowserSnapshot, writeBrowserSnapshot } from "@/lib/browserPersistence";
import { tabLabel, canManageProfessional, canAccessTab, canReadEntity, canWriteEntity, hasFinancialAccess, userSnapshotKey, isMetaReviewer } from "@/lib/access";
import { permittedSnapshot } from "@/lib/accessSnapshot";
import { AccountsView } from "@/app/components/AccountsView";
import { MyAccountView } from "@/app/components/MyAccountView";
import { PostProcedureView } from "@/app/components/PostProcedureView";
import { ServicePostProcedureEditor } from "@/app/components/ServicePostProcedureEditor";
import { servicePostProcedurePlan, validPostProcedurePhone, validPostProcedurePlan } from "@/lib/postProcedure";
import type { PostProcedureContact, PostProcedureMessage } from "@/lib/types";
import { SimulationView } from "@/app/components/SimulationView";
import { calculateCardFee, calculateDebitFee } from "@/lib/paymentFees";
import { patientCreditFee, patientCreditFeeCost, validPatientCreditDeposit } from "@/lib/patientCredit";
import type { PatientCreditDeposit, StockMovementRequest } from "@/lib/types";
import { StrategiesView } from "@/app/components/StrategiesView";
import { MovementsView } from "@/app/components/MovementsView";
import { ReportsView } from "@/app/components/ReportsView";
import { dashboardPeriod } from "@/lib/dashboard";
import { ProfessionalReportView } from "@/app/components/ProfessionalReportView";
import { createPatientReceiptPdf, receiptServiceNames, receiptPayments, receiptPaymentTotal } from "@/lib/patientReceiptPdf";
import type { AppRole, AppUser } from "@/lib/access";

type Tab = "Pós-procedimento" | "Simulação" | "Estratégias" | "Anamnese" | "Nota Fiscal" | "Ultraformer MPT" | "Contas" | "Relatórios" | "Agenda" | "Consulta de Agendamentos" | "Estoque" | "Follow Up" | "Dashboard" | "Receitas" | "Lançamento de Procedimentos" | "Pagamento Profissional" | "Relatório Profissional" | "Recibos de Pagamento" | "Cadastro de Procedimentos" | "Cadastro de Serviços" | "Cadastro de Profissionais" | "Cadastro de Pacientes" | "Metas" | "Custos";
type MonthlyGoals = StoredMonthlyGoals;
const sidebarGroups: { label: string; icon: ElementType; tabs: Tab[] }[] = [
  { label: "Operação", icon: CalendarDays, tabs: ["Agenda", "Consulta de Agendamentos", "Pós-procedimento", "Follow Up", "Anamnese", "Simulação"] },
  { label: "Meu estabelecimento", icon: Building2, tabs: ["Estoque", "Ultraformer MPT"] },
  { label: "Profissional", icon: Users, tabs: ["Relatórios", "Relatório Profissional", "Estratégias"] },
  { label: "Financeiro", icon: CircleDollarSign, tabs: ["Dashboard", "Receitas", "Lançamento de Procedimentos", "Pagamento Profissional", "Recibos de Pagamento", "Nota Fiscal", "Custos"] },
  { label: "Cadastros", icon: ClipboardList, tabs: ["Cadastro de Procedimentos", "Cadastro de Serviços", "Cadastro de Profissionais", "Cadastro de Pacientes", "Metas", "Contas"] }
];
const savedLoginKey = "avvi.saved.login.v1";

const tabs: { id: Tab; icon: ElementType }[] = [
  { id: "Agenda", icon: CalendarDays },
  { id: "Consulta de Agendamentos", icon: CalendarSearch },
  { id: "Pós-procedimento", icon: MessageCircle },
  { id: "Simulação", icon: Calculator },
  { id: "Estoque", icon: WalletCards },
  { id: "Follow Up", icon: MessageCircle },
  { id: "Estratégias", icon: Goal },
  { id: "Anamnese", icon: FileText },
  { id: "Ultraformer MPT", icon: Activity },
  { id: "Relatórios", icon: BarChart3 },
  { id: "Dashboard", icon: LayoutDashboard },
  { id: "Receitas", icon: CircleDollarSign },
  { id: "Lançamento de Procedimentos", icon: WalletCards },
  { id: "Pagamento Profissional", icon: HandCoins },
  { id: "Relatório Profissional", icon: BarChart3 },
  { id: "Recibos de Pagamento", icon: ReceiptText },
  { id: "Nota Fiscal", icon: FileText },
  { id: "Cadastro de Procedimentos", icon: Stethoscope },
  { id: "Cadastro de Serviços", icon: CircleDollarSign },
  { id: "Cadastro de Profissionais", icon: UserPlus },
  { id: "Cadastro de Pacientes", icon: Users },
  { id: "Metas", icon: Goal },
  { id: "Contas", icon: Users },
  { id: "Custos", icon: Settings },
];

const statuses: AppointmentStatus[] = ["Agendado", "Aguardando confirmação", "Confirmado", "Compareceu", "Faltou", "Cancelado", "Reagendado", "Finalizado"];
const paymentMethods: PaymentMethod[] = ["Pix", "Débito", "Crédito", "Dinheiro"];
const discountSplits: DiscountSplit[] = ["Empresa assume", "Profissional assume", "Empresa e profissional dividem"];
const eventOptions = ["Novo Agendamento", "Registrar Ausência", "Registrar Liberação de Horário", "Venda de Produto", "Pré-venda de Produto", "Venda e Consumo de Pacote", "Registro de Crédito de Cliente"];
const cardBrands: NonNullable<PaymentItem["cardBrand"]>[] = ["Mastercard", "Visa", "Elo"];
const paymentTerms = Array.from({ length: 12 }, (_, index) => index + 1);

const blankPayment: PaymentItem = { id: "pay-new", method: "Pix", amount: 0, fee: 0, discount: 0, installments: 1 };
const procedurePaymentMethods: PaymentMethod[] = [...paymentMethods, "Crédito Futuro" as PaymentMethod];
function id(prefix: string) {
  return `${prefix}-${Date.now()}-${Math.random().toString(16).slice(2)}`;
}

function savePatientRecord(form: Patient, patients: Patient[]) {
  const saved = {
    ...form,
    id: form.id || id("patient"),
    name: form.name.trim() || "Paciente sem nome",
    futureCredit: Number(form.futureCredit) || 0,
    loyaltyPoints: Number(form.loyaltyPoints) || 0,
    registrationDate: form.registrationDate || todayKey()
  };
  return patients.some(patient => patient.id === saved.id) ? patients.map(patient => patient.id === saved.id ? saved : patient) : [saved, ...patients];
}

function todayKey() {
  return format(new Date(), "yyyy-MM-dd");
}

function isDateInPeriod(date: string, start: string, end: string) {
  if (!date) return false;
  return (!start || date >= start) && (!end || date <= end);
}

function monthPeriod(month: string) {
  if (!/^\d{4}-\d{2}$/.test(month)) {
    return { start: "", end: "" };
  }
  const start = `${month}-01`;
  return { start, end: format(endOfMonth(parseISO(start)), "yyyy-MM-dd") };
}

function summarizePeriod(revenues: RevenueEntry[], costs: FixedCost[], start: string, end: string) {
  const periodRevenues = revenues.filter((revenue) => isDateInPeriod(revenue.paymentDate, start, end));
  const periodCosts = costs.filter((cost) => isDateInPeriod(cost.dueDate, start, end) && cost.status !== "Pendente");
  const revenue = periodRevenues.reduce((sum, item) => sum + item.total, 0);
  const discounts = periodRevenues.reduce((sum, item) => sum + Math.abs(item.discount || 0), 0);
  const expenses = periodCosts.reduce((sum, item) => sum + item.value, 0);
  return { revenue, fees: 0, discounts, products: 0, professionals: 0, company: revenue, expenses, result: revenue - expenses };
}

function PeriodFilter({ start, end, month, onStartChange, onEndChange, onMonthChange }: { start: string; end: string; month: string; onStartChange: (value: string) => void; onEndChange: (value: string) => void; onMonthChange: (value: string) => void }) {
  return (
    <div className="grid gap-3 md:grid-cols-3">
      <FormField label="Início">
        <input className="input" type="date" value={start} onChange={(event) => onStartChange(event.target.value)} />
      </FormField>
      <FormField label="Fim">
        <input className="input" type="date" value={end} onChange={(event) => onEndChange(event.target.value)} />
      </FormField>
      <FormField label="Escolher mês">
        <input className="input" type="month" value={month} onChange={(event) => onMonthChange(event.target.value)} />
      </FormField>
    </div>
  );
}

function futureCreditUsed(entry?: Pick<FinancialEntry, "payments">) {
  return entry?.payments.reduce((sum, payment) => payment.method === "Crédito Futuro" ? sum + Number(payment.amount) : sum, 0) ?? 0;
}

function productCostOnly(entry: Pick<FinancialEntry, "quantity" | "productCost" | "procedureLines" | "products">) {
  const lines = entry.procedureLines?.length ? entry.procedureLines : [{
    quantity: entry.quantity,
    productCost: entry.productCost
  }];
  return lines.reduce((sum, line) => sum + Number(line.productCost) * Number(line.quantity), 0) + (entry.products ?? []).reduce((sum, product) => sum + product.unitCost * product.quantity, 0);
}

function servicesTotal(entry: Pick<FinancialEntry, "quantity" | "servicePrice" | "procedureLines">) {
  const lines = entry.procedureLines?.length ? entry.procedureLines : [{
    quantity: entry.quantity,
    servicePrice: entry.servicePrice
  }];
  return lines.reduce((sum, line) => sum + Number(line.servicePrice) * Number(line.quantity), 0);
}

function professionalPercentForEntry(entry: Pick<FinancialEntry, "procedureLines" | "servicePrice" | "quantity" | "professionalPercent">) {
  const lines = entry.procedureLines?.length ? entry.procedureLines : [{
    servicePrice: entry.servicePrice,
    quantity: entry.quantity,
    professionalPercent: entry.professionalPercent
  }];
  const gross = lines.reduce((sum, line) => sum + Number(line.servicePrice) * Number(line.quantity), 0);
  if (!gross) return entry.professionalPercent || 0;
  return lines.reduce((sum, line) => sum + Number(line.servicePrice) * Number(line.quantity) * Number(line.professionalPercent), 0) / gross;
}

function professionalReceiptProcedureRows(entry: FinancialEntry, procedureNameForLine: (line: ProcedureLine) => string) {
  const lines = entry.procedureLines?.length ? entry.procedureLines : [entryToLine(entry)];
  return calculateEntryBreakdown(entry).rows.map((row, index) => ({
    ...row,
    procedure: procedureNameForLine(lines[index]),
    quantity: Number(lines[index].quantity) || 1
  }));
}

function makeRevenueFromFinancialEntry(entry: FinancialEntry, patientName: string): RevenueEntry {
  const summary = calculateEntry(entry);
  const creditPayments = (entry as ClosedAccount).creditPayments ?? [];
  const nonFuturePayments = [...entry.payments,...creditPayments].filter((payment) => payment.method !== "Crédito Futuro");
  const totalPaid = Math.max(0, nonFuturePayments.reduce((sum, payment) => sum + Number(payment.amount), 0));
  const futureCreditUsedValue = entry.payments.filter((payment) => payment.method === "Crédito Futuro").reduce((sum, payment) => sum + Number(payment.amount), 0);
  return {
    id: `receita-entry-${entry.id}`,
    sourceFinancialEntryId: entry.id,
    serviceDate: entry.date,
    paymentDate: entry.date,
    paymentTime: "00:00",
    type: "Receita",
    clientName: patientName || "Cliente não informado",
    total: totalPaid,
    serviceQuantity: entry.procedureLines?.reduce((sum, line) => sum + Number(line.quantity || 0), 0) || entry.quantity,
    serviceTotal: summary.grossRevenue,
    clientCreditTotal: 0,
    clientCreditAddedTotal: (entry as ClosedAccount).creditAdded ?? 0,
    clientCreditUsedTotal: futureCreditUsedValue ? -Math.abs(futureCreditUsedValue) : 0,
    discount: summary.discount ? -Math.abs(summary.discount) : 0,
    discountReason: "",
    creditTotal: nonFuturePayments.filter((payment) => payment.method === "Crédito").reduce((sum, payment) => sum + Number(payment.amount), 0),
    debitTotal: nonFuturePayments.filter((payment) => payment.method === "Débito").reduce((sum, payment) => sum + Number(payment.amount), 0),
    cashTotal: nonFuturePayments.filter((payment) => payment.method === "Dinheiro").reduce((sum, payment) => sum + Number(payment.amount), 0),
    pixTotal: nonFuturePayments.filter((payment) => payment.method === "Pix").reduce((sum, payment) => sum + Number(payment.amount), 0)
  };
}

function makeMachineFeeCost(entry: FinancialEntry, patientName: string): FixedCost | null {
  const fee = calculateEntry(entry).machineFee + ((entry as ClosedAccount).creditPayments??[]).reduce((sum,payment)=>sum+(Number(payment.fee)||0),0);
  if (!fee) return null;
  return {
    id: `taxa-maquininha-${entry.id}`,
    sourceFinancialEntryId: entry.id,
    name: `Taxa maquininha - ${patientName || "cliente"}`,
    category: "Custos variáveis",
    costType: "Taxa de maquininha",
    professionalName: "",
    supplier: "Maquininha",
    value: fee,
    dueDate: entry.date,
    status: "Pago",
    paymentMethod: "Pix",
    replicateMonths: 0,
    creditInstallments: 1,
    notes: `Taxa da maquininha do lançamento ${entry.id}`
  };
}

function mergeProcedures(current: Procedure[], imported: Procedure[]) {
  const names = new Set(current.map((procedure) => normalizeName(procedure.name)));
  return applyProcedureCostOverrides([...current, ...imported.filter((procedure) => !names.has(normalizeName(procedure.name)))]);
}

function mergePatients(current: Patient[], imported: Patient[]) {
  const keys = new Set(current.map(patientKey));
  return [...current, ...imported.filter((patient) => {
    const key = patientKey(patient);
    if (keys.has(key)) return false;
    keys.add(key);
    return true;
  })];
}

function mergeRevenues(current: RevenueEntry[], imported: RevenueEntry[]) {
  const keys = new Set(current.map(revenueKey));
  return [...current, ...imported.filter((revenue) => {
    const key = revenueKey(revenue);
    if (keys.has(key)) return false;
    keys.add(key);
    return true;
  })];
}

function mergeCosts(current: FixedCost[], imported: FixedCost[]) {
  const keys = new Set(current.map(costKey));
  return [...current, ...imported.filter((cost) => {
    const key = costKey(cost);
    if (keys.has(key)) return false;
    keys.add(key);
    return true;
  })];
}

function revenueKey(revenue: RevenueEntry) {
  return `${revenue.serviceDate}-${revenue.paymentDate}-${revenue.paymentTime}-${normalizeName(revenue.clientName)}-${revenue.total}`;
}

function costKey(cost: FixedCost) {
  return `${cost.dueDate}-${normalizeName(cost.name)}-${cost.value}-${cost.paymentMethod}`;
}

function patientKey(patient: Patient) {
  return patient.cpf || `${normalizeName(patient.name)}-${patient.phone.replace(/\D/g, "")}`;
}

function normalizeName(value: string) {
  return value.trim().toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
}

function makeMonthlyGoal(month: string, professionals: Professional[]): MonthlyGoals {
  return {
    month,
    companyGoal: 125000,
    professionalGoals: Object.fromEntries(professionals.map((professional) => [professional.id, professional.monthlyGoal || 0]))
  };
}

function getMonthlyGoal(goals: MonthlyGoals[], month: string, professionals: Professional[]) {
  return goals.find((goal) => goal.month === month) ?? makeMonthlyGoal(month, professionals);
}

function getProfessionalGoal(goals: MonthlyGoals[], month: string, professional: Professional) {
  return getMonthlyGoal(goals, month, [professional]).professionalGoals[professional.id] ?? professional.monthlyGoal ?? 0;
}

function upsertMonthlyGoal(goals: MonthlyGoals[], goal: MonthlyGoals) {
  return goals.some((item) => item.month === goal.month) ? goals.map((item) => item.month === goal.month ? goal : item) : [...goals, goal];
}

async function readLocalSnapshot(user: AppUser): Promise<LocalSnapshot | null> {
  if (typeof window === "undefined") return null;
  try {
    return await readBrowserSnapshot(userSnapshotKey(user));
  } catch {
    return null;
  }
}


function readSavedLogin() {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(savedLoginKey);
    return raw ? JSON.parse(raw) as { login: string; password: string } : null;
  } catch {
    return null;
  }
}

export default function Home() {
  const [activeTab, setActiveTab] = useState<Tab>("Agenda");
  const [openSidebarGroup, setOpenSidebarGroup] = useState<string | null>(null);
  const [viewMode, setViewMode] = useState<ViewMode>("Dia");
  const [selectedDate, setSelectedDate] = useState(() => todayKey());
  const [selectedMonth, setSelectedMonth] = useState(() => todayKey().slice(0, 7));
  const [professionalFilter, setProfessionalFilter] = useState("todos");
  const [reportFilter, setReportFilter] = useState("Todos");
  const [patients, setPatients] = useState<Patient[]>(() => mergePatients(seedPatients, importedClients));
  const [professionals, setProfessionals] = useState<Professional[]>(seedProfessionals);
  const [procedures, setProcedures] = useState<Procedure[]>(() => mergeProcedures(seedProcedures, catalogProcedures));
  const [services, setServices] = useState<Service[]>(importedServices);
  const [servicePackages, setServicePackages] = useState<ServicePackage[]>([]);
  const [inventory, setInventory] = useState<InventoryItem[]>([]);
  const [gifts, setGifts] = useState<GiftStockItem[]>([]);
  const [strategies, setStrategies] = useState<ProfessionalStrategy[]>([]);
  const [anamneses, setAnamneses] = useState<AnamneseRecord[]>([]);
  const [historyPatientId, setHistoryPatientId] = useState<string | null>(null);
  const [ultraformerTips, setUltraformerTips] = useState<UltraformerTip[]>([]);
  const [followUpTab, setFollowUpTab] = useState("Conversas");
  const [followUpRules, setFollowUpRules] = useState<FollowUpRule[]>([]);
  const [followUpContacts, setFollowUpContacts] = useState<FollowUpContact[]>([]);
  const [followUpLogs, setFollowUpLogs] = useState<FollowUpLog[]>([]);
  const [postProcedureContacts, setPostProcedureContacts] = useState<PostProcedureContact[]>([]);
  const [postProcedureMessages, setPostProcedureMessages] = useState<PostProcedureMessage[]>([]);
  const [checkoutDraft, setCheckoutDraft] = useState<CheckoutDraft | null>(null);
  const [checkoutConfirmation, setCheckoutConfirmation] = useState<{ appointmentId: string; accountId: string } | null>(null);
  const [accountSummary, setAccountSummary] = useState<{ draft: CheckoutDraft; closedAt?: string; change: number } | null>(null);
  const [appointmentError, setAppointmentError] = useState("");
  const [appointments, setAppointments] = useState<Appointment[]>(seedAppointments);
  const [entries, setEntries] = useState<FinancialEntry[]>(seedFinancialEntries);
  const [revenues, setRevenues] = useState<RevenueEntry[]>(importedRevenues);
  const [costs, setCosts] = useState<FixedCost[]>(() => mergeCosts(seedFixedCosts, importedCosts));
  const [receipts, setReceipts] = useState<Receipt[]>(seedReceipts);
  const [professionalReceipts, setProfessionalReceipts] = useState<ProfessionalPaymentReceipt[]>([]);
  const [monthlyGoals, setMonthlyGoals] = useState<MonthlyGoals[]>(() => [makeMonthlyGoal(todayKey().slice(0, 7), seedProfessionals)]);
  const [selectedSlot, setSelectedSlot] = useState<{ hour: number; professionalId: string } | null>(null);
  const [selectedAppointmentId, setSelectedAppointmentId] = useState<string | null>(null);
  const [appointmentForm, setAppointmentForm] = useState(makeAppointmentForm("ana", selectedDate, 8));
  const [entryForm, setEntryForm] = useState(makeEntryForm());
  const [receiptForm, setReceiptForm] = useState(makeReceiptForm());
  const [receiptBusy, setReceiptBusy] = useState(false);
  const [procedureForm, setProcedureForm] = useState(makeProcedureForm());
  const [patientForm, setPatientForm] = useState(makePatientForm());
  const [editingPatientId, setEditingPatientId] = useState<string | null>(null);
  const [professionalForm, setProfessionalForm] = useState(makeProfessionalForm());
  const [costForm, setCostForm] = useState(makeCostForm());
  const [professionalPaymentFilter, setProfessionalPaymentFilter] = useState("todos");
  const [selectedProfessionalEntryIds, setSelectedProfessionalEntryIds] = useState<string[]>([]);
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [userRole, setUserRole] = useState<AppRole>("standard");
  const [currentUser, setCurrentUser] = useState<AppUser>({ login: "", role: "standard", tabs: [] });
  const [loginForm, setLoginForm] = useState({ login: "", password: "" });
  const [rememberPassword, setRememberPassword] = useState(false);
  const [loginError, setLoginError] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [isDataReady, setIsDataReady] = useState(false);
  const isRemoteUpdate = useRef(false);
  const lastSyncedSnapshot = useRef<DataSnapshot | null>(null);
  const syncQueue = useRef(Promise.resolve());
  const pendingSyncs = useRef(0);
  const latestDraft = useRef<DataSnapshot | null>(null);
  const startupSnapshot = useRef<DataSnapshot>({
    patients, professionals, procedures, services, service_packages: servicePackages, inventory, gifts, anamneses, strategies, ultraformer_tips: ultraformerTips,
    followup_rules: followUpRules, followup_contacts: followUpContacts, followup_logs: followUpLogs, post_procedure_contacts: postProcedureContacts, post_procedure_messages: postProcedureMessages,
    appointments, financial_entries: entries, revenues, fixed_costs: costs, receipts,
    professional_receipts: professionalReceipts, monthly_goals: monthlyGoals
  });
  const cloudLoaded = useRef(false);
  const cloudRevision = useRef("");
  const [connectionRetry, setConnectionRetry] = useState(0);
  const [storageError, setStorageError] = useState("");
  const [isSavingLocal, setIsSavingLocal] = useState(false);
  const localWriteSequence = useRef(0);
  const [hasPendingChanges, setHasPendingChanges] = useState(false);
  const [lastSavedAt, setLastSavedAt] = useState("");
  const [syncError, setSyncError] = useState(() => isSupabaseConfigured ? "" : "Supabase não configurado. Preencha NEXT_PUBLIC_SUPABASE_URL e NEXT_PUBLIC_SUPABASE_ANON_KEY no .env.local.");
  const [isSyncing, setIsSyncing] = useState(false);
  const [syncRetry, setSyncRetry] = useState(0);
  const [refreshError, setRefreshError] = useState("");
  const [agendaSyncConflicts, setAgendaSyncConflicts] = useState<AgendaSyncConflict[]>([]);

  const accounting = useMemo(() => excludeZeroAccounts(appointments, entries, services), [appointments, entries, services]);
  const accountingRevenues = revenues.filter(item => !accounting.entryIds.has(item.sourceFinancialEntryId));
  const accountingCosts = costs.filter(item => !accounting.entryIds.has(item.sourceFinancialEntryId));

  const applyDataSnapshot = useCallback((snapshot: DataSnapshot) => {
    setPatients(snapshot.patients); setProfessionals(snapshot.professionals);
    setProcedures(snapshot.procedures); setServices(snapshot.services); setServicePackages(snapshot.service_packages);
    setInventory(snapshot.inventory); setGifts(snapshot.gifts); setAnamneses(snapshot.anamneses); setStrategies(snapshot.strategies);
    setUltraformerTips(snapshot.ultraformer_tips); setFollowUpRules(snapshot.followup_rules);
    setFollowUpContacts(snapshot.followup_contacts); setFollowUpLogs(snapshot.followup_logs); setPostProcedureContacts(snapshot.post_procedure_contacts); setPostProcedureMessages(snapshot.post_procedure_messages);
    setAppointments(snapshot.appointments); setEntries(snapshot.financial_entries);
    setRevenues(snapshot.revenues); setCosts(snapshot.fixed_costs); setReceipts(snapshot.receipts);
    setProfessionalReceipts(snapshot.professional_receipts); setMonthlyGoals(snapshot.monthly_goals);
  }, []);

  const persistLocalDraft = useCallback(async (data: DataSnapshot) => {
    const sequence = ++localWriteSequence.current;
    setIsSavingLocal(true);
    try {
      await writeBrowserSnapshot(data, lastSyncedSnapshot.current, userSnapshotKey(currentUser), cloudRevision.current);
      if (sequence === localWriteSequence.current) setStorageError("");
    } catch {
      if (sequence === localWriteSequence.current) setStorageError("Não foi possível guardar a cópia neste navegador. Libere espaço ou permita o armazenamento local. Confira a confirmação na nuvem antes de sair.");
    } finally {
      if (sequence === localWriteSequence.current) setIsSavingLocal(false);
    }
  }, [currentUser]);

  useEffect(() => {
    if (!isAuthenticated) return;
    let cancelled = false;
    async function restoreLocalData() {
      const local = await readLocalSnapshot(currentUser);
      if (cancelled) return;
      let snapshot = local?.data ? permittedSnapshot(local.data, currentUser) : undefined;
      if (!isSupabaseConfigured && (isMetaReviewer(currentUser) || currentUser.role === "admin" && new URLSearchParams(window.location.search).get("previa") === "historico-agendamentos")) {
        try {
          const response = await fetch("/api/local-preview/data", { cache: "no-store" });
          if (response.ok) {
            const preview: { data: DataSnapshot; removed?: { entity: string; ids: string[] }[] } = await response.json();
            if (!snapshot) snapshot = permittedSnapshot(preview.data, currentUser);
            else {
              const excluded = new Map(preview.removed?.map(item => [item.entity, new Set(item.ids)]));
              snapshot = Object.fromEntries(snapshotEntities.map(entity => [entity, snapshot![entity].filter(record => !excluded.get(entity)?.has("id" in record ? record.id : record.month))])) as DataSnapshot;
            }
          }
        } catch { /* Normal local preview remains available when no import snapshot is configured. */ }
        if (cancelled) return;
      }
      if (isSupabaseConfigured && !lastSyncedSnapshot.current) {
        // Also preserve edits made when the very first connection fails.
        const initial = permittedSnapshot(startupSnapshot.current, currentUser);
        lastSyncedSnapshot.current = permittedSnapshot(local?.syncedData ?? local?.data ?? latestDraft.current ?? initial, currentUser);
      }
      // Restore every category from the same permitted snapshot as its baseline.
      // Leaving startup costs/entries in state makes an Agenda-only user's next
      // booking send unrelated forbidden writes/deletions after reconnection.
      if (isSupabaseConfigured) snapshot = permittedSnapshot(latestDraft.current ?? snapshot ?? startupSnapshot.current, currentUser);
      if (snapshot) {
        setPatients(snapshot.patients);
        setProfessionals(snapshot.professionals);
        setProcedures(snapshot.procedures);
        setAppointments(snapshot.appointments);
        setEntries(snapshot.financial_entries);
        setRevenues(snapshot.revenues);
        setCosts(snapshot.fixed_costs);
        setReceipts(snapshot.receipts);
        setProfessionalReceipts(snapshot.professional_receipts);
        setMonthlyGoals(snapshot.monthly_goals);
      }
      setServices(snapshot?.services ?? importedServices);
      setServicePackages(snapshot?.service_packages ?? []);
      setInventory(snapshot?.inventory ?? []);
      setGifts(snapshot?.gifts ?? []);
      setStrategies(snapshot?.strategies ?? []);
      setAnamneses(snapshot?.anamneses ?? []);
      setUltraformerTips(snapshot?.ultraformer_tips ?? []);
      setFollowUpRules(snapshot?.followup_rules ?? []);
      setFollowUpContacts(snapshot?.followup_contacts ?? []);
      setFollowUpLogs(snapshot?.followup_logs ?? []); setPostProcedureContacts(snapshot?.post_procedure_contacts ?? []); setPostProcedureMessages(snapshot?.post_procedure_messages ?? []);
      setIsDataReady(true);
    }
    if (!isSupabaseConfigured) {
      void restoreLocalData();
      return () => { cancelled = true; };
    }

    async function hydrateFromSupabase() {
      try {
        const initialCloud = await selectInitialEntityStates(await readLocalSnapshot(currentUser));
        const {
          patients: dbPatientsState,
          professionals: dbProfessionalsState,
          procedures: dbProceduresState,
          services: dbServicesState,
          service_packages: dbServicePackagesState,
          inventory: dbInventoryState,
          gifts: dbGiftsState,
          strategies: dbStrategiesState,
          anamneses: dbAnamnesesState,
          ultraformer_tips: dbUltraformerState,
          followup_rules: dbFollowUpRulesState,
          followup_contacts: dbFollowUpContactsState,
          followup_logs: dbFollowUpLogsState,
          post_procedure_contacts: dbPostProcedureContactsState,
          post_procedure_messages: dbPostProcedureMessagesState,
          appointments: dbAppointmentsState,
          financial_entries: dbEntriesState,
          revenues: dbRevenuesState,
          fixed_costs: dbCostsState,
          receipts: dbReceiptsState,
          professional_receipts: dbProfessionalReceiptsState,
          monthly_goals: dbGoalsState
        } = initialCloud.entities;
        if (cancelled) return;

        const dbPatients = dbPatientsState.records;
        const dbProfessionals = dbProfessionalsState.records;
        const dbProcedures = dbProceduresState.records;
        const dbServices = dbServicesState.records;
        const dbInventory = dbInventoryState.records;
        const dbAppointments = dbAppointmentsState.records;
        const dbEntries = dbEntriesState.records;
        const dbRevenues = dbRevenuesState.records;
        const dbCosts = dbCostsState.records;
        const dbReceipts = dbReceiptsState.records;
        const dbProfessionalReceipts = dbProfessionalReceiptsState.records;
        const dbGoals = dbGoalsState.records;

        const initialPatients = mergePatients(seedPatients, importedClients);
        const initialProfessionals = seedProfessionals;
        const initialProcedures = mergeProcedures(seedProcedures, catalogProcedures);
        const initialAppointments = seedAppointments;
        const initialEntries = seedFinancialEntries;
        const initialRevenues = importedRevenues;
        const initialCosts = mergeCosts(seedFixedCosts, importedCosts);
        const initialReceipts = seedReceipts;
        const initialGoals = [makeMonthlyGoal(todayKey().slice(0, 7), seedProfessionals)];
        const isEmptyDatabase = userRole === "admin" && !dbPatients.length && !dbProfessionals.length && !dbProcedures.length && !dbServices.length && !dbServicePackagesState.records.length && !dbInventory.length && !dbGiftsState.records.length && !dbStrategiesState.records.length && !dbAnamnesesState.records.length && !dbUltraformerState.records.length && !dbFollowUpRulesState.records.length && !dbFollowUpContactsState.records.length && !dbFollowUpLogsState.records.length && !dbPostProcedureContactsState.records.length && !dbPostProcedureMessagesState.records.length && !dbAppointments.length && !dbEntries.length && !dbRevenues.length && !dbCosts.length && !dbReceipts.length && !dbProfessionalReceipts.length && !dbGoals.length;
        const remoteSnapshot: DataSnapshot = {
          patients: isEmptyDatabase ? initialPatients : dbPatients,
          professionals: isEmptyDatabase ? initialProfessionals : dbProfessionals,
          procedures: isEmptyDatabase ? initialProcedures : dbProcedures,
          services: dbServices,
          service_packages: dbServicePackagesState.records,
          inventory: dbInventory,
          gifts: dbGiftsState.records,
          strategies: dbStrategiesState.records,
          anamneses: dbAnamnesesState.records,
          ultraformer_tips: dbUltraformerState.records,
          followup_rules: dbFollowUpRulesState.records,
          followup_contacts: dbFollowUpContactsState.records,
          followup_logs: dbFollowUpLogsState.records, post_procedure_contacts: dbPostProcedureContactsState.records, post_procedure_messages: dbPostProcedureMessagesState.records,
          appointments: isEmptyDatabase ? initialAppointments : dbAppointments,
          financial_entries: isEmptyDatabase && hasFinancialAccess(currentUser) ? initialEntries : dbEntries,
          revenues: canReadEntity(currentUser, "revenues") ? (isEmptyDatabase ? initialRevenues : dbRevenues) : [],
          fixed_costs: isEmptyDatabase ? initialCosts : dbCosts,
          receipts: canReadEntity(currentUser, "receipts") ? (isEmptyDatabase ? initialReceipts : dbReceipts) : [],
          professional_receipts: dbProfessionalReceipts,
          monthly_goals: canReadEntity(currentUser, "monthly_goals") ? (isEmptyDatabase ? initialGoals : dbGoals) : []
        };
        const savedLocalSnapshot = await readLocalSnapshot(currentUser);
        if (cancelled) return;
        const localSnapshot = savedLocalSnapshot ? {
          ...savedLocalSnapshot,
          data: {
            ...savedLocalSnapshot.data,
            procedures: savedLocalSnapshot.data.procedures,
            services: savedLocalSnapshot.data.services ?? importedServices,
            service_packages: savedLocalSnapshot.data.service_packages ?? [],
            inventory: savedLocalSnapshot.data.inventory ?? [],
            gifts: savedLocalSnapshot.data.gifts ?? [],
            strategies: savedLocalSnapshot.data.strategies ?? [],
            anamneses: savedLocalSnapshot.data.anamneses ?? [],
            ultraformer_tips: savedLocalSnapshot.data.ultraformer_tips ?? [],
            followup_rules: savedLocalSnapshot.data.followup_rules ?? [],
            followup_contacts: savedLocalSnapshot.data.followup_contacts ?? [],
            followup_logs: savedLocalSnapshot.data.followup_logs ?? [], post_procedure_contacts: savedLocalSnapshot.data.post_procedure_contacts ?? [], post_procedure_messages: savedLocalSnapshot.data.post_procedure_messages ?? []
          }
        } : null;
        const recoveredSnapshot = localSnapshot?.syncedData
          ? recoverSharedSnapshot(remoteSnapshot, localSnapshot.syncedData, localSnapshot.data, currentUser)
          : isEmptyDatabase && localSnapshot ? localSnapshot.data : remoteSnapshot;
        const hydratedSnapshot: DataSnapshot = {
          ...recoveredSnapshot,
          services: recoveredSnapshot.services.length || localSnapshot?.syncedData || !canWriteEntity(currentUser, "services") ? recoveredSnapshot.services : importedServices
        };

        isRemoteUpdate.current = true;
        cloudLoaded.current = true;
        cloudRevision.current = initialCloud.revision;
        // Compare against actual stored rows, including genuinely empty categories.
        lastSyncedSnapshot.current = {
          patients: dbPatients, professionals: dbProfessionals, procedures: dbProceduresState.records,
          services: dbServices, service_packages: dbServicePackagesState.records, inventory: dbInventory, gifts: dbGiftsState.records, strategies: dbStrategiesState.records, anamneses: dbAnamnesesState.records, ultraformer_tips: dbUltraformerState.records,
          followup_rules: dbFollowUpRulesState.records, followup_contacts: dbFollowUpContactsState.records,
          followup_logs: dbFollowUpLogsState.records, post_procedure_contacts: dbPostProcedureContactsState.records, post_procedure_messages: dbPostProcedureMessagesState.records, appointments: dbAppointments,
          financial_entries: dbEntries, revenues: dbRevenues, fixed_costs: dbCosts,
          receipts: dbReceipts, professional_receipts: dbProfessionalReceipts, monthly_goals: dbGoals
        };
        latestDraft.current = hydratedSnapshot;
        setPatients(hydratedSnapshot.patients);
        setProfessionals(hydratedSnapshot.professionals);
        setProcedures(hydratedSnapshot.procedures);
        setServices(hydratedSnapshot.services);
        setServicePackages(hydratedSnapshot.service_packages);
        setInventory(hydratedSnapshot.inventory);
        setGifts(hydratedSnapshot.gifts ?? []);
        setStrategies(hydratedSnapshot.strategies ?? []);
        setAnamneses(hydratedSnapshot.anamneses ?? []);
        setUltraformerTips(hydratedSnapshot.ultraformer_tips ?? []);
        setFollowUpRules(hydratedSnapshot.followup_rules);
        setFollowUpContacts(hydratedSnapshot.followup_contacts);
        setFollowUpLogs(hydratedSnapshot.followup_logs); setPostProcedureContacts(hydratedSnapshot.post_procedure_contacts); setPostProcedureMessages(hydratedSnapshot.post_procedure_messages);
        setAppointments(hydratedSnapshot.appointments);
        setEntries(hydratedSnapshot.financial_entries);
        setRevenues(hydratedSnapshot.revenues);
        setCosts(hydratedSnapshot.fixed_costs);
        setReceipts(hydratedSnapshot.receipts);
        setProfessionalReceipts(hydratedSnapshot.professional_receipts);
        setMonthlyGoals(hydratedSnapshot.monthly_goals);

        if (cancelled) return;
        persistLocalDraft(hydratedSnapshot);
        isRemoteUpdate.current = false;
        setIsDataReady(true);
        setSyncError("");
      } catch (error) {
        if (cancelled) return;
        cloudLoaded.current = false;
        isRemoteUpdate.current = false;
        await restoreLocalData();
        if (cancelled) return;
        const message = appDataTableMissing(error)
          ? "Tabela avvi_records não encontrada no Supabase. Execute supabase/schema.sql no SQL Editor."
          : `Erro ao conectar ao Supabase: ${(error as Error).message}`;
        setSyncError(message);
      }
    }

    hydrateFromSupabase();

    return () => { cancelled = true; };
  // Hydration reads the database again only after a failed connection.
  }, [connectionRetry, isAuthenticated, userRole, currentUser, persistLocalDraft]);


  useEffect(() => {
    if (!isAuthenticated || !isDataReady || isRemoteUpdate.current) return;
    const next: DataSnapshot = {
      patients,
      professionals,
      procedures,
      services,
      service_packages: servicePackages,
      inventory,
      gifts,
      anamneses,
      strategies,
      ultraformer_tips: ultraformerTips,
      followup_rules: followUpRules,
      followup_contacts: followUpContacts,
      followup_logs: followUpLogs, post_procedure_contacts: postProcedureContacts, post_procedure_messages: postProcedureMessages,
      appointments,
      financial_entries: entries,
      revenues,
      fixed_costs: costs,
      receipts,
      professional_receipts: professionalReceipts,
      monthly_goals: monthlyGoals
    };
    latestDraft.current = next;
    persistLocalDraft(next);
    if (!isSupabaseConfigured) return;
    const previous = lastSyncedSnapshot.current;
    const pending = !previous || hasSnapshotChanges(previous, next);
    setHasPendingChanges(pending);
    if (!cloudLoaded.current || !previous) return;
    const projection = saveableAgendaSnapshot(previous, next);
    setAgendaSyncConflicts(projection.conflicts);
    if (!pending || !hasSnapshotChanges(previous, projection.data)) { setSyncError(""); return; }

    pendingSyncs.current += 1;
    setIsSyncing(true);
    syncQueue.current = syncQueue.current
      .catch(() => undefined)
      .then(async () => {
        const baseline = lastSyncedSnapshot.current;
        const localDraft = latestDraft.current;
        const projection = baseline && localDraft ? saveableAgendaSnapshot(baseline, localDraft) : null;
        const draft = projection?.data;
        if (projection) setAgendaSyncConflicts(projection.conflicts);
        if (!baseline || !draft) return;
        if (hasSnapshotChanges(baseline, draft)) {
          const fees = await syncEntityDiffs(snapshotChanges(baseline, draft));
          if (fees?.length) {
            const includeFees = (current: FixedCost[]) => [...fees.filter(fee => !current.some(item => item.id === fee.id)), ...current];
            lastSyncedSnapshot.current = { ...draft, fixed_costs: includeFees(draft.fixed_costs) };
            if (latestDraft.current) latestDraft.current = { ...latestDraft.current, fixed_costs: includeFees(latestDraft.current.fixed_costs) };
            setCosts(includeFees);
          } else lastSyncedSnapshot.current = draft;
          setLastSavedAt(new Date().toISOString());
          notifySharedSave();
        }
        const latest = latestDraft.current ?? draft;
        persistLocalDraft(latest);
        setHasPendingChanges(hasSnapshotChanges(lastSyncedSnapshot.current!, latest));
        setSyncError("");
      })
      .catch((error) => {
        setHasPendingChanges(true);
        setSyncError(`Alterações pendentes: não foi possível salvar no Supabase. ${(error as Error).message}`);
      })
      .finally(() => {
        pendingSyncs.current -= 1;
        setIsSyncing(pendingSyncs.current > 0);
      });
  }, [patients, professionals, procedures, services, servicePackages, inventory, gifts, anamneses, strategies, ultraformerTips, followUpRules, followUpContacts, followUpLogs, postProcedureContacts, postProcedureMessages, appointments, entries, revenues, costs, receipts, professionalReceipts, monthlyGoals, syncRetry, isDataReady, isAuthenticated, userRole, persistLocalDraft]);

  useEffect(() => {
    if (!isAuthenticated || !isDataReady || !isSupabaseConfigured) return;
    let cancelled = false, queued = false;
    const refresh = () => {
      if (cancelled || queued || !cloudLoaded.current) return;
      queued = true;
      // Reads and writes use the same queue. A response started before a save
      // must never restore an older cloud version after that save succeeds.
      syncQueue.current = syncQueue.current.catch(() => undefined).then(async () => {
        if (cancelled || !cloudLoaded.current) return;
        try {
          const update = await selectCloudState(cloudRevision.current);
          if (cancelled) return;
          setRefreshError("");
          if (!update) return;
          const baseline = lastSyncedSnapshot.current, draft = latestDraft.current;
          if (!baseline || !draft) return;
          const remote = { ...baseline, ...update.data };
          const merged = recoverSharedSnapshot(remote, baseline, draft, currentUser);
          cloudRevision.current = update.revision;
          lastSyncedSnapshot.current = remote;
          latestDraft.current = merged;
          if (hasSnapshotChanges(draft, merged)) applyDataSnapshot(merged);
          void persistLocalDraft(merged);
          setHasPendingChanges(hasSnapshotChanges(remote, merged));
        } catch {
          if (!cancelled) setRefreshError("Não foi possível atualizar a agenda compartilhada. Tentaremos novamente quando a conexão voltar.");
        }
      }).finally(() => { queued = false; });
    };
    // Initial hydration already fetched the full snapshot and its revision.
    // Our confirmed write already updated the local baseline. Other tabs and
    // explicit refresh/focus still read changes, without downloading our own save again.
    const stopWatching = watchSharedUpdates(refresh, true);
    return () => {
      cancelled = true;
      stopWatching();
    };
  }, [isAuthenticated, isDataReady, currentUser, applyDataSnapshot, persistLocalDraft]);

  async function moveStock(movement: StockMovementRequest) {
    if (!canMoveStock(currentUser)) throw new Error("Movimentação de estoque não autorizada.");
    const replace = (items: InventoryItem[], item: InventoryItem) =>
      items.some(existing => existing.id === item.id) ? items.map(existing => existing.id === item.id ? item : existing) : [...items, item];
    if (!isSupabaseConfigured) {
      const existing = inventory.find(item => item.procedureId === movement.procedureId);
      const { procedureId, ...change } = movement;
      const item = applyStockMovement(existing ?? { id: procedureId, procedureId, quantity: 0, visibleInStock: true }, {
        ...change, at: new Date().toISOString(), by: currentUser.name?.trim() || currentUser.login, actorId: currentUser.id ?? currentUser.login
      });
      setInventory(current => replace(current, item));
      return;
    }
    if (!cloudLoaded.current) throw new Error("Conecte-se à nuvem antes de movimentar o estoque.");
    pendingSyncs.current++;
    setIsSyncing(true);
    const operation = syncQueue.current.catch(() => undefined).then(async () => {
      const baseline = lastSyncedSnapshot.current, draft = latestDraft.current;
      if (!baseline || !draft || JSON.stringify(baseline.inventory.find(item => item.procedureId === movement.procedureId)) !== JSON.stringify(draft.inventory.find(item => item.procedureId === movement.procedureId))) {
        throw new Error("Salve as alterações pendentes deste produto antes de movimentar o estoque.");
      }
      const item = await saveStockMovement(movement);
      const synced = lastSyncedSnapshot.current, latest = latestDraft.current;
      if (!synced || !latest) return;
      lastSyncedSnapshot.current = { ...synced, inventory: replace(synced.inventory, item) };
      latestDraft.current = { ...latest, inventory: replace(latest.inventory, item) };
      setInventory(current => replace(current, item));
      setLastSavedAt(new Date().toISOString());
      void persistLocalDraft(latestDraft.current);
      notifySharedSave();
    });
    syncQueue.current = operation.catch(() => undefined);
    try { await operation; }
    finally {
      pendingSyncs.current--;
      setIsSyncing(pendingSyncs.current > 0);
    }
  }

  function retrySaving() {
    if (cloudLoaded.current) setSyncRetry((current) => current + 1);
    else setConnectionRetry((current) => current + 1);
  }
  function discardAgendaAttempt(appointmentId: string) {
    const baseline = lastSyncedSnapshot.current, draft = latestDraft.current;
    if (!baseline || !draft || !window.confirm("Descartar somente esta tentativa local de agendamento e os efeitos do seu fechamento pendente? A versão já salva na nuvem será mantida.")) return;
    const restored = omitPendingAppointments(baseline, draft, new Set([appointmentId]));
    latestDraft.current = restored;
    applyDataSnapshot(restored);
    void persistLocalDraft(restored);
    setCheckoutConfirmation(current => current?.appointmentId === appointmentId ? null : current);
    setSyncError("");
    setSyncRetry(current => current + 1);
  }
  useEffect(() => {
    if (!isSupabaseConfigured || isSyncing || (!syncError && !hasPendingChanges)) return;
    if (!syncError && agendaSyncConflicts.length && lastSyncedSnapshot.current && latestDraft.current && !hasSnapshotChanges(lastSyncedSnapshot.current, saveableAgendaSnapshot(lastSyncedSnapshot.current, latestDraft.current).data)) return;
    const retry = () => {
      if (cloudLoaded.current) setSyncRetry((current) => current + 1);
      else setConnectionRetry((current) => current + 1);
    };
    // Keep the draft locally; never loop failed cloud writes or full hydration.
    // Retry only on explicit request or when connectivity returns.
    window.addEventListener("online", retry);
    return () => { window.removeEventListener("online", retry); };
  }, [syncError, hasPendingChanges, isSyncing, syncRetry, connectionRetry, agendaSyncConflicts.length]);

  useEffect(() => {
    if (!isSyncing && !hasPendingChanges && !storageError && !isSavingLocal) return;
    const warnBeforeClose = (event: BeforeUnloadEvent) => {
      event.preventDefault();
      event.returnValue = "";
    };
    window.addEventListener("beforeunload", warnBeforeClose);
    return () => window.removeEventListener("beforeunload", warnBeforeClose);
  }, [isSyncing, hasPendingChanges, storageError, isSavingLocal]);

  function acceptUser(user: AppUser) {
    setDatabaseAccess(user);
    setUserRole(user.role); setCurrentUser(user);
    localWriteSequence.current++; setIsSavingLocal(false);
    setIsDataReady(false); setHasPendingChanges(false); setStorageError(""); setLastSavedAt("");
    setRefreshError("");
    setAgendaSyncConflicts([]);
    lastSyncedSnapshot.current = null; latestDraft.current = null; cloudLoaded.current = false; cloudRevision.current = "";
    setCheckoutDraft(null); setCheckoutConfirmation(null); setAccountSummary(null); setSelectedSlot(null); setSelectedAppointmentId(null);
    setAnamneses([]); setHistoryPatientId(null); setEditingPatientId(null);
    setEntries([]); setRevenues([]); setReceipts([]); setProfessionalReceipts([]); setMonthlyGoals([]);
    setPatients(startupSnapshot.current.patients); setProfessionals(startupSnapshot.current.professionals);
    setProcedures(startupSnapshot.current.procedures); setServices(startupSnapshot.current.services);
    setInventory([]); setGifts([]); setAppointments(startupSnapshot.current.appointments); setCosts(startupSnapshot.current.fixed_costs);
    setFollowUpRules([]); setFollowUpContacts([]); setFollowUpLogs([]); setPostProcedureContacts([]); setPostProcedureMessages([]);
    const firstTab = tabs.find(tab => canAccessTab(user, tab.id))?.id ?? "Agenda"; setActiveTab(firstTab); setOpenSidebarGroup(null); setIsAuthenticated(true);
  }
  useEffect(() => {
    let active = true;
    const timer = window.setTimeout(() => {
      const savedLogin = readSavedLogin();
      if (savedLogin) { setLoginForm(current => current.login || current.password ? current : savedLogin); setRememberPassword(true); }
    }, 0);
    fetch("/api/access", { cache: "no-store" }).then((response) => response.json()).then((data) => {
      if (active && data.user) acceptUser(data.user);
    }).catch(() => undefined);
    return () => { active = false; window.clearTimeout(timer); };
  }, []);

  async function handleLogin() {
    setLoginError("");
    try {
      const response = await fetch("/api/access", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(loginForm) });
      const data = await response.json();
      if (!response.ok || !data.user) { setLoginError(data.error ?? "Login ou senha inválidos."); return; }
      acceptUser(data.user);
      // Server-side accounts and permissions determine access. Browser flags do not grant roles.
      window.sessionStorage.removeItem("avvi.session");
      if (rememberPassword) window.localStorage.setItem(savedLoginKey, JSON.stringify(loginForm));
      else window.localStorage.removeItem(savedLoginKey);
    } catch { setLoginError("Não foi possível acessar o servidor. Tente novamente."); }
  }
  async function handleOwnPasswordChanged(user: AppUser) {
    // Password rotation preserves this browser's current draft under the new
    // session revision before hydration switches its cache key.
    if (latestDraft.current) {
      try { await writeBrowserSnapshot(latestDraft.current, lastSyncedSnapshot.current, userSnapshotKey(user), cloudRevision.current); }
      catch { throw new Error("Senha alterada, mas não foi possível guardar a cópia neste navegador. Mantenha esta janela aberta e confira o salvamento na nuvem."); }
    }
    const saved = readSavedLogin();
    if (saved?.login === currentUser.login) { window.localStorage.removeItem(savedLoginKey); setRememberPassword(false); }
    setLoginForm({ login: user.login, password: "" });
    setDatabaseAccess(user); setCurrentUser(user);
  }
  async function handleLogout() {
    if (isSyncing) return;
    const response = await fetch("/api/access", { method: "DELETE" });
    if (!response.ok) return;
    if (supabase) await supabase.auth.signOut();
    window.sessionStorage.removeItem("avvi.session");
    setIsAuthenticated(false); setIsDataReady(false); setUserRole("standard"); setCurrentUser({ login: "", role: "standard", tabs: [] }); setDatabaseAccess("standard");
    lastSyncedSnapshot.current = null; latestDraft.current = null; cloudLoaded.current = false; cloudRevision.current = "";
    setAnamneses([]); setHistoryPatientId(null); setEditingPatientId(null);
    setEntries([]); setRevenues([]); setReceipts([]); setProfessionalReceipts([]); setMonthlyGoals([]);
    setSelectedSlot(null); setSelectedAppointmentId(null); setCheckoutDraft(null); setAccountSummary(null);
    setLoginForm(rememberPassword ? loginForm : { login: "", password: "" });
    setLoginError(""); setActiveTab("Agenda");
  }
  useEffect(() => {
    if (!isAuthenticated) return;
    let active = true;
    const check = async () => {
      if (document.visibilityState === "hidden") return;
      try {
        const response = await fetch("/api/access", { cache: "no-store" });
        if (!response.ok) return;
        const data = await response.json();
        if (active && !data.user) {
          setIsAuthenticated(false); setIsDataReady(false); setCurrentUser({ login: "", role: "standard", tabs: [] }); setUserRole("standard"); setDatabaseAccess("standard");
          setCheckoutDraft(null); setAccountSummary(null); setSelectedSlot(null); setSelectedAppointmentId(null); setAnamneses([]); setHistoryPatientId(null); setEditingPatientId(null);
          setLoginError("Seu acesso foi atualizado. Entre novamente para usar as permissões atuais.");
        }
      } catch { /* A temporary network failure does not discard the local pending draft. */ }
    };
    const timer = window.setInterval(check, 30000); window.addEventListener("focus", check);
    return () => { active = false; window.clearInterval(timer); window.removeEventListener("focus", check); };
  }, [isAuthenticated]);
  const availableTabs = tabs.filter((tab) => canAccessTab(currentUser, tab.id));
  const isAppointmentConsultation = activeTab === "Consulta de Agendamentos";
  function changeTab(tab: Tab) { if (canAccessTab(currentUser, tab)) setActiveTab(tab); }

  function openSlot(hour: number, professionalId: string, durationMinutes = 30) {
    setAppointmentError("");
    setSelectedAppointmentId(null);
    setSelectedSlot({ hour, professionalId });
    setAppointmentForm({ ...makeAppointmentForm(professionalId, selectedDate, hour), durationMinutes });
  }

  function markAgendaAbsent(slots: AgendaSlot[]) {
    setAppointments(current => [...current, ...newAbsences(professionals, current, slots, () => id("absence"))]);
  }
  function removeAgendaAbsence(appointmentIds: string[]) {
    setAppointments(current => current.filter(item => !appointmentIds.includes(item.id) || !isAbsence(item)));
  }
  function resizeAgendaAppointment(appointmentId: string, endsAt: string) {
    const appointment = appointments.find(item => item.id === appointmentId);
    if (!appointment || isAbsence(appointment)) return "Agendamento indisponível.";
    const error = appointmentAvailabilityError(professionals.find(item => item.id === appointment.professionalId), appointments, appointment.startsAt, endsAt, appointmentId, appointment.eventType);
    if (error) return error;
    setAppointments(current => current.map(item => item.id === appointmentId ? { ...item, endsAt } : item));
    return "";
  }
  function openAppointment(appointmentId: string) {
    setAppointmentError("");
    const appointment = appointments.find((item) => item.id === appointmentId);
    if (!appointment) return;
    const startsAt = parseISO(appointment.startsAt);
    const patient = patients.find((item) => item.id === appointment.patientId);
    setSelectedAppointmentId(appointment.id);
    setSelectedSlot({ hour: Number(format(startsAt, "H")), professionalId: appointment.professionalId });
    setAppointmentForm({
      ...makeAppointmentForm(appointment.professionalId, format(startsAt, "yyyy-MM-dd"), Number(format(startsAt, "H"))),
      patientId: appointment.patientId ?? "",
      patientName: patient?.name ?? "",
      phone: patient?.phone ?? "",
      email: patient?.email ?? "",
      gender: patient?.gender || "Não informado",
      cpf: patient?.cpf ?? "",
      birthDate: patient?.birthDate ?? "",
      patientNotes: patient?.notes ?? "",
      procedureId: appointment.procedureId ?? "",
      serviceId: appointmentServices(appointment, services)[0]?.serviceId ?? "",
      servicePrice: appointmentServices(appointment, services)[0]?.price,
      servicePriceType: appointmentServices(appointment, services)[0]?.priceType,
      serviceDurationMinutes: appointmentServices(appointment, services)[0]?.durationMinutes,
      additionalServices: appointmentServices(appointment, services).slice(1),
      minute: format(startsAt, "mm"),
      durationMinutes: Math.max(1, Math.round((parseISO(appointment.endsAt).getTime() - startsAt.getTime()) / 60000)) || 60,
      status: appointment.status,
      eventType: appointment.eventType,
      notes: originalAppointmentNotes(appointment.notes)
    });
  }

  const requiresNewPatientContact = !appointmentForm.patientId && appointmentForm.eventType === "Novo Agendamento" &&
    (!selectedAppointmentId || Boolean(appointmentForm.patientName.trim()));

  function saveAppointment() {
    if (!appointmentForm.professionalId || !appointmentForm.date || !Number.isInteger(appointmentForm.durationMinutes) || appointmentForm.durationMinutes <= 0) return;
    if (requiresNewPatientContact) {
      if (!appointmentForm.patientName.trim()) { setAppointmentError("Informe o nome do novo paciente."); return; }
      if (!validPostProcedurePhone(appointmentForm.phone.trim())) { setAppointmentError("Informe um telefone válido com DDD para o novo paciente."); return; }
    }
    const selectedService = services.find((service) => service.id === appointmentForm.serviceId);
    if (appointmentForm.serviceId && !selectedService) return;
    if (appointmentForm.additionalServices.some((item) => item.serviceId && !services.some((service) => service.id === item.serviceId))) return;
    const scheduledServices: AppointmentService[] = [
      ...(selectedService ? [{ id: appointments.find((item) => item.id === selectedAppointmentId)?.services?.[0]?.id ?? (selectedAppointmentId ? `scheduled-${selectedAppointmentId}` : id("scheduled-service")), serviceId: selectedService.id, name: selectedService.name, price: appointmentForm.servicePrice ?? selectedService.price, priceType: appointmentForm.servicePriceType ?? selectedService.priceType, durationMinutes: appointmentForm.serviceDurationMinutes ?? selectedService.durationMinutes }] : []),
      ...appointmentForm.additionalServices.filter((item) => item.serviceId).map((item) => ({ ...item, name: services.find((service) => service.id === item.serviceId)!.name }))
    ];
    const startsAt = `${appointmentForm.date}T${appointmentForm.hour.padStart(2, "0")}:${appointmentForm.minute}:00`;
    const endsAt = format(addMinutes(parseISO(startsAt), appointmentForm.durationMinutes), "yyyy-MM-dd'T'HH:mm:ss");
    const existing = appointments.find(item => item.id === selectedAppointmentId);
    if (!existing || existing.professionalId !== appointmentForm.professionalId || existing.startsAt !== startsAt || existing.endsAt !== endsAt || existing.eventType !== appointmentForm.eventType || existing.status === "Cancelado" && appointmentForm.status !== "Cancelado") {
      const error = appointmentAvailabilityError(professionals.find(item => item.id === appointmentForm.professionalId), appointments, startsAt, endsAt, selectedAppointmentId ?? undefined, appointmentForm.eventType);
      if (error) { setAppointmentError(error); return; }
    }
    let patientId = appointmentForm.patientId;
    if (!patientId && appointmentForm.patientName.trim()) {
      const created: Patient = {
        id: id("patient"),
        name: appointmentForm.patientName.trim(),
        gender: appointmentForm.gender,
        email: appointmentForm.email.trim(),
        phone: appointmentForm.phone.trim(),
        cpf: appointmentForm.cpf,
        birthDate: appointmentForm.birthDate,
        address: "",
        professionalId: appointmentForm.professionalId,
        futureCredit: 0,
        registrationDate: todayKey(),
        loyaltyPoints: 0,
        notes: appointmentForm.patientNotes
      };
      setPatients((current) => [...current, created]);
      patientId = created.id;
    } else if (patientId) {
      setPatients(current => current.map(patient => patient.id === patientId ? { ...patient, email: appointmentForm.email.trim(), gender: appointmentForm.gender } : patient));
    }
    const created: Appointment = {
      ...existing,
      id: selectedAppointmentId || id("appointment"),
      patientId,
      professionalId: appointmentForm.professionalId,
      procedureId: scheduledServices.length ? undefined : appointmentForm.procedureId || undefined,
      services: scheduledServices,
      serviceId: scheduledServices[0]?.serviceId,
      servicePrice: scheduledServices[0]?.price,
      servicePriceType: scheduledServices[0]?.priceType,
      financialEntryId: appointments.find((appointment) => appointment.id === selectedAppointmentId)?.financialEntryId,
      closedAccount: appointments.find((appointment) => appointment.id === selectedAppointmentId)?.closedAccount,
      accountClosed: appointments.find((appointment) => appointment.id === selectedAppointmentId)?.accountClosed,
      stockConsumption: appointments.find((appointment) => appointment.id === selectedAppointmentId)?.stockConsumption,
      giftConsumption: appointments.find((appointment) => appointment.id === selectedAppointmentId)?.giftConsumption,
      historicalImport: existing?.historicalImport,
      startsAt,
      endsAt,
      status: appointmentForm.status,
      eventType: appointmentForm.eventType,
      notes: appointmentForm.notes
    };
    setAppointments((current) => selectedAppointmentId ? current.map((appointment) => appointment.id === selectedAppointmentId ? created : appointment) : [...current, created]);
    setSelectedSlot(null);
    setSelectedAppointmentId(null);
    return created;
  }

  function openCheckout() {
    if (!appointmentForm.patientId && !appointmentForm.patientName.trim()) {
      setAppointmentError("Selecione um paciente ou informe o nome antes de fechar a conta.");
      return;
    }
    const appointment = saveAppointment();
    if (!appointment) return;
    setCheckoutDraft(makeCheckoutDraft(appointment, true));
  }

  function makeCheckoutDraft(appointment: Appointment, useAppointmentForm = false): CheckoutDraft {
    const service = services.find((item) => item.id === appointment.serviceId);
    const procedure = procedures.find((item) => item.id === appointment.procedureId || (service && serviceKey(item.name) === serviceKey(service.name)));
    const existing = appointment.closedAccount ?? entries.find((entry) => !entry.sourceAccountId && entry.accountClosed && (entry.id === appointment.financialEntryId || entry.appointmentId === appointment.id));
    const patient = patients.find((item) => item.id === appointment.patientId);
    const client: Patient = patient ?? { id: appointment.patientId ?? "", name: useAppointmentForm ? appointmentForm.patientName : "Paciente não encontrado", phone: useAppointmentForm ? appointmentForm.phone : "", cpf: useAppointmentForm ? appointmentForm.cpf : "", birthDate: useAppointmentForm ? appointmentForm.birthDate : "", registrationDate: todayKey(), notes: useAppointmentForm ? appointmentForm.patientNotes : "" };
    const scheduledServices = appointmentServices(appointment, services);
    const percent = professionals.find((item) => item.id === appointment.professionalId)?.commissionPercent ?? 0;
    const initialLines: ProcedureLine[] = scheduledServices.length ? scheduledServices.map((item) => ({ id: id("line"), serviceId: item.serviceId, manualProcedure: item.name, quantity: 1, servicePrice: item.price, productCost: 0, professionalPercent: percent, discount: 0 })) : service || procedure ? [{ id: id("line"), serviceId: service?.id,
      manualProcedure: service?.name ?? procedure?.name ?? "", quantity: 1,
      servicePrice: appointment.servicePrice ?? procedure?.price ?? 0, productCost: 0,
      professionalPercent: professionals.find((item) => item.id === appointment.professionalId)?.commissionPercent ?? 0, discount: 0 }] : [];
    const existingLines = existing?.procedureLines && (existing.procedureLines.length || appointment.closedAccount?.packageSessionUses?.length) ? existing.procedureLines : existing ? [entryToLine(existing)] : initialLines;
    const restoredItems = existing ? restoreCheckoutItems(existingLines, existing.products, procedures, services) : { lines: initialLines, products: [] };
    return { appointment, client: { ...client, ...(useAppointmentForm ? { email: appointmentForm.email.trim(), gender: appointmentForm.gender } : {}) }, professional: professionals.find((item) => item.id === appointment.professionalId),
      lines: distributeCheckoutDiscount(restoredItems.lines, existing?.commercialDiscount ?? 0), products: restoredItems.products, gifts: appointment.closedAccount?.gifts?.map((gift) => ({ ...gift })) ?? [], ultraformerShots: appointment.closedAccount?.ultraformerShots?.map(shot => ({ ...shot })) ?? [],
      payments: existing?.payments.map((payment) => ({ ...payment })) ?? [], entryId: existing?.id,
      packageSessionUses: appointment.closedAccount?.packageSessionUses?.map(use => ({ ...use })) ?? [],
      discountSplit: existing?.discountSplit ?? "Empresa e profissional dividem", notes: originalAppointmentNotes(existing?.notes ?? appointment.notes), checkoutNotes: appointment.closedAccount?.checkoutNotes ?? "",
      storedCreditPayments: appointment.closedAccount?.creditPayments, previousCreditAdded: appointment.closedAccount?.creditAdded ?? 0, clinicPatient: appointment.closedAccount?.clinicPatient, previousFutureCredit: futureCreditUsed(existing) };
  }

  function openAccountFromAgenda(appointmentId: string) {
    const appointment = appointments.find((item) => item.id === appointmentId);
    if (!appointment) return;
    if (!appointment.patientId) {
      openAppointment(appointmentId);
      setAppointmentError("Selecione um paciente antes de fechar a conta.");
      return;
    }
    setSelectedSlot(null);
    setSelectedAppointmentId(null);
    setCheckoutDraft(makeCheckoutDraft(appointment));
  }

  function viewClosedAccount(appointmentId: string) {
    const appointment = appointments.find((item) => item.id === appointmentId);
    if (!appointment) return;
    setAccountSummary({ draft: makeCheckoutDraft(appointment), closedAt: appointment.closedAccount?.closedAt,
      change: appointment.closedAccount?.change ?? 0 });
  }

  function updateAgendaStatus(appointmentId: string, status: "Confirmado" | "Cancelado" | "Aguardando confirmação") {
    const appointment = appointments.find(item => item.id === appointmentId);
    if (appointment?.status === "Cancelado" && status !== "Cancelado") {
      const error = appointmentAvailabilityError(professionals.find(item => item.id === appointment.professionalId), appointments, appointment.startsAt, appointment.endsAt, appointmentId, appointment.eventType);
      if (error) return error;
    }
    setAppointments((current) => current.map((appointment) => appointment.id === appointmentId ? { ...appointment, status } : appointment));
    return "";
  }

  function finishCheckout(result: CheckoutResult) {
    if (!checkoutDraft || (!result.products.length && !result.ultraformerShots.length && !(result.lines.length && result.lines.every(line => !!line.packageId) && !result.packageSessionUses.length) && !checkoutAllowsNoProducts([...result.lines, ...result.packageSessionUses.map(use => ({ serviceId: use.serviceId, manualProcedure: use.serviceName, quantity: use.quantity }))], services))) return;
    const currentAppointment = appointments.find((appointment) => appointment.id === checkoutDraft.appointment.id);
    if (!currentAppointment?.patientId) return;
    if (currentAppointment.status === "Cancelado") {
      const error = appointmentAvailabilityError(professionals.find(item => item.id === currentAppointment.professionalId), appointments, currentAppointment.startsAt, currentAppointment.endsAt, currentAppointment.id, currentAppointment.eventType);
      if (error) { window.alert(error); return; }
    }
    const previousAccount = currentAppointment.closedAccount ?? entries.find((entry) => !entry.sourceAccountId && entry.accountClosed && entry.id === checkoutDraft.entryId);
    const creditBalance=Number(patients.find(patient=>patient.id===currentAppointment.patientId)?.futureCredit)||0;
    if(creditBalance+futureCreditUsed(previousAccount)-(currentAppointment.closedAccount?.creditAdded??0)+result.creditAdded-result.payments.filter(payment=>payment.method==="Crédito Futuro").reduce((sum,payment)=>sum+payment.amount,0)<-0.001){window.alert("O crédito deste fechamento já foi utilizado. Estorne primeiro a conta em que ele foi usado.");return;}
    const accountId = previousAccount?.id ?? result.accountId;
    const professional = professionals.find((item) => item.id === currentAppointment.professionalId);
    const first = result.lines[0];
    const account: ClosedAccount = {
      id: accountId, appointmentId: currentAppointment.id, patientId: currentAppointment.patientId,
      professionalId: currentAppointment.professionalId, accountClosed: true, balanceDue: result.balanceDue,
      closedAt: new Date().toISOString(), change: result.change, creditAdded: result.creditAdded, creditPayments: result.creditPayments.map(payment=>({...payment,fee:payment.method === "Crédito" ? calculateCardFee(payment.amount,payment.cardBrand,payment.installments) : payment.method === "Débito" ? calculateDebitFee(payment.amount) : 0})), clinicPatient: result.clinicPatient,
      procedureLines: result.lines.map((line) => ({ ...line })), products: result.products.map((product) => ({ ...product })), gifts: result.gifts.map((gift) => ({ ...gift })), ultraformerShots: result.ultraformerShots.map(shot => ({ ...shot })),
      packageSessionUses: result.packageSessionUses.map(use => ({ ...use })),
      procedureId: undefined, manualProcedure: first?.manualProcedure, quantity: first?.quantity ?? 1,
      servicePrice: first?.servicePrice ?? 0, productCost: 0, machineFee: 0,
      commercialDiscount: result.discount, discountSplit: checkoutDraft.discountSplit,
      professionalPercent: result.lines.some(line => line.packageId) ? professionalPercentForEntry({ procedureLines: result.lines, servicePrice: first?.servicePrice ?? 0, quantity: first?.quantity ?? 1, professionalPercent: checkoutCommission(professional?.commissionPercent ?? 0,result.clinicPatient) }) : checkoutCommission(professional?.commissionPercent ?? 0,result.clinicPatient),
      date: currentAppointment.startsAt.slice(0, 10), notes: checkoutDraft.notes, checkoutNotes: result.checkoutNotes,
      payments: result.payments.map((payment) => ({ ...payment, discount: 0,
        fee: payment.method === "Crédito" ? calculateCardFee(payment.amount, payment.cardBrand, payment.installments)
          : payment.method === "Débito" ? calculateDebitFee(payment.amount) : 0 }))
    };
    const packageError = packageSessionError(appointments.map(item => item.id === currentAppointment.id ? { ...item, accountClosed: true, closedAccount: account } : item));
    if (packageError) { window.alert(packageError); return; }
    let nextTips: UltraformerTip[];
    try { nextTips = applyCheckoutUltraformer(ultraformerTips, { ...currentAppointment, accountClosed: true, closedAccount: account }, result.client.name.trim(), professional?.name ?? "Profissional", { id: currentUser.id ?? currentUser.login, login: currentUser.login, name: currentUser.name?.trim() || currentUser.login }); }
    catch (error) { window.alert(error instanceof Error ? error.message : "Confira os disparos do Ultraformer."); return; }
    setUltraformerTips(nextTips);
    // Generate once. Editing either record afterward never overwrites the other.
    const generated = entries.find((entry) => entry.sourceAccountId === accountId);
    const procedureEntry = result.total > 0 ? generated ?? procedureEntryFromAccount(account, procedures, professional) : undefined;
    account.generatedEntryId = procedureEntry?.id;
    const legacyEntryId = !currentAppointment.closedAccount ? previousAccount?.id : undefined;
    setEntries((current) => {
      const preserved = current.filter((entry) => entry.id !== legacyEntryId && (result.total > 0 || entry.sourceAccountId !== accountId));
      return procedureEntry && !preserved.some((entry) => entry.id === procedureEntry.id) ? [procedureEntry, ...preserved] : preserved;
    });
    const consumesStock = result.total > 0 || isPackageSessionTreatment(account);
    const stockUpdate = applyCheckoutInventory(inventory, currentAppointment.stockConsumption, checkoutStockProducts(result.products, consumesStock));
    setInventory(stockUpdate.inventory);
    const giftUpdate = applyCheckoutGifts(gifts, currentAppointment.giftConsumption ?? currentAppointment.closedAccount?.gifts, consumesStock ? result.gifts : []);
    setGifts(giftUpdate.gifts);
    const creditAdjustments = new Map<string, number>();
    if (previousAccount) creditAdjustments.set(previousAccount.patientId, futureCreditUsed(previousAccount)-(currentAppointment.closedAccount?.creditAdded ?? 0));
    creditAdjustments.set(account.patientId, (creditAdjustments.get(account.patientId) ?? 0) - futureCreditUsed(account) + result.creditAdded);
    setPatients((current) => current.map((patient) => {
      const adjustment = creditAdjustments.get(patient.id) ?? 0;
      if (patient.id !== account.patientId && !adjustment) return patient;
      return { ...patient,
        ...(patient.id === account.patientId ? { name: result.client.name.trim(), phone: result.client.phone, email: result.client.email } : {}),
        futureCredit: Math.max(0, (Number(patient.futureCredit) || 0) + adjustment) };
    }));
    const revenue = makeRevenueFromFinancialEntry(account, result.client.name);
    const fee = makeMachineFeeCost(account, result.client.name);
    setRevenues((current) => [...(result.total > 0 || result.creditAdded > 0 ? [revenue] : []), ...current.filter((item) => item.sourceFinancialEntryId !== accountId)]);
    setCosts((current) => { const preserved = current.filter((item) => item.sourceFinancialEntryId !== accountId); return fee ? [fee, ...preserved] : preserved; });
    setAppointments((current) => current.map((appointment) => appointment.id === currentAppointment.id
      ? { ...appointment, status: "Finalizado", financialEntryId: procedureEntry?.id, closedAccount: account,
        accountClosed: true, stockConsumption: stockUpdate.consumption, giftConsumption: giftUpdate.consumption } : appointment));
    setCheckoutConfirmation({ appointmentId: currentAppointment.id, accountId: account.id });
    setCheckoutDraft(null);
    setActiveTab("Agenda");
  }

  function deleteClosedAccount(appointmentId: string) {
    setCheckoutConfirmation(current => current?.appointmentId === appointmentId ? null : current);
    const appointment = appointments.find((item) => item.id === appointmentId);
    if (!appointment) return false;
    const account = appointment.closedAccount ?? entries.find((entry) => entry.accountClosed && (entry.id === appointment.financialEntryId || entry.appointmentId === appointment.id));
    if (!appointment.accountClosed && !account) return false;
    const packageError = packageSessionError(appointments.map(item => item.id === appointmentId ? { ...item, accountClosed: false, closedAccount: undefined } : item));
    if (packageError) { window.alert(packageError); return false; }
    const existingCredit = Number(patients.find(item=>item.id===(account?.patientId??appointment.patientId))?.futureCredit)||0;
    if(existingCredit+futureCreditUsed(account)<(appointment.closedAccount?.creditAdded??0)){window.alert("O crédito deste fechamento já foi utilizado. Estorne primeiro a conta em que ele foi usado.");return false;}
    const linked = entries.filter((entry) => account ? entry.sourceAccountId === account.id || entry.id === account.id || entry.id === appointment.closedAccount?.generatedEntryId : entry.id === appointment.financialEntryId);
    const removedIds = new Set(linked.map((entry) => entry.id));
    if (account) removedIds.add(account.id);
    setEntries((current) => current.filter((entry) => !removedIds.has(entry.id)));
    setRevenues((current) => current.filter((revenue) => !removedIds.has(revenue.sourceFinancialEntryId ?? "")));
    setCosts((current) => current.filter((cost) => !removedIds.has(cost.sourceFinancialEntryId ?? "")));
    const consumed = appointment.closedAccount || appointment.stockConsumption
      ? appointmentStockConsumption(appointment) : stockConsumptionFor(account?.products ?? []);
    setInventory(applyCheckoutInventory(inventory, consumed, []).inventory);
    setGifts(applyCheckoutGifts(gifts, appointment.giftConsumption ?? appointment.closedAccount?.gifts, []).gifts);
    setUltraformerTips(applyCheckoutUltraformer(ultraformerTips, { ...appointment, accountClosed: false, closedAccount: undefined }, "", "", undefined));
    const credit = futureCreditUsed(account) - (appointment.closedAccount?.creditAdded ?? 0) + linked.filter((entry) => !entry.sourceAccountId && entry.id !== account?.id).reduce((sum, entry) => sum + futureCreditUsed(entry), 0);
    if (credit) setPatients((current) => current.map((patient) => patient.id === (account?.patientId ?? appointment.patientId) ? { ...patient, futureCredit: (Number(patient.futureCredit) || 0) + credit } : patient));
    setAppointments((current) => current.map((item) => item.id === appointment.id
      ? { ...item, status: "Agendado", accountClosed: false, closedAccount: undefined, financialEntryId: undefined, stockConsumption: [], giftConsumption: [], invoice: undefined } : item));
    setAppointmentForm((current) => ({ ...current, status: "Agendado" }));
    setCheckoutDraft(null);
    setAccountSummary(null);
    return true;
  }

  function deleteSelectedAppointment() {
    if (!selectedAppointmentId) return;
    const selected = appointments.find(appointment => appointment.id === selectedAppointmentId);
    if (selected?.accountClosed && !deleteClosedAccount(selectedAppointmentId)) return;
    setAppointments((current) => current.filter((appointment) => appointment.id !== selectedAppointmentId));
    setSelectedAppointmentId(null);
    setSelectedSlot(null);
  }

  function saveEntry(source: typeof entryForm) {
    if (!source.professionalId) return;
    let patientId = source.patientId;
    if (!patientId && source.patientName.trim()) {
      const created: Patient = {
        id: id("patient"),
        name: source.patientName.trim(),
        gender: "Não informado",
        phone: "",
        cpf: "",
        birthDate: "",
        address: "",
        professionalId: source.professionalId,
        futureCredit: 0,
        registrationDate: todayKey(),
        loyaltyPoints: 0,
        notes: "Paciente criado pelo lançamento financeiro."
      };
      setPatients((current) => [...current, created]);
      patientId = created.id;
    }
    if (!patientId) return;
    const legacyPaymentDiscount = source.payments.reduce((sum, payment) => sum + (Number(payment.discount) || 0), 0);
    const normalizedPayments = source.payments.map((payment) => ({
      ...payment,
      id: payment.id === "pay-new" ? id("payment") : payment.id,
      fee: payment.method === "Crédito"
        ? calculateCardFee(Number(payment.amount), payment.cardBrand, payment.installments)
        : payment.method === "Débito"
          ? calculateDebitFee(Number(payment.amount))
          : 0,
      cardBrand: payment.method === "Crédito" ? payment.cardBrand : undefined,
      installments: payment.method === "Crédito" ? Number(payment.installments) || 1 : 1,
      discount: 0
    }));
    const created: FinancialEntry = {
      id: source.id || id("entry"),
      appointmentId: source.appointmentId,
      sourceAccountId: source.sourceAccountId,
      accountClosed: source.accountClosed,
      products: source.products?.map((product) => ({ ...product })),
      balanceDue: source.accountClosed ? Math.max(0, Math.round((calculateEntry(source).grossRevenue - (Number(source.commercialDiscount) || 0) - legacyPaymentDiscount - normalizedPayments.reduce((sum, payment) => sum + payment.amount, 0)) * 100) / 100) : source.balanceDue,
      patientId,
      professionalId: source.professionalId,
      procedureId: source.procedureLines[0]?.procedureId || source.procedureId || undefined,
      manualProcedure: source.procedureLines[0]?.manualProcedure || source.manualProcedure,
      quantity: Number(source.procedureLines[0]?.quantity ?? source.quantity) || 1,
      servicePrice: Number(source.procedureLines[0]?.servicePrice ?? source.servicePrice) || 0,
      productCost: Number(source.procedureLines[0]?.productCost ?? source.productCost) || 0,
      machineFee: 0,
      commercialDiscount: (Number(source.commercialDiscount) || 0) + legacyPaymentDiscount,
      discountSplit: source.discountSplit,
      professionalPercent: Number(source.procedureLines[0]?.professionalPercent ?? source.professionalPercent) || 0,
      procedureLines: source.procedureLines.map((line) => ({
        ...line,
        id: line.id || id("line"),
        quantity: Number(line.quantity) || 1,
        servicePrice: Number(line.servicePrice) || 0,
        productCost: Number(line.productCost) || 0,
        professionalPercent: Number(line.professionalPercent) || 0
      })),
      date: source.date,
      notes: source.notes,
      payments: source.accountClosed ? normalizedPayments : normalizedPayments.length ? normalizedPayments : [{ ...blankPayment, id: id("payment"), amount: Number(source.servicePrice) || 0 }]
    };
    const previousEntry = entries.find((entry) => entry.id === source.id);
    const adjustments = new Map<string, number>();
    if (previousEntry && !previousEntry.sourceAccountId) adjustments.set(previousEntry.patientId, futureCreditUsed(previousEntry));
    if (!created.sourceAccountId) adjustments.set(patientId, (adjustments.get(patientId) ?? 0) - futureCreditUsed(created));
    if (adjustments.size) {
      setPatients((current) => current.map((patient) => {
        const adjustment = adjustments.get(patient.id) ?? 0;
        return adjustment ? { ...patient, futureCredit: Math.max(0, Number(patient.futureCredit) + adjustment) } : patient;
      }));
    }
    const resolvedPatientName = source.patientName.trim() || patients.find((patient) => patient.id === patientId)?.name || "";
    const linkedRevenue = makeRevenueFromFinancialEntry(created, resolvedPatientName);
    const linkedMachineFeeCost = makeMachineFeeCost(created, resolvedPatientName);
    // The account already records the actual payment; its procedure ledger must not duplicate it.
    if (!created.sourceAccountId) setRevenues((current) => [linkedRevenue, ...current.filter((revenue) => revenue.sourceFinancialEntryId !== created.id)]);
    setCosts((current) => {
      const withoutCurrentFee = current.filter((cost) => cost.sourceFinancialEntryId !== created.id);
      return !created.sourceAccountId && linkedMachineFeeCost ? [linkedMachineFeeCost, ...withoutCurrentFee] : withoutCurrentFee;
    });
    setEntries((current) => source.id ? current.map((entry) => entry.id === source.id ? created : entry) : [created, ...current]);
    setEntryForm(makeEntryForm());
    return created;
  }

  function deleteEntry(entryId: string) {
    const entry = entries.find((item) => item.id === entryId);
    if (entry && !entry.sourceAccountId) {
      const used = futureCreditUsed(entry);
      if (used) {
        setPatients((current) => current.map((patient) => patient.id === entry.patientId ? { ...patient, futureCredit: (Number(patient.futureCredit) || 0) + used } : patient));
      }
    }
    setEntries((current) => current.filter((entry) => entry.id !== entryId));
    setRevenues((current) => current.filter((revenue) => revenue.sourceFinancialEntryId !== entryId));
    setCosts((current) => current.filter((cost) => cost.sourceFinancialEntryId !== entryId));
  }

  function exportExcel() {
    import("xlsx").then((xlsx) => {
      const rows = filteredEntries(accounting.entries, selectedMonth, professionalFilter).map((entry) => {
        const summary = calculateEntry(entry);
        return {
          Data: formatDate(entry.date),
          Profissional: professionalName(entry.professionalId),
          Paciente: patientName(entry.patientId),
          Procedimento: procedureName(entry),
          "Custo total": summary.productCost,
          "Preço": summary.grossRevenue,
          "Taxa/desconto": summary.machineFee + summary.discount,
          "Valor recebido": summary.received,
          "Lucro base": summary.baseProfit,
          "Valor profissional": summary.professionalValue,
          "Valor empresa": summary.companyValue
        };
      });
      const worksheet = xlsx.utils.json_to_sheet(rows);
      const workbook = xlsx.utils.book_new();
      xlsx.utils.book_append_sheet(workbook, worksheet, "Lançamentos");
      xlsx.writeFile(workbook, `avvi-lancamentos-${selectedMonth}.xlsx`);
    });
  }

  async function savePatientReceiptPdf(receipt: Receipt) {
    const professional = professionals.find((item) => item.id === receipt.professionalId);
    try {
      const logo = await imageToDataUrl("/logo-avvi.png");
      if (!logo) throw new Error("Não foi possível carregar o logo. Tente gerar o recibo novamente.");
      const doc = createPatientReceiptPdf(receipt, professional?.name ?? "", logo);
      doc.save(`recibo-avvi-${receipt.patientName || "paciente"}.pdf`);
      return true;
    } catch {
      window.alert("Não foi possível gerar o PDF do recibo com o logo. Tente novamente.");
      return false;
    }
  }

  async function generateReceipt() {
    if (receiptBusy) return;
    const selected = (receiptForm.services ?? []).filter(service => service.serviceId);
    const payments = receiptPayments(receiptForm).map(payment => ({ ...payment, amount: Math.round(payment.amount * 100) / 100 }));
    if (!receiptForm.patientName.trim()) { window.alert("Informe o nome do paciente."); return; }
    if (payments.some(payment => !Number.isFinite(payment.amount) || payment.amount <= 0) || !payments.length) { window.alert("Informe um valor maior que zero em cada forma de pagamento."); return; }
    if (payments.some(payment => payment.method !== "Crédito Futuro") && !selected.length) { window.alert("Selecione pelo menos um serviço para o recibo."); return; }
    const receipt = { ...receiptForm, services: selected, procedure: selected.map(service => service.name).join("; "), payments, paymentMethod: payments[0].method, id: id("receipt"), amount: receiptPaymentTotal(payments) };
    setReceiptBusy(true);
    try {
      if (await savePatientReceiptPdf(receipt)) {
        setReceipts((current) => [receipt, ...current]);
        setReceiptForm({...makeReceiptForm(), id: id("receipt-form")});
      }
    } finally { setReceiptBusy(false); }
  }

  async function saveProfessionalReceiptPdf(selectedEntries: FinancialEntry[], professionalId: string, issuedAt: string, issuedReceipt?: ProfessionalPaymentReceipt) {
    const professional = professionals.find((item) => item.id === professionalId);
    const receiptRows = selectedEntries.flatMap((entry) => professionalReceiptProcedureRows(
      entry,
      (line) => procedures.find((procedure) => procedure.id === line.procedureId)?.name || line.manualProcedure || procedureName(entry)
    ).map((row) => ({ entry, row })));
    const total = moneyRound(receiptRows.reduce((sum, item) => sum + item.row.professionalValue, 0));
    const totalPaid = moneyRound(receiptRows.reduce((sum, item) => sum + item.row.received, 0));
    const totalProductCost = receiptRows.reduce((sum, item) => sum + item.row.cost, 0);
    const totalMachineFee = receiptRows.reduce((sum, item) => sum + item.row.fee, 0);
    const totalDiscount = receiptRows.reduce((sum, item) => sum + item.row.discount, 0);
    const totalCost = moneyRound(totalProductCost + totalDiscount + totalMachineFee);
    const totalProfit = moneyRound(receiptRows.reduce((sum, item) => sum + item.row.profit, 0));
    const doc = new jsPDF();
    const logo = await imageToDataUrl("/logo-avvi.png");
    if (logo) {
      doc.addImage(logo, "PNG", 90, 12, 30, 13);
    }
    doc.setFontSize(18);
    doc.text("Recibo de Pagamento Profissional", 105, 36, { align: "center" });
    doc.setFontSize(12);
    doc.setDrawColor(184, 134, 43);
    doc.line(20, 42, 190, 42);
    doc.setDrawColor(0, 0, 0);
    doc.text(`Profissional: ${issuedReceipt?.professionalName ?? professional?.name ?? "Selecionadas"}`, 20, 54);
    doc.text(`Data de emissão: ${formatDate(issuedAt)}`, 20, 64);
    doc.setFontSize(14);
    if (issuedReceipt && moneyRound(issuedReceipt.total) !== total) {
      doc.text(`Total registrado na emissão: ${currency(issuedReceipt.total)}`, 20, 78);
      doc.setFontSize(9);
      doc.text("Segunda via com o valor registrado no recibo original.", 20, 90);
      const columns = ["Data", "Paciente", "Procedimento"];
      const widths = [28, 66, 86];
      let y = 102 + drawPdfRow(doc, columns, widths, 15, 102, true, true);
      for (const entry of selectedEntries) {
        if (y > 252) {
          doc.addPage();
          y = 24 + drawPdfRow(doc, columns, widths, 15, 24, true, true);
        }
        y += drawPdfRow(doc, [formatDate(entry.date), patientName(entry.patientId), procedureName(entry)], widths, 15, y, false, true);
      }
      doc.save(`pagamento-profissional-${issuedReceipt.professionalName}.pdf`);
      return issuedReceipt.total;
    }
    doc.text(`Total a pagar: ${currency(total)}`, 20, 78);
    doc.setFontSize(9);
    let y = 94;
    y += drawProfessionalReceiptSummary(doc, {
      productCost: totalProductCost,
      totalCost,
      totalPaid,
      totalMachineFee,
      totalDiscount,
      totalProfit,
      professionalValue: total
    }, 10, y);
    y += 7;
    const headers = ["Data", "Paciente", "Produto", "Qtd", "Recebido", "Custo", "Taxa", "Desc.", "Lucro", "%", "V. Prof."];
    const widths = [14, 24, 35, 8, 17, 17, 15, 15, 17, 9, 17];
    y += drawPdfRow(doc, headers, widths, 10, y, true, true);
    receiptRows.forEach(({ entry, row }) => {
      if (y > 252) {
        doc.addPage();
        y = 24;
        y += drawPdfRow(doc, headers, widths, 10, y, true, true);
      }
      y += drawPdfRow(doc, [
        formatDate(entry.date),
        patientName(entry.patientId),
        row.procedure,
        String(row.quantity),
        currency(row.received),
        currency(row.cost),
        currency(row.fee),
        currency(row.discount),
        currency(row.profit),
        `${row.professionalPercent.toLocaleString("pt-BR", { maximumFractionDigits: 2 })}%`,
        currency(row.professionalValue)
      ], widths, 10, y, false, true);
    });
    y = drawProfessionalReceiptFormulas(doc, y + 6);
    y = Math.min(y + 20, 268);
    doc.line(55, y, 155, y);
    doc.text("Assinatura da profissional", 78, y + 8);
    doc.save(`pagamento-profissional-${professional?.name ?? "avvi"}.pdf`);
    return total;
  }

  async function generateProfessionalReceipt() {
    const selectedEntries = accounting.entries.filter((entry) => selectedProfessionalEntryIds.includes(entry.id));
    if (!selectedEntries.length) return;
    const alreadyReceipted = professionalReceipts.flatMap((receipt) => receipt.entryIds);
    const duplicatedEntry = selectedEntries.find((entry) => alreadyReceipted.includes(entry.id));
    if (duplicatedEntry) {
      window.alert("Um ou mais serviços selecionados já fazem parte de um recibo profissional. Exclua o recibo anterior para gerar novamente.");
      return;
    }
    const firstProfessionalId = professionalPaymentFilter !== "todos" ? professionalPaymentFilter : selectedEntries[0].professionalId;
    const professional = professionals.find((item) => item.id === firstProfessionalId);
    const issuedAt = selectedEntries
      .map((entry) => entry.date)
      .sort()
      .at(-1) ?? format(new Date(), "yyyy-MM-dd");
    const total = await saveProfessionalReceiptPdf(selectedEntries, firstProfessionalId, issuedAt);
    const receipt: ProfessionalPaymentReceipt = {
      id: id("professional-receipt"),
      date: issuedAt,
      professionalId: firstProfessionalId,
      professionalName: professional?.name ?? "Selecionadas",
      total,
      entryIds: selectedEntries.map((entry) => entry.id)
    };
    setProfessionalReceipts((current) => [receipt, ...current]);
    setCosts((current) => [{
      id: id("cost"),
      name: `Pagamento profissional - ${receipt.professionalName}`,
      costType: "Pagamento profissional",
      professionalName: costProfessionalValue({professionalName:receipt.professionalName,name:""},professionals),
      category: "Custos variáveis",
      value: total,
      dueDate: issuedAt,
      status: "Pago",
      paymentMethod: "Pix",
      replicateMonths: 0,
      creditInstallments: 1,
      professionalReceiptId: receipt.id,
      notes: ""
    }, ...current]);
    setSelectedProfessionalEntryIds([]);
  }

  async function reopenProfessionalReceipt(receiptId: string) {
    const receipt = professionalReceipts.find((item) => item.id === receiptId);
    if (!receipt) return;
    const receiptEntries = entries.filter((entry) => receipt.entryIds.includes(entry.id));
    if (!receiptEntries.length) {
      window.alert("Não encontrei os lançamentos deste recibo para abrir o PDF novamente.");
      return;
    }
    await saveProfessionalReceiptPdf(receiptEntries, receipt.professionalId, receipt.date, receipt);
  }

  function deleteProfessionalReceipt(receiptId: string) {
    setProfessionalReceipts((current) => current.filter((receipt) => receipt.id !== receiptId));
    setCosts((current) => current.filter((cost) => cost.professionalReceiptId !== receiptId));
  }

  function saveProcedure() {
    const comboItems = procedureForm.comboItems;
    const price = comboItems ? 0 : Number(procedureForm.price) || 0;
    const productCost = comboItems
      ? comboProductCost(comboItems, procedures)
      : Number(procedureForm.productCost ?? procedureForm.averageCost) || 0;
    const taxPercent = comboItems ? 0 : Number(procedureForm.taxPercent) || 0;
    const clinicCost = comboItems ? 0 : Number(procedureForm.clinicCost) || 0;
    const taxValue = price * (taxPercent / 100);
    const saved = {
      ...procedureForm,
      id: procedureForm.id || id("procedure"),
      price,
      productCost,
      taxPercent,
      clinicCost,
      averageCost: productCost + taxValue + clinicCost,
      professionalPercent: Number(procedureForm.professionalPercent)
    };
    setProcedures((current) => procedureForm.id ? current.map((procedure) => procedure.id === procedureForm.id ? saved : procedure) : [saved, ...current]);
    setProcedureForm(makeProcedureForm());
  }

  function saveProfessional() {
    if (!canManageProfessional(currentUser, professionalForm.id)) return;
    const saved = {
      ...professionalForm,
      id: professionalForm.id || id("professional"),
      commissionPercent: userRole === "admin" ? Number(professionalForm.commissionPercent) || 0 : professionals.find(item => item.id === professionalForm.id)?.commissionPercent ?? 0,
      monthlyGoal: Number(professionalForm.monthlyGoal) || 0
    };
    setProfessionals((current) => professionalForm.id ? current.map((professional) => professional.id === professionalForm.id ? { ...saved, avatarDataUrl: professional.avatarDataUrl } : professional) : [saved, ...current]);
    setProfessionalForm(makeProfessionalForm());
  }

  function saveCost() {
    const base = { ...costForm, name: costForm.name.trim() || costForm.notes.trim() || "Custo sem nome", value: Number(costForm.value) || 0, replicateMonths: Number(costForm.replicateMonths) || 0, creditInstallments: Number(costForm.creditInstallments) || 1 };
    const saved = createCostRecords(base, () => id("cost"));
    setCosts((current) => costForm.id ? current.map((cost) => cost.id === costForm.id ? base : cost) : [...saved, ...current]);
    setCostForm(makeCostForm());
  }

  function patientName(patientId?: string) {
    return patients.find((patient) => patient.id === patientId)?.name ?? "-";
  }

  function professionalName(professionalId?: string) {
    return professionals.find((professional) => professional.id === professionalId)?.name ?? "-";
  }

  function procedureName(entry: FinancialEntry | Appointment) {
    if ("procedureLines" in entry && entry.procedureLines?.length) {
      return entry.procedureLines.map((line) => procedures.find((procedure) => procedure.id === line.procedureId)?.name ?? line.manualProcedure ?? "-").join(" + ");
    }
    const procedureId = "procedureId" in entry ? entry.procedureId : undefined;
    const manual = "manualProcedure" in entry ? entry.manualProcedure : undefined;
    return procedures.find((procedure) => procedure.id === procedureId)?.name ?? manual ?? "-";
  }

  if (!isAuthenticated) {
    return (
      <main className="grid min-h-screen place-items-center bg-[#f5f6f8] px-4">
        <section className="w-full max-w-md rounded-2xl border border-white/70 bg-white/90 p-8 text-center shadow-panel backdrop-blur">
          <Image src="/logo-avvi.png" alt="AVVI Clínica" width={240} height={100} className="mx-auto h-24 w-auto object-contain" priority />
          <p className="mt-4 text-xs font-bold uppercase tracking-[0.18em] text-avvi-blue">Gestão integrada</p>
          <h1 className="mt-3 text-2xl font-bold text-avvi-ink">Acesse o sistema</h1>
          <div className="mt-6 space-y-3 text-left">
            <FormField label="Login">
              <input className="input" value={loginForm.login} onChange={(event) => setLoginForm({ ...loginForm, login: event.target.value })} placeholder="email@avviclinica.com" />
            </FormField>
            <FormField label="Senha">
              <div className="relative">
                <input className="input pr-11" type={showPassword ? "text" : "password"} value={loginForm.password} onChange={(event) => setLoginForm({ ...loginForm, password: event.target.value })} placeholder="Senha" onKeyDown={(event) => { if (event.key === "Enter") handleLogin(); }} />
                <button type="button" onClick={() => setShowPassword((current) => !current)} className="absolute right-2 top-1/2 -translate-y-1/2 rounded-md p-2 text-slate-500 hover:bg-avvi-soft hover:text-avvi-blue" title={showPassword ? "Ocultar senha" : "Mostrar senha"}>
                  {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                </button>
              </div>
            </FormField>
            <label className="flex items-center gap-2 text-sm font-semibold text-slate-600">
              <input
                type="checkbox"
                checked={rememberPassword}
                onChange={(event) => {
                  setRememberPassword(event.target.checked);
                  if (!event.target.checked && typeof window !== "undefined") {
                    window.localStorage.removeItem(savedLoginKey);
                  }
                }}
                className="h-4 w-4 accent-[#b8862b]"
              />
              Salvar senha neste navegador
            </label>
          </div>
          {loginError && <p className="mt-3 text-sm font-bold text-avvi-red">{loginError}</p>}
          <button onClick={handleLogin} className="mt-5 w-full rounded-lg bg-avvi-blue px-5 py-3 font-bold text-white shadow-sm transition hover:-translate-y-0.5 hover:shadow-panel">Entrar</button>
        </section>
      </main>
    );
  }

  if (!isDataReady) return <main className="grid min-h-screen place-items-center bg-[#f5f6f8] p-6"><div role="status" className="rounded-2xl bg-white p-6 text-center shadow-panel"><p className="font-bold text-avvi-blue">Carregando os dados da clínica…</p><p className="mt-2 text-sm text-slate-600">Aguarde a consulta à nuvem antes de editar.</p></div></main>;

  return (
    <main className="min-h-screen bg-transparent">
      <div className="flex w-full">
        <aside data-expanded={!!openSidebarGroup} className={`avvi-sidebar fixed left-0 top-0 z-40 hidden h-dvh shrink-0 border-r border-white/70 bg-white/90 shadow-panel backdrop-blur-xl transition-[width] duration-150 motion-reduce:transition-none lg:block ${openSidebarGroup ? "w-64 p-3" : "w-[4.5rem] p-2"}`}>
          <div className="flex h-full flex-col">
            <div className="avvi-sidebar-brand shrink-0 text-center">
              <Image src="/logo-avvi.png" alt="AVVI Clínica" width={200} height={82} className="mx-auto w-auto object-contain" priority />
              {openSidebarGroup && <p className="mt-0.5 text-[9px] font-semibold uppercase tracking-[0.16em] text-avvi-blue">Gestão integrada</p>}
            </div>
            {openSidebarGroup && <button type="button" aria-label="Recolher menu" onClick={() => setOpenSidebarGroup(null)} className="mb-2 flex shrink-0 items-center justify-end gap-1 rounded-lg px-2 py-1 text-[10px] font-semibold text-slate-500 hover:bg-avvi-soft"><ChevronLeft size={16}/></button>}
            <nav aria-label="Menu principal" className="avvi-sidebar-nav min-h-0 flex-1">
              {sidebarGroups.map(group => {
                const items = group.tabs.flatMap(value => availableTabs.filter(tab => tab.id === value));
                if (!items.length) return null;
                return <SidebarGroup key={group.label} label={group.label} icon={group.icon} compact={!openSidebarGroup} active={group.tabs.includes(activeTab)} open={openSidebarGroup === group.label} onToggle={() => setOpenSidebarGroup(group.label)}>
                  {items.map(tab => { const Icon = tab.icon; return <button key={tab.id} onClick={() => changeTab(tab.id)} aria-current={activeTab === tab.id ? "page" : undefined} className={`avvi-sidebar-link flex w-full shrink-0 items-center gap-2 rounded-lg px-2.5 text-left font-semibold transition ${activeTab === tab.id ? "bg-avvi-blue text-white shadow-sm" : "text-slate-600 hover:bg-avvi-soft hover:text-avvi-blue"}`}><Icon size={15}/><span>{tabLabel(tab.id)}</span></button>; })}
                </SidebarGroup>;
              })}
            </nav>
            <div className="avvi-sidebar-footer shrink-0">
              <ThemeToggle compact={!openSidebarGroup} />
              <div aria-label="Perfil do usuário" title={`${currentUser.name || currentUser.login} · ${userRole === "admin" ? "Administrador" : "Usuário padrão"}`} className={`rounded border border-[#eadcc4] bg-avvi-soft text-slate-600 ${openSidebarGroup ? "truncate px-2 text-[10px] font-semibold leading-[20px]" : "grid h-8 place-items-center"}`}>
                {openSidebarGroup ? currentUser.login === "admin" ? "Perfil Administrador" : `Perfil ${userRole === "admin" ? "Administrador" : "Usuário padrão"} · ${currentUser.login}` : <UserRound size={16}/>}
              </div>
              <button aria-label="Sair" onClick={handleLogout} disabled={isSyncing} className={`flex w-full items-center justify-center gap-2 rounded-lg border border-red-100 bg-white px-3 text-[11px] font-bold text-avvi-red transition hover:bg-red-50 ${openSidebarGroup ? "h-[26px]" : "h-9"}`} title="Sair do sistema">
                <LogOut size={15} />
                {openSidebarGroup && <span>Sair</span>}
              </button>
            </div>
          </div>
        </aside>

        <section className={`min-w-0 flex-1 transition-[margin-left] duration-150 motion-reduce:transition-none ${openSidebarGroup ? "lg:ml-64" : "lg:ml-[4.5rem]"} ${isAppointmentConsultation ? "min-h-dvh bg-white px-3 pt-4" : ["Agenda", "Ultraformer MPT"].includes(activeTab) ? "flex h-dvh min-h-0 flex-col overflow-hidden px-2 py-2 lg:px-4" : "px-4 py-5 lg:px-7"}`}>
          {isAppointmentConsultation ? (
            <header className="mb-[18px] flex items-center justify-between border-b border-dashed border-avvi-line pb-1">
              <h2 className="text-sm font-bold text-avvi-blue">Consulta de Agendamentos</h2>
              <div className="w-9 lg:hidden"><ThemeToggle compact /></div>
            </header>
          ) : <Header activeTab={activeTab} compact={["Agenda", "Ultraformer MPT"].includes(activeTab)} />}
          {!availableTabs.length && <Panel><p className="text-sm text-slate-600">Nenhuma aba foi autorizada para esta conta. Solicite o acesso ao administrador.</p></Panel>}
          {canAccessTab(currentUser, "Follow Up") && activeTab === "Follow Up" && <FollowUpNavigation tab={followUpTab} change={setFollowUpTab} />}
          {syncError && !((activeTab === "Simulação" || activeTab === "Follow Up" && (followUpTab === "Testes WhatsApp" || isMetaReviewer(currentUser))) && !isSupabaseConfigured && syncError.startsWith("Supabase não configurado.")) && (
            <div role="alert" className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-semibold text-avvi-red">
              <span>{syncError}</span>
              {isSupabaseConfigured && <button onClick={retrySaving} disabled={isSyncing} className="rounded-md border border-red-200 bg-white px-3 py-1.5 text-xs font-bold text-avvi-red disabled:cursor-not-allowed disabled:opacity-60">Tentar novamente</button>}
            </div>
          )}
          {storageError && <div role="alert" className="mb-2 rounded-xl border border-red-200 bg-red-50 px-4 py-2 text-sm text-avvi-red">{storageError}</div>}
          {agendaSyncConflicts.length > 0 && <div role="alert" aria-label="Agendamentos pendentes de revisão" className="mb-2 shrink-0 rounded-xl border border-amber-300 bg-amber-50 px-3 py-2 text-xs text-amber-950">
            <p className="font-bold">{agendaSyncConflicts.length} agendamento(s) precisam de revisão. Os demais registros continuam sendo salvos.</p>
            <p>Estas tentativas estão guardadas neste navegador e ainda não foram confirmadas na nuvem.</p>
            <div className="mt-2 max-h-32 space-y-2 overflow-auto">{agendaSyncConflicts.map(conflict => {
              const appointment = appointments.find(item => item.id === conflict.appointmentId);
              return <div key={conflict.appointmentId} className="flex flex-wrap items-center justify-between gap-2 border-t border-amber-200 pt-2">
                <span>{patients.find(item => item.id === appointment?.patientId)?.name ?? "Agendamento"} · {appointment?.startsAt ? format(parseISO(appointment.startsAt), "dd/MM/yyyy HH:mm") : ""} · {professionals.find(item => item.id === appointment?.professionalId)?.name}<br />{conflict.message}</span>
                <div className="flex gap-2"><button type="button" className="rounded border border-amber-300 bg-white px-2 py-1 font-semibold" onClick={() => { setActiveTab("Agenda"); openAppointment(conflict.appointmentId); }}>Revisar horário</button><button type="button" className="rounded border border-amber-300 bg-white px-2 py-1" onClick={() => discardAgendaAttempt(conflict.appointmentId)}>Descartar esta tentativa</button></div>
              </div>;
            })}</div>
          </div>}
          {refreshError && <div role="status" aria-label="Atualização da agenda" className="mb-2 shrink-0 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-900">{refreshError}</div>}
          {(!isAppointmentConsultation || !isDataReady || hasPendingChanges || storageError) && <div role="status" aria-label="Status do salvamento" className="mb-2 shrink-0 rounded-lg border border-avvi-line bg-white px-3 py-1.5 text-xs font-semibold text-slate-600">
            {!isDataReady ? "Carregando dados…" : activeTab === "Simulação" ? "Simulação temporária · nada é salvo." : storageError && !isSupabaseConfigured ? "Falha ao salvar neste navegador. Mantenha a página aberta." : !isSupabaseConfigured ? isSavingLocal ? "Salvando cópia neste navegador…" : "Prévia local: alterações salvas apenas neste navegador." : isSyncing ? "Salvando alterações na nuvem…" : syncError ? "Salvamento na nuvem pendente. Use Tentar novamente quando a conexão estiver disponível." : agendaSyncConflicts.length ? "Há agendamentos aguardando revisão. As outras alterações são salvas automaticamente." : hasPendingChanges ? "Salvamento na nuvem pendente. Use Tentar novamente quando a conexão estiver disponível." : `Dados salvos na nuvem${lastSavedAt ? ` às ${format(parseISO(lastSavedAt), "HH:mm:ss")}` : ""}.`}
          </div>}
          {checkoutConfirmation && isSupabaseConfigured && appointments.some(appointment => appointment.id === checkoutConfirmation.appointmentId && appointment.accountClosed && appointment.closedAccount?.id === checkoutConfirmation.accountId) && <div role="status" aria-label="Confirmação do fechamento" className="mb-2 shrink-0 rounded-lg border border-avvi-line bg-white px-3 py-2 text-sm font-semibold text-avvi-ink">
            {lastSyncedSnapshot.current?.appointments.some(appointment => appointment.id === checkoutConfirmation.appointmentId && appointment.accountClosed && appointment.closedAccount?.id === checkoutConfirmation.accountId && JSON.stringify(appointment.closedAccount) === JSON.stringify(appointments.find(item => item.id === checkoutConfirmation.appointmentId)?.closedAccount))
              ? "Fechamento confirmado na nuvem."
              : syncError ? "Fechamento ainda não confirmado na nuvem. Mantenha esta página aberta e use Tentar novamente."
                : "Salvando fechamento na nuvem. Aguarde a confirmação antes de sair."}
          </div>}
          {activeTab === "Agenda" ? <select aria-label="Navegar pelo sistema" value={activeTab} onChange={(event) => changeTab(event.target.value as Tab)} className="mb-2 shrink-0 rounded border border-avvi-line bg-white p-1.5 text-xs lg:hidden">{availableTabs.map((tab) => <option key={tab.id} value={tab.id}>{tabLabel(tab.id)}</option>)}</select> : <MobileTabs activeTab={activeTab} setActiveTab={changeTab} allowedTabs={availableTabs} />}

          {canAccessTab(currentUser, "Agenda") && activeTab === "Agenda" && (
            <AgendaView
              viewMode={viewMode}
              setViewMode={setViewMode}
              selectedDate={selectedDate}
              setSelectedDate={setSelectedDate}
              appointments={appointments}
              entries={entries}
              patients={patients}
              procedures={procedures}
              services={services}
              professionals={professionals}
              markAbsent={markAgendaAbsent}
              removeAbsence={removeAgendaAbsence}
              openSlot={openSlot}
              openAppointment={openAppointment}
              updateStatus={updateAgendaStatus}
              resizeAppointment={resizeAgendaAppointment}
              openAccount={openAccountFromAgenda}
              viewAccount={viewClosedAccount}
            />
          )}

          {isAppointmentConsultation && isDataReady && canAccessTab(currentUser, "Consulta de Agendamentos") && (
            <AppointmentConsultationView
              appointments={appointments}
              patients={patients}
              professionals={professionals}
              services={services}
              procedures={procedures}
              entries={entries}
              statuses={statuses}
              onOpenAppointment={openAppointment}
            />
          )}

          {canAccessTab(currentUser, "Pós-procedimento") && activeTab === "Pós-procedimento" && <PostProcedureView appointments={appointments} services={services} patients={patients} onPhoneChange={(patientId, phone) => setPatients(current => current.map(patient => patient.id === patientId ? { ...patient, phone } : patient))} professionals={professionals} contacts={postProcedureContacts} setContacts={setPostProcedureContacts} messages={postProcedureMessages} setMessages={setPostProcedureMessages} user={currentUser} />}
          {canAccessTab(currentUser,"Follow Up") && activeTab === "Follow Up" && <FollowUpView restrictedLab={isMetaReviewer(currentUser)} tab={followUpTab} changeTab={setFollowUpTab} patients={patients} appointments={accounting.appointments} services={services} professionals={professionals} rules={followUpRules} setRules={setFollowUpRules} contacts={followUpContacts} setContacts={setFollowUpContacts} logs={followUpLogs} setLogs={setFollowUpLogs} />}

          {canAccessTab(currentUser, "Contas") && activeTab === "Contas" && (userRole === "admin" ? <AccountsView professionals={professionals} /> : <MyAccountView professionals={professionals} onPasswordChanged={handleOwnPasswordChanged} />)}
          {canAccessTab(currentUser, "Relatórios") && activeTab === "Relatórios" && <ReportsView appointments={accounting.appointments} entries={accounting.entries} professionals={professionals} procedures={procedures} services={services} revenues={accountingRevenues} />}

          {canAccessTab(currentUser, "Estratégias") && activeTab === "Estratégias" && <StrategiesView user={currentUser} professionals={professionals} records={strategies} setRecords={setStrategies} entries={accounting.entries} appointments={accounting.appointments} services={services} selectedMonth={selectedMonth} setSelectedMonth={setSelectedMonth} />}
          {canAccessTab(currentUser, "Anamnese") && activeTab === "Anamnese" && <AnamneseView user={currentUser} patients={patients} professionals={professionals} records={anamneses} setRecords={setAnamneses} onPatientChange={patient => setPatients(current => current.map(item => item.id === patient.id ? {...item, photos: patient.photos} : item))} />}
          {canAccessTab(currentUser, "Ultraformer MPT") && activeTab === "Ultraformer MPT" && <UltraformerView user={currentUser} tips={ultraformerTips} setTips={setUltraformerTips} patients={patients} professionals={professionals} />}
          {canAccessTab(currentUser, "Estoque") && activeTab === "Estoque" && <InventorySection canMove={canMoveStock(currentUser)} moveStock={moveStock} gifts={gifts} setGifts={setGifts} procedures={procedures} inventory={inventory} setInventory={setInventory} appointments={appointments} entries={accounting.entries} patients={patients} professionals={professionals} />}

          {canAccessTab(currentUser, "Simulação") && activeTab === "Simulação" && <SimulationView procedures={procedures} services={services} />}

          {canAccessTab(currentUser, "Lançamento de Procedimentos") && activeTab === "Lançamento de Procedimentos" && (
            <FinancialView
              entryForm={entryForm}
              setEntryForm={setEntryForm}
              saveEntry={saveEntry}
              patients={patients}
              procedures={procedures}
              professionals={professionals}
              entries={accounting.entries}
              setEntries={setEntries}
              deleteEntry={deleteEntry}
              selectedMonth={selectedMonth}
              setSelectedMonth={setSelectedMonth}
              professionalFilter={professionalFilter}
              setProfessionalFilter={setProfessionalFilter}
              exportExcel={exportExcel}
              patientName={patientName}
              professionalName={professionalName}
              procedureName={procedureName}
            />
          )}

          {canAccessTab(currentUser, "Nota Fiscal") && activeTab === "Nota Fiscal" && <InvoiceView appointments={accounting.appointments} patients={patients} professionals={professionals} services={services} entries={accounting.entries} onCpfChange={(patientId,cpf)=>setPatients(current=>current.map(patient=>patient.id===patientId?{...patient,cpf}:patient))} onChange={(appointmentId,invoice)=>setAppointments(current=>current.map(item=>item.id===appointmentId?{...item,invoice}:item))}/>}

          {canAccessTab(currentUser, "Receitas") && activeTab === "Receitas" && (
            <MovementsView appointments={accounting.appointments} entries={accounting.entries} revenues={accountingRevenues} patients={patients} professionals={professionals} services={services} selectedMonth={selectedMonth} onOpenAccount={viewClosedAccount}/>

          )}

          {canAccessTab(currentUser, "Recibos de Pagamento") && activeTab === "Recibos de Pagamento" && (
            <ReceiptsView
              receiptForm={receiptForm}
              setReceiptForm={setReceiptForm}
              receipts={receipts}
              professionals={professionals}
              services={services}
              busy={receiptBusy}
              generateReceipt={generateReceipt}
              reopenReceipt={savePatientReceiptPdf}
              professionalName={professionalName}
            />
          )}

          {canAccessTab(currentUser, "Pagamento Profissional") && activeTab === "Pagamento Profissional" && (
            <ProfessionalPaymentView
              entries={accounting.entries}
              professionals={professionals}
              selectedMonth={selectedMonth}
              setSelectedMonth={setSelectedMonth}
              professionalFilter={professionalPaymentFilter}
              setProfessionalFilter={setProfessionalPaymentFilter}
              selectedEntryIds={selectedProfessionalEntryIds}
              setSelectedEntryIds={setSelectedProfessionalEntryIds}
              generateReceipt={generateProfessionalReceipt}
              professionalReceipts={professionalReceipts}
              deleteProfessionalReceipt={deleteProfessionalReceipt}
              reopenProfessionalReceipt={reopenProfessionalReceipt}
              patientName={patientName}
              professionalName={professionalName}
              procedureName={procedureName}
            />
          )}

          {canAccessTab(currentUser, "Relatório Profissional") && activeTab === "Relatório Profissional" && (
            <ProfessionalReportView
              user={currentUser}
              entries={entries}
              professionals={professionals}
              selectedMonth={selectedMonth}
              setSelectedMonth={setSelectedMonth}
              monthlyGoals={monthlyGoals}
              appointments={appointments}
              patients={patients}
              services={services}
              procedures={procedures}
            />
          )}

          {activeTab === "Cadastro de Procedimentos" && (
            <ProceduresView
              procedureForm={procedureForm}
              setProcedureForm={setProcedureForm}
              procedures={procedures}
              setProcedures={setProcedures}
              saveProcedure={saveProcedure}
            />
          )}

          {activeTab === "Cadastro de Serviços" && (
            <ServicesView services={services} setServices={setServices} packages={servicePackages} setPackages={setServicePackages} />
          )}

          {activeTab === "Cadastro de Profissionais" && (
            <ProfessionalsView
              user={currentUser}
              professionalForm={professionalForm}
              setProfessionalForm={setProfessionalForm}
              professionals={professionals}
              setProfessionals={setProfessionals}
              saveProfessional={saveProfessional}
            />
          )}

          {activeTab === "Cadastro de Pacientes" && (
            <PatientsView
              patientForm={patientForm}
              setPatientForm={setPatientForm}
              patients={patients}
              setPatients={setPatients}
              professionals={professionals}
              appointments={appointments}
              onCreditDeposit={(patient, deposit) => {
                if (isSupabaseConfigured) return;
                const fee = patientCreditFeeCost(deposit, patient);
                if (fee) setCosts(current => current.some(item => item.id === fee.id) ? current : [fee, ...current]);
              }}
            />
          )}

          {canAccessTab(currentUser, "Metas") && activeTab === "Metas" && (
            <GoalsView
              selectedMonth={selectedMonth}
              setSelectedMonth={setSelectedMonth}
              professionals={professionals}
              entries={accounting.entries}
              revenues={accountingRevenues}
              costs={accountingCosts}
              monthlyGoals={monthlyGoals}
              setMonthlyGoals={setMonthlyGoals}
            />
          )}

          {activeTab === "Custos" && (
            <CostsView professionals={professionals} costForm={costForm} setCostForm={setCostForm} costs={accountingCosts} setCosts={setCosts} saveCost={saveCost} />
          )}

          {canAccessTab(currentUser, "Dashboard") && activeTab === "Dashboard" && (
            <DashboardView
              selectedMonth={selectedMonth}
              setSelectedMonth={setSelectedMonth}
              professionalFilter={professionalFilter}
              setProfessionalFilter={setProfessionalFilter}
              reportFilter={reportFilter}
              setReportFilter={setReportFilter}
              entries={accounting.entries}
              revenues={accountingRevenues}
              costs={accountingCosts}
              professionals={professionals}
              monthlyGoals={monthlyGoals}
              appointments={accounting.appointments}
              patients={patients}
              services={services}
              professionalName={professionalName}
            />
          )}
        </section>
      </div>

      {accountSummary && <AccountSummary draft={accountSummary.draft} closedAt={accountSummary.closedAt} change={accountSummary.change} procedures={procedures} onClose={() => setAccountSummary(null)}
        onDelete={canAccessTab(currentUser, "Agenda") && (accountSummary.draft.appointment.accountClosed || accountSummary.draft.entryId) ? () => deleteClosedAccount(accountSummary.draft.appointment.id) : undefined}
        onReverse={canAccessTab(currentUser, "Agenda") ? () => { const appointmentId = accountSummary.draft.appointment.id; setAccountSummary(null); openAccountFromAgenda(appointmentId); } : undefined} />}

      {checkoutDraft && <AccountCheckout key={`${checkoutDraft.appointment.id}-${checkoutDraft.entryId ?? "new"}`}
        draft={checkoutDraft} ultraformerTips={ultraformerTips} gifts={gifts} procedures={procedures} services={services} packages={servicePackages} appointments={appointments}
        onCancel={() => { const appointmentId = checkoutDraft.appointment.id; setCheckoutDraft(null); openAppointment(appointmentId); }}
        onDelete={checkoutDraft.appointment.accountClosed ? () => deleteClosedAccount(checkoutDraft.appointment.id) : undefined}
        onConfirm={finishCheckout} />}

      {selectedSlot && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4">
          <div data-testid="appointment-details-window" className="max-h-[96dvh] w-full max-w-6xl overflow-auto rounded-lg bg-white p-5 shadow-panel thin-scrollbar">
            <div className="flex items-start justify-between gap-4">
              <div>
                <p className="text-sm font-semibold text-avvi-blue">{slotTime(selectedSlot.hour)} · {professionalName(selectedSlot.professionalId)}</p>
                <h2 className="text-xl font-bold">{selectedAppointmentId ? "Detalhes do agendamento" : "Novo evento da agenda"}</h2>
              </div>
              <div className="flex items-center gap-2">
                {selectedAppointmentId && (
                  <button className="rounded-md border border-red-100 p-2 text-avvi-red hover:bg-red-50" onClick={deleteSelectedAppointment} title="Excluir agendamento">
                    <Trash2 size={18} />
                  </button>
                )}
                <button className="rounded-md border border-avvi-line px-3 py-2 text-sm" onClick={() => { setSelectedSlot(null); setSelectedAppointmentId(null); }}>Fechar</button>
              </div>
            </div>
            <AppointmentForm
              form={appointmentForm}
              requiresNewPatientContact={requiresNewPatientContact}
              setForm={setAppointmentForm}
              openHistory={() => appointmentForm.patientId && setHistoryPatientId(appointmentForm.patientId)}
              editPatient={() => setEditingPatientId(appointmentForm.patientId)}
              patients={patients}
              services={services}
              professionals={professionals}
              saveAppointment={() => saveAppointment()}
              openCheckout={openCheckout}
              deleteAccount={appointments.find((item) => item.id === selectedAppointmentId)?.accountClosed ? () => deleteClosedAccount(selectedAppointmentId!) : undefined}
              error={appointmentError}
            />
          </div>
        </div>
      )}
      {editingPatientId && patients.find(patient => patient.id === editingPatientId) && <PatientRegistrationEditor key={editingPatientId} patient={patients.find(patient => patient.id === editingPatientId)!} professionals={professionals} onClose={() => setEditingPatientId(null)} onSave={details => {
        setPatients(current => current.map(patient => patient.id === editingPatientId ? { ...patient, ...details } : patient));
        setAppointmentForm(current => current.patientId === editingPatientId ? { ...current, patientName: details.name, phone: details.phone, email: details.email ?? "", gender: details.gender || "Não informado", cpf: details.cpf, birthDate: details.birthDate, patientNotes: details.notes } : current);
        setEditingPatientId(null);
      }}/>}
      {historyPatientId && patients.find(patient => patient.id === historyPatientId) && <PatientHistory patient={patients.find(patient => patient.id === historyPatientId)!} appointments={appointments} professionals={professionals} services={services} procedures={procedures} onClose={() => setHistoryPatientId(null)} />}
    </main>
  );
}

function Header({ activeTab, compact = false }: { activeTab: Tab; compact?: boolean }) {
  return (
    <header className={`shrink-0 rounded-2xl border border-white/70 bg-white/85 shadow-panel backdrop-blur ${compact ? "mb-2 px-3 py-2" : "mb-4 px-5 py-4"}`}>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          {!compact && <p className="text-xs font-semibold uppercase tracking-[0.16em] text-avvi-blue">AVVI Clínica</p>}
          <h2 className={`${compact ? "text-lg" : "text-2xl"} font-bold text-avvi-ink`}>{tabLabel(activeTab)}</h2>
        </div>
        <div className="flex flex-wrap items-center gap-2"><button type="button" onClick={requestSharedRefresh} title="Buscar alterações salvas por outros usuários, sem recarregar a página" className="rounded-lg border border-avvi-line px-2 py-1 text-xs font-semibold text-avvi-blue">Atualizar dados</button><div className="w-9 lg:hidden"><ThemeToggle compact /></div><div className={`flex items-center gap-2 rounded-xl bg-avvi-soft font-semibold text-avvi-blue ${compact ? "px-2 py-1 text-[10px]" : "px-3 py-2 text-sm"}`}>
          <CheckCircle2 size={16} />
          Sistema v1 funcional
        </div></div>
      </div>
    </header>
  );
}

function MobileTabs({ activeTab, setActiveTab, allowedTabs }: { activeTab: Tab; setActiveTab: (tab: Tab) => void; allowedTabs: typeof tabs }) {
  return (
    <div className="mb-4 flex gap-2 overflow-x-auto lg:hidden">
      {allowedTabs.map((tab) => (
        <button key={tab.id} onClick={() => setActiveTab(tab.id)} className={`shrink-0 rounded-lg px-3 py-2 text-sm font-semibold shadow-sm ${activeTab === tab.id ? "bg-avvi-blue text-white" : "bg-white/90 text-slate-600"}`}>
          {tabLabel(tab.id)}
        </button>
      ))}
    </div>
  );
}

function AppointmentForm({ form, requiresNewPatientContact, setForm, patients, services, professionals, saveAppointment, openCheckout, openHistory, editPatient, deleteAccount, error }: { form: ReturnType<typeof makeAppointmentForm>; requiresNewPatientContact: boolean; setForm: (form: ReturnType<typeof makeAppointmentForm>) => void; patients: Patient[]; services: Service[]; professionals: Professional[]; saveAppointment: () => void; openCheckout: () => void; openHistory: () => void; editPatient: () => void; deleteAccount?: () => void; error: string }) {
  const hasServices = !!form.serviceId || form.additionalServices.some(item => item.serviceId);
  const serviceOptions = (selectedId: string) => services.filter(service => service.active || service.id === selectedId).map(service => ({
    id: service.id,
    name: `${service.name} · ${service.priceType === "from" ? "A partir de " : ""}${currency(service.price)}${service.active ? "" : " (inativo)"}`
  }));
  function updateServices(patch: Partial<typeof form>) {
    const next = { ...form, ...patch };
    const primaryMinutes = next.serviceId ? next.serviceDurationMinutes ?? services.find(item => item.id === next.serviceId)?.durationMinutes ?? 0 : 0;
    const minutes = totalServiceMinutes([{ durationMinutes: primaryMinutes }, ...next.additionalServices.filter(item => item.serviceId)]);
    setForm({ ...next, durationMinutes: minutes || 60 });
  }
  return (
    <form onSubmit={(event) => { event.preventDefault(); saveAppointment(); }} className="mt-5 grid gap-4 lg:grid-cols-2">
      <FormField label="Ação">
        <select value={form.eventType} onChange={(event) => setForm({ ...form, eventType: event.target.value })} className="input">
          {eventOptions.map((option) => <option key={option}>{option}</option>)}
        </select>
      </FormField>
      <FormField label="Status">
        <select value={form.status} onChange={(event) => setForm({ ...form, status: event.target.value as AppointmentStatus })} className="input">
          {statuses.map((status) => <option key={status}>{status}</option>)}
        </select>
      </FormField>
      <div><div className="flex items-center justify-between gap-2"><span className="text-xs font-semibold text-slate-600">Paciente cadastrado</span><div className="flex items-center gap-3"><button type="button" disabled={!form.patientId} aria-label="Histórico do paciente" onClick={openHistory} className="flex items-center gap-1 text-xs font-semibold text-avvi-blue disabled:opacity-40"><History size={15}/>Histórico</button><button type="button" disabled={!form.patientId} aria-label="Editar paciente" title="Editar paciente" onClick={editPatient} className="rounded p-1 text-avvi-blue hover:bg-avvi-soft disabled:opacity-40"><Pencil size={15}/></button></div></div>
        <SearchSelect label="Paciente cadastrado" options={[{id: "", name: "Novo paciente"}, ...patients]} value={form.patientId} onChange={patientId => {
          const patient = patients.find(item => item.id === patientId);
          setForm({...form, patientId, patientName: patient?.name ?? "", phone: patient?.phone ?? "", email: patient?.email ?? "", gender: patient?.gender || "Não informado", cpf: patient?.cpf ?? "", birthDate: patient?.birthDate ?? "", patientNotes: patient?.notes ?? ""});
        }}/>
      </div>
      {requiresNewPatientContact && <p className="self-end text-xs text-slate-600">Para agendar um novo paciente, informe o nome e o telefone com DDD.</p>}
      <FormField label="Nome do paciente">
        <input aria-required={requiresNewPatientContact} value={form.patientName} onChange={(event) => setForm({ ...form, patientName: event.target.value })} className="input" placeholder="Nome completo" />
      </FormField>
      <FormField label="Telefone"><input type="tel" aria-required={requiresNewPatientContact} value={form.phone} onChange={(event) => setForm({ ...form, phone: event.target.value })} className="input" /></FormField>
      <FormField label="E-mail"><input type="email" value={form.email} onChange={event => setForm({ ...form, email: event.target.value })} className="input" /></FormField>
      <FormField label="Gênero"><select aria-label="Gênero" value={form.gender} onChange={event => setForm({ ...form, gender: event.target.value as typeof form.gender })} className="input"><option value="Não informado">Não informado</option><option value="Feminino">Feminino</option><option value="Masculino">Masculino</option></select></FormField>
      <FormField label="CPF"><input value={form.cpf} onChange={(event) => setForm({ ...form, cpf: event.target.value })} className="input" /></FormField>
      <FormField label="Data de nascimento"><input type="date" value={form.birthDate} onChange={(event) => setForm({ ...form, birthDate: event.target.value })} className="input" /></FormField>
      <div className="space-y-2 lg:col-span-2">
        <FormField label="Serviço">
          <div className="flex items-center gap-2"><div className="min-w-0 flex-1"><SearchSelect label="Serviço" options={serviceOptions(form.serviceId)} value={form.serviceId} onChange={serviceId => {
            const service = services.find((item) => item.id === serviceId);
            updateServices({ serviceId, procedureId: service ? "" : form.procedureId,
              serviceDurationMinutes: service?.durationMinutes, servicePrice: service?.price, servicePriceType: service?.priceType });
          }}/></div><button type="button" aria-label="Adicionar outro serviço ao agendamento" title="Adicionar outro serviço" onClick={() => setForm({ ...form, additionalServices: [...form.additionalServices, { id: id("scheduled-service"), serviceId: "", name: "", price: 0, priceType: "fixed", durationMinutes: 0 }] })} className="shrink-0 rounded-lg border border-avvi-line bg-amber-50 p-2.5 text-avvi-blue"><Plus size={18} /></button></div>
        </FormField>
        {form.additionalServices.map((item, index) => <div key={item.id} className="flex items-center gap-2"><div className="min-w-0 flex-1"><SearchSelect label={`Serviço adicional ${index + 1}`} options={serviceOptions(item.serviceId)} value={item.serviceId} onChange={serviceId => {
          const service = services.find((entry) => entry.id === serviceId);
          updateServices({ additionalServices: form.additionalServices.map((entry) => entry.id === item.id ? { ...entry, serviceId: service?.id ?? "", name: service?.name ?? "", price: service?.price ?? 0, priceType: service?.priceType ?? "fixed", durationMinutes: service?.durationMinutes ?? 0 } : entry) });
        }}/></div><button type="button" aria-label={`Remover serviço adicional ${index + 1}`} onClick={() => updateServices({ additionalServices: form.additionalServices.filter((entry) => entry.id !== item.id) })} className="shrink-0 rounded p-2.5 text-slate-400 hover:text-red-500"><Trash2 size={16} /></button></div>)}
      </div>
      <FormField label="Profissional">
        <select value={form.professionalId} onChange={(event) => setForm({ ...form, professionalId: event.target.value })} className="input">
          {professionals.map((professional) => <option key={professional.id} value={professional.id}>{professional.name}</option>)}
        </select>
      </FormField>
      <FormField label="Data"><input type="date" required value={form.date} onChange={(event) => setForm({ ...form, date: event.target.value })} className="input" /></FormField>
      <FormField label="Hora"><input type="time" required value={`${form.hour.padStart(2, "0")}:${form.minute}`} onChange={(event) => { const [hour, minute] = event.target.value.split(":"); setForm({ ...form, hour, minute }); }} className="input" /></FormField>
      <FormField label="Duração (minutos)"><input aria-label="Duração (minutos)" type="number" required min={1} step={1} readOnly={hasServices} aria-readonly={hasServices} value={form.durationMinutes || ""} onChange={(event) => setForm({ ...form, durationMinutes: Number(event.target.value) })} className={`input ${hasServices ? "bg-slate-50" : ""}`} /></FormField>
      <FormField label="Observações"><textarea value={form.notes} onChange={(event) => setForm({ ...form, notes: event.target.value })} className="input min-h-20" /></FormField>
      <FormField label="Observações do paciente"><textarea value={form.patientNotes} onChange={(event) => setForm({ ...form, patientNotes: event.target.value })} className="input min-h-20" /></FormField>
      <div className="flex items-center justify-between gap-3 lg:col-span-2">
        <button type="submit" className="rounded-md bg-avvi-blue px-4 py-2 font-bold text-white"><Save className="mr-2 inline" size={16} />Salvar agendamento</button>
        <div className="flex items-center gap-2">{deleteAccount && <button type="button" aria-label="Excluir conta fechada" title="Excluir conta fechada" onClick={deleteAccount} className="rounded-md border border-red-200 p-2 text-red-600 hover:bg-red-50"><Trash2 size={18} /></button>}<button type="button" onClick={event => { if (event.currentTarget.form?.reportValidity()) openCheckout(); }} className="rounded-md border border-orange-500 bg-orange-50 px-4 py-2 font-bold text-orange-600"><CircleDollarSign className="mr-2 inline" size={16} />Fechar conta</button></div>
      </div>
      {error && <p role="alert" className="text-sm text-avvi-red lg:col-span-2">{error}</p>}
    </form>
  );
}

type RevenuePaymentMethod = "Dinheiro" | "Crédito" | "Débito" | "Pix" | "Crédito Futuro";

function FinancialView(props: {
  entryForm: ReturnType<typeof makeEntryForm>;
  setEntryForm: (form: ReturnType<typeof makeEntryForm>) => void;
  saveEntry: (form: ReturnType<typeof makeEntryForm>) => void;
  patients: Patient[];
  procedures: Procedure[];
  professionals: Professional[];
  entries: FinancialEntry[];
  setEntries: (items: FinancialEntry[]) => void;
  deleteEntry: (id: string) => void;
  selectedMonth: string;
  setSelectedMonth: (value: string) => void;
  professionalFilter: string;
  setProfessionalFilter: (value: string) => void;
  exportExcel: () => void;
  patientName: (id?: string) => string;
  professionalName: (id?: string) => string;
  procedureName: (entry: FinancialEntry) => string;
}) {
  const summary = calculateEntry(props.entryForm);
  const productCost = productCostOnly(props.entryForm);
  const totalServices = servicesTotal(props.entryForm);
  const totalReceived = summary.received;
  const totalCost = summary.productCost;
  const profit = summary.baseProfit;
  const initialPeriod = monthPeriod(props.selectedMonth);
  const [periodStart, setPeriodStart] = useState(initialPeriod.start);
  const [periodEnd, setPeriodEnd] = useState(initialPeriod.end);
  const rows = props.entries.filter((entry) => isDateInPeriod(entry.date, periodStart, periodEnd) && (props.professionalFilter === "todos" || entry.professionalId === props.professionalFilter));
  const [detailEntryId, setDetailEntryId] = useState<string | null>(null);

  function selectPeriodMonth(month: string) {
    const period = monthPeriod(month);
    props.setSelectedMonth(month);
    setPeriodStart(period.start);
    setPeriodEnd(period.end);
  }

  function changeFirstPaymentAmount(amount: number) {
    const [first = { ...blankPayment, id: id("payment") }, ...others] = props.entryForm.payments;
    const fee = first.method === "Crédito" ? calculateCardFee(amount, first.cardBrand, first.installments)
      : first.method === "Débito" ? calculateDebitFee(amount) : 0;
    return [{ ...first, amount, fee }, ...others];
  }

  function updateLine(index: number, patch: Partial<ProcedureLine>) {
    const procedureLines = props.entryForm.procedureLines.map((line, lineIndex) => lineIndex === index ? { ...line, ...patch } : line);
    const gross = procedureLines.reduce((sum, line) => sum + Number(line.servicePrice) * Number(line.quantity), 0);
    const previousGross = servicesTotal(props.entryForm);
    const otherPayments = props.entryForm.payments.slice(1).reduce((sum, payment) => sum + payment.amount, 0);
    const paymentAmount = Math.max(0, Math.round((gross - (Number(props.entryForm.commercialDiscount) || 0) - otherPayments) * 100) / 100);
    props.setEntryForm({ ...props.entryForm, procedureLines, payments: Math.round(gross * 100) === Math.round(previousGross * 100) ? props.entryForm.payments : changeFirstPaymentAmount(paymentAmount) });
  }

  function updateCommercialDiscount(value: number) {
    const gross = props.entryForm.procedureLines.reduce((sum, line) => sum + Number(line.servicePrice) * Number(line.quantity), 0);
    const otherPayments = props.entryForm.payments.slice(1).reduce((sum, payment) => sum + payment.amount, 0);
    const paymentAmount = Math.max(0, Math.round((gross - (Number(value) || 0) - otherPayments) * 100) / 100);
    props.setEntryForm({
      ...props.entryForm,
      commercialDiscount: value,
      payments: changeFirstPaymentAmount(paymentAmount)
    });
  }

  function selectProcedure(index: number, procedureId: string) {
    const procedure = props.procedures.find((item) => item.id === procedureId);
    updateLine(index, {
      procedureId,
      totalPriceOverride: undefined,
      servicePrice: procedure?.price ?? 0,
      productCost: procedure?.averageCost ?? 0
    });
  }

  function selectProfessional(professionalId: string) {
    const previousRate = props.professionals.find(person => person.id === props.entryForm.professionalId)?.commissionPercent ?? 70;
    const rate = props.professionals.find(person => person.id === professionalId)?.commissionPercent ?? 70;
    const procedureLines = props.entryForm.procedureLines.map(line => line.professionalPercent === previousRate ? { ...line, professionalPercent: rate } : line);
    props.setEntryForm({ ...props.entryForm, professionalId, professionalPercent: rate, procedureLines });
  }

  function addLine() {
    const rate = props.professionals.find(person => person.id === props.entryForm.professionalId)?.commissionPercent ?? 70;
    props.setEntryForm({ ...props.entryForm, procedureLines: [...props.entryForm.procedureLines, { ...makeProcedureLine(), professionalPercent: rate }] });
  }

  function removeLine(index: number) {
    const procedureLines = props.entryForm.procedureLines.filter((_, lineIndex) => lineIndex !== index);
    props.setEntryForm({ ...props.entryForm, procedureLines: procedureLines.length ? procedureLines : [makeProcedureLine()] });
  }

  return (
    <div className="space-y-4">
      <Panel>
        <div className="mb-4 flex items-center gap-2">
          <Plus size={18} className="text-avvi-blue" />
          <h3 className="text-lg font-bold">Novo Lançamento</h3>
        </div>
        <div className="grid gap-3 md:grid-cols-3">
          <FormField label="Nome do paciente">
            <input
              list="financial-patients"
              value={props.entryForm.patientName}
              onChange={(event) => {
                const patient = props.patients.find((item) => item.name.toLowerCase() === event.target.value.toLowerCase());
                props.setEntryForm({ ...props.entryForm, patientName: event.target.value, patientId: patient?.id ?? "" });
              }}
              className="input"
              placeholder="Digite ou selecione um paciente"
            />
            <datalist id="financial-patients">
              {props.patients.map((patient) => <option key={patient.id} value={patient.name} />)}
            </datalist>
          </FormField>
          <FormField label="Tipo de divisão do desconto">
            <select value={props.entryForm.discountSplit} onChange={(event) => props.setEntryForm({ ...props.entryForm, discountSplit: event.target.value as DiscountSplit })} className="input">
              {discountSplits.map((split) => <option key={split}>{split}</option>)}
            </select>
          </FormField>
          <FormField label="Profissional">
            <select value={props.entryForm.professionalId} onChange={(event) => selectProfessional(event.target.value)} className="input">
              <option value="">Selecione</option>
              {props.professionals.map((professional) => <option key={professional.id} value={professional.id}>{professional.name}</option>)}
            </select>
          </FormField>
          <FormField label="Data"><input type="date" value={props.entryForm.date} onChange={(event) => props.setEntryForm({ ...props.entryForm, date: event.target.value })} className="input" /></FormField>
        </div>

        <div className="mt-4 rounded-md border border-avvi-line p-3">
          <div className="mb-3 flex items-center justify-between gap-3">
            <p className="font-bold">Procedimentos do lançamento</p>
            <button onClick={addLine} className="text-sm font-bold text-avvi-blue"><Plus className="mr-1 inline" size={14} />Adicionar procedimento</button>
          </div>
          <div className="mb-3 grid gap-3 md:grid-cols-3">
            <FormField label="Desconto comercial">
              <MoneyInput value={props.entryForm.commercialDiscount} onChange={updateCommercialDiscount} />
            </FormField>
          </div>
          <div className="space-y-3">
            {props.entryForm.procedureLines.map((line, index) => (
              <div key={line.id} className="grid gap-2 rounded-md bg-slate-50 p-3 md:grid-cols-[1.5fr_0.6fr_1fr_1fr_0.8fr_auto]">
                <FormField label="Procedimento">
                  <select value={line.procedureId ?? ""} onChange={(event) => selectProcedure(index, event.target.value)} className="input">
                    <option value="">Procedimento do catálogo</option>
                    {props.procedures
                      .filter((procedure) => procedure.active)
                      .slice()
                      .sort((first, second) => first.name.localeCompare(second.name, "pt-BR", { sensitivity: "base" }))
                      .map((procedure) => <option key={procedure.id} value={procedure.id}>{procedure.name}</option>)}
                  </select>
                  {!line.procedureId && line.manualProcedure && <p className="mt-2 text-sm font-bold text-avvi-blue">Serviço agendado: {line.manualProcedure}</p>}
                </FormField>
                <FormField label="Quantidade">
                  <input type="number" min={1} value={line.quantity} onChange={(event) => updateLine(index, changeProcedureLineQuantity(line, Number(event.target.value)))} className="input" />
                </FormField>
                <FormField label="Valor total do produto">
                  <MoneyInput value={procedureLineTotal(line)} onChange={(value) => updateLine(index, overrideProcedureLineTotal(line, value))} />
                </FormField>
                <FormField label="Custo médio">
                  <MoneyInput value={procedureLineCostTotal(line)} onChange={(value) => updateLine(index, changeProcedureLineCostTotal(line, value))} />
                </FormField>
                <FormField label="% profissional">
                  <input type="number" value={line.professionalPercent} onChange={(event) => updateLine(index, { professionalPercent: Number(event.target.value) })} className="input" />
                </FormField>
                <div className="flex items-end">
                  <button onClick={() => removeLine(index)} className="rounded-md border border-red-100 p-2 text-avvi-red hover:bg-red-50" title="Excluir procedimento">
                    <Trash2 size={16} />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
        <PaymentEditor form={props.entryForm} setForm={props.setEntryForm} patients={props.patients} />
        <div className="mt-4 grid grid-cols-2 gap-2 rounded-md border border-amber-200 bg-avvi-soft p-3 text-[11px] sm:grid-cols-3 xl:grid-cols-9">
          <SummaryItem label="Custo médio" value={currency(productCost)} />
          <SummaryItem label="Descontos" value={currency(summary.discount)} tone="red" />
          <SummaryItem label="Taxa maquininha" value={currency(summary.machineFee)} tone="red" />
          <SummaryItem label="Custo total" value={currency(totalCost)} />
          <SummaryItem label="Total de procedimentos" value={currency(totalServices)} tone="blue" />
          <SummaryItem label="Valor recebido" value={currency(totalReceived)} tone="blue" />
          <SummaryItem label="Lucro" value={currency(profit)} tone="green" />
          <SummaryItem label="Valor empresa" value={currency(summary.companyValue)} tone="blue" />
          <SummaryItem label="Valor profissional" value={currency(summary.professionalValue)} tone="violet" />
        </div>
        <div className="mt-4 flex justify-end">
          <button onClick={() => props.saveEntry(props.entryForm)} className="rounded-md bg-avvi-blue px-5 py-2 font-bold text-white"><Save className="mr-2 inline" size={16} />Salvar lançamento</button>
        </div>
      </Panel>

      <Panel>
        <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
          <div className="grid flex-1 gap-3 lg:grid-cols-[1fr_1fr_1fr_180px]">
            <PeriodFilter start={periodStart} end={periodEnd} month={props.selectedMonth} onStartChange={setPeriodStart} onEndChange={setPeriodEnd} onMonthChange={selectPeriodMonth} />
            <select value={props.professionalFilter} onChange={(event) => props.setProfessionalFilter(event.target.value)} className="input w-44">
              <option value="todos">Todos</option>
              {props.professionals.map((professional) => <option key={professional.id} value={professional.id}>{professional.name}</option>)}
            </select>
          </div>
          <button onClick={props.exportExcel} className="rounded-md bg-avvi-green px-4 py-2 text-sm font-bold text-white"><Download className="mr-2 inline" size={16} />Exportar Excel</button>
        </div>
        <FinancialEntriesTable
          rows={rows}
          detailEntryId={detailEntryId}
          setDetailEntryId={setDetailEntryId}
          setEntryForm={props.setEntryForm}
          setEntries={props.setEntries}
          deleteEntry={props.deleteEntry}
          entries={props.entries}
          procedures={props.procedures}
          patientName={props.patientName}
          professionalName={props.professionalName}
          procedureName={props.procedureName}
        />
      </Panel>
    </div>
  );
}

function FinancialEntriesTable(props: {
  rows: FinancialEntry[];
  entries: FinancialEntry[];
  procedures: Procedure[];
  detailEntryId: string | null;
  setDetailEntryId: (id: string | null) => void;
  setEntryForm: (form: ReturnType<typeof makeEntryForm>) => void;
  setEntries: (items: FinancialEntry[]) => void;
  deleteEntry: (id: string) => void;
  patientName: (id?: string) => string;
  professionalName: (id?: string) => string;
  procedureName: (entry: FinancialEntry) => string;
}) {
  const headers = ["Data", "Profissional", "Paciente", "Procedimento", "Custo médio", "Preço", "Taxa/desc", "Valor recebido", "Lucro base", "V. profissional", "Ações"];

  return (
    <div className="overflow-auto thin-scrollbar">
      <table className="w-full min-w-[920px] border-collapse text-left text-sm">
        <thead>
          <tr className="border-b border-avvi-line bg-slate-50 text-xs uppercase text-slate-500">
            {headers.map((header) => <th key={header} className="px-3 py-3 font-bold">{header}</th>)}
          </tr>
        </thead>
        <tbody>
          {props.rows.map((entry) => {
            const item = calculateEntry(entry);
            const isOpen = props.detailEntryId === entry.id;
            return (
              <Fragment key={entry.id}>
                <tr className="border-b border-avvi-line">
                  <td className="px-3 py-3 align-top">
                    <div className="flex items-center gap-2">
                      <button onClick={() => props.setDetailEntryId(isOpen ? null : entry.id)} className="rounded-md border border-avvi-line p-1.5 text-avvi-blue hover:bg-avvi-soft" title="Mostrar detalhes">
                        <ChevronDown size={14} className={`-rotate-90 transition ${isOpen ? "rotate-0" : ""}`} />
                      </button>
                      <span>{formatDate(entry.date)}</span>
                    </div>
                  </td>
                  <td className="px-3 py-3 align-top">{props.professionalName(entry.professionalId)}</td>
                  <td className="px-3 py-3 align-top">{props.patientName(entry.patientId)}</td>
                  <td className="px-3 py-3 align-top">{props.procedureName(entry)}</td>
                  <td className="px-3 py-3 align-top">{currency(productCostOnly(entry))}</td>
                  <td className="px-3 py-3 align-top">{currency(item.grossRevenue)}</td>
                  <td className="px-3 py-3 align-top">{currency(item.machineFee + item.discount)}</td>
                  <td className="px-3 py-3 align-top">{currency(item.received)}</td>
                  <td className="px-3 py-3 align-top">{currency(item.baseProfit)}</td>
                  <td className="px-3 py-3 align-top">{currency(item.professionalValue)}</td>
                  <td className="px-3 py-3 align-top">
                    <ActionButtons
                      small
                      onEdit={() => props.setEntryForm({ ...entry, sourceAccountId: entry.sourceAccountId, products: entry.products, accountClosed: entry.accountClosed, balanceDue: entry.balanceDue, appointmentId: entry.appointmentId, patientName: props.patientName(entry.patientId), procedureId: entry.procedureId ?? "", manualProcedure: entry.manualProcedure ?? "", procedureLines: entry.procedureLines?.length ? entry.procedureLines : [entryToLine(entry)] })}
                      onDelete={() => props.deleteEntry(entry.id)}
                    />
                  </td>
                </tr>
                {isOpen && (
                  <tr className="border-b border-avvi-line bg-white">
                    <td colSpan={headers.length} className="px-3 py-3">
                      <ProcedureDetailPanel entry={entry} procedures={props.procedures} procedureName={props.procedureName} />
                    </td>
                  </tr>
                )}
              </Fragment>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

function PaymentEditor({ form, setForm, patients }: { form: ReturnType<typeof makeEntryForm>; setForm: (form: ReturnType<typeof makeEntryForm>) => void; patients: Patient[] }) {
  const selectedPatient = patients.find((patient) => patient.id === form.patientId);
  const availableFutureCredit = Number(selectedPatient?.futureCredit) || 0;
  const totalDue = Math.max(0, servicesTotal(form) - (Number(form.commercialDiscount) || 0));
  const paidTotal = form.payments.reduce((sum, payment) => sum + Number(payment.amount || 0), 0);
  const remainingPayment = Math.max(0, totalDue - paidTotal);

  function updatePayment(index: number, patch: Partial<PaymentItem>) {
    setForm({
      ...form,
      payments: form.payments.map((payment, itemIndex) => {
        if (itemIndex !== index) return payment;
        const nextMethod = patch.method ?? payment.method;
        const nextAmount = patch.amount ?? payment.amount;
        const nextBrand = nextMethod === "Crédito" ? (patch.cardBrand ?? payment.cardBrand ?? "Mastercard") : undefined;
        const nextInstallments = nextMethod === "Crédito" ? (patch.installments ?? payment.installments ?? 1) : 1;
        const nextFee = nextMethod === "Crédito"
          ? calculateCardFee(nextAmount, nextBrand, nextInstallments)
          : nextMethod === "Débito"
            ? calculateDebitFee(nextAmount)
            : 0;
        return {
          ...payment,
          ...patch,
          amount: nextAmount,
          fee: nextFee,
          cardBrand: nextBrand,
          installments: nextInstallments
        };
      })
    });
  }

  function removePayment(index: number) {
    const payments = form.payments.filter((_, paymentIndex) => paymentIndex !== index);
    setForm({ ...form, payments: payments.length ? payments : [{ ...blankPayment, id: id("payment") }] });
  }

  return (
    <div className="mt-4 rounded-md border border-avvi-line p-3">
      <div className="mb-2 flex items-center justify-between">
        <p className="font-bold">Formas de pagamento</p>
        <button onClick={() => setForm({ ...form, payments: [...form.payments, { ...blankPayment, id: id("payment"), amount: remainingPayment }] })} className="text-sm font-bold text-avvi-blue"><Plus className="mr-1 inline" size={14} />Adicionar</button>
      </div>
      <div className="space-y-2">
        {form.payments.map((payment, index) => (
          <div key={payment.id} className="grid gap-2 rounded-md bg-slate-50 p-3 md:grid-cols-[1fr_1fr_1fr_1fr_0.8fr_auto]">
            <FormField label="Forma"><select value={payment.method} onChange={(event) => updatePayment(index, { method: event.target.value as PaymentMethod })} className="input">
                {procedurePaymentMethods.map((method) => <option key={method}>{method}</option>)}
              </select></FormField>
            <FormField label="Valor pago"><MoneyInput value={payment.amount} onChange={(value) => updatePayment(index, { amount: value })} /></FormField>
            <FormField label="Taxa maquininha">
              {payment.method === "Crédito" || payment.method === "Débito" ? (
                <MoneyInput value={payment.fee} onChange={(value) => updatePayment(index, { fee: value })} />
              ) : (
                <div className="rounded-md border border-avvi-line bg-white px-3 py-2 text-sm text-slate-400">Sem taxa</div>
              )}
            </FormField>
            <FormField label="Bandeira">
              {payment.method === "Crédito" ? (
                <select className="input" value={payment.cardBrand ?? "Mastercard"} onChange={(event) => updatePayment(index, { cardBrand: event.target.value as PaymentItem["cardBrand"] })}>
                  {cardBrands.map((brand) => <option key={brand}>{brand}</option>)}
                </select>
              ) : (
                <div className="rounded-md border border-avvi-line bg-white px-3 py-2 text-sm text-slate-400">Somente crédito</div>
              )}
            </FormField>
            <FormField label="Prazo">
              {payment.method === "Crédito" ? (
                <select className="input" value={payment.installments ?? 1} onChange={(event) => updatePayment(index, { installments: Number(event.target.value) })}>
                  {paymentTerms.map((term) => <option key={term} value={term}>{term}x</option>)}
                </select>
              ) : (
                <div className="rounded-md border border-avvi-line bg-white px-3 py-2 text-sm text-slate-400">Somente crédito</div>
              )}
            </FormField>
            {payment.method === "Crédito Futuro" && (
              <div className="rounded-md border border-amber-200 bg-white px-3 py-2 text-sm text-slate-600 md:col-span-5">
                Saldo disponível do paciente: <strong className="text-avvi-blue">{currency(availableFutureCredit)}</strong>
              </div>
            )}
            <div className="flex items-end">
              <button onClick={() => removePayment(index)} className="rounded-md border border-red-100 p-2 text-avvi-red hover:bg-red-50" title="Excluir forma de pagamento">
                <Trash2 size={16} />
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

function ProcedureDetailPanel({ entry, procedures, procedureName }: { entry: FinancialEntry; procedures: Procedure[]; procedureName: (entry: FinancialEntry) => string }) {
  const summary = calculateEntry(entry);
  const lines = entry.procedureLines?.length ? entry.procedureLines : [entryToLine(entry)];

  return (
    <div className="mt-4 rounded-md border border-avvi-line bg-white p-4">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <div>
          <h4 className="font-bold">Detalhe do fechamento</h4>
          <p className="text-sm text-slate-500">{procedureName(entry)}</p>
        </div>
        <span className="rounded-full bg-avvi-soft px-3 py-1 text-xs font-bold text-avvi-blue">{lines.length} procedimento(s)</span>
      </div>
      <div className="grid gap-2 md:grid-cols-7">
        <SummaryItem label="Custo total" value={currency(summary.productCost)} />
        <SummaryItem label="Total pago" value={currency(summary.paymentTotal)} />
        <SummaryItem label="Taxa maquininha" value={currency(summary.machineFee)} tone="red" />
        <SummaryItem label="Desconto" value={currency(summary.discount)} tone="red" />
        <SummaryItem label="Lucro base" value={currency(summary.baseProfit)} tone="green" />
        <SummaryItem label="Valor empresa" value={currency(summary.companyValue)} tone="blue" />
        <SummaryItem label="Valor profissional" value={currency(summary.professionalValue)} tone="violet" />
      </div>
      <div className="mt-4 grid gap-3">
        {lines.map((line) => (
          <div key={line.id} className="grid gap-2 rounded-md bg-slate-50 p-3 text-sm md:grid-cols-5">
            <div><p className="text-xs text-slate-500">Procedimento</p><p className="font-bold">{procedures.find((procedure) => procedure.id === line.procedureId)?.name || line.manualProcedure || "Procedimento"}</p></div>
            <SummaryItem label="Valor do produto" value={currency(line.servicePrice * line.quantity)} tone="blue" />
            <SummaryItem label="Custo médio" value={currency(line.productCost * line.quantity)} />
            <SummaryItem label="% profissional" value={`${line.professionalPercent}%`} tone="violet" />
            <SummaryItem label="Quantidade" value={String(line.quantity)} />
          </div>
        ))}
      </div>
    </div>
  );
}

function ReceiptsView({ receiptForm, setReceiptForm, receipts, professionals, services, busy, generateReceipt, reopenReceipt, professionalName }: { receiptForm: ReturnType<typeof makeReceiptForm>; setReceiptForm: (form: ReturnType<typeof makeReceiptForm>) => void; receipts: Receipt[]; professionals: Professional[]; services: Service[]; busy: boolean; generateReceipt: () => void; reopenReceipt: (receipt: Receipt) => void; professionalName: (id?: string) => string }) {
  const lines = receiptForm.services ?? [];
  const payments = receiptPayments(receiptForm);
  function updatePayments(next: NonNullable<Receipt["payments"]>) {
    setReceiptForm({ ...receiptForm, payments: next, amount: receiptPaymentTotal(next), paymentMethod: next[0]?.method ?? "Pix" });
  }
  return (
    <div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_420px]">
      <Panel>
        <h3 className="mb-4 text-lg font-bold">Gerar recibo para paciente</h3>
        <div className="grid gap-3 md:grid-cols-2">
          <FormField label="Nome do paciente"><input className="input" value={receiptForm.patientName} onChange={(event) => setReceiptForm({ ...receiptForm, patientName: event.target.value })} /></FormField>
          <FormField label="CPF"><input className="input" value={receiptForm.cpf} onChange={(event) => setReceiptForm({ ...receiptForm, cpf: event.target.value })} /></FormField>
          <div className="md:col-span-2"><p className="text-xs font-semibold text-slate-600">Serviços</p><div className="mt-1 space-y-2">{lines.map((line, index) => <div key={`${receiptForm.id}-${index}`} className="flex items-start gap-2"><div className="min-w-0 flex-1"><SearchSelect label={`Serviço do recibo ${index + 1}`} options={services.filter(service => service.active !== false || service.id === line.serviceId)} value={line.serviceId} onChange={serviceId => setReceiptForm({...receiptForm, services: lines.map((item, position) => position === index ? {serviceId, name: services.find(service => service.id === serviceId)?.name ?? ""} : item)})}/></div><button type="button" aria-label={`Remover serviço do recibo ${index + 1}`} onClick={() => setReceiptForm({...receiptForm, services: lines.filter((_, position) => position !== index)})} className="mt-1 rounded border border-avvi-line p-2 text-avvi-red"><Trash2 size={16}/></button></div>)}</div><button type="button" onClick={() => setReceiptForm({...receiptForm, services: [...lines, {serviceId: "", name: ""}]})} className="mt-2 inline-flex items-center gap-1 rounded bg-avvi-blue px-3 py-2 text-xs font-bold text-white"><Plus size={14}/>Serviços</button></div>
          <div className="md:col-span-2">
            <p className="text-xs font-semibold text-slate-600">Formas de pagamento</p>
            <div className="mt-2 space-y-2">{payments.map((payment, index) => <div key={index} className="flex items-end gap-2">
              <div className="min-w-0 flex-1"><FormField label="Forma de pagamento"><select aria-label={`Forma de pagamento ${index + 1}`} className="input" value={payment.method} onChange={event => updatePayments(payments.map((item, position) => position === index ? { ...item, method: event.target.value as PaymentMethod } : item))}>{[...paymentMethods, "Crédito Futuro"].map(method => <option key={method}>{method}</option>)}</select></FormField></div>
              <div className="min-w-0 flex-1"><FormField label={`Valor do pagamento ${index + 1}`}><MoneyInput value={payment.amount} onChange={amount => updatePayments(payments.map((item, position) => position === index ? { ...item, amount } : item))} /></FormField></div>
              {payments.length > 1 && <button type="button" aria-label={`Remover pagamento ${index + 1}`} onClick={() => updatePayments(payments.filter((_, position) => position !== index))} className="mb-0.5 rounded border border-avvi-line p-2 text-avvi-red"><Trash2 size={16}/></button>}
            </div>)}</div>
            <div className="mt-2 flex flex-wrap items-center justify-between gap-2"><button type="button" onClick={() => updatePayments([...payments, { method: "Pix", amount: 0 }])} className="inline-flex items-center gap-1 rounded bg-avvi-blue px-3 py-2 text-xs font-bold text-white"><Plus size={14}/>Pagamento</button><p className="text-sm font-bold text-slate-800">Total pago: {currency(receiptPaymentTotal(payments))}</p></div>
          </div>
          <FormField label="Data"><input className="input" type="date" value={receiptForm.date} onChange={(event) => setReceiptForm({ ...receiptForm, date: event.target.value })} /></FormField>
          <FormField label="Profissional"><select className="input" value={receiptForm.professionalId} onChange={(event) => setReceiptForm({ ...receiptForm, professionalId: event.target.value })}>{professionals.map((professional) => <option key={professional.id} value={professional.id}>{professional.name}</option>)}</select></FormField>
          <FormField label="Observações"><textarea className="input min-h-20" value={receiptForm.notes} onChange={(event) => setReceiptForm({ ...receiptForm, notes: event.target.value })} /></FormField>
        </div>
        <button onClick={generateReceipt} disabled={busy} className="mt-4 rounded-md bg-avvi-blue px-5 py-2 font-bold text-white disabled:opacity-50"><FileText className="mr-2 inline" size={16} />{busy ? "Gerando recibo…" : "Gerar recibo em PDF"}</button>
      </Panel>
      <Panel>
        <h3 className="mb-3 text-lg font-bold">Histórico de recibos</h3>
        <div className="space-y-2">
          {receipts.map((receipt) => (
            <div key={receipt.id} className="rounded-md border border-avvi-line p-3 text-sm">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <p className="font-bold">{receipt.patientName}</p>
                  <p className="break-words">{receiptServiceNames(receipt).join("; ") || (receipt.paymentMethod === "Crédito Futuro" ? "Crédito futuro" : "Serviços")} · {currency(receipt.amount)}</p>
                  <p className="break-words text-slate-500">{receiptPayments(receipt).map(payment => `${payment.method}: ${currency(payment.amount)}`).join(" · ")}</p>
                  <p className="text-slate-500">{formatDate(receipt.date)} · {professionalName(receipt.professionalId)}</p>
                </div>
                <button onClick={() => reopenReceipt(receipt)} className="rounded-md border border-avvi-line p-2 text-avvi-blue hover:bg-avvi-soft" title="Abrir PDF novamente">
                  <FileText size={14} />
                </button>
              </div>
            </div>
          ))}
        </div>
      </Panel>
    </div>
  );
}

function ProfessionalPaymentView(props: {
  entries: FinancialEntry[];
  professionals: Professional[];
  selectedMonth: string;
  setSelectedMonth: (value: string) => void;
  professionalFilter: string;
  setProfessionalFilter: (value: string) => void;
  selectedEntryIds: string[];
  setSelectedEntryIds: (ids: string[]) => void;
  generateReceipt: () => void;
  professionalReceipts: ProfessionalPaymentReceipt[];
  deleteProfessionalReceipt: (id: string) => void;
  reopenProfessionalReceipt: (id: string) => void;
  patientName: (id?: string) => string;
  professionalName: (id?: string) => string;
  procedureName: (entry: FinancialEntry) => string;
}) {
  const initialPeriod = monthPeriod(props.selectedMonth);
  const [periodStart, setPeriodStart] = useState(initialPeriod.start);
  const [periodEnd, setPeriodEnd] = useState(initialPeriod.end);
  const rows = props.entries.filter((entry) => isDateInPeriod(entry.date, periodStart, periodEnd) && (props.professionalFilter === "todos" || entry.professionalId === props.professionalFilter));
  const receiptsInMonth = props.professionalReceipts.filter((receipt) => isDateInPeriod(receipt.date, periodStart, periodEnd));
  const receiptedEntryIds = props.professionalReceipts.flatMap((receipt) => receipt.entryIds);
  const selectedEntries = rows.filter((entry) => props.selectedEntryIds.includes(entry.id));
  const totalSelected = selectedEntries.reduce((sum, entry) => sum + calculateEntry(entry).professionalValue, 0);

  function toggleEntry(entryId: string) {
    if (receiptedEntryIds.includes(entryId)) return;
    props.setSelectedEntryIds(props.selectedEntryIds.includes(entryId) ? props.selectedEntryIds.filter((id) => id !== entryId) : [...props.selectedEntryIds, entryId]);
  }

  function toggleAll() {
    const rowIds = rows.filter((entry) => !receiptedEntryIds.includes(entry.id)).map((entry) => entry.id);
    const allSelected = rowIds.every((id) => props.selectedEntryIds.includes(id));
    props.setSelectedEntryIds(allSelected ? props.selectedEntryIds.filter((id) => !rowIds.includes(id)) : Array.from(new Set([...props.selectedEntryIds, ...rowIds])));
  }

  function selectProfessionalPaymentMonth(month: string) {
    const period = monthPeriod(month);
    props.setSelectedMonth(month);
    setPeriodStart(period.start);
    setPeriodEnd(period.end);
  }

  return (
    <div className="space-y-4">
      <Panel>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="text-lg font-bold">Pagamento Profissional</h3>
            <p className="text-sm text-slate-500">Selecione lançamentos para gerar recibo de pagamento da profissional.</p>
          </div>
          <div className="rounded-md bg-avvi-soft px-4 py-3 text-right">
            <p className="text-xs font-bold uppercase text-avvi-blue">Total selecionado</p>
            <p className="text-2xl font-bold text-avvi-ink">{currency(totalSelected)}</p>
          </div>
        </div>
        <div className="mt-4 grid gap-3 xl:grid-cols-[1fr_240px_auto_auto]">
          <PeriodFilter start={periodStart} end={periodEnd} month={props.selectedMonth} onStartChange={setPeriodStart} onEndChange={setPeriodEnd} onMonthChange={selectProfessionalPaymentMonth} />
          <select value={props.professionalFilter} onChange={(event) => { props.setProfessionalFilter(event.target.value); props.setSelectedEntryIds([]); }} className="input">
            <option value="todos">Todas profissionais</option>
            {props.professionals.map((professional) => <option key={professional.id} value={professional.id}>{professional.name}</option>)}
          </select>
          <button onClick={toggleAll} className="rounded-md border border-avvi-line bg-white px-4 py-2 text-sm font-bold text-avvi-blue">Selecionar todos</button>
          <button onClick={props.generateReceipt} disabled={!props.selectedEntryIds.length} className="rounded-md bg-avvi-blue px-5 py-2 text-sm font-bold text-white disabled:cursor-not-allowed disabled:opacity-50">
            <FileText className="mr-2 inline" size={16} />Gerar recibo
          </button>
        </div>
      </Panel>

      <div className="grid gap-4 xl:grid-cols-[1fr_320px]">
        <Panel>
          <DataTable
            headers={["Selecionar", "Data", "Profissional", "Paciente", "Procedimento", "Recebido", "Taxa/desc", "Lucro base", "Valor profissional"]}
            rows={rows.map((entry) => {
              const summary = calculateEntry(entry);
              const isReceipted = receiptedEntryIds.includes(entry.id);
              return [
                <input key={entry.id} type="checkbox" checked={props.selectedEntryIds.includes(entry.id)} disabled={isReceipted} onChange={() => toggleEntry(entry.id)} className="h-4 w-4 accent-[#b8862b] disabled:opacity-30" />,
                formatDate(entry.date),
                props.professionalName(entry.professionalId),
                props.patientName(entry.patientId),
                <span key={`${entry.id}-procedure`} className={isReceipted ? "text-slate-400" : ""}>{props.procedureName(entry)}{isReceipted ? " · recibo gerado" : ""}</span>,
                currency(summary.received),
                currency(summary.machineFee + summary.discount),
                currency(summary.baseProfit),
                <strong key={`${entry.id}-value`} className="text-avvi-violet">{currency(summary.professionalValue)}</strong>
              ];
            })}
          />
        </Panel>
        <Panel>
          <h3 className="text-lg font-bold">Recibos gerados</h3>
          <p className="mb-3 text-sm text-slate-500">Recibos do período selecionado.</p>
          <div className="space-y-2">
            {receiptsInMonth.length ? receiptsInMonth.map((receipt) => (
              <div key={receipt.id} className="rounded-md border border-avvi-line bg-white p-3 text-sm">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <p className="font-bold">{receipt.professionalName}</p>
                    <p className="text-slate-500">{formatDate(receipt.date)}</p>
                    <p className="mt-1 font-bold text-avvi-violet">{currency(receipt.total)}</p>
                  </div>
                  <div className="flex gap-1">
                    <button onClick={() => props.reopenProfessionalReceipt(receipt.id)} className="rounded-md border border-avvi-line p-2 text-avvi-blue hover:bg-avvi-soft" title="Abrir PDF novamente">
                      <FileText size={14} />
                    </button>
                    <button onClick={() => props.deleteProfessionalReceipt(receipt.id)} className="rounded-md border border-red-100 p-2 text-avvi-red hover:bg-red-50" title="Excluir recibo">
                      <Trash2 size={14} />
                    </button>
                  </div>
                </div>
              </div>
            )) : <p className="rounded-md bg-slate-50 p-3 text-sm text-slate-500">Nenhum recibo gerado neste período.</p>}
          </div>
        </Panel>
      </div>
    </div>
  );
}

function makeServiceForm(): Service {
  return { id: "", name: "", description: "", durationMinutes: 60, category: "", price: 0, priceType: "fixed", active: true };
}

function ServicesView({ services, setServices, packages, setPackages }: { services: Service[]; setServices: Dispatch<SetStateAction<Service[]>>; packages: ServicePackage[]; setPackages: Dispatch<SetStateAction<ServicePackage[]>> }) {
  const [tab, setTab] = useState("services");
  const [open, setOpen] = useState(false);
  const [serviceForm, setServiceForm] = useState<Service>(makeServiceForm);
  const [error, setError] = useState("");
  const [query, setQuery] = useState("");
  const sortedServices = services.filter((service) => serviceKey(`${service.name} ${service.category}`).includes(serviceKey(query)))
    .slice().sort((first, second) => first.name.localeCompare(second.name, "pt-BR", { sensitivity: "base" }));

  function saveService(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!serviceForm.name.trim() || !Number.isInteger(serviceForm.durationMinutes) || serviceForm.durationMinutes <= 0
      || !Number.isFinite(serviceForm.price) || serviceForm.price < 0) {
      setError("Informe o nome, uma duração válida e um preço igual ou maior que zero.");
      return;
    }
    if (!validPostProcedurePlan(servicePostProcedurePlan(serviceForm))) { setError("Confira os dias do pós-procedimento: use números inteiros de 1 a 730, acompanhamentos e reativações em ordem. Os acompanhamentos devem ficar entre o primeiro contato e a satisfação."); return; }
    if (services.some((service) => service.id !== serviceForm.id && serviceKey(service.name) === serviceKey(serviceForm.name))) {
      setError("Já existe um serviço com este nome. Edite o cadastro existente.");
      return;
    }
    const saved: Service = { ...serviceForm, postProcedure: servicePostProcedurePlan(serviceForm), id: serviceForm.id || id("service"), name: serviceForm.name.trim(),
      description: serviceForm.description.trim(), category: serviceForm.category.trim(), price: Math.round(serviceForm.price * 100) / 100 };
    setServices((current) => serviceForm.id ? current.map((service) => service.id === serviceForm.id ? saved : service) : [saved, ...current]);
    setOpen(false);
    setServiceForm(makeServiceForm());
    setError("");
  }

  return (
    <div className="space-y-4">
      <div role="tablist" aria-label="Catálogo de serviços" className="flex gap-2">{[["services", "Serviços"], ["packages", "Pacotes"]].map(([value, label]) => <button key={value} type="button" role="tab" aria-selected={tab === value} onClick={() => setTab(value)} className={`rounded-md px-5 py-2 text-sm font-bold ${tab === value ? "bg-avvi-blue text-white" : "border border-avvi-line bg-white text-slate-600"}`}>{label}</button>)}</div>
      {tab === "packages" ? <PackagesView services={services} records={packages} setRecords={setPackages}/> : <>
      {open && <ClinicalDialog title={serviceForm.id ? "Editar serviço" : "Novo serviço"} onClose={() => setOpen(false)}>
        <form onSubmit={saveService}>
          <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
            <FormField label="Nome"><input className="input" required value={serviceForm.name} onChange={(event) => setServiceForm({ ...serviceForm, name: event.target.value })} /></FormField>
            <FormField label="Categoria"><input className="input" value={serviceForm.category} onChange={(event) => setServiceForm({ ...serviceForm, category: event.target.value })} /></FormField>
            <FormField label="Duração (minutos)"><input className="input" type="number" required min={1} step={1} value={serviceForm.durationMinutes || ""} onChange={(event) => setServiceForm({ ...serviceForm, durationMinutes: Number(event.target.value) })} /></FormField>
            <div className="md:col-span-2">
              <FormField label="Descrição"><textarea className="input min-h-24" value={serviceForm.description} onChange={(event) => setServiceForm({ ...serviceForm, description: event.target.value })} /></FormField>
            </div>
            <div className="rounded-xl border border-avvi-blue/30 bg-avvi-soft p-4">
              <p className="mb-2 text-xl font-bold text-avvi-blue">{serviceForm.priceType === "from" ? "A partir de " : ""}{currency(serviceForm.price)}</p>
              <FormField label="Preço"><MoneyInput value={serviceForm.price} onChange={(value) => setServiceForm({ ...serviceForm, price: value })} /></FormField>
              <div className="mt-3">
                <FormField label="Tipo de preço"><select className="input" value={serviceForm.priceType} onChange={(event) => setServiceForm({ ...serviceForm, priceType: event.target.value as Service["priceType"] })}>
                  <option value="fixed">Preço fixo</option><option value="from">A partir de</option>
                </select></FormField>
              </div>
            </div>
          </div>
          <ServicePostProcedureEditor service={serviceForm} onChange={postProcedure => setServiceForm({ ...serviceForm, postProcedure })}/>
          {error && <p role="alert" className="mt-3 text-sm font-bold text-avvi-red">{error}</p>}
          <div className="mt-4 flex gap-3">
            <button type="submit" className="rounded-md bg-avvi-blue px-5 py-2 font-bold text-white"><Save className="mr-2 inline" size={16} />Salvar serviço</button>
            {<button type="button" className="rounded-md border border-avvi-line px-4 py-2 text-sm font-bold" onClick={() => { setOpen(false); }}>Cancelar</button>}
          </div>
        </form>
      </ClinicalDialog>}
      <Panel>
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3"><h3 className="text-lg font-bold">Serviços cadastrados</h3><span className="text-xs text-slate-500">{services.length}</span></div>
          <button type="button" onClick={() => { setServiceForm(makeServiceForm()); setError(""); setOpen(true); }} className="flex items-center gap-2 rounded-md bg-avvi-blue px-4 py-2 text-sm font-bold text-white"><Plus size={16}/>Serviços</button>
          <input aria-label="Buscar serviços" className="input max-w-sm" placeholder="Buscar nome ou categoria" value={query} onChange={(event) => setQuery(event.target.value)} />
        </div>
        <DataTable headers={["Serviço", "Categoria", "Duração", "Preço", "Status", "Ações"]} rows={sortedServices.map((service) => [
          <div key={`${service.id}-name`} className="max-w-sm"><p className="font-bold">{service.name}</p>{service.description && <p className="mt-1 text-xs text-slate-500">{service.description}</p>}</div>,
          service.category || "-", `${service.durationMinutes} min`,
          <span key={`${service.id}-price`} className="whitespace-nowrap text-base font-bold text-avvi-blue">{service.priceType === "from" ? "A partir de " : ""}{currency(service.price)}</span>,
          service.active ? "Ativo" : "Inativo",
          <div key={`${service.id}-actions`} className="flex items-center gap-2">
            <button title="Editar serviço" className="rounded-md border border-avvi-line p-2 text-avvi-blue hover:bg-avvi-soft" onClick={() => { setServiceForm({ ...service }); setError(""); setOpen(true); }}><Pencil size={16} /></button>
            <button className="rounded-md bg-avvi-soft px-3 py-2 text-sm font-bold text-avvi-blue" onClick={() => setServices((current) => current.map((item) => item.id === service.id ? { ...item, active: !item.active } : item))}>{service.active ? "Desativar" : "Ativar"}</button>
          </div>
        ])} />
        {!sortedServices.length && <p className="py-4 text-sm text-slate-500">Nenhum serviço encontrado.</p>}
      </Panel></>}
    </div>
  );
}

function comboProductCost(items: NonNullable<Procedure["comboItems"]>, procedures: Procedure[]) {
  return moneyRound(items.reduce((sum, item) => sum + (procedures.find(product => product.id === item.procedureId)?.averageCost ?? 0) * item.quantity, 0));
}

function ProceduresView({ procedureForm, setProcedureForm, procedures, setProcedures, saveProcedure }: { procedureForm: ReturnType<typeof makeProcedureForm>; setProcedureForm: (form: ReturnType<typeof makeProcedureForm>) => void; procedures: Procedure[]; setProcedures: (items: Procedure[]) => void; saveProcedure: () => void }) {
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [onlyCombos, setOnlyCombos] = useState(false);
  const [comboProductId, setComboProductId] = useState("");
  const comboItems = procedureForm.comboItems;
  const productCost = comboItems ? comboProductCost(comboItems, procedures) : Number(procedureForm.productCost ?? procedureForm.averageCost) || 0;
  const taxValue = comboItems ? 0 : (Number(procedureForm.price) || 0) * ((Number(procedureForm.taxPercent) || 0) / 100);
  const clinicCost = comboItems ? 0 : Number(procedureForm.clinicCost) || 0;
  const calculatedAverageCost = productCost + taxValue + clinicCost;
  const sortedProcedures = procedures.slice().sort((first, second) => first.name.localeCompare(second.name, "pt-BR", { sensitivity: "base" }));
  const componentOptions = sortedProcedures.filter(product => !product.comboItems && !comboItems?.some(item => item.procedureId === product.id));
  const visibleProcedures = onlyCombos ? sortedProcedures.filter(product => product.comboItems) : sortedProcedures;

  function exportProceduresExcel() {
    import("xlsx").then((xlsx) => {
      const rows = sortedProcedures.map((procedure) => ({
        Produto: procedure.name,
        Categoria: procedure.category,
        "Custo do produto": procedure.productCost ?? procedure.averageCost,
        Imposto: procedure.price * ((procedure.taxPercent ?? 0) / 100),
        "Custo da clínica": procedure.clinicCost ?? 0,
        "Custo médio": procedure.averageCost,
        "Preço padrão": procedure.price
      }));
      const worksheet = xlsx.utils.json_to_sheet(rows);
      worksheet["!cols"] = [
        { wch: 34 }, { wch: 20 }, { wch: 18 }, { wch: 16 }, { wch: 18 },
        { wch: 16 }, { wch: 16 }
      ];
      const workbook = xlsx.utils.book_new();
      xlsx.utils.book_append_sheet(workbook, worksheet, "Produtos");
      xlsx.writeFile(workbook, "avvi-produtos.xlsx");
    });
  }

  function exportProceduresPdf() {
    const doc = new jsPDF({ orientation: "landscape", unit: "mm", format: "a4" });
    const headers = ["Produto", "Categoria", "Custo do produto", "Imposto", "Custo da clínica", "Custo médio", "Preço"];
    const widths = [52, 34, 37, 27, 37, 32, 27];
    const drawHeader = (y: number) => {
      doc.setFontSize(16);
      doc.setTextColor(20, 55, 90);
      doc.text("AVVI Clínica", 10, y);
      doc.setFontSize(11);
      doc.setTextColor(0, 0, 0);
      doc.text("Cadastro de Produtos", 10, y + 7);
      doc.setFontSize(8);
      doc.setTextColor(100, 116, 139);
      doc.text(`Gerado em ${new Date().toLocaleDateString("pt-BR")} · ${sortedProcedures.length} produto(s)`, 10, y + 12);
      return y + 20;
    };

    let y = drawHeader(12);
    y += drawPdfRow(doc, headers, widths, 10, y, true);
    sortedProcedures.forEach((procedure) => {
      const values = [
        procedure.name,
        procedure.category || "-",
        currency(procedure.productCost ?? procedure.averageCost),
        currency(procedure.price * ((procedure.taxPercent ?? 0) / 100)),
        currency(procedure.clinicCost ?? 0),
        currency(procedure.averageCost),
        currency(procedure.price),
      ];
      const rowHeight = Math.max(11, Math.max(...values.map((value, index) => doc.splitTextToSize(value, widths[index] - 2).slice(0, 3).length)) * 4 + 4);
      if (y + rowHeight > 195) {
        doc.addPage();
        y = drawHeader(12);
        y += drawPdfRow(doc, headers, widths, 10, y, true);
      }
      y += drawPdfRow(doc, values, widths, 10, y, false);
    });
    doc.save("avvi-produtos.pdf");
  }

  return (
    <div className="space-y-4">
      <Panel>
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="text-lg font-bold">Cadastro de Produtos</h3>
            <p className="text-sm text-slate-500">Preço, custo e comissão preenchidos automaticamente nos lançamentos.</p>
          </div>
          <span className="rounded-full bg-avvi-soft px-3 py-1 text-xs font-bold text-avvi-blue">{procedures.length} produtos</span>
        </div>
        <div className="flex flex-wrap gap-2"><button type="button" onClick={() => { setProcedureForm(makeProcedureForm()); setIsFormOpen(true); }} className="rounded-md bg-avvi-blue px-4 py-2 text-sm font-bold text-white">
          <Plus className="mr-2 inline" size={16} />Adicionar produto
        </button>
        <button type="button" onClick={() => { setComboProductId(""); setProcedureForm({ ...makeProcedureForm(), category: "Combo", comboItems: [] }); setIsFormOpen(true); }} className="rounded-md border border-avvi-blue px-4 py-2 text-sm font-bold text-avvi-blue"><Plus className="mr-2 inline" size={16} />Adicionar combo</button></div>
      </Panel>
      {isFormOpen && (
        <ClinicalDialog title={comboItems ? (procedureForm.id ? "Editar combo" : "Adicionar combo") : (procedureForm.id ? "Editar produto" : "Adicionar produto")} onClose={() => setIsFormOpen(false)}>
          <div className="grid gap-3 md:grid-cols-3">
          <FormField label="Nome"><input className="input" value={procedureForm.name} onChange={(event) => setProcedureForm({ ...procedureForm, name: event.target.value })} /></FormField>
          {comboItems ? <FormField label="Custo dos componentes"><p className="mt-1 rounded-md border border-avvi-line p-2 text-sm font-semibold">{currency(productCost)}</p></FormField>
            : <>
              <FormField label="Categoria"><input className="input" value={procedureForm.category} onChange={(event) => setProcedureForm({ ...procedureForm, category: event.target.value })} /></FormField>
              <FormField label="Preço padrão"><MoneyInput value={Number(procedureForm.price)} onChange={(value) => setProcedureForm({ ...procedureForm, price: value })} /></FormField>
              <FormField label="Custo do produto"><MoneyInput value={productCost} onChange={(value) => setProcedureForm({ ...procedureForm, productCost: value })} /></FormField>
              <FormField label="Imposto (%)"><input className="input" type="number" value={procedureForm.taxPercent ?? 0} onChange={(event) => setProcedureForm({ ...procedureForm, taxPercent: Number(event.target.value) })} /></FormField>
              <FormField label="Custo da clínica"><MoneyInput value={clinicCost} onChange={(value) => setProcedureForm({ ...procedureForm, clinicCost: value })} /></FormField>
            </>}
          <div className="rounded-md border border-amber-200 bg-avvi-soft p-3 text-sm">
            <p className="text-xs font-bold uppercase text-avvi-blue">Custo médio calculado</p>
            <p className="mt-1 text-lg font-bold text-avvi-ink">{currency(calculatedAverageCost)}</p>
            {!comboItems && <p className="mt-1 text-xs text-slate-500">Produto + imposto ({currency(taxValue)}) + clínica</p>}
          </div>
          <FormField label="Observações"><input className="input" value={procedureForm.notes} onChange={(event) => setProcedureForm({ ...procedureForm, notes: event.target.value })} /></FormField>
        </div>
          {comboItems && <fieldset className="mt-4 space-y-3 rounded-md border border-avvi-line p-3">
            <legend className="px-1 text-sm font-bold">Produtos do combo</legend>
            <div className="flex flex-wrap items-end gap-2"><div className="min-w-48 flex-1"><SearchSelect label="Selecionar produto do combo" options={componentOptions} value={comboProductId} onChange={setComboProductId}/></div>
              <button type="button" disabled={!componentOptions.some(product => product.id === comboProductId)} onClick={() => { setProcedureForm({ ...procedureForm, comboItems: [...comboItems, { procedureId: comboProductId, quantity: 1 }] }); setComboProductId(""); }} className="rounded-md border border-avvi-line px-3 py-2 text-sm font-bold text-avvi-blue disabled:opacity-40">Incluir produto no combo</button></div>
            {comboItems.map(item => {
              const name = procedures.find(product => product.id === item.procedureId)?.name ?? "Produto removido do cadastro";
              return <div key={item.procedureId} className="flex flex-wrap items-center gap-3 border-t border-avvi-line pt-2">
                <span className="min-w-0 flex-1 text-sm font-semibold">{name}</span>
                <input aria-label={`Quantidade de ${name} no combo`} className="input w-24" type="number" min={1} max={10000} step={1} value={item.quantity || ""} onChange={event => setProcedureForm({ ...procedureForm, comboItems: comboItems.map(current => current.procedureId === item.procedureId ? { ...current, quantity: Number(event.target.value) } : current) })}/>
                <button type="button" aria-label={`Retirar ${name} do combo`} onClick={() => setProcedureForm({ ...procedureForm, comboItems: comboItems.filter(current => current.procedureId !== item.procedureId) })} className="rounded p-2 text-avvi-red"><Trash2 size={16}/></button>
              </div>;
            })}
          </fieldset>}
          <div className="mt-4 flex justify-end gap-2">
            <button type="button" onClick={() => setIsFormOpen(false)} className="rounded-md border border-avvi-line px-4 py-2 text-sm">Cancelar</button>
            <button type="button" disabled={!!comboItems && (!procedureForm.name.trim() || !validComboItems(comboItems) || comboItems.some(item => !procedures.some(product => product.id === item.procedureId && !product.comboItems)))} onClick={() => { saveProcedure(); setIsFormOpen(false); if (comboItems) setOnlyCombos(true); }} className="rounded-md bg-avvi-blue px-5 py-2 text-sm font-bold text-white disabled:opacity-40">{comboItems ? "Salvar combo" : "Salvar produto"}</button>
          </div>
        </ClinicalDialog>
      )}
      <Panel>
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="text-lg font-bold">Produtos cadastrados</h3>
            <p className="text-sm text-slate-500">Exporte a lista completa em PDF ou Excel.</p>
          </div>
          <div className="flex flex-wrap gap-2">
            <button onClick={exportProceduresPdf} className="rounded-md border border-avvi-blue px-4 py-2 text-sm font-bold text-avvi-blue hover:bg-avvi-soft"><FileText className="mr-2 inline" size={16} />Exportar PDF</button>
            <button onClick={exportProceduresExcel} className="rounded-md bg-avvi-green px-4 py-2 text-sm font-bold text-white"><Download className="mr-2 inline" size={16} />Exportar Excel</button>
          </div>
        </div>
        <div role="group" className="mb-3 flex gap-2" aria-label="Filtrar cadastro de produtos">
          <button type="button" aria-pressed={!onlyCombos} onClick={() => setOnlyCombos(false)} className={`rounded-md border border-avvi-line px-3 py-2 text-sm font-semibold ${!onlyCombos ? "bg-avvi-blue text-white" : "text-avvi-blue"}`}>Todos</button>
          <button type="button" aria-pressed={onlyCombos} onClick={() => setOnlyCombos(true)} className={`rounded-md border border-avvi-line px-3 py-2 text-sm font-semibold ${onlyCombos ? "bg-avvi-blue text-white" : "text-avvi-blue"}`}>Combos</button>
        </div>
        <DataTable
          headers={["Produto", "Categoria", "Preço", "Custo médio", "Ações"]}
          rows={visibleProcedures.map((procedure) => [procedure.comboItems ? <div key={procedure.id}><strong>{procedure.name}</strong><p className="mt-1 text-xs text-slate-500">{procedure.comboItems.map(item => `${item.quantity}× ${procedures.find(product => product.id === item.procedureId)?.name ?? "Produto removido"}`).join(" · ")}</p></div> : procedure.name, procedure.category, procedure.comboItems ? "—" : currency(procedure.price), currency(procedure.averageCost), (
            <div key={procedure.id} className="flex flex-wrap items-center gap-2">
              <ActionButtons
                onEdit={() => {
                  setComboProductId("");
                  setProcedureForm({ ...procedure, productCost: procedure.productCost ?? procedure.averageCost, taxPercent: procedure.taxPercent ?? 0, clinicCost: procedure.clinicCost ?? 0 });
                  setIsFormOpen(true);
                }}
                onDelete={() => {
                  if (procedures.some(item => item.comboItems?.some(component => component.procedureId === procedure.id))) {
                    window.alert("Este produto faz parte de um combo. Retire-o da composição antes de excluir.");
                    return;
                  }
                  setProcedures(procedures.filter((item) => item.id !== procedure.id));
                }}
              />
              <button onClick={() => setProcedures(procedures.map((item) => item.id === procedure.id ? { ...item, active: !item.active } : item))} className="rounded-md bg-avvi-soft px-3 py-2 text-sm font-bold text-avvi-blue">
                {procedure.active ? "Desativar" : "Ativar"}
              </button>
            </div>
          )])}
        />
      </Panel>
    </div>
  );
}

function ProfessionalsView({ professionalForm, setProfessionalForm, professionals, setProfessionals, saveProfessional, user }: { user: AppUser; professionalForm: ReturnType<typeof makeProfessionalForm>; setProfessionalForm: Dispatch<SetStateAction<ReturnType<typeof makeProfessionalForm>>>; professionals: Professional[]; setProfessionals: Dispatch<SetStateAction<Professional[]>>; saveProfessional: () => void }) {
  const [isFormOpen, setIsFormOpen] = useState(false);
  const dialogRef = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    if (!isFormOpen) return;
    const dialog = dialogRef.current;
    dialog?.showModal();
    return () => dialog?.close();
  }, [isFormOpen]);
  function editProfessional(professional: Professional) {
    setProfessionalForm({ ...makeProfessionalForm(), ...professional });
    setIsFormOpen(true);
  }
  const allowCommission = user.role === "admin";
  const permittedProfessionals = professionals.filter(item => canManageProfessional(user, item.id));
  const formAllowed = canManageProfessional(user, professionalForm.id);
  function updateAvatar(professional: Professional, file?: File) {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result !== "string") return;
      const avatarDataUrl = reader.result;
      setProfessionals((current) => current.map((item) => item.id === professional.id ? { ...item, avatarDataUrl } : item));
      setProfessionalForm((current) => current.id === professional.id ? { ...current, avatarDataUrl } : current);
    };
    reader.readAsDataURL(file);
  }

  return (
    <div className="space-y-4">
      <Panel>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h3 className="text-lg font-bold">Cadastro de profissionais</h3>
          <div className="flex items-center gap-3">
            <span className="rounded-full bg-avvi-soft px-3 py-1 text-xs font-bold text-avvi-blue">{permittedProfessionals.length} profissionais</span>
            {canManageProfessional(user, "") && <button type="button" onClick={() => { setProfessionalForm(makeProfessionalForm()); setIsFormOpen(true); }} className="inline-flex items-center gap-2 rounded-md bg-avvi-blue px-4 py-2 text-sm font-bold text-white"><Plus size={16} />Novo profissional</button>}
          </div>
        </div>
      </Panel>
      {isFormOpen && <dialog ref={dialogRef} onCancel={() => setIsFormOpen(false)} aria-labelledby="professional-form-title" className="max-h-[92dvh] w-[calc(100%-2rem)] max-w-4xl overflow-y-auto rounded-xl border-0 bg-white p-5 text-avvi-ink shadow-panel backdrop:bg-slate-900/40">
        <header className="mb-4 flex items-center justify-between gap-3">
          <h3 id="professional-form-title" className="text-lg font-bold">{professionalForm.id ? "Editar profissional" : "Novo profissional"}</h3>
          <button type="button" aria-label="Fechar cadastro de profissional" onClick={() => setIsFormOpen(false)} className="rounded-md border border-avvi-line p-2 text-slate-500 hover:bg-avvi-soft"><X size={18} /></button>
        </header>
        <fieldset disabled={!formAllowed} className="grid gap-3 md:grid-cols-3">
          <FormField label="Nome"><input className="input" value={professionalForm.name} onChange={(event) => setProfessionalForm({ ...professionalForm, name: event.target.value })} /></FormField>
          <FormField label="Modelo de anamnese"><select aria-label="Modelo de anamnese" className="input" value={professionalForm.anamneseTemplate ?? "facial"} onChange={event => setProfessionalForm({ ...professionalForm, anamneseTemplate: event.target.value as Professional["anamneseTemplate"] })}><option value="facial">Anamnese facial</option><option value="body">Anamnese corporal</option></select></FormField>
          <FormField label="Especialidade"><input className="input" value={professionalForm.specialty} onChange={(event) => setProfessionalForm({ ...professionalForm, specialty: event.target.value })} /></FormField>
          <FormField label="Telefone"><input className="input" value={professionalForm.phone} onChange={(event) => setProfessionalForm({ ...professionalForm, phone: event.target.value })} /></FormField>
          <FormField label="E-mail"><input className="input" type="email" value={professionalForm.email} onChange={(event) => setProfessionalForm({ ...professionalForm, email: event.target.value })} /></FormField>
          <FormField label="CPF"><input className="input" value={professionalForm.cpf} onChange={(event) => setProfessionalForm({ ...professionalForm, cpf: event.target.value })} /></FormField>
          <FormField label="Data de nascimento"><input className="input" type="date" value={professionalForm.birthDate} onChange={(event) => setProfessionalForm({ ...professionalForm, birthDate: event.target.value })} /></FormField>
          {allowCommission && <FormField label="% comissão padrão"><input className="input" type="number" value={professionalForm.commissionPercent} onChange={(event) => setProfessionalForm({ ...professionalForm, commissionPercent: Number(event.target.value) })} /></FormField>}
          <FormField label="Observações"><textarea className="input min-h-20" value={professionalForm.notes} onChange={(event) => setProfessionalForm({ ...professionalForm, notes: event.target.value })} /></FormField>
          <label className="flex items-center gap-2 text-sm font-semibold"><input type="checkbox" checked={professionalForm.showInAgenda !== false} onChange={event => setProfessionalForm({ ...professionalForm, showInAgenda: event.target.checked })} />Mostrar na agenda</label>
        </fieldset>
        {formAllowed && <ProfessionalShifts value={professionalForm.closedShifts ?? []} change={closedShifts => setProfessionalForm({ ...professionalForm, closedShifts })} />}
        <button disabled={!formAllowed} onClick={() => { saveProfessional(); setIsFormOpen(false); }} className="mt-4 rounded-md bg-avvi-blue px-5 py-2 font-bold text-white disabled:opacity-40">Salvar profissional</button>
      </dialog>}

      <div className="grid gap-4 xl:grid-cols-2">
        {permittedProfessionals.map((professional) => (
          <Panel key={professional.id}>
            <div className="flex items-start justify-between gap-4">
              <div className="flex items-center gap-3">
                <label className="grid h-12 w-12 cursor-pointer place-items-center overflow-hidden rounded-full text-sm font-bold text-white" style={{ background: professional.color }} title="Adicionar foto">
                  {professional.avatarDataUrl ? <Image src={professional.avatarDataUrl} alt={professional.name} width={48} height={48} className="h-full w-full object-cover" unoptimized /> : professional.name.slice(0, 1)}
                  <input type="file" aria-label={`Foto de ${professional.name}`} accept="image/*" className="hidden" onChange={(event) => { updateAvatar(professional, event.target.files?.[0]); event.target.value = ""; }} />
                </label>
                <div>
                  <h4 className="text-lg font-bold">{professional.name}</h4>
                  <p className="text-sm text-slate-500">{professional.specialty}</p>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <ActionButtons
                  onEdit={() => editProfessional(professional)}
                  onDelete={() => setProfessionals(professionals.filter((item) => item.id !== professional.id))}
                />
                <button onClick={() => setProfessionals(professionals.map((item) => item.id === professional.id ? { ...item, active: !item.active } : item))} className="rounded-md bg-avvi-soft px-3 py-2 text-sm font-bold text-avvi-blue">
                  {professional.active ? "Ativa" : "Inativa"}
                </button>
              </div>
            </div>
            <div className="mt-4 grid gap-3 text-sm md:grid-cols-3">
              {allowCommission && <SummaryItem label="Comissão" value={`${professional.commissionPercent}%`} tone="violet" />}
              <SummaryItem label="Telefone" value={professional.phone || "-"} />
            </div>
            <button type="button" aria-label={`Fechar agenda de ${professional.name}`} onClick={() => editProfessional(professional)} className="mt-3 rounded-md border border-avvi-line px-3 py-2 text-xs font-bold text-avvi-blue">Agenda semanal · {professional.closedShifts?.length ?? 0} turnos fechados</button>
            <p className="mt-3 text-sm text-slate-500">{professional.email || "Sem e-mail cadastrado"}</p>
            <p className="mt-1 text-sm text-slate-500">{professional.notes || "Sem observações."}</p>
          </Panel>
        ))}
      </div>
    </div>
  );
}

function PatientsView({ patientForm, setPatientForm, patients, setPatients, professionals, appointments, onCreditDeposit }: { patientForm: Patient; setPatientForm: (form: Patient) => void; patients: Patient[]; setPatients: Dispatch<SetStateAction<Patient[]>>; professionals: Professional[]; appointments: Appointment[]; onCreditDeposit: (patient: Patient, deposit: PatientCreditDeposit) => void }) {
  const [isFormOpen, setIsFormOpen] = useState(false);
  const originalPatientForm = useRef<Patient | null>(null);
  const [patientSection, setPatientSection] = useState<"details" | "packages">("details");
  const [showScheduleInfo, setShowScheduleInfo] = useState(false);
  const [photoPatientId, setPhotoPatientId] = useState<string | null>(null);
  const [patientList, setPatientList] = useState<"all" | "credit">("all");
  const [patientQuery, setPatientQuery] = useState("");
  const [creditDialogOpen, setCreditDialogOpen] = useState(false);
  const [pendingDeposits, setPendingDeposits] = useState<PatientCreditDeposit[]>([]);
  const [birthdayStart, setBirthdayStart] = useState("");
  const [birthdayEnd, setBirthdayEnd] = useState("");
  const invalidBirthdayRange = Boolean(birthdayStart && birthdayEnd && birthdayStart > birthdayEnd);
  const filterBirthdays = Boolean(birthdayStart && birthdayEnd && !invalidBirthdayRange);
  const birthdayColumn = filterBirthdays ? ["Aniversário"] : [];
  const visiblePatients = useMemo(() => patients.filter(patient =>
    (patientList !== "credit" || Number(patient.futureCredit) > 0) &&
    matchesSearch(patient.name, patientQuery) &&
    (!filterBirthdays || birthdayInPeriod(patient.birthDate, birthdayStart, birthdayEnd))
  ), [patients, patientList, patientQuery, filterBirthdays, birthdayStart, birthdayEnd]);
  const birthdayCell = (patient: Patient) => filterBirthdays ? [patient.birthDate.slice(5).split("-").reverse().join("/")] : [];
  const professionalNames = new Map(professionals.map(professional => [professional.id, professional.name]));
  const professionalName = (patient: Patient) => professionalNames.get(patient.professionalId ?? "") || "Sem profissional vinculada";

  function closePatient() {
    setIsFormOpen(false);
    setPatientForm(makePatientForm());
    setShowScheduleInfo(false);
    setPendingDeposits([]);
    setCreditDialogOpen(false);
  }

  function savePatient() {
    const original = originalPatientForm.current;
    const changes = original && Object.fromEntries(Object.entries(patientForm).filter(([key, value]) => value !== original[key as keyof Patient]));
    const stableForm = { ...patientForm, id: patientForm.id || id("patient") };
    setPatients(current => {
      const latest = current.find(patient => patient.id === patientForm.id);
      const next = latest && changes ? { ...latest, ...changes } : stableForm;
      const balance = Number(next.futureCredit) || 0;
      if (pendingDeposits.length) {
        next.futureCredit = Math.round((balance + pendingDeposits.reduce((sum, deposit) => sum + deposit.amount, 0)) * 100) / 100;
        next.futureCreditDeposits = [...(next.futureCreditDeposits ?? []), ...pendingDeposits];
      }
      return savePatientRecord(next, current);
    });
    for (const deposit of pendingDeposits) onCreditDeposit(stableForm, deposit);
    closePatient();
  }

  function openNewPatient() {
    originalPatientForm.current = null;
    setPatientForm(makePatientForm());
    setPatientSection("details");
    setShowScheduleInfo(false);
    setIsFormOpen(true);
  }

  function openEditPatient(patient: Patient) {
    const form = { ...makePatientForm(), ...patient };
    originalPatientForm.current = form;
    setPatientForm(form);
    setPatientSection("details");
    setShowScheduleInfo(false);
    setIsFormOpen(true);
  }

  return (
    <div className="space-y-4">
      <Panel>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="text-lg font-bold">Cadastro de Pacientes</h3>
          </div>
          <div className="flex items-center gap-2">
            <button onClick={openNewPatient} className="rounded-md bg-avvi-blue px-4 py-2 text-sm font-bold text-white"><Plus className="mr-2 inline" size={16} />Adicionar Paciente</button>
            <span className="rounded-full bg-avvi-soft px-3 py-1 text-xs font-bold text-avvi-blue">{patients.length} pacientes</span>
          </div>
        </div>
      </Panel>

      {isFormOpen && (
        <ClinicalDialog title={patientForm.id ? "Editar paciente" : "Adicionar Paciente"} onClose={closePatient}>
          {patientForm.id && <div role="tablist" aria-label="Informações do paciente" className="mb-4 flex flex-wrap gap-2"><button type="button" role="tab" aria-selected={patientSection === "details"} onClick={()=>setPatientSection("details")} className={`rounded-lg border px-4 py-2 text-sm font-bold ${patientSection === "details"?"border-avvi-blue bg-avvi-blue text-white":"border-avvi-line text-avvi-blue"}`}>Dados cadastrais</button><button type="button" role="tab" aria-selected={patientSection === "packages"} onClick={()=>setPatientSection("packages")} className={`rounded-lg border px-4 py-2 text-sm font-bold ${patientSection === "packages"?"border-avvi-blue bg-avvi-blue text-white":"border-avvi-line text-avvi-blue"}`}>Pacotes ativos</button></div>}
          {patientSection === "packages" && <PatientPackagesView patient={patients.find(item=>item.id===patientForm.id) ?? patientForm} appointments={appointments} today={todayKey()}/>}
          <div hidden={patientSection !== "details"}>
          <div className="grid gap-3 md:grid-cols-3">
            <FormField label="Nome"><input className="input" value={patientForm.name} onChange={(event) => setPatientForm({ ...patientForm, name: event.target.value })} /></FormField>
            <FormField label="Gênero">
              <select className="input" value={patientForm.gender ?? ""} onChange={(event) => setPatientForm({ ...patientForm, gender: event.target.value as Patient["gender"] })}>
                <option value="">Opcional</option>
                <option value="Feminino">Feminino</option>
                <option value="Masculino">Masculino</option>
                <option value="Não informado">Não informado</option>
              </select>
            </FormField>
            <FormField label="Telefone"><input className="input" value={patientForm.phone} onChange={(event) => setPatientForm({ ...patientForm, phone: event.target.value })} /></FormField>
            <FormField label="CPF"><input className="input" value={patientForm.cpf} onChange={(event) => setPatientForm({ ...patientForm, cpf: event.target.value })} /></FormField>
            <FormField label="Data de nascimento"><input className="input" type="date" value={patientForm.birthDate} onChange={(event) => setPatientForm({ ...patientForm, birthDate: event.target.value })} /></FormField>
            <FormField label="Data de Cadastro"><input className="input" type="date" value={patientForm.registrationDate ?? todayKey()} onChange={(event) => setPatientForm({ ...patientForm, registrationDate: event.target.value })} /></FormField>
            <FormField label="Pontos de Fidelidade"><input className="input" type="number" min={0} value={patientForm.loyaltyPoints ?? 0} onChange={(event) => setPatientForm({ ...patientForm, loyaltyPoints: Number(event.target.value) || 0 })} /></FormField>
            <FormField label="Endereço"><input className="input" value={patientForm.address ?? ""} onChange={(event) => setPatientForm({ ...patientForm, address: event.target.value })} /></FormField>
            <FormField label="Profissional vinculada">
              <select className="input" value={patientForm.professionalId ?? ""} onChange={(event) => setPatientForm({ ...patientForm, professionalId: event.target.value || undefined })}>
                <option value="">Opcional</option>
                {professionals.map((professional) => <option key={professional.id} value={professional.id}>{professional.name}</option>)}
              </select>
            </FormField>
            <div className="space-y-1.5 text-xs text-slate-600">
              <p className="font-semibold">Crédito futuro <strong className="ml-1 text-avvi-ink">{currency((Number(patients.find(patient => patient.id === patientForm.id)?.futureCredit) || 0) + pendingDeposits.reduce((sum, deposit) => sum + deposit.amount, 0))}</strong></p>
              <button type="button" onClick={() => setCreditDialogOpen(true)} className="rounded-lg border border-avvi-line px-3 py-2 font-bold text-avvi-blue">Adicionar crédito futuro</button>
              {pendingDeposits.length > 0 && <p>Os créditos serão registrados ao salvar o paciente.</p>}
            </div>
            <FormField label="Observações"><textarea className="input min-h-20" value={patientForm.notes} onChange={(event) => setPatientForm({ ...patientForm, notes: event.target.value })} /></FormField>
          </div>
          {patientForm.id && (
            <div className="mt-4">
              <button onClick={() => setShowScheduleInfo((current) => !current)} className="rounded-md border border-avvi-line bg-white px-4 py-2 text-sm font-bold text-avvi-blue">
                {showScheduleInfo ? "Ocultar agendamentos" : "Ver informações de agendamento"}
              </button>
              {showScheduleInfo && <PatientScheduleInfo patientId={patientForm.id} appointments={appointments} />}
            </div>
          )}
          </div>
          <div className="mt-4 flex justify-end gap-2">
            <button type="button" onClick={closePatient} className="rounded-md border border-avvi-line px-4 py-2 text-sm">Cancelar</button>
            {patientSection === "details" && <button type="button" onClick={savePatient} className="rounded-md bg-avvi-blue px-5 py-2 text-sm font-bold text-white">Salvar paciente</button>}
          </div>
        </ClinicalDialog>
      )}
      {creditDialogOpen && <PatientCreditDialog onClose={() => setCreditDialogOpen(false)} onAdd={deposit => {
        setPendingDeposits(current => [...current, deposit]);
        setCreditDialogOpen(false);
      }} />}

      <Panel>
        <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
          <div role="tablist" aria-label="Lista de pacientes" className="flex flex-wrap gap-2">
            <button type="button" role="tab" aria-selected={patientList === "all"} onClick={() => setPatientList("all")} className={patientList === "all" ? "rounded-md bg-avvi-blue px-4 py-2 text-sm font-bold text-white" : "rounded-md border border-avvi-line px-4 py-2 text-sm font-bold text-avvi-blue"}>Todos os pacientes</button>
            <button type="button" role="tab" aria-selected={patientList === "credit"} onClick={() => setPatientList("credit")} className={patientList === "credit" ? "rounded-md bg-avvi-blue px-4 py-2 text-sm font-bold text-white" : "rounded-md border border-avvi-line px-4 py-2 text-sm font-bold text-avvi-blue"}>Pacientes com crédito</button>
          </div>
          <div className="flex w-full flex-wrap items-end gap-x-4 gap-y-3 lg:w-auto">
            <div className="w-full sm:w-60">
              <FormField label="Pesquisar paciente pelo nome">
                <input type="search" className="input" value={patientQuery} onChange={event => setPatientQuery(event.target.value)} />
              </FormField>
            </div>
            <fieldset>
              <legend className="mb-1 text-xs font-semibold text-slate-600">Aniversariantes</legend>
              <div className="flex flex-wrap items-end gap-2">
                <input type="date" className="input w-auto" aria-label="Aniversariantes de" aria-invalid={invalidBirthdayRange} value={birthdayStart} onChange={event => setBirthdayStart(event.target.value)} />
                <span className="self-center text-xs text-slate-600">até</span>
                <input type="date" className="input w-auto" aria-label="Aniversariantes até" aria-invalid={invalidBirthdayRange} value={birthdayEnd} onChange={event => setBirthdayEnd(event.target.value)} />
                {(birthdayStart || birthdayEnd) && <button type="button" onClick={() => { setBirthdayStart(""); setBirthdayEnd(""); }} className="rounded-lg border border-avvi-line px-3 py-2 text-xs font-bold text-avvi-blue">Limpar datas</button>}
              </div>
            </fieldset>
          </div>
        </div>
        {invalidBirthdayRange && <p role="alert" className="mb-3 text-sm text-avvi-red">A data final deve ser igual ou posterior à inicial.</p>}
        {!visiblePatients.length ? (
          <p role="status" className="py-6 text-center text-sm text-slate-500">{filterBirthdays ? "Nenhum aniversariante encontrado no período." : patientList === "credit" ? "Nenhum paciente com crédito encontrado." : "Nenhum paciente encontrado."}</p>
        ) : patientList === "credit" ? (
          <DataTable compact headers={["Paciente", ...birthdayColumn, "Crédito disponível", "Profissional"]} rows={visiblePatients.map(patient => [
            patient.name, ...birthdayCell(patient), currency(Number(patient.futureCredit)), professionalName(patient)
          ])} />
        ) : (
        <DataTable
          headers={["Nome", ...birthdayColumn, "Gênero", "Telefone", "CPF", "Cadastro", "Pontos", "Profissional", "Crédito futuro", "Observações", "Ações"]}
          rows={visiblePatients.map((patient) => [
            patient.name,
            ...birthdayCell(patient),
            patient.gender || "-",
            patient.phone || "-",
            patient.cpf || "-",
            patient.registrationDate ? formatDate(patient.registrationDate) : "-",
            String(patient.loyaltyPoints ?? 0),
            professionalName(patient),
            currency(Number(patient.futureCredit) || 0),
            patient.notes || "-",
            <div key={patient.id} className="flex items-center gap-2"><button type="button" aria-label={`Fotos de ${patient.name}`} onClick={() => setPhotoPatientId(patient.id)} className="text-xs font-semibold text-avvi-blue">Fotos ({patient.photos?.length ?? 0})</button><ActionButtons onEdit={() => openEditPatient(patient)} onDelete={() => setPatients(patients.filter((item) => item.id !== patient.id))} /></div>
          ])}
        />
        )}
      </Panel>
      {photoPatientId && patients.find(patient => patient.id === photoPatientId) && <PatientPhotos patient={patients.find(patient => patient.id === photoPatientId)!} onChange={patient => setPatients(patients.map(item => item.id === patient.id ? {...item, photos: patient.photos} : item))} onClose={() => setPhotoPatientId(null)} />}
    </div>
  );
}

function PatientCreditDialog({ onClose, onAdd }: { onClose: () => void; onAdd: (deposit: PatientCreditDeposit) => void }) {
  const [amount, setAmount] = useState(0);
  const [method, setMethod] = useState<PatientCreditDeposit["method"]>("Pix");
  const [cardBrand, setCardBrand] = useState<NonNullable<PatientCreditDeposit["cardBrand"]>>("Mastercard");
  const [installments, setInstallments] = useState(1);
  const [error, setError] = useState("");
  const card = method === "Crédito" ? { cardBrand, installments } : {};

  return <ClinicalDialog title="Adicionar crédito futuro" onClose={onClose}>
    <form onSubmit={event => {
      event.preventDefault();
      const deposit = { id: `patient-credit-${crypto.randomUUID()}`, date: todayKey(), amount, method, ...card };
      if (validPatientCreditDeposit(deposit)) onAdd(deposit);
      else setError("Informe um valor válido a partir de R$ 0,01.");
    }}>
      <div className="grid gap-3 sm:grid-cols-2">
        <FormField label="Valor do crédito"><MoneyInput value={amount} onChange={setAmount} /></FormField>
        <FormField label="Forma de pagamento"><select className="input" value={method} onChange={event => setMethod(event.target.value as PatientCreditDeposit["method"])}>{paymentMethods.map(item => <option key={item}>{item}</option>)}</select></FormField>
        {method === "Crédito" && <>
          <FormField label="Bandeira"><select className="input" value={cardBrand} onChange={event => setCardBrand(event.target.value as typeof cardBrand)}>{cardBrands.map(item => <option key={item}>{item}</option>)}</select></FormField>
          <FormField label="Parcelas"><select className="input" value={installments} onChange={event => setInstallments(Number(event.target.value))}>{paymentTerms.map(term => <option key={term} value={term}>{term}x</option>)}</select></FormField>
        </>}
      </div>
      <p className="mt-3 text-sm text-slate-600">Taxa de maquininha estimada <strong>{currency(patientCreditFee({ method, amount, ...card }))}</strong></p>
      {error && <p role="alert" className="mt-2 text-sm text-avvi-red">{error}</p>}
      <div className="mt-4 flex justify-end gap-2">
        <button type="button" onClick={onClose} className="rounded-md border border-avvi-line px-4 py-2 text-sm">Cancelar</button>
        <button type="submit" className="rounded-md bg-avvi-blue px-4 py-2 text-sm font-bold text-white">Adicionar crédito</button>
      </div>
    </form>
  </ClinicalDialog>;
}

function PatientScheduleInfo({ patientId, appointments }: { patientId: string; appointments: Appointment[] }) {
  const patientAppointments = appointments
    .filter((appointment) => appointment.patientId === patientId)
    .sort((a, b) => a.startsAt.localeCompare(b.startsAt));
  const first = patientAppointments[0];
  const last = patientAppointments[patientAppointments.length - 1];

  return (
    <div className="mt-3 grid gap-3 rounded-md border border-avvi-line bg-slate-50 p-3 text-sm md:grid-cols-4">
      <SummaryItem label="Primeiro agendamento" value={first ? formatDate(first.startsAt.slice(0, 10)) : "-"} />
      <SummaryItem label="Status do primeiro agendamento" value={first?.status ?? "-"} />
      <SummaryItem label="Último agendamento" value={last ? formatDate(last.startsAt.slice(0, 10)) : "-"} />
      <SummaryItem label="Status do último agendamento" value={last?.status ?? "-"} />
    </div>
  );
}


function GoalsView({ selectedMonth, setSelectedMonth, professionals, entries, revenues, costs, monthlyGoals, setMonthlyGoals }: { selectedMonth: string; setSelectedMonth: (value: string) => void; professionals: Professional[]; entries: FinancialEntry[]; revenues: RevenueEntry[]; costs: FixedCost[]; monthlyGoals: MonthlyGoals[]; setMonthlyGoals: (goals: MonthlyGoals[]) => void }) {
  const goal = getMonthlyGoal(monthlyGoals, selectedMonth, professionals);
  const monthSummary = summarizeMonth(revenues, costs, selectedMonth);

  function updateCompanyGoal(value: number) {
    setMonthlyGoals(upsertMonthlyGoal(monthlyGoals, { ...goal, companyGoal: value }));
  }

  function updateProfessionalGoal(professionalId: string, value: number) {
    setMonthlyGoals(upsertMonthlyGoal(monthlyGoals, { ...goal, professionalGoals: { ...goal.professionalGoals, [professionalId]: value } }));
  }

  return (
    <div className="space-y-4">
      <Panel>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="text-xl font-bold">Metas</h3>
            <p className="text-sm text-slate-500">Metas mensais usadas no Dashboard.</p>
          </div>
          <input type="month" value={selectedMonth} onChange={(event) => setSelectedMonth(event.target.value)} className="input w-40" />
        </div>
      </Panel>

      <Panel>
        <div className="grid gap-4 md:grid-cols-[1fr_220px]">
          <div>
            <h4 className="font-bold">Meta da empresa</h4>
            <GoalProgress value={monthSummary.revenue} goal={goal.companyGoal} />
          </div>
          <FormField label="Meta mensal empresa">
            <MoneyInput value={goal.companyGoal} onChange={updateCompanyGoal} />
          </FormField>
        </div>
      </Panel>

      <div className="grid gap-4 xl:grid-cols-2">
        {professionals.map((professional) => {
          const professionalRevenue = entries.filter((entry) => entry.professionalId === professional.id && monthKey(entry.date) === selectedMonth).reduce((sum, entry) => sum + calculateEntry(entry).received, 0);
          const professionalGoal = goal.professionalGoals[professional.id] ?? professional.monthlyGoal ?? 0;
          return (
            <Panel key={professional.id}>
              <div className="grid gap-4 md:grid-cols-[1fr_220px]">
                <div>
                  <h4 className="font-bold">{professional.name}</h4>
                  <GoalProgress value={professionalRevenue} goal={professionalGoal} />
                </div>
                <FormField label="Meta mensal">
                  <MoneyInput value={professionalGoal} onChange={(value) => updateProfessionalGoal(professional.id, value)} />
                </FormField>
              </div>
            </Panel>
          );
        })}
      </div>
    </div>
  );
}

function CostsView({ costForm, setCostForm, costs, setCosts, saveCost, professionals }: { professionals: Professional[]; costForm: ReturnType<typeof makeCostForm>; setCostForm: (form: ReturnType<typeof makeCostForm>) => void; costs: FixedCost[]; setCosts: (items: FixedCost[]) => void; saveCost: () => void }) {
  const installmentValues = costInstallmentValues(Number(costForm.value), Number(costForm.creditInstallments));
  const installmentValue = installmentValues[0] ?? 0;
  const equalInstallments = installmentValues.every(value => value === installmentValue);
  const [formError, setFormError] = useState("");
  const [periodStart, setPeriodStart] = useState(`${todayKey().slice(0, 7)}-01`);
  const [periodEnd, setPeriodEnd] = useState(format(endOfMonth(parseISO(`${todayKey().slice(0, 7)}-01`)), "yyyy-MM-dd"));
  const [periodMonth, setPeriodMonth] = useState(todayKey().slice(0, 7));
  const [costDialogOpen, setCostDialogOpen] = useState(false);
  const [filters, setFilters] = useState(emptyCostFilters);
  const normalizedCosts = useMemo(() => costs.map(cost => ({...cost,professionalName:costProfessionalValue(cost,professionals)})), [costs,professionals]);
  const filteredCosts = filterCosts(normalizedCosts, filters, periodStart, periodEnd);
  const filteredTotal = filteredCosts.reduce((sum, cost) => sum + Number(cost.value), 0);
  const professionalNames = costProfessionalNames(professionals);
  const previousProfessional = costForm.professionalName && !professionalNames.includes(costForm.professionalName);

  function applyMonthFilter(month: string) {
    setPeriodMonth(month);
    if (!month) { setPeriodStart(""); setPeriodEnd(""); return; }
    setPeriodStart(`${month}-01`);
    setPeriodEnd(format(endOfMonth(parseISO(`${month}-01`)), "yyyy-MM-dd"));
  }

  return (
    <div className="space-y-4" data-testid="costs-view">
      <div className="flex justify-end"><button type="button" aria-haspopup="dialog" onClick={() => { setCostForm(makeCostForm()); setFormError(""); setCostDialogOpen(true); }} className="flex items-center gap-2 rounded-lg bg-avvi-blue px-4 py-2 text-sm font-bold text-white"><Plus size={16}/>Cadastro de custo</button></div>
      {costDialogOpen && <ClinicalDialog title={costForm.installment ? "Editar parcela" : costForm.id ? "Editar custo" : "Cadastro de custo"} onClose={() => { setCostDialogOpen(false); setCostForm(makeCostForm()); }} footer={<><button type="button" onClick={() => { setCostDialogOpen(false); setCostForm(makeCostForm()); }} className="rounded-lg border border-avvi-line px-4 py-2 text-sm font-bold">Cancelar</button><button type="submit" form="cost-registration" className="rounded-lg bg-avvi-blue px-5 py-2 text-sm font-bold text-white">Salvar custo</button></>}>
       <form id="cost-registration" onSubmit={event => { event.preventDefault(); try { saveCost(); setCostDialogOpen(false); } catch(error) { setFormError(error instanceof Error ? error.message : "Não foi possível salvar o custo."); } }}>
        {formError && <p role="alert" className="mb-3 rounded-lg bg-red-50 p-3 text-sm text-red-700">{formError}</p>}
        {costForm.installment && <p className="mb-4 rounded-lg bg-avvi-soft p-3 text-sm">Parcela {costForm.installment.number} de {costForm.installment.count} · Total original da compra: {currency(costForm.installment.totalValue)}. A edição altera somente esta parcela.</p>}
        <div className="grid gap-3 md:grid-cols-3">
          <FormField label="Nome do custo"><input className="input" value={costForm.name} onChange={(event) => setCostForm({ ...costForm, name: event.target.value })} /></FormField>
          <FormField label="Categoria">
            <select aria-label="Categoria" className="input" value={costForm.category} onChange={(event) => setCostForm({ ...costForm, category: event.target.value })}>
              <option value="Custos fixos">Custos fixos</option>
              <option value="Custos variáveis">Custos variáveis</option>
            </select>
          </FormField>
          <FormField label="Tipo"><select aria-label="Tipo" className="input" value={costForm.costType ?? ""} onChange={(event) => setCostForm({ ...costForm, costType: event.target.value })}><option value="">Selecione o tipo</option>{costRegistrationTypes.map(type=><option key={type} value={type}>{type}</option>)}</select></FormField>
          <FormField label="Profissional"><select aria-label="Profissional" className="input" value={costForm.professionalName ?? ""} onChange={(event) => setCostForm({ ...costForm, professionalName: event.target.value })}><option value="">Sem profissional</option>{previousProfessional && <option value={costForm.professionalName} disabled>{costForm.professionalName} (cadastro anterior)</option>}{professionalNames.map(name=><option key={name} value={name}>{name}</option>)}</select></FormField>
          <FormField label="Fornecedor"><input className="input" value={costForm.supplier ?? ""} onChange={(event) => setCostForm({ ...costForm, supplier: event.target.value })} /></FormField>
          <FormField label={costForm.installment ? "Valor da parcela" : costForm.paymentMethod === "Crédito" ? "Valor total da compra" : "Valor"}><MoneyInput value={Number(costForm.value)} onChange={(value) => setCostForm({ ...costForm, value })} /></FormField>
          <FormField label={costForm.paymentMethod === "Crédito" && !costForm.id ? "Primeiro vencimento" : "Vencimento"}><input className="input" type="date" required value={costForm.dueDate} onChange={(event) => setCostForm({ ...costForm, dueDate: event.target.value })} /></FormField>
          <FormField label="Status"><select aria-label="Status" className="input" value={costForm.status} onChange={(event) => setCostForm({ ...costForm, status: event.target.value as FixedCostStatus })}>{["Pago", "Pendente", "Atrasado"].map((status) => <option key={status}>{status}</option>)}</select></FormField>
          <FormField label="Forma de pagamento"><select aria-label="Forma de pagamento" className="input" value={costForm.paymentMethod} onChange={(event) => setCostForm({ ...costForm, paymentMethod: event.target.value as PaymentMethod, creditInstallments: event.target.value === "Crédito" ? costForm.creditInstallments : 1 })}>{paymentMethods.map((method) => <option key={method}>{method}</option>)}</select></FormField>
          {costForm.paymentMethod === "Crédito" && !costForm.installment && (
            <FormField label="Parcelas no crédito">
              <input className="input" type="number" min={1} max={36} value={costForm.creditInstallments} onChange={(event) => setCostForm({ ...costForm, creditInstallments: Number(event.target.value) || 1 })} />
            </FormField>
          )}
          {costForm.paymentMethod === "Crédito" && !costForm.installment && (
            <div className="rounded-md border border-amber-200 bg-avvi-soft p-3 text-sm">
              <p className="font-bold text-avvi-ink">{equalInstallments ? `${costForm.creditInstallments}x de ${currency(installmentValue)}` : `${costForm.creditInstallments} parcelas de aproximadamente ${currency(Number(costForm.value) / Number(costForm.creditInstallments))}`}</p>
              <p className="text-xs text-slate-500">Total do custo: {currency(Number(costForm.value))}</p>{!costForm.id && <p className="mt-1 text-xs text-slate-600">Uma parcela por mês, a partir do primeiro vencimento. O total mensal considera apenas a parcela daquele mês.</p>}
            </div>
          )}
          {costForm.paymentMethod !== "Crédito" && !costForm.installment && <FormField label="Replicar para próximos meses">
            <input className="input" type="number" min={0} max={60} value={costForm.replicateMonths} onChange={(event) => setCostForm({ ...costForm, replicateMonths: Number(event.target.value) || 0 })} />
          </FormField>}
          <FormField label="Descrição"><input className="input" value={costForm.notes} onChange={(event) => setCostForm({ ...costForm, notes: event.target.value })} /></FormField>
        </div>
       </form>
      </ClinicalDialog>}
      <Panel>
       <div role="region" aria-label="Filtros de custos">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3"><h3 className="text-lg font-bold">Filtrar custos</h3><button type="button" onClick={() => { setFilters(emptyCostFilters); applyMonthFilter(todayKey().slice(0,7)); }} className="rounded-lg border border-avvi-line px-3 py-2 text-xs font-bold text-avvi-blue">Limpar filtros</button></div>
        <div className="mb-4 grid gap-3 lg:grid-cols-[1fr_1fr_1fr_220px]">
          <FormField label="Início">
            <input className="input" type="date" value={periodStart} onChange={(event) => { setPeriodStart(event.target.value); setPeriodMonth(""); }} />
          </FormField>
          <FormField label="Fim">
            <input className="input" type="date" value={periodEnd} onChange={(event) => { setPeriodEnd(event.target.value); setPeriodMonth(""); }} />
          </FormField>
          <FormField label="Escolher mês">
            <input className="input" type="month" value={periodMonth} onChange={(event) => applyMonthFilter(event.target.value)} />
          </FormField>
          <div className="rounded-xl border border-red-100 bg-red-50 p-4">
            <p className="text-xs font-bold uppercase text-avvi-red">Custo total</p>
            <p data-testid="costs-total" className="mt-1 text-2xl font-bold text-slate-950">{currency(filteredTotal)}</p>
            <p data-testid="costs-count" className="mt-1 text-xs text-slate-500">{filteredCosts.length} custo(s) no filtro</p>
          </div>
        </div>
        <div className="mb-4 grid gap-3 sm:grid-cols-2 xl:grid-cols-4"><FormField label="Buscar custo"><input className="input" placeholder="Produto, descrição, profissional…" value={filters.query} onChange={event=>setFilters({...filters,query:event.target.value})}/></FormField>{costFilterFields.map(field=><FormField key={field.key} label={field.label}><select aria-label={field.label} className="input" value={filters[field.key]} onChange={event=>setFilters({...filters,[field.key]:event.target.value})}><option value="">{field.all}</option>{(field.key==="professionalName"?[{value:JSON.stringify(""),label:""},...professionalNames.map(name=>({value:JSON.stringify(name),label:name}))]:costFilterOptions(normalizedCosts,field.key)).map(item=><option key={item.value} value={item.value}>{item.label||field.empty}</option>)}</select></FormField>)}</div>
       </div>
        {!filteredCosts.length && <p className="my-4 rounded-lg border border-dashed border-avvi-line p-5 text-center text-sm text-slate-500">Nenhum custo encontrado neste filtro.</p>}
        <DataTable
          headers={["Descrição", "Categoria", "Tipo", "Profissional", "Fornecedor", "Valor", "Vencimento", "Status", "Pagamento", "Parcelas", "Ações"]}
          rows={filteredCosts.map((cost) => [
            cost.notes || cost.name,
            cost.category,
            costFilterValue(cost,"costType") || "-",
            costFilterValue(cost,"professionalName") || "-",
            cost.supplier || "-",
            currency(cost.value),
            formatDate(cost.dueDate),
            cost.status,
            cost.paymentMethod,
            cost.installment ? `Parcela ${cost.installment.number}/${cost.installment.count}` : cost.paymentMethod === "Crédito" ? `${cost.creditInstallments}x de ${currency(cost.value / Math.max(1, cost.creditInstallments))}` : "-",
            <ActionButtons key={cost.id} onEdit={() => { setCostForm({...cost,costType:costRegistrationTypes.some(type=>type===cost.costType)?cost.costType:classifiedCostType(cost),professionalName:costProfessionalValue(cost,professionals)}); setFormError(""); setCostDialogOpen(true); }} onDelete={() => setCosts(costs.filter((item) => item.id !== cost.id))} />
          ])}
        />
      </Panel>
    </div>
  );
}

function DashboardView(props: {
  selectedMonth: string;
  setSelectedMonth: (value: string) => void;
  professionalFilter: string;
  setProfessionalFilter: (value: string) => void;
  reportFilter: string;
  setReportFilter: (value: string) => void;
  entries: FinancialEntry[];
  appointments: Appointment[];
  patients: Patient[];
  services: Service[];
  revenues: RevenueEntry[];
  costs: FixedCost[];
  professionals: Professional[];
  monthlyGoals: MonthlyGoals[];
  professionalName: (id?: string) => string;
}) {
  const initialPeriod = monthPeriod(props.selectedMonth);
  const [periodStart, setPeriodStart] = useState(initialPeriod.start);
  const [periodEnd, setPeriodEnd] = useState(initialPeriod.end);
  const periodData = dashboardPeriod({ ...props, start: periodStart, end: periodEnd });
  const periodSummary = periodData.summary;
  const elapsed = monthProgress(props.selectedMonth);
  const activeGoal = getMonthlyGoal(props.monthlyGoals, props.selectedMonth, props.professionals);
  const annual = Array.from({ length: 12 }, (_, index) => {
    const key = `${props.selectedMonth.slice(0, 4)}-${String(index + 1).padStart(2, "0")}`;
    const summary = dashboardPeriod({ ...props, ...monthPeriod(key) }).summary;
    return { month: format(parseISO(`${key}-01`), "MMM", { locale: ptBR }), Receita: summary.revenue, Resultado: summary.result };
  });
  const reports = periodData.reports;
  const priorPeriod = monthPeriod(previousMonth(props.selectedMonth));
  const priorData = dashboardPeriod({ ...props, ...priorPeriod });
  const priorReports = priorData.reports;
  const cards = props.professionals.filter((professional) => props.professionalFilter === "todos" || professional.id === props.professionalFilter).map((professional) => {
    const revenue = reports.find(report => report.professional.id === professional.id)?.totalPaid ?? 0;
    const goal = getProfessionalGoal(props.monthlyGoals, props.selectedMonth, professional);
    const progress = goal ? (revenue / goal) * 100 : 0;
    const expected = goal * elapsed;
    const trend = revenue - expected;
    const lastRevenue = priorReports.find(report => report.professional.id === professional.id)?.totalPaid ?? 0;
    return { professional, revenue, goal, progress, missing: Math.max(0, goal - revenue), trend, lastRevenue };
  });
  const barData = [{ name: "Receita Total", realizado: periodSummary.revenue, meta: activeGoal.companyGoal }, ...cards.map((card) => ({ name: card.professional.name, realizado: card.revenue, meta: card.goal }))];

  function selectPeriodMonth(month: string) {
    const period = monthPeriod(month);
    props.setSelectedMonth(month);
    setPeriodStart(period.start);
    setPeriodEnd(period.end);
  }

  return (
    <div className="space-y-4">
      <Panel>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="text-xl font-bold">Dashboard de Performance</h3>
            <p className="text-sm text-slate-500">Análise de resultados, tendências e comparativos anuais.</p>
          </div>
          <div className="grid w-full max-w-5xl gap-3 xl:grid-cols-[1fr_180px_150px]">
            <PeriodFilter start={periodStart} end={periodEnd} month={props.selectedMonth} onStartChange={setPeriodStart} onEndChange={setPeriodEnd} onMonthChange={selectPeriodMonth} />
            <select value={props.professionalFilter} onChange={(event) => props.setProfessionalFilter(event.target.value)} className="input w-44">
              <option value="todos">Todos profissionais</option>
              {props.professionals.map((professional) => <option key={professional.id} value={professional.id}>{professional.name}</option>)}
            </select>
            <select value={props.reportFilter} onChange={(event) => props.setReportFilter(event.target.value)} className="input w-36">
              {["Todos", "Receita", "Despesa", "Outros"].map((filter) => <option key={filter}>{filter}</option>)}
            </select>
          </div>
        </div>
        <div className="mt-4 flex gap-2">
          {["Todos", "Receita", "Despesa", "Outros"].map((filter) => (
            <button key={filter} onClick={() => props.setReportFilter(filter)} className={`rounded-full px-4 py-2 text-sm font-bold ${props.reportFilter === filter ? "bg-avvi-ink text-white" : "bg-avvi-soft text-slate-600"}`}>{filter}</button>
          ))}
        </div>
      </Panel>

      <div className="grid gap-4 md:grid-cols-3">
        <MetricCard title="Resultado financeiro" value={currency(periodSummary.result)} meta={`Meta empresa: ${currency(activeGoal.companyGoal)}`} tone="blue" delta={compare(periodSummary.result, priorData.summary.result)} />
        <MetricCard title="Total receitas" value={currency(periodSummary.revenue)} meta={`${percent((periodSummary.revenue / Math.max(1, activeGoal.companyGoal)) * 100)} da meta`} tone="green" delta={compare(periodSummary.revenue, priorData.summary.revenue)} />
        <MetricCard title="Total despesas" value={currency(periodSummary.expenses)} meta={`Progresso do mês: ${percent(elapsed * 100)}`} tone="red" delta={compare(periodSummary.expenses, priorData.summary.expenses)} />
      </div>

      {periodSummary.independentRevenue !== 0 && <p className="text-xs text-slate-500">Receitas avulsas incluídas no total: {currency(periodSummary.independentRevenue)}</p>}
      <div className="grid gap-4 lg:grid-cols-4">
        {cards.map((card) => (
          <Panel key={card.professional.id}>
            <div className="flex items-start justify-between">
              <p className="text-sm text-slate-600">Faturamento - {card.professional.name}</p>
              {card.trend >= 0 ? <CheckCircle2 size={16} className="text-avvi-green" /> : <Activity size={16} className="text-avvi-red" />}
            </div>
            <h4 className="mt-2 text-2xl font-bold">{currency(card.revenue)}</h4>
            <p className="text-xs text-slate-500">meta: {currency(card.goal)}</p>
            <div className="mt-3 h-2 rounded-full bg-slate-100">
              <div className="h-2 rounded-full bg-avvi-blue" style={{ width: `${Math.min(100, card.progress)}%` }} />
            </div>
            <div className="mt-3 rounded-md bg-avvi-soft p-2 text-xs">
              <div className="flex justify-between"><span>Mix de receita</span><strong>{percent((card.revenue / Math.max(1, periodSummary.revenue)) * 100)}</strong></div>
              <div className="mt-1 flex justify-between text-slate-500"><span>Falta</span><span>{currency(card.missing)}</span></div>
            </div>
            <div className="mt-3 flex justify-between text-xs">
              <span>Tendência linear</span>
              <strong className={card.trend >= 0 ? "text-avvi-green" : "text-avvi-red"}>{card.trend >= 0 ? "Adiantado" : "Atrasado"} ({currency(card.trend)})</strong>
            </div>
            <p className="mt-2 text-xs text-slate-500">vs mês anterior: {compare(card.revenue, card.lastRevenue)}</p>
          </Panel>
        ))}
      </div>

      <div className="grid gap-4 xl:grid-cols-2">
        <Panel>
          <h3 className="mb-4 flex items-center gap-2 text-lg font-bold"><CalendarDays size={18} />Histórico: Receita Total ({props.selectedMonth.slice(0, 4)})</h3>
          <div className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={annual}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e5edf7" />
                <XAxis dataKey="month" />
                <YAxis tickFormatter={(value) => `${Number(value) / 1000}k`} />
                <Tooltip formatter={(value) => currency(Number(value))} />
                <Area type="monotone" dataKey="Receita" stroke="#b8862b" fill="#fdecc8" />
                <Area type="monotone" dataKey="Resultado" stroke="#079669" fill="#bbf7d0" />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </Panel>
        <Panel>
          <h3 className="mb-4 flex items-center gap-2 text-lg font-bold"><Goal size={18} />Realizado vs Meta</h3>
          <div className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={barData} layout="vertical">
                <CartesianGrid strokeDasharray="3 3" stroke="#e5edf7" />
                <XAxis type="number" tickFormatter={(value) => `${Number(value) / 1000}k`} />
                <YAxis type="category" dataKey="name" width={90} />
                <Tooltip formatter={(value) => currency(Number(value))} />
                <Bar dataKey="meta" fill="#dbe5f2" radius={[0, 4, 4, 0]} />
                <Bar dataKey="realizado" fill="#b8862b" radius={[0, 4, 4, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Panel>
      </div>
    </div>
  );
}

function Panel({ children }: { children: ReactNode }) {
  return <section className="rounded-2xl border border-white/70 bg-white/90 p-5 shadow-panel backdrop-blur">{children}</section>;
}

function SidebarGroup({ label, icon: Icon, compact, active, children, open, onToggle }: { label: string; icon: ElementType; compact: boolean; active: boolean; children: ReactNode; open: boolean; onToggle: () => void }) {
  const target = `sidebar-${label.replace(/\s+/g, "-")}`;
  return <section><button type="button" aria-label={label} aria-expanded={open} aria-controls={target} onClick={onToggle} className={`flex w-full items-center gap-2 rounded-lg text-left text-xs font-bold ${compact ? "h-12 justify-center" : "justify-between px-2.5 py-3"} ${open || active ? "bg-avvi-soft text-avvi-blue" : "text-slate-600 hover:bg-avvi-soft"}`}><Icon size={compact ? 21 : 17} className="shrink-0"/>{!compact && <><span className="min-w-0 flex-1">{label}</span>{open ? <ChevronDown size={15}/> : <ChevronRight size={15}/>}</>}</button><div id={target} hidden={!open} className="space-y-1 py-1 pl-2">{children}</div></section>;
}

function FormField({ label, children }: { label: string; children: ReactNode }) {
  return <label className="block text-xs font-semibold text-slate-600">{label}<div className="mt-1.5">{children}</div></label>;
}

function MoneyInput({ value, onChange }: { value: number; onChange: (value: number) => void }) {
  return (
    <div className="flex overflow-hidden rounded-lg border border-avvi-line bg-white/90 focus-within:border-avvi-blue focus-within:ring-4 focus-within:ring-amber-100/70">
      <span className="grid place-items-center border-r border-avvi-line bg-avvi-soft px-3 text-sm font-bold text-avvi-blue">R$</span>
      <input type="number" step="0.01" value={value} onChange={(event) => onChange(Number(event.target.value))} className="w-full bg-white px-3 py-2 text-sm text-avvi-ink outline-none" />
    </div>
  );
}

function ActionButtons({ onEdit, onDelete, small = false }: { onEdit: () => void; onDelete: () => void; small?: boolean }) {
  const size = small ? 14 : 16;
  const padding = small ? "p-1.5" : "p-2";
  return (
    <div className={`flex items-center ${small ? "gap-1" : "gap-2"}`}>
      <button onClick={onEdit} className={`rounded-md border border-avvi-line ${padding} text-avvi-blue hover:bg-avvi-soft`} title="Editar">
        <Pencil size={size} />
      </button>
      <button onClick={onDelete} className={`rounded-md border border-red-100 ${padding} text-avvi-red hover:bg-red-50`} title="Excluir">
        <Trash2 size={size} />
      </button>
    </div>
  );
}

async function imageToDataUrl(src: string) {
  try {
    const response = await fetch(src);
    const blob = await response.blob();
    return await new Promise<string>((resolve) => {
      const reader = new FileReader();
      reader.onloadend = () => resolve(String(reader.result));
      reader.readAsDataURL(blob);
    });
  } catch {
    return "";
  }
}

function drawPdfRow(doc: jsPDF, values: string[], widths: number[], x: number, y: number, header: boolean, professionalReceipt = false) {
  let currentX = x;
  doc.setFillColor(255, 255, 255);
  doc.setDrawColor(210, 210, 210);
  doc.setTextColor(0, 0, 0);
  doc.setFontSize(header ? 8 : 7);
  const splitValues = values.map((value, index) => doc.splitTextToSize(value, widths[index] - 2).slice(0, header ? 1 : 3));
  const rowHeight = header ? 8 : Math.max(11, Math.max(...splitValues.map((lines) => lines.length)) * 4 + 4);
  splitValues.forEach((text, index) => {
    const width = widths[index];
    if (professionalReceipt && header) doc.setFillColor(184, 134, 43);
    else doc.setFillColor(255, 255, 255);
    if (professionalReceipt) doc.setDrawColor(232, 224, 209);
    else doc.setDrawColor(210, 210, 210);
    doc.rect(currentX, y - 6, width, rowHeight, "F");
    doc.rect(currentX, y - 6, width, rowHeight, "S");
    if (professionalReceipt && header) doc.setTextColor(255, 255, 255);
    else if (professionalReceipt && values.length === 11 && [5, 6, 7].includes(index)) doc.setTextColor(185, 40, 40);
    else if (professionalReceipt && values.length === 11 && index === 10) doc.setTextColor(0, 120, 75);
    else doc.setTextColor(0, 0, 0);
    doc.text(text, currentX + 1, y - 1);
    currentX += width;
  });
  return rowHeight;
}

function drawProfessionalReceiptSummary(doc: jsPDF, values: { productCost: number; totalCost: number; totalPaid: number; totalMachineFee: number; totalDiscount: number; totalProfit: number; professionalValue: number }, x: number, y: number) {
  const top = y - 6;
  const costs = [
    { label: "Custos dos produtos", value: values.productCost },
    { label: "Descontos", value: values.totalDiscount },
    { label: "Taxa de maquininha", value: values.totalMachineFee },
    { label: "Custo total", value: values.totalCost }
  ];
  costs.forEach((item, index) => {
    const left = x + index * 50;
    doc.setDrawColor(230, 215, 187);
    if (index === 3) doc.setFillColor(253, 244, 226);
    else doc.setFillColor(255, 252, 247);
    doc.roundedRect(left, top, 40, 22, 2, 2, "FD");
    doc.setTextColor(185, 40, 40);
    doc.setFont("helvetica", "normal");
    doc.setFontSize(7.5);
    doc.text(item.label, left + 3, top + 6);
    doc.setFont("helvetica", "bold");
    const amount = currency(item.value);
    doc.setFontSize(11);
    if (doc.getTextWidth(amount) > 34) doc.setFontSize(9);
    doc.text(amount, left + 3, top + 16);
    if (index < 3) {
      doc.setFontSize(15);
      doc.text(index === 2 ? "=" : "+", left + 45, top + 14, { align: "center" });
    }
  });

  const secondRow = top + 28;
  doc.setDrawColor(230, 215, 187);
  doc.setFillColor(253, 248, 238);
  doc.roundedRect(x, secondRow, 92, 22, 2, 2, "FD");
  doc.setFillColor(255, 255, 255);
  doc.roundedRect(x + 98, secondRow, 92, 22, 2, 2, "FD");
  doc.setFont("helvetica", "normal");
  doc.setFontSize(8);
  doc.setTextColor(0, 0, 0);
  doc.text("Total recebido", x + 4, secondRow + 7);
  doc.text("Lucro (% do recebido)", x + 102, secondRow + 7);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(13);
  doc.text(currency(values.totalPaid), x + 4, secondRow + 17);
  const margin = values.totalPaid > 0 ? new Intl.NumberFormat("pt-BR", { maximumFractionDigits: 2, minimumFractionDigits: 2 }).format(values.totalProfit / values.totalPaid * 100) + "%" : "-";
  doc.text(margin, x + 102, secondRow + 17);
  doc.setFontSize(10);
  doc.text(currency(values.totalProfit), x + 186, secondRow + 17, { align: "right" });

  const professionalRow = top + 56;
  doc.setDrawColor(198, 224, 209);
  doc.setFillColor(242, 250, 245);
  doc.roundedRect(x, professionalRow, 190, 22, 2, 2, "FD");
  doc.setFillColor(0, 120, 75);
  doc.rect(x, professionalRow + 3, 1, 16, "F");
  doc.setTextColor(0, 120, 75);
  doc.setFontSize(10);
  doc.text("Valor profissional", x + 4, professionalRow + 13);
  doc.setFontSize(20);
  doc.text(currency(values.professionalValue), x + 186, professionalRow + 15, { align: "right" });
  doc.setFont("helvetica", "normal");
  doc.setTextColor(0, 0, 0);
  return 78;
}

function drawProfessionalReceiptFormulas(doc: jsPDF, y: number) {
  if (y > 220) {
    doc.addPage();
    y = 24;
  }
  doc.setDrawColor(230, 215, 187);
  doc.setFillColor(253, 248, 238);
  doc.roundedRect(10, y, 190, 29, 2, 2, "FD");
  doc.setFontSize(7);
  doc.setFont("helvetica", "bold");
  doc.setTextColor(132, 91, 28);
  doc.text("Cálculos do resumo", 14, y + 6);
  doc.setFont("helvetica", "normal");
  doc.setTextColor(71, 65, 56);
  doc.text("Custo total = produtos + descontos + taxa de maquininha", 14, y + 11);
  doc.text("Lucro = recebido - produtos - taxa (desconto já aplicado no recebido)", 14, y + 16);
  doc.text("Margem = lucro / recebido x 100", 14, y + 21);
  doc.text("Repasse = comissão sobre o lucro, conforme a divisão do desconto", 14, y + 26);
  doc.setTextColor(0, 0, 0);
  return y + 29;
}

function SummaryItem({ label, value, tone = "slate" }: { label: string; value: string; tone?: "slate" | "red" | "green" | "blue" | "violet" }) {
  const colors = { slate: "text-slate-700", red: "text-avvi-red", green: "text-avvi-green", blue: "text-avvi-blue", violet: "text-avvi-violet" };
  return <div><p className="text-xs text-slate-500">{label}</p><p className={`font-bold ${colors[tone]}`}>{value}</p></div>;
}

function GoalProgress({ value, goal }: { value: number; goal: number }) {
  const progress = goal ? Math.min(100, (value / goal) * 100) : 0;
  return (
    <div className="mt-3">
      <div className="mb-2 flex items-center justify-between text-sm">
        <span>{currency(value)} realizado</span>
        <strong>{percent(progress)}</strong>
      </div>
      <div className="h-3 rounded-full bg-slate-100">
        <div className="h-3 rounded-full bg-avvi-blue" style={{ width: `${progress}%` }} />
      </div>
      <p className="mt-2 text-xs text-slate-500">Meta: {currency(goal)}</p>
    </div>
  );
}

function MetricCard({ title, value, meta, tone, delta }: { title: string; value: string; meta: string; tone: "blue" | "green" | "red"; delta: string }) {
  const toneMap = { blue: "border-amber-200 bg-avvi-soft text-avvi-blue", green: "border-green-200 bg-white/90 text-avvi-green", red: "border-orange-200 bg-white/90 text-avvi-red" };
  return (
    <div className={`rounded-2xl border p-5 shadow-panel ${toneMap[tone]}`}>
      <p className="text-xs font-bold uppercase">{title}</p>
      <h3 className="mt-2 text-3xl font-bold tracking-tight text-avvi-ink">{value}</h3>
      <p className="mt-2 text-xs text-slate-500">{meta}</p>
      <p className="mt-4 text-xs font-bold">{delta}</p>
    </div>
  );
}

function DataTable({ headers, rows, compact = false }: { headers: string[]; rows: ReactNode[][]; compact?: boolean }) {
  return (
    <div className="overflow-auto thin-scrollbar">
      <table className={`w-full ${compact ? "min-w-[360px]" : "min-w-[920px]"} border-separate border-spacing-0 text-left text-sm`}>
        <thead>
          <tr className="border-b border-avvi-line bg-slate-50/80 text-xs uppercase text-slate-500">
            {headers.map((header) => <th key={header} className="px-3 py-3 font-bold">{header}</th>)}
          </tr>
        </thead>
        <tbody>
          {rows.map((row, index) => (
            <tr key={index} className="border-b border-avvi-line bg-white/60 transition hover:bg-avvi-soft/60">
              {row.map((cell, cellIndex) => <td key={cellIndex} className="px-3 py-3 align-top">{cell}</td>)}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function makeAppointmentForm(professionalId: string, date: string, hour: number) {
  return { patientId: "", patientName: "", phone: "", email: "", gender: "Não informado" as NonNullable<Patient["gender"]>, cpf: "", birthDate: "", patientNotes: "", procedureId: "", serviceId: "", additionalServices: [] as AppointmentService[], servicePrice: undefined as number | undefined, servicePriceType: undefined as Service["priceType"] | undefined, serviceDurationMinutes: undefined as number | undefined, durationMinutes: 60, professionalId, date, hour: String(Math.floor(hour)), minute: slotTime(hour).slice(3), status: "Agendado" as AppointmentStatus, eventType: "Novo Agendamento", notes: "" };
}

function makeEntryForm() {
  return { id: "", sourceAccountId: undefined as string | undefined, products: undefined as ProductUsage[] | undefined, accountClosed: undefined as boolean | undefined, balanceDue: undefined as number | undefined, appointmentId: undefined as string | undefined, patientId: "", patientName: "", professionalId: "", procedureId: "", manualProcedure: "", quantity: 1, servicePrice: 0, productCost: 0, machineFee: 0, commercialDiscount: 0, discountSplit: "Empresa e profissional dividem" as DiscountSplit, professionalPercent: 70, procedureLines: [makeProcedureLine()], date: todayKey(), notes: "", payments: [{ ...blankPayment, id: id("payment") }] };
}

function makeProcedureLine(): ProcedureLine {
  return { id: id("line"), procedureId: "", manualProcedure: "", quantity: 1, servicePrice: 0, productCost: 0, professionalPercent: 70 };
}

function entryToLine(entry: FinancialEntry): ProcedureLine {
  return {
    id: id("line"),
    procedureId: entry.procedureId ?? "",
    manualProcedure: entry.manualProcedure ?? "",
    quantity: entry.quantity,
    servicePrice: entry.servicePrice,
    productCost: entry.productCost,
    professionalPercent: entry.professionalPercent
  };
}

function makeReceiptForm(): Receipt {
  return { id: "", patientName: "", cpf: "", procedure: "", services: [{serviceId: "", name: ""}], amount: 0, paymentMethod: "Pix", payments: [{method: "Pix", amount: 0}], date: todayKey(), professionalId: "ana", notes: "" };
}

function makePatientForm(): Patient {
  return { id: "", name: "", gender: "", phone: "", cpf: "", birthDate: "", address: "", professionalId: "", futureCredit: 0, registrationDate: todayKey(), loyaltyPoints: 0, notes: "" };
}

function makeProcedureForm(): Procedure {
  return { id: "", name: "", category: "", price: 0, productCost: 0, taxPercent: 0, clinicCost: 0, averageCost: 0, professionalPercent: 70, notes: "", active: true };
}

function makeProfessionalForm(): Professional {
  return {
    id: "",
    closedShifts: [],
    anamneseTemplate: "facial",
    name: "",
    specialty: "",
    phone: "",
    email: "",
    cpf: "",
    birthDate: "",
    notes: "",
    active: true,
    color: "#b8862b",
    avatarDataUrl: "",
    showInAgenda: true,
    commissionPercent: 50,
    monthlyGoal: 0
  };
}

function makeCostForm(): FixedCost {
  return { id: "", name: "", category: "Custos fixos", costType: "", professionalName: "", supplier: "", value: 0, dueDate: todayKey(), status: "Pendente", paymentMethod: "Pix", replicateMonths: 0, creditInstallments: 1, notes: "" };
}

function filteredEntries(entries: FinancialEntry[], selectedMonth: string, professionalFilter: string) {
  return entries.filter((entry) => monthKey(entry.date) === selectedMonth && (professionalFilter === "todos" || entry.professionalId === professionalFilter));
}

function formatDate(date: string) {
  return format(parseISO(`${date}T00:00:00`), "dd/MM/yyyy");
}

function monthLabel(key: string) {
  return format(parseISO(`${key}-01T00:00:00`), "MMM yyyy", { locale: ptBR });
}

function addMonthsToDate(date: string, amount: number) {
  const parsed = parseISO(`${date}T00:00:00`);
  return format(new Date(parsed.getFullYear(), parsed.getMonth() + amount, parsed.getDate()), "yyyy-MM-dd");
}

function previousMonth(key: string) {
  const date = parseISO(`${key}-01T00:00:00`);
  return format(new Date(date.getFullYear(), date.getMonth() - 1, 1), "yyyy-MM");
}

function monthProgress(key: string) {
  const today = todayKey();
  const currentMonth = today.slice(0, 7);
  if (key < currentMonth) return 1;
  if (key > currentMonth) return 0;
  return Math.min(1, Number(today.slice(8, 10)) / getDate(endOfMonth(parseISO(`${key}-01`))));
}

function compare(current: number, previous: number) {
  if (!previous) return "Sem base anterior";
  const value = ((current - previous) / Math.abs(previous)) * 100;
  return `${value >= 0 ? "+" : ""}${percent(value)} MoM`;
}

function patientNameLocal(patients: Patient[], patientId?: string) {
  return patients.find((patient) => patient.id === patientId)?.name ?? "Horário livre";
}

function procedureNameLocal(procedures: Procedure[], procedureId?: string) {
  return procedures.find((procedure) => procedure.id === procedureId)?.name ?? "Evento de agenda";
}


