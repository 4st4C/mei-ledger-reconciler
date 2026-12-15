import React, { useState } from "react";
import { History, Plus, SlidersHorizontal } from "lucide-react";
import { AuditLogEntry, AutoRule, Category } from "../domain/types";

interface GovernancePageProps {
  rules: AutoRule[];
  categories: Category[];
  auditLogs: AuditLogEntry[];
  onCreateRule: (pattern: string, categoryId: string) => Promise<void>;
}

export function GovernancePage({
  rules,
  categories,
  auditLogs,
  onCreateRule,
}: GovernancePageProps) {
  const [pattern, setPattern] = useState("");
  const [categoryId, setCategoryId] = useState(categories[0]?.id ?? "");

  async function handleAddRule(e: React.FormEvent) {
    e.preventDefault();
    const targetCat = categoryId || categories[0]?.id;
    if (!pattern.trim() || !targetCat) return;
    await onCreateRule(pattern.trim(), targetCat);
    setPattern("");
  }

  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
      {/* Regras Regex */}
      <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm space-y-4">
        <div>
          <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
            <SlidersHorizontal className="w-4 h-4 text-emerald-600" />
            Motor de Auto-Categorização (Regex / Palavras-Chave)
          </h2>
          <p className="text-xs text-slate-500 mt-1">
            Regras avaliadas por prioridade na importação de extratos CSV/OFX.
          </p>
        </div>

        <form onSubmit={handleAddRule} className="flex flex-col sm:flex-row gap-2">
          <input
            type="text"
            value={pattern}
            onChange={(e) => setPattern(e.target.value)}
            placeholder="Ex: DIGITALOCEAN|CLOUDFLARE"
            className="flex-1 px-3 py-2 text-sm border border-slate-300 rounded-lg"
          />
          <select
            value={categoryId || categories[0]?.id || ""}
            onChange={(e) => setCategoryId(e.target.value)}
            className="px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
          >
            {categories.map((c) => (
              <option key={c.id} value={c.id}>
                [{c.scope}] {c.name}
              </option>
            ))}
          </select>
          <button
            type="submit"
            className="inline-flex items-center justify-center gap-1 px-4 py-2 rounded-lg bg-emerald-600 text-white text-sm font-semibold hover:bg-emerald-700"
          >
            <Plus className="w-4 h-4" />
            Adicionar
          </button>
        </form>

        <div className="divide-y divide-slate-100">
          {rules.map((r) => (
            <div key={r.id} className="py-2.5 flex items-center justify-between gap-2 text-sm">
              <code className="px-2 py-0.5 rounded bg-slate-100 text-slate-800 text-xs font-mono">
                /{r.pattern}/i
              </code>
              <span className="text-xs font-semibold text-slate-700">
                [{r.category.scope}] {r.category.name}
              </span>
            </div>
          ))}
        </div>
      </div>

      {/* Trilha de Auditoria */}
      <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm space-y-4">
        <div>
          <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
            <History className="w-4 h-4 text-indigo-600" />
            Trilha de Auditoria Imutável (Audit Log)
          </h2>
          <p className="text-xs text-slate-500 mt-1">
            Registro cronológico de importações em lote, transferências atômicas e conciliações manuais.
          </p>
        </div>

        <div className="space-y-3 max-h-[460px] overflow-y-auto pr-1">
          {auditLogs.map((log) => (
            <div key={log.id} className="border border-slate-200 rounded-lg p-3 text-xs space-y-1">
              <div className="flex items-center justify-between">
                <span className="font-bold px-2 py-0.5 rounded bg-indigo-50 text-indigo-700">
                  {log.action}
                </span>
                <span className="text-slate-400">
                  {new Date(log.createdAt).toLocaleString("pt-BR")}
                </span>
              </div>
              <p className="text-slate-800 font-medium pt-1">{log.summary}</p>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
