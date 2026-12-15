import { useState } from "react";
import {
  AlertTriangle,
  ArrowDownRight,
  ArrowUpRight,
  Clock,
  Plus,
  ShieldAlert,
  Target,
  Wallet,
} from "lucide-react";
import { Account, DashboardData } from "../domain/types";

const fmtBRL = (val: number | string) =>
  Number(val).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });

interface DashboardPageProps {
  dashboard: DashboardData;
  accounts: Account[];
  onContributeGoal: (goalId: string, amount: number) => Promise<void>;
}

export function DashboardPage({ dashboard, accounts, onContributeGoal }: DashboardPageProps) {
  const [contribAmounts, setContribAmounts] = useState<Record<string, string>>({});
  const { kpis, meiCompliance, monthlySeries, goals } = dashboard;

  const maxBar = Math.max(
    1,
    ...monthlySeries.map((m) => Math.max(m.income, m.expense))
  );

  return (
    <div className="space-y-6">
      {/* Saldos por Conta */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {accounts.map((acc) => (
          <div
            key={acc.id}
            className="bg-white rounded-xl border border-slate-200 p-4 flex items-center justify-between shadow-sm"
          >
            <div>
              <div className="flex items-center gap-2">
                <span
                  className={`text-[11px] font-bold px-2 py-0.5 rounded ${
                    acc.scope === "MEI"
                      ? "bg-emerald-100 text-emerald-800"
                      : "bg-sky-100 text-sky-800"
                  }`}
                >
                  {acc.scope}
                </span>
                <span className="text-xs text-slate-500">{acc.institution}</span>
              </div>
              <p className="font-semibold text-slate-900 mt-1">{acc.name}</p>
            </div>
            <div className="text-right">
              <p className="text-xs text-slate-500">Saldo Atual</p>
              <p className="text-lg font-bold text-slate-900">{fmtBRL(acc.balance)}</p>
            </div>
          </div>
        ))}
      </div>

      {/* KPIs */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white rounded-xl border border-slate-200 p-4 shadow-sm">
          <div className="flex items-center justify-between text-slate-500 text-xs font-medium">
            <span>Receitas no Período</span>
            <ArrowUpRight className="w-4 h-4 text-emerald-600" />
          </div>
          <p className="text-2xl font-bold text-emerald-700 mt-2">{fmtBRL(kpis.totalIncome)}</p>
        </div>

        <div className="bg-white rounded-xl border border-slate-200 p-4 shadow-sm">
          <div className="flex items-center justify-between text-slate-500 text-xs font-medium">
            <span>Despesas no Período</span>
            <ArrowDownRight className="w-4 h-4 text-rose-600" />
          </div>
          <p className="text-2xl font-bold text-rose-700 mt-2">{fmtBRL(kpis.totalExpense)}</p>
        </div>

        <div className="bg-white rounded-xl border border-slate-200 p-4 shadow-sm">
          <div className="flex items-center justify-between text-slate-500 text-xs font-medium">
            <span>Resultado Líquido</span>
            <Wallet className="w-4 h-4 text-slate-600" />
          </div>
          <p className="text-2xl font-bold text-slate-900 mt-2">{fmtBRL(kpis.netCashflow)}</p>
        </div>

        <div className="bg-white rounded-xl border border-slate-200 p-4 shadow-sm">
          <div className="flex items-center justify-between text-slate-500 text-xs font-medium">
            <span>Pendências de Conciliação</span>
            <Clock className="w-4 h-4 text-amber-600" />
          </div>
          <p className="text-2xl font-bold text-amber-700 mt-2">{kpis.pendingCount}</p>
        </div>
      </div>

      {/* Termômetro Fiscal MEI */}
      <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-4 mb-3">
          <div>
            <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
              {meiCompliance.alertLevel === "CRITICAL" ? (
                <ShieldAlert className="w-5 h-5 text-rose-600" />
              ) : (
                <AlertTriangle className="w-5 h-5 text-amber-500" />
              )}
              Monitoramento de Faturamento Anual MEI (Limite Legal R$ 81.000,00)
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Considera exclusivamente receitas tributáveis na conta CNPJ (transferências de pró-labore são isoladas).
            </p>
          </div>
          <span
            className={`px-3 py-1 rounded-full text-xs font-bold ${
              meiCompliance.alertLevel === "CRITICAL"
                ? "bg-rose-100 text-rose-800"
                : meiCompliance.alertLevel === "WARNING"
                ? "bg-amber-100 text-amber-800"
                : "bg-emerald-100 text-emerald-800"
            }`}
          >
            {meiCompliance.usagePercentage}% utilizado ({meiCompliance.alertLevel})
          </span>
        </div>

        <div className="w-full h-3.5 bg-slate-100 rounded-full overflow-hidden">
          <div
            className={`h-full transition-all ${
              meiCompliance.alertLevel === "CRITICAL"
                ? "bg-rose-600"
                : meiCompliance.alertLevel === "WARNING"
                ? "bg-amber-500"
                : "bg-emerald-600"
            }`}
            style={{ width: `${Math.min(100, meiCompliance.usagePercentage)}%` }}
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mt-4 text-sm">
          <div className="bg-slate-50 rounded-lg p-3">
            <span className="text-xs text-slate-500">Acumulado no Ano (YTD)</span>
            <p className="font-bold text-slate-900">{fmtBRL(meiCompliance.revenueYTD)}</p>
          </div>
          <div className="bg-slate-50 rounded-lg p-3">
            <span className="text-xs text-slate-500">Margem Restante no Teto</span>
            <p className="font-bold text-emerald-700">{fmtBRL(meiCompliance.remainingLimit)}</p>
          </div>
          <div className="bg-slate-50 rounded-lg p-3">
            <span className="text-xs text-slate-500">Projeção Linear Anual</span>
            <p className="font-bold text-slate-900">{fmtBRL(meiCompliance.projectedAnnual)}</p>
          </div>
        </div>
      </div>

      {/* Série Mensal + Metas */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm">
          <h3 className="text-base font-bold text-slate-900 mb-4">Evolução Mensal (Receitas vs. Despesas)</h3>
          <div className="space-y-3">
            {monthlySeries.map((m) => (
              <div key={m.month} className="space-y-1">
                <div className="flex justify-between text-xs font-medium text-slate-600">
                  <span>{m.month}</span>
                  <span>
                    +{fmtBRL(m.income)} / -{fmtBRL(m.expense)}
                  </span>
                </div>
                <div className="space-y-1">
                  <div className="h-2 bg-slate-100 rounded-full overflow-hidden">
                    <div
                      className="h-full bg-emerald-500 rounded-full"
                      style={{ width: `${(m.income / maxBar) * 100}%` }}
                    />
                  </div>
                  <div className="h-2 bg-slate-100 rounded-full overflow-hidden">
                    <div
                      className="h-full bg-rose-400 rounded-full"
                      style={{ width: `${(m.expense / maxBar) * 100}%` }}
                    />
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm">
          <h3 className="text-base font-bold text-slate-900 mb-4 flex items-center gap-2">
            <Target className="w-4 h-4 text-emerald-600" />
            Provisões & Metas Financeiras
          </h3>
          <div className="space-y-4">
            {goals.map((g) => {
              const pct = Math.min(100, Math.round((Number(g.currentAmount) / Number(g.targetAmount)) * 100));
              return (
                <div key={g.id} className="border border-slate-200 rounded-lg p-3.5 space-y-2.5">
                  <div className="flex justify-between items-start gap-2">
                    <div>
                      <span className="text-[11px] font-bold px-2 py-0.5 rounded bg-slate-100 text-slate-700">
                        {g.scope}
                      </span>
                      <p className="font-semibold text-sm text-slate-900 mt-1">{g.title}</p>
                    </div>
                    <span className="text-xs font-bold text-emerald-700">{pct}%</span>
                  </div>
                  <div className="w-full h-2 bg-slate-100 rounded-full overflow-hidden">
                    <div className="h-full bg-emerald-600" style={{ width: `${pct}%` }} />
                  </div>
                  <div className="flex items-center justify-between gap-2 pt-1">
                    <span className="text-xs text-slate-600">
                      {fmtBRL(g.currentAmount)} de {fmtBRL(g.targetAmount)}
                    </span>
                    <div className="flex items-center gap-1.5">
                      <input
                        type="number"
                        placeholder="R$"
                        value={contribAmounts[g.id] ?? ""}
                        onChange={(e) => setContribAmounts({ ...contribAmounts, [g.id]: e.target.value })}
                        className="w-24 px-2 py-1 text-xs border border-slate-300 rounded"
                      />
                      <button
                        onClick={async () => {
                          const val = Number(contribAmounts[g.id]);
                          if (val > 0) {
                            await onContributeGoal(g.id, val);
                            setContribAmounts({ ...contribAmounts, [g.id]: "" });
                          }
                        }}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-emerald-600 text-white text-xs font-semibold hover:bg-emerald-700"
                      >
                        <Plus className="w-3 h-3" />
                        Aportar
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
