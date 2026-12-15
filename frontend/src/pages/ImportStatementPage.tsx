import React, { useState } from "react";
import { CheckCircle2, Eye, ShieldCheck, Upload, X } from "lucide-react";
import { Account, ImportReport } from "../domain/types";

const fmtBRL = (val: number | string) =>
  Number(val).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });

interface ImportStatementPageProps {
  accounts: Account[];
  onImport: (accountId: string, file: File, dryRun: boolean) => Promise<ImportReport>;
}

export function ImportStatementPage({ accounts, onImport }: ImportStatementPageProps) {
  const [selectedAccountId, setSelectedAccountId] = useState(accounts[0]?.id ?? "");
  const [pendingFile, setPendingFile] = useState<File | null>(null);
  const [previewData, setPreviewData] = useState<ImportReport | null>(null);
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState<{ type: "success" | "error"; text: string } | null>(null);

  const activeAccountId = selectedAccountId || accounts[0]?.id || "";

  async function handleFileSelect(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file || !activeAccountId) return;

    setLoading(true);
    setMessage(null);
    try {
      const report = await onImport(activeAccountId, file, true);
      setPendingFile(file);
      setPreviewData(report);
    } catch (err: any) {
      setMessage({ type: "error", text: err.message || "Falha ao processar arquivo." });
    } finally {
      setLoading(false);
      e.target.value = "";
    }
  }

  async function handleCommit() {
    if (!pendingFile || !activeAccountId) return;
    setLoading(true);
    try {
      const report = await onImport(activeAccountId, pendingFile, false);
      setMessage({
        type: "success",
        text: `Importação concluída: ${report.imported} novas transações gravadas, ${report.duplicates} duplicatas bloqueadas por idempotência e ${report.autoCategorized} categorizadas via regex.`,
      });
      setPendingFile(null);
      setPreviewData(null);
    } catch (err: any) {
      setMessage({ type: "error", text: err.message || "Erro ao confirmar importação." });
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="bg-white rounded-xl border border-slate-200 p-6 shadow-sm">
        <div className="flex items-start justify-between gap-4 flex-wrap">
          <div>
            <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
              <ShieldCheck className="w-5 h-5 text-emerald-600" />
              Importação Idempotente de Extratos Bancários (CSV & OFX)
            </h2>
            <p className="text-xs text-slate-500 mt-1">
              O parser extrai FITID (OFX) ou gera impressão digital SHA-256 (conta + data + centavos + descrição) para impedir lançamentos duplicados em reimportações.
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mt-5">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">
              1. Conta de Destino
            </label>
            <select
              value={activeAccountId}
              onChange={(e) => setSelectedAccountId(e.target.value)}
              className="w-full px-3 py-2.5 text-sm border border-slate-300 rounded-lg bg-white"
            >
              {accounts.map((acc) => (
                <option key={acc.id} value={acc.id}>
                  [{acc.scope}] {acc.name} — {acc.institution}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">
              2. Arquivo de Extrato (.csv ou .ofx)
            </label>
            <label className="flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg border-2 border-dashed border-emerald-400 bg-emerald-50/50 text-emerald-800 text-sm font-semibold cursor-pointer hover:bg-emerald-50">
              <Upload className="w-4 h-4" />
              {loading ? "Analisando arquivo..." : "Selecionar arquivo para Dry-Run"}
              <input
                type="file"
                accept=".csv,.ofx"
                onChange={handleFileSelect}
                disabled={loading}
                className="hidden"
              />
            </label>
          </div>
        </div>

        {message && (
          <div
            className={`mt-4 p-3.5 rounded-lg text-sm font-medium ${
              message.type === "success"
                ? "bg-emerald-50 text-emerald-800 border border-emerald-200"
                : "bg-rose-50 text-rose-800 border border-rose-200"
            }`}
          >
            {message.text}
          </div>
        )}
      </div>

      {previewData && (
        <div className="bg-white rounded-xl border border-slate-200 p-6 shadow-sm space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="text-base font-bold text-slate-900 flex items-center gap-2">
                <Eye className="w-4 h-4 text-sky-600" />
                Pré-visualização do Lote: {previewData.filename}
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                {previewData.imported} novas | {previewData.duplicates} duplicatas ignoradas |{" "}
                {previewData.autoCategorized} auto-categorizadas | Impacto líquido:{" "}
                <strong>{fmtBRL(previewData.netBatchAmount)}</strong>
              </p>
            </div>

            <div className="flex items-center gap-2">
              <button
                onClick={() => {
                  setPreviewData(null);
                  setPendingFile(null);
                }}
                className="inline-flex items-center gap-1 px-3 py-2 rounded-lg border border-slate-300 text-xs font-semibold text-slate-700 hover:bg-slate-50"
              >
                <X className="w-3.5 h-3.5" />
                Descartar
              </button>
              <button
                onClick={handleCommit}
                disabled={loading || previewData.imported === 0}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-emerald-600 text-white text-xs font-semibold hover:bg-emerald-700 disabled:opacity-50"
              >
                <CheckCircle2 className="w-4 h-4" />
                Confirmar Gravação ({previewData.imported})
              </button>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-sm">
              <thead>
                <tr className="border-b border-slate-200 text-xs text-slate-500 uppercase">
                  <th className="py-2 pr-3">Status Idempotência</th>
                  <th className="py-2 px-3">Data</th>
                  <th className="py-2 px-3">Descrição</th>
                  <th className="py-2 px-3">Categoria Detectada</th>
                  <th className="py-2 pl-3 text-right">Valor</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {previewData.items.map((item, idx) => (
                  <tr key={idx} className={item.isDuplicate ? "bg-amber-50/50 text-slate-400" : ""}>
                    <td className="py-2.5 pr-3 whitespace-nowrap">
                      {item.isDuplicate ? (
                        <span className="text-[11px] font-bold px-2 py-0.5 rounded bg-amber-100 text-amber-800">
                          Duplicata Ignorada
                        </span>
                      ) : (
                        <span className="text-[11px] font-bold px-2 py-0.5 rounded bg-emerald-100 text-emerald-800">
                          Novo Registro
                        </span>
                      )}
                    </td>
                    <td className="py-2.5 px-3 text-xs">
                      {new Date(item.date).toLocaleDateString("pt-BR")}
                    </td>
                    <td className="py-2.5 px-3 font-medium">{item.description}</td>
                    <td className="py-2.5 px-3 text-xs">{item.categoryName ?? "Pendente manual"}</td>
                    <td className="py-2.5 pl-3 text-right font-bold">
                      {item.type === "EXPENSE" ? "-" : ""}
                      {fmtBRL(item.amount)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
