import React, { useEffect, useState, useCallback } from "react";
import {
  AlertTriangle,
  ArrowDownRight,
  ArrowUpRight,
  CheckCircle2,
  Clock,
  Eye,
  FileSpreadsheet,
  Landmark,
  Layers,
  Plus,
  ShieldAlert,
  SlidersHorizontal,
  Target,
  Upload,
  Wallet,
  X,
} from "lucide-react";
import { getDemoMeiState, createDemoMeiRule, reconcileDemoMeiTx, contributeDemoMeiGoal, parseDemoStatement } from "./demoApi";

interface Account {
  id: string;
  name: string;
  institution: string;
  scope: "PF" | "MEI";
  balance: string;
}

interface Category {
  id: string;
  name: string;
  scope: "PF" | "MEI";
  color: string;
}

interface AutoRule {
  id: string;
  pattern: string;
  priority: number;
  category: Category;
}

interface Transaction {
  id: string;
  date: string;
  description: string;
  amount: string;
  type: "INCOME" | "EXPENSE" | "TRANSFER";
  status: "PENDING" | "RECONCILED";
  account: Account;
  category: Category | null;
}

interface Goal {
  id: string;
  title: string;
  scope: "PF" | "MEI";
  targetAmount: string;
  currentAmount: string;
  monthlyTarget: string;
}

interface DashboardData {
  kpis: {
    totalIncome: number;
    totalExpense: number;
    netCashflow: number;
    pendingCount: number;
  };
  meiCompliance: {
    annualLimit: number;
    revenueYTD: number;
    remainingLimit: number;
    usagePercentage: number;
    projectedAnnual: number;
    alertLevel: "SAFE" | "WARNING" | "CRITICAL";
  };
  monthlySeries: { month: string; income: number; expense: number }[];
  goals: Goal[];
}

interface PreviewReport {
  filename: string;
  totalParsed: number;
  imported: number;
  duplicates: number;
  autoCategorized: number;
  netBatchAmount: number;
  items: {
    date: string;
    description: string;
    amount: number;
    type: "INCOME" | "EXPENSE";
    isDuplicate: boolean;
    categoryId: string | null;
    categoryName: string | null;
  }[];
}

const fmtBRL = (val: number | string) =>
  Number(val).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });

export default function App() {
  const [scope, setScope] = useState<"ALL" | "PF" | "MEI">("ALL");
  const [statusFilter, setStatusFilter] = useState<"ALL" | "PENDING" | "RECONCILED">("ALL");
  const [dashboard, setDashboard] = useState<DashboardData | null>(null);
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [accounts, setAccounts] = useState<Account[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [rules, setRules] = useState<AutoRule[]>([]);
  const [selectedAccountId, setSelectedAccountId] = useState<string>("");

  const [newRulePattern, setNewRulePattern] = useState("");
  const [newRuleCategoryId, setNewRuleCategoryId] = useState("");

  const [pendingFile, setPendingFile] = useState<File | null>(null);
  const [previewData, setPreviewData] = useState<PreviewReport | null>(null);
  const [banner, setBanner] = useState<{ type: "success" | "warning" | "error"; text: string } | null>(null);
  const [uploading, setUploading] = useState(false);
  const [demoMode, setDemoMode] = useState(false);

  const loadAll = useCallback(async () => {
    const queryScope = scope === "ALL" ? "" : `?scope=${scope}`;
    const txParams = new URLSearchParams();
    if (scope !== "ALL") txParams.set("scope", scope);
    if (statusFilter !== "ALL") txParams.set("status", statusFilter);

    let dashJson, txJson, accJson, catJson, ruleJson;
    try {
      const [dashRes, txRes, accRes, catRes, ruleRes] = await Promise.all([
        fetch(`/api/dashboard${queryScope}`),
        fetch(`/api/transactions?${txParams.toString()}`),
        fetch("/api/accounts"),
        fetch("/api/categories"),
        fetch("/api/rules"),
      ]);
      if (!dashRes.ok) throw new Error("API offline");
      [dashJson, txJson, accJson, catJson, ruleJson] = await Promise.all([
        dashRes.json(),
        txRes.json(),
        accRes.json(),
        catRes.json(),
        ruleRes.json(),
      ]);
      setDemoMode(false);
    } catch {
      const demo = getDemoMeiState(scope, statusFilter);
      dashJson = demo.dashboard;
      txJson = demo.transactions;
      accJson = demo.accounts;
      catJson = demo.categories;
      ruleJson = demo.rules;
      setDemoMode(true);
    }

    setDashboard(dashJson);
    setTransactions(txJson);
    setAccounts(accJson);
    setCategories(catJson);
    setRules(ruleJson);
    if (accJson.length > 0 && !selectedAccountId) {
      setSelectedAccountId(accJson[0].id);
    }
    if (catJson.length > 0 && !newRuleCategoryId) {
      setNewRuleCategoryId(catJson[0].id);
    }
  }, [scope, statusFilter, selectedAccountId, newRuleCategoryId]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  async function handleFileSelect(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file || !selectedAccountId) return;

    setUploading(true);
    setBanner(null);
    const formData = new FormData();
    formData.append("file", file);

    try {
      if (demoMode) {
        const text = await file.text();
        setPendingFile(file);
        setPreviewData(parseDemoStatement(file.name, text, selectedAccountId, false));
        return;
      }
      const res = await fetch(`/api/import/${selectedAccountId}?preview=true`, {
        method: "POST",
        body: formData,
      });
      const data = await res.json();
      if (!res.ok) {
        setBanner({ type: "error", text: data.error || "Erro ao ler arquivo." });
      } else {
        setPendingFile(file);
        setPreviewData(data);
      }
    } catch {
      setBanner({ type: "error", text: "Falha de comunicação ao processar pré-visualização." });
    } finally {
      setUploading(false);
      e.target.value = "";
    }
  }

  async function handleConfirmImport() {
    if (!pendingFile || !selectedAccountId) return;
    setUploading(true);
    const formData = new FormData();
    formData.append("file", pendingFile);

    try {
      if (demoMode) {
        const text = await pendingFile.text();
        const data = parseDemoStatement(pendingFile.name, text, selectedAccountId, true);
        setBanner({
          type: "success",
          text: `Importação concluída ("${data.filename}"): ${data.imported} lançamentos salvos e ${data.autoCategorized} categorizados automaticamente.`,
        });
        await loadAll();
        return;
      }
      const res = await fetch(`/api/import/${selectedAccountId}`, {
        method: "POST",
        body: formData,
      });
      const data = await res.json();
      if (!res.ok) {
        setBanner({ type: "error", text: data.error || "Erro ao gravar lançamentos." });
      } else if (data.imported === 0) {
        setBanner({
          type: "warning",
          text: `Nenhum lançamento novo gravado de "${data.filename}". Todos os ${data.duplicates} registros já existiam no banco (bloqueados via hash SHA-256).`,
        });
      } else {
        setBanner({
          type: "success",
          text: `Importação concluída ("${data.filename}"): ${data.imported} lançamentos salvos, ${data.duplicates} duplicados ignorados e ${data.autoCategorized} categorizados automaticamente.`,
        });
        await loadAll();
      }
    } catch {
      setBanner({ type: "error", text: "Falha ao confirmar importação no servidor." });
    } finally {
      setUploading(false);
      setPendingFile(null);
      setPreviewData(null);
    }
  }

  async function handleCreateRule(e: React.FormEvent) {
    e.preventDefault();
    if (!newRulePattern.trim() || !newRuleCategoryId) return;
    let ok = false;
    if (demoMode) {
      createDemoMeiRule(newRulePattern.trim().toUpperCase(), newRuleCategoryId);
      ok = true;
    } else {
      const res = await fetch("/api/rules", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          pattern: newRulePattern.trim().toUpperCase(),
          categoryId: newRuleCategoryId,
          priority: rules.length + 1,
        }),
      });
      ok = res.ok;
    }
    if (ok) {
      setNewRulePattern("");
      setBanner({
        type: "success",
        text: `Regra "${newRulePattern.trim().toUpperCase()}" criada. Próximas importações usarão esse padrão automaticamente.`,
      });
      await loadAll();
    }
  }

  async function handleReconcile(txId: string, categoryId: string) {
    await fetch(`/api/transactions/${txId}/reconcile`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ categoryId: categoryId || null, status: "RECONCILED" }),
    });
    setBanner({ type: "success", text: "Lançamento conciliado e atualizado no livro-razão." });
    await loadAll();
  }

  async function handleContributeGoal(goalId: string, amount: number) {
    if (demoMode) { contributeDemoMeiGoal(goalId, amount); await loadAll(); return; } await fetch(`/api/goals/${goalId}/contribute`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ amount }),
    });
    setBanner({ type: "success", text: `Aporte de ${fmtBRL(amount)} registrado na meta selecionada.` });
    await loadAll();
  }

  const mei = dashboard?.meiCompliance;
  const selectedAccount = accounts.find((a) => a.id === selectedAccountId);

  return (
    <div className="min-h-screen bg-[#E9EEF4] text-slate-800">
      {/* Topbar */}
      <header className="bg-[#162B3A] text-white border-b border-[#243F52] shadow-sm sticky top-0 z-20">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div className="flex items-center gap-3.5">
            <div className="p-2.5 rounded-xl bg-teal-600/25 border border-teal-400/30 text-teal-200">
              <Layers className="w-5 h-5" />
            </div>
            <div>
              <h1 className="text-base font-semibold tracking-tight text-white">
                MEI Ledger Reconciler
              </h1>
              <p className="text-xs text-slate-300">
                Conciliação Bancária CSV/OFX, Separação PF/PJ & Compliance Simples Nacional
              </p>
            </div>
          </div>

          <div className="inline-flex rounded-lg bg-[#0F1F2B] p-1 border border-[#29465B]">
            {(["ALL", "MEI", "PF"] as const).map((item) => (
              <button
                key={item}
                onClick={() => setScope(item)}
                className={`px-3.5 py-1.5 rounded-md text-xs font-medium transition ${
                  scope === item
                    ? "bg-teal-600 text-white shadow-sm"
                    : "text-slate-300 hover:text-white hover:bg-white/5"
                }`}
              >
                {item === "ALL" ? "Visão Consolidada" : item === "MEI" ? "Empresa (MEI)" : "Pessoal (PF)"}
              </button>
            ))}
          </div>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-4 sm:px-6 py-6 space-y-6">
        {/* Banner de Notificação Global */}
        {banner && (
          <div
            className={`rounded-xl px-4 py-3.5 border shadow-sm flex items-center justify-between gap-3 text-xs font-medium ${
              banner.type === "success"
                ? "bg-emerald-50 border-emerald-300 text-emerald-900"
                : banner.type === "warning"
                ? "bg-amber-50 border-amber-300 text-amber-900"
                : "bg-rose-50 border-rose-300 text-rose-900"
            }`}
          >
            <div className="flex items-center gap-2.5">
              {banner.type === "success" ? (
                <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0" />
              ) : (
                <AlertTriangle className="w-4 h-4 text-amber-700 shrink-0" />
              )}
              <span>{banner.text}</span>
            </div>
            <button
              onClick={() => setBanner(null)}
              className="p-1 rounded-md hover:bg-black/5 text-slate-600"
              title="Fechar aviso"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        )}

        {/* KPIs */}
        {dashboard && (
          <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="rounded-xl bg-[#FAFBFD] border border-slate-300/80 border-t-4 border-t-emerald-600 p-5 shadow-sm">
              <div className="flex items-center justify-between text-slate-600 text-xs font-medium">
                <span>Receitas Acumuladas</span>
                <span className="p-1.5 rounded-lg bg-emerald-100/80 text-emerald-800">
                  <ArrowUpRight className="w-4 h-4" />
                </span>
              </div>
              <p className="mt-2.5 text-2xl font-bold tracking-tight text-slate-900 tabular-nums">
                {fmtBRL(dashboard.kpis.totalIncome)}
              </p>
              <span className="mt-1 inline-block text-xs text-emerald-700 font-medium">
                Entradas confirmadas no ano
              </span>
            </div>

            <div className="rounded-xl bg-[#FAFBFD] border border-slate-300/80 border-t-4 border-t-rose-600 p-5 shadow-sm">
              <div className="flex items-center justify-between text-slate-600 text-xs font-medium">
                <span>Despesas & Custos</span>
                <span className="p-1.5 rounded-lg bg-rose-100/80 text-rose-800">
                  <ArrowDownRight className="w-4 h-4" />
                </span>
              </div>
              <p className="mt-2.5 text-2xl font-bold tracking-tight text-slate-900 tabular-nums">
                {fmtBRL(dashboard.kpis.totalExpense)}
              </p>
              <span className="mt-1 inline-block text-xs text-rose-700 font-medium">
                Saídas operacionais e pessoais
              </span>
            </div>

            <div className="rounded-xl bg-[#FAFBFD] border border-slate-300/80 border-t-4 border-t-teal-600 p-5 shadow-sm">
              <div className="flex items-center justify-between text-slate-600 text-xs font-medium">
                <span>Resultado Líquido</span>
                <span className="p-1.5 rounded-lg bg-teal-100/80 text-teal-800">
                  <Wallet className="w-4 h-4" />
                </span>
              </div>
              <p className="mt-2.5 text-2xl font-bold tracking-tight text-slate-900 tabular-nums">
                {fmtBRL(dashboard.kpis.netCashflow)}
              </p>
              <span className="mt-1 inline-block text-xs text-slate-500">
                Saldo líquido do período
              </span>
            </div>

            <div className="rounded-xl bg-[#FAFBFD] border border-slate-300/80 border-t-4 border-t-amber-500 p-5 shadow-sm">
              <div className="flex items-center justify-between text-slate-600 text-xs font-medium">
                <span>Pendentes de Conciliação</span>
                <span className="p-1.5 rounded-lg bg-amber-100/80 text-amber-800">
                  <Clock className="w-4 h-4" />
                </span>
              </div>
              <p className="mt-2.5 text-2xl font-bold tracking-tight text-slate-900 tabular-nums">
                {dashboard.kpis.pendingCount}{" "}
                <span className="text-xs font-normal text-slate-500">lançamentos</span>
              </p>
              <span className="mt-1 inline-block text-xs text-amber-700 font-medium">
                Aguardando classificação
              </span>
            </div>
          </section>
        )}

        {/* Painel MEI + Importador */}
        <section className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {mei && (
            <div className="lg:col-span-2 rounded-xl bg-[#FAFBFD] border border-slate-300/80 p-6 shadow-sm flex flex-col justify-between">
              <div>
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-3">
                    <div className="p-2.5 rounded-xl bg-teal-50 border border-teal-200 text-teal-800">
                      <Landmark className="w-5 h-5" />
                    </div>
                    <div>
                      <h2 className="text-sm font-semibold text-slate-900">
                        Monitor de Faturamento Anual MEI
                      </h2>
                      <p className="text-xs text-slate-500">
                        Limite legal do Simples Nacional: R$ 81.000,00 / ano
                      </p>
                    </div>
                  </div>
                  <span
                    className={`px-3 py-1 rounded-full text-xs font-semibold border whitespace-nowrap ${
                      mei.alertLevel === "CRITICAL"
                        ? "bg-rose-100 text-rose-800 border-rose-300"
                        : mei.alertLevel === "WARNING"
                        ? "bg-amber-100 text-amber-900 border-amber-300"
                        : "bg-teal-100 text-teal-900 border-teal-300"
                    }`}
                  >
                    {mei.usagePercentage}% utilizado
                  </span>
                </div>

                <div className="mt-6">
                  <div className="w-full h-3 rounded-full bg-slate-200/90 overflow-hidden">
                    <div
                      className={`h-full rounded-full transition-all duration-500 ${
                        mei.alertLevel === "CRITICAL"
                          ? "bg-rose-600"
                          : mei.alertLevel === "WARNING"
                          ? "bg-amber-500"
                          : "bg-teal-600"
                      }`}
                      style={{ width: `${Math.min(100, mei.usagePercentage)}%` }}
                    />
                  </div>
                  <div className="mt-5 grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <div className="p-3 rounded-lg bg-[#F1F5F9] border border-slate-200/90">
                      <span className="text-xs text-slate-500 block">Faturado no ano</span>
                      <strong className="text-sm font-bold text-slate-900 tabular-nums">
                        {fmtBRL(mei.revenueYTD)}
                      </strong>
                    </div>
                    <div className="p-3 rounded-lg bg-emerald-50/70 border border-emerald-200/80">
                      <span className="text-xs text-emerald-800 block">Margem disponível</span>
                      <strong className="text-sm font-bold text-emerald-900 tabular-nums">
                        {fmtBRL(mei.remainingLimit)}
                      </strong>
                    </div>
                    <div className="p-3 rounded-lg bg-[#F1F5F9] border border-slate-200/90">
                      <span className="text-xs text-slate-500 block">Projeção anualizada</span>
                      <strong className="text-sm font-bold text-slate-900 tabular-nums">
                        {fmtBRL(mei.projectedAnnual)}
                      </strong>
                    </div>
                  </div>
                </div>
              </div>

              {mei.projectedAnnual > mei.annualLimit && (
                <div className="mt-4 p-3 rounded-lg bg-amber-50 border border-amber-300 flex items-center gap-2.5 text-xs text-amber-900">
                  <ShieldAlert className="w-4 h-4 shrink-0 text-amber-700" />
                  <span>
                    No ritmo atual de faturamento, a projeção anual ultrapassa o teto do MEI. Avalie o desenquadramento preventivo para ME.
                  </span>
                </div>
              )}
            </div>
          )}

          <div className="rounded-xl bg-[#FAFBFD] border border-slate-300/80 p-6 shadow-sm flex flex-col justify-between">
            <div>
              <div className="flex items-center gap-2.5 mb-2">
                <div className="p-2 rounded-lg bg-slate-200/80 text-slate-800">
                  <FileSpreadsheet className="w-4 h-4" />
                </div>
                <h2 className="text-sm font-semibold text-slate-900">Importar Extrato (CSV / OFX)</h2>
              </div>
              <p className="text-xs text-slate-600 mb-4 leading-relaxed">
                Pré-visualização antes de gravar, deduplicação SHA-256 e classificação por regras.
              </p>

              <label className="block text-xs font-medium text-slate-700 mb-1.5">
                Conta de destino
              </label>
              <select
                value={selectedAccountId}
                onChange={(e) => setSelectedAccountId(e.target.value)}
                className="w-full rounded-lg bg-white border border-slate-300 px-3 py-2 text-xs text-slate-800 mb-3.5 focus:outline-none focus:border-teal-600"
              >
                {accounts.map((acc) => (
                  <option key={acc.id} value={acc.id}>
                    [{acc.scope}] {acc.name} ({acc.institution})
                  </option>
                ))}
              </select>

              <label className="flex flex-col items-center justify-center border-2 border-dashed border-teal-600/35 hover:border-teal-600 rounded-xl p-4 cursor-pointer transition bg-teal-50/40 hover:bg-teal-50/80">
                <Upload className="w-5 h-5 text-teal-700 mb-1.5" />
                <span className="text-xs font-semibold text-teal-900">
                  {uploading ? "Analisando arquivo..." : "Selecionar arquivo .CSV ou .OFX"}
                </span>
                <span className="text-[11px] text-slate-500 mt-0.5">
                  Abre tela de revisão antes de confirmar
                </span>
                <input
                  type="file"
                  accept=".csv,.ofx"
                  onChange={handleFileSelect}
                  disabled={uploading}
                  className="hidden"
                />
              </label>
            </div>
          </div>
        </section>

        {/* Motor de Regras Regex Automáticas */}
        <section className="rounded-xl bg-[#FAFBFD] border border-slate-300/80 p-5 shadow-sm">
          <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4 pb-4 border-b border-slate-200">
            <div className="flex items-center gap-2.5">
              <div className="p-2 rounded-lg bg-slate-200/80 text-slate-800">
                <SlidersHorizontal className="w-4 h-4" />
              </div>
              <div>
                <h2 className="text-sm font-semibold text-slate-900">
                  Motor de Regras Automáticas (Regex)
                </h2>
                <p className="text-xs text-slate-500">
                  Classifica lançamentos automaticamente durante a importação de extratos
                </p>
              </div>
            </div>

            <form onSubmit={handleCreateRule} className="flex flex-wrap items-center gap-2">
              <input
                type="text"
                value={newRulePattern}
                onChange={(e) => setNewRulePattern(e.target.value)}
                placeholder="Ex: COPEL|SANEPAR|INTERNET"
                className="rounded-lg bg-white border border-slate-300 px-3 py-1.5 text-xs text-slate-800 placeholder:text-slate-400 focus:outline-none focus:border-teal-600 w-52"
              />
              <select
                value={newRuleCategoryId}
                onChange={(e) => setNewRuleCategoryId(e.target.value)}
                className="rounded-lg bg-white border border-slate-300 px-3 py-1.5 text-xs text-slate-800 focus:outline-none focus:border-teal-600"
              >
                {categories.map((c) => (
                  <option key={c.id} value={c.id}>
                    [{c.scope}] {c.name}
                  </option>
                ))}
              </select>
              <button
                type="submit"
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-900 text-white text-xs font-medium transition"
              >
                <Plus className="w-3.5 h-3.5" /> Adicionar Regra
              </button>
            </form>
          </div>

          <div className="mt-3.5 flex flex-wrap gap-2">
            {rules.map((r) => (
              <div
                key={r.id}
                className="inline-flex items-center gap-2 px-3 py-1.5 rounded-lg bg-[#F1F5F9] border border-slate-200 text-xs"
              >
                <code className="font-mono font-semibold text-slate-800">{r.pattern}</code>
                <span className="text-slate-400">→</span>
                <span className="font-medium text-teal-800">
                  [{r.category.scope}] {r.category.name}
                </span>
              </div>
            ))}
          </div>
        </section>

        {/* Metas & Reserva */}
        {dashboard && dashboard.goals.length > 0 && (
          <section className="space-y-3">
            <div className="flex items-center gap-2">
              <Target className="w-4 h-4 text-teal-700" />
              <h2 className="text-sm font-semibold text-slate-900">Metas Financeiras & Reservas</h2>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {dashboard.goals.map((g) => {
                const current = Number(g.currentAmount);
                const target = Number(g.targetAmount);
                const pct = Math.min(100, Math.round((current / target) * 100));
                return (
                  <div key={g.id} className="rounded-xl bg-[#FAFBFD] border border-slate-300/80 p-5 shadow-sm">
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <span
                          className={`text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded border ${
                            g.scope === "MEI"
                              ? "bg-teal-50 text-teal-800 border-teal-200"
                              : "bg-indigo-50 text-indigo-800 border-indigo-200"
                          }`}
                        >
                          {g.scope}
                        </span>
                        <h3 className="mt-1.5 text-sm font-semibold text-slate-900">{g.title}</h3>
                      </div>
                      <button
                        onClick={() => handleContributeGoal(g.id, Number(g.monthlyTarget))}
                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-teal-700 hover:bg-teal-800 text-white text-xs font-medium transition shadow-sm whitespace-nowrap"
                      >
                        <Plus className="w-3.5 h-3.5" /> Aportar {fmtBRL(g.monthlyTarget)}
                      </button>
                    </div>
                    <div className="mt-4 w-full h-2.5 rounded-full bg-slate-200 overflow-hidden">
                      <div className="h-full bg-teal-600 rounded-full transition-all duration-300" style={{ width: `${pct}%` }} />
                    </div>
                    <div className="mt-2.5 flex justify-between text-xs text-slate-600 tabular-nums">
                      <span>
                        Acumulado: <strong className="font-semibold text-slate-900">{fmtBRL(current)}</strong> ({pct}%)
                      </span>
                      <span>Alvo: {fmtBRL(target)}</span>
                    </div>
                  </div>
                );
              })}
            </div>
          </section>
        )}

        {/* Tabela de Lançamentos */}
        <section className="rounded-xl bg-[#FAFBFD] border border-slate-300/80 shadow-sm overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-200 bg-[#F4F7FA] flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
            <div>
              <h2 className="text-sm font-semibold text-slate-900">Livro-Razão & Conciliação</h2>
              <p className="text-xs text-slate-500">Histórico consolidado de movimentações importadas e classificadas</p>
            </div>
            <div className="flex gap-1 bg-slate-200/80 p-1 rounded-lg border border-slate-300/70">
              {(["ALL", "PENDING", "RECONCILED"] as const).map((st) => (
                <button
                  key={st}
                  onClick={() => setStatusFilter(st)}
                  className={`px-3 py-1 rounded-md text-xs font-medium transition ${
                    statusFilter === st
                      ? "bg-white text-slate-900 shadow-sm"
                      : "text-slate-600 hover:text-slate-900"
                  }`}
                >
                  {st === "ALL" ? "Todos" : st === "PENDING" ? "Pendentes" : "Conciliados"}
                </button>
              ))}
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-slate-200 text-slate-600 bg-[#F1F5F9] font-semibold">
                  <th className="py-3 px-4">Data</th>
                  <th className="py-3 px-4">Conta</th>
                  <th className="py-3 px-4">Descrição</th>
                  <th className="py-3 px-4">Categoria</th>
                  <th className="py-3 px-4 text-right">Valor</th>
                  <th className="py-3 px-4 text-center">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200/70">
                {transactions.map((tx) => (
                  <tr key={tx.id} className="hover:bg-slate-100/80 transition">
                    <td className="py-3 px-4 text-slate-600 whitespace-nowrap tabular-nums">
                      {new Date(tx.date).toLocaleDateString("pt-BR")}
                    </td>
                    <td className="py-3 px-4 whitespace-nowrap">
                      <span
                        className={`px-2 py-0.5 rounded font-semibold text-[11px] border ${
                          tx.account.scope === "MEI"
                            ? "bg-teal-50 text-teal-800 border-teal-200"
                            : "bg-indigo-50 text-indigo-800 border-indigo-200"
                        }`}
                      >
                        {tx.account.scope}
                      </span>{" "}
                      <span className="text-slate-700 font-medium">{tx.account.name}</span>
                    </td>
                    <td className="py-3 px-4 font-medium text-slate-900">{tx.description}</td>
                    <td className="py-3 px-4">
                      <select
                        value={tx.category?.id ?? ""}
                        onChange={(e) => handleReconcile(tx.id, e.target.value)}
                        className="rounded-md bg-white border border-slate-300 px-2.5 py-1 text-xs text-slate-700 focus:outline-none focus:border-teal-600"
                      >
                        <option value="">Sem categoria...</option>
                        {categories
                          .filter((c) => c.scope === tx.account.scope)
                          .map((c) => (
                            <option key={c.id} value={c.id}>
                              {c.name}
                            </option>
                          ))}
                      </select>
                    </td>
                    <td
                      className={`py-3 px-4 text-right font-bold whitespace-nowrap tabular-nums ${
                        tx.type === "INCOME" ? "text-emerald-700" : "text-rose-700"
                      }`}
                    >
                      {tx.type === "INCOME" ? "+" : "-"} {fmtBRL(tx.amount)}
                    </td>
                    <td className="py-3 px-4 text-center whitespace-nowrap">
                      {tx.status === "RECONCILED" ? (
                        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-emerald-100/80 text-emerald-800 border border-emerald-300/70 font-medium">
                          <CheckCircle2 className="w-3 h-3" /> Conciliado
                        </span>
                      ) : (
                        <button
                          onClick={() => handleReconcile(tx.id, tx.category?.id ?? "")}
                          className="px-2.5 py-1 rounded-md bg-amber-100 text-amber-900 border border-amber-300 hover:bg-amber-200 font-medium transition"
                        >
                          Conciliar
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      </main>

      {/* Modal de Pré-visualização de Importação (Dry Run) */}
      {previewData && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-[#FAFBFD] border border-slate-300 rounded-2xl shadow-2xl max-w-5xl w-full overflow-hidden">
            <div className="px-6 py-4 bg-[#162B3A] text-white flex items-center justify-between gap-4">
              <div className="flex items-center gap-3">
                <div className="p-2 rounded-lg bg-teal-600/25 border border-teal-400/30 text-teal-200">
                  <Eye className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-sm font-semibold">Pré-visualização do Extrato antes de Gravar</h3>
                  <p className="text-xs text-slate-300 mt-0.5">
                    Arquivo: <strong className="text-white">{previewData.filename}</strong> • Destino:{" "}
                    <strong className="text-teal-200">{selectedAccount?.name}</strong>
                  </p>
                </div>
              </div>
              <button
                onClick={() => {
                  setPreviewData(null);
                  setPendingFile(null);
                }}
                className="p-1.5 rounded-lg hover:bg-white/10 text-slate-300 transition"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-6 space-y-5">
              {/* Resumo do Lote */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3.5 text-xs">
                <div className="p-3.5 rounded-xl bg-white border border-slate-200 shadow-2xs">
                  <span className="text-slate-500 block">Total lido</span>
                  <strong className="text-base font-bold text-slate-900 mt-0.5 block">
                    {previewData.totalParsed} linhas
                  </strong>
                </div>
                <div className="p-3.5 rounded-xl bg-emerald-50/80 border border-emerald-200">
                  <span className="text-emerald-800 block">Novos a gravar</span>
                  <strong className="text-base font-bold text-emerald-900 mt-0.5 block">
                    {previewData.imported} itens
                  </strong>
                </div>
                <div className="p-3.5 rounded-xl bg-amber-50/80 border border-amber-200">
                  <span className="text-amber-800 block">Duplicados (ignorados)</span>
                  <strong className="text-base font-bold text-amber-900 mt-0.5 block">
                    {previewData.duplicates} itens
                  </strong>
                </div>
                <div className="p-3.5 rounded-xl bg-white border border-slate-200 shadow-2xs">
                  <span className="text-slate-500 block">Saldo líquido do lote</span>
                  <strong className="text-base font-bold text-slate-900 tabular-nums mt-0.5 block">
                    {fmtBRL(previewData.netBatchAmount)}
                  </strong>
                </div>
              </div>

              {/* Tabela de Conferência sem quebra de linha */}
              <div className="max-h-80 overflow-auto rounded-xl border border-slate-200 bg-white shadow-2xs">
                <table className="w-full text-left border-collapse text-xs">
                  <thead className="sticky top-0 bg-[#F1F5F9] border-b border-slate-200 text-slate-600 font-semibold">
                    <tr>
                      <th className="py-3 px-4 whitespace-nowrap">Data</th>
                      <th className="py-3 px-4">Descrição</th>
                      <th className="py-3 px-4 whitespace-nowrap">Regra / Categoria</th>
                      <th className="py-3 px-4 text-right whitespace-nowrap">Valor</th>
                      <th className="py-3 px-4 text-center whitespace-nowrap">Situação</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {previewData.items.map((item, idx) => (
                      <tr
                        key={idx}
                        className={item.isDuplicate ? "bg-slate-50/70 text-slate-400" : "text-slate-800"}
                      >
                        <td className="py-3 px-4 whitespace-nowrap tabular-nums">
                          {new Date(item.date).toLocaleDateString("pt-BR")}
                        </td>
                        <td className={`py-3 px-4 font-medium ${item.isDuplicate ? "line-through" : ""}`}>
                          {item.description}
                        </td>
                        <td className="py-3 px-4 whitespace-nowrap">
                          {item.isDuplicate ? (
                            <span className="inline-block px-2.5 py-0.5 rounded-md bg-slate-100 text-slate-500 border border-slate-200 whitespace-nowrap">
                              Já registrado
                            </span>
                          ) : item.categoryName ? (
                            <span className="inline-block px-2.5 py-0.5 rounded-md bg-teal-50 text-teal-800 border border-teal-200 font-medium whitespace-nowrap">
                              {item.categoryName}
                            </span>
                          ) : (
                            <span className="text-slate-400 whitespace-nowrap">Pendente manual</span>
                          )}
                        </td>
                        <td
                          className={`py-3 px-4 text-right font-semibold whitespace-nowrap tabular-nums ${
                            item.isDuplicate
                              ? "text-slate-400"
                              : item.type === "INCOME"
                              ? "text-emerald-700"
                              : "text-rose-700"
                          }`}
                        >
                          {item.type === "INCOME" ? "+" : "-"} {fmtBRL(item.amount)}
                        </td>
                        <td className="py-3 px-4 text-center whitespace-nowrap">
                          {item.isDuplicate ? (
                            <span className="inline-block px-2.5 py-0.5 rounded-full bg-amber-100 text-amber-900 font-medium text-[11px] whitespace-nowrap">
                              Duplicado
                            </span>
                          ) : (
                            <span className="inline-block px-2.5 py-0.5 rounded-full bg-emerald-100 text-emerald-800 font-medium text-[11px] whitespace-nowrap">
                              Novo
                            </span>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            <div className="px-6 py-4 bg-[#F1F5F9] border-t border-slate-200 flex items-center justify-end gap-3">
              {previewData.imported > 0 ? (
                <>
                  <button
                    onClick={() => {
                      setPreviewData(null);
                      setPendingFile(null);
                    }}
                    className="px-4 py-2 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-xs font-medium text-slate-700 transition"
                  >
                    Cancelar
                  </button>
                  <button
                    onClick={handleConfirmImport}
                    disabled={uploading}
                    className="px-4 py-2 rounded-lg bg-teal-700 hover:bg-teal-800 text-white text-xs font-semibold transition shadow-sm"
                  >
                    {uploading ? "Gravando..." : `Confirmar e Importar (${previewData.imported} novos)`}
                  </button>
                </>
              ) : (
                <button
                  onClick={() => {
                    setPreviewData(null);
                    setPendingFile(null);
                  }}
                  className="px-4 py-2 rounded-lg bg-slate-800 hover:bg-slate-900 text-white text-xs font-semibold transition shadow-sm"
                >
                  Fechar (Nenhum item novo)
                </button>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}