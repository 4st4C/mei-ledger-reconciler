import React, { useState } from "react";
import { ArrowLeftRight, CheckCircle2, Link2 } from "lucide-react";
import { Account, Category, Transaction, TxStatus } from "../domain/types";
import { TransferInput } from "../repositories/LedgerRepository";

const fmtBRL = (val: number | string) =>
  Number(val).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });

interface ReconciliationPageProps {
  transactions: Transaction[];
  accounts: Account[];
  categories: Category[];
  statusFilter: "ALL" | TxStatus;
  onStatusFilterChange: (status: "ALL" | TxStatus) => void;
  onReconcile: (txId: string, categoryId: string | null) => Promise<void>;
  onCreateTransfer: (input: TransferInput) => Promise<void>;
}

export function ReconciliationPage({
  transactions,
  accounts,
  categories,
  statusFilter,
  onStatusFilterChange,
  onReconcile,
  onCreateTransfer,
}: ReconciliationPageProps) {
  const [selectedCats, setSelectedCats] = useState<Record<string, string>>({});
  const meiAccount = accounts.find((a) => a.scope === "MEI") ?? accounts[0];
  const pfAccount = accounts.find((a) => a.scope === "PF") ?? accounts[1] ?? accounts[0];

  const [fromAccountId, setFromAccountId] = useState(meiAccount?.id ?? "");
  const [toAccountId, setToAccountId] = useState(pfAccount?.id ?? "");
  const [transferAmount, setTransferAmount] = useState("4500");
  const [transferDesc, setTransferDesc] = useState("Transferência Pró-Labore PJ -> PF");
  const [transferFeedback, setTransferFeedback] = useState<string | null>(null);

  async function handleTransferSubmit(e: React.FormEvent) {
    e.preventDefault();
    const amount = Number(transferAmount);
    if (!fromAccountId || !toAccountId || amount <= 0) return;
    await onCreateTransfer({
      fromAccountId,
      toAccountId,
      amount,
      description: transferDesc,
    });
    setTransferFeedback("Transferência atômica registrada com partida dobrada entre as contas.");
    setTimeout(() => setTransferFeedback(null), 4000);
  }

  return (
    <div className="space-y-6">
      {/* Transferência Atômica Pró-Labore */}
      <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm">
        <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
          <ArrowLeftRight className="w-4 h-4 text-emerald-600" />
          Registrar Transferência Pró-Labore / Inter-Contas (Operação Atômica)
        </h2>
        <p className="text-xs text-slate-500 mt-1 mb-4">
          Gera saída na conta CNPJ e entrada vinculada na conta PF sem inflar a receita bruta do teto anual MEI.
        </p>

        <form onSubmit={handleTransferSubmit} className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
          <select
            value={fromAccountId}
            onChange={(e) => setFromAccountId(e.target.value)}
            className="px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
          >
            {accounts.map((a) => (
              <option key={a.id} value={a.id}>
                Origem: {a.name}
              </option>
            ))}
          </select>

          <select
            value={toAccountId}
            onChange={(e) => setToAccountId(e.target.value)}
            className="px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
          >
            {accounts.map((a) => (
              <option key={a.id} value={a.id}>
                Destino: {a.name}
              </option>
            ))}
          </select>

          <input
            type="number"
            step="0.01"
            value={transferAmount}
            onChange={(e) => setTransferAmount(e.target.value)}
            placeholder="Valor (R$)"
            className="px-3 py-2 text-sm border border-slate-300 rounded-lg"
          />

          <input
            type="text"
            value={transferDesc}
            onChange={(e) => setTransferDesc(e.target.value)}
            placeholder="Descrição"
            className="px-3 py-2 text-sm border border-slate-300 rounded-lg"
          />

          <button
            type="submit"
            className="px-4 py-2 rounded-lg bg-emerald-600 text-white text-sm font-semibold hover:bg-emerald-700"
          >
            Transferir & Parear
          </button>
        </form>
        {transferFeedback && (
          <p className="text-xs font-medium text-emerald-700 mt-2">{transferFeedback}</p>
        )}
      </div>

      {/* Lista de Conciliação */}
      <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
          <h2 className="text-base font-bold text-slate-900">
            Lançamentos Bancários ({transactions.length})
          </h2>
          <div className="inline-flex rounded-lg bg-slate-100 p-1 border border-slate-200">
            {(["ALL", "PENDING", "RECONCILED"] as const).map((st) => (
              <button
                key={st}
                onClick={() => onStatusFilterChange(st)}
                className={`px-3 py-1 rounded-md text-xs font-semibold ${
                  statusFilter === st ? "bg-white text-slate-900 shadow-sm" : "text-slate-600"
                }`}
              >
                {st === "ALL" ? "Todos" : st === "PENDING" ? "Pendentes" : "Conciliados"}
              </button>
            ))}
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 text-xs text-slate-500 uppercase">
                <th className="py-2.5 pr-3">Data</th>
                <th className="py-2.5 px-3">Conta</th>
                <th className="py-2.5 px-3">Descrição</th>
                <th className="py-2.5 px-3">Tipo</th>
                <th className="py-2.5 px-3 text-right">Valor</th>
                <th className="py-2.5 px-3">Categoria</th>
                <th className="py-2.5 pl-3 text-right">Ação</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-sm">
              {transactions.map((tx) => {
                const chosenCat = selectedCats[tx.id] ?? tx.category?.id ?? "";
                return (
                  <tr key={tx.id} className="hover:bg-slate-50">
                    <td className="py-3 pr-3 whitespace-nowrap text-xs text-slate-600">
                      {new Date(tx.date).toLocaleDateString("pt-BR")}
                    </td>
                    <td className="py-3 px-3 whitespace-nowrap">
                      <span
                        className={`text-[11px] font-bold px-2 py-0.5 rounded ${
                          tx.account.scope === "MEI"
                            ? "bg-emerald-100 text-emerald-800"
                            : "bg-sky-100 text-sky-800"
                        }`}
                      >
                        {tx.account.scope}
                      </span>
                    </td>
                    <td className="py-3 px-3 font-medium text-slate-900">
                      <div className="flex items-center gap-2">
                        <span>{tx.description}</span>
                        {tx.pairedTransactionId && (
                          <span
                            title="Transferência pareada entre contas"
                            className="inline-flex items-center gap-1 text-[11px] bg-indigo-50 text-indigo-700 px-2 py-0.5 rounded-full font-semibold"
                          >
                            <Link2 className="w-3 h-3" />
                            Pareada
                          </span>
                        )}
                      </div>
                    </td>
                    <td className="py-3 px-3 text-xs font-semibold text-slate-600">{tx.type}</td>
                    <td
                      className={`py-3 px-3 text-right font-bold whitespace-nowrap ${
                        tx.type === "INCOME"
                          ? "text-emerald-700"
                          : tx.type === "EXPENSE"
                          ? "text-rose-700"
                          : "text-indigo-700"
                      }`}
                    >
                      {tx.type === "EXPENSE" ? "-" : ""}
                      {fmtBRL(tx.amount)}
                    </td>
                    <td className="py-3 px-3">
                      <select
                        value={chosenCat}
                        onChange={(e) => setSelectedCats({ ...selectedCats, [tx.id]: e.target.value })}
                        className="px-2.5 py-1 text-xs border border-slate-300 rounded bg-white"
                      >
                        <option value="">Sem categoria</option>
                        {categories.map((c) => (
                          <option key={c.id} value={c.id}>
                            [{c.scope}] {c.name}
                          </option>
                        ))}
                      </select>
                    </td>
                    <td className="py-3 pl-3 text-right whitespace-nowrap">
                      <button
                        onClick={() => onReconcile(tx.id, chosenCat || null)}
                        className={`inline-flex items-center gap-1 px-3 py-1 rounded-lg text-xs font-semibold ${
                          tx.status === "RECONCILED"
                            ? "bg-slate-100 text-slate-700 hover:bg-slate-200"
                            : "bg-emerald-600 text-white hover:bg-emerald-700"
                        }`}
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        {tx.status === "RECONCILED" ? "Atualizar" : "Conciliar"}
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
