import React from "react";
import { NavLink } from "react-router-dom";
import {
  CheckCircle2,
  FileSpreadsheet,
  History,
  Landmark,
  LayoutDashboard,
  RotateCcw,
} from "lucide-react";
import { ScopeType } from "../domain/types";

interface AppShellProps {
  scope: "ALL" | ScopeType;
  onScopeChange: (scope: "ALL" | ScopeType) => void;
  mode: "API" | "SANDBOX";
  onResetSandbox?: () => void;
  pendingCount: number;
  children: React.ReactNode;
}

export function AppShell({
  scope,
  onScopeChange,
  mode,
  onResetSandbox,
  pendingCount,
  children,
}: AppShellProps) {
  const navClass = ({ isActive }: { isActive: boolean }) =>
    `flex items-center gap-2 px-3.5 py-2 rounded-lg text-sm font-medium transition-colors ${
      isActive
        ? "bg-emerald-600 text-white shadow-sm"
        : "text-slate-600 hover:bg-slate-100 hover:text-slate-900"
    }`;

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      <header className="bg-white border-b border-slate-200 sticky top-0 z-20">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-3.5 flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-emerald-600 text-white flex items-center justify-center shadow-sm">
              <Landmark className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-lg font-bold tracking-tight text-slate-900">
                  MEI Ledger Reconciler
                </h1>
                <span
                  className={`text-[11px] font-semibold px-2 py-0.5 rounded-full ${
                    mode === "API"
                      ? "bg-emerald-100 text-emerald-800"
                      : "bg-amber-100 text-amber-800"
                  }`}
                >
                  {mode === "API" ? "MySQL + Fastify API" : "Sandbox Local"}
                </span>
              </div>
              <p className="text-xs text-slate-500">
                Conciliação Bancária, Segregação Patrimonial PF/MEI e Teto Anual R$ 81k
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <div className="inline-flex rounded-lg bg-slate-100 p-1 border border-slate-200">
              {(["ALL", "MEI", "PF"] as const).map((item) => (
                <button
                  key={item}
                  onClick={() => onScopeChange(item)}
                  className={`px-3 py-1 rounded-md text-xs font-semibold transition-all ${
                    scope === item
                      ? "bg-white text-slate-900 shadow-sm"
                      : "text-slate-600 hover:text-slate-900"
                  }`}
                >
                  {item === "ALL" ? "Consolidado" : item === "MEI" ? "CNPJ (MEI)" : "Pessoa Física"}
                </button>
              ))}
            </div>

            {mode === "SANDBOX" && onResetSandbox && (
              <button
                onClick={onResetSandbox}
                title="Restaurar dados iniciais do Sandbox"
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 text-xs font-medium text-slate-600 hover:bg-slate-100"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                Resetar Demo
              </button>
            )}
          </div>
        </div>

        <nav className="max-w-7xl mx-auto px-4 sm:px-6 pb-3 flex flex-wrap gap-2">
          <NavLink to="/" end className={navClass}>
            <LayoutDashboard className="w-4 h-4" />
            Visão Geral & Teto MEI
          </NavLink>
          <NavLink to="/reconciliation" className={navClass}>
            <CheckCircle2 className="w-4 h-4" />
            Conciliação & Pró-Labore
            {pendingCount > 0 && (
              <span className="ml-1 px-1.5 py-0.5 text-[11px] rounded-full bg-amber-500 text-white font-bold">
                {pendingCount}
              </span>
            )}
          </NavLink>
          <NavLink to="/import" className={navClass}>
            <FileSpreadsheet className="w-4 h-4" />
            Importar Extrato (CSV/OFX)
          </NavLink>
          <NavLink to="/governance" className={navClass}>
            <History className="w-4 h-4" />
            Regras & Auditoria
          </NavLink>
        </nav>
      </header>

      <main className="max-w-7xl mx-auto px-4 sm:px-6 py-6">{children}</main>
    </div>
  );
}
