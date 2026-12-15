import {
  Account,
  AuditLogEntry,
  AutoRule,
  Category,
  DashboardData,
  ImportReport,
  ScopeType,
  Transaction,
  TxStatus,
} from "../domain/types";
import { LedgerRepository, TransferInput } from "./LedgerRepository";

export class HttpLedgerRepository implements LedgerRepository {
  readonly mode = "API" as const;

  async getDashboard(scope: "ALL" | ScopeType): Promise<DashboardData> {
    const query = scope === "ALL" ? "" : `?scope=${scope}`;
    const res = await fetch(`/api/dashboard${query}`);
    if (!res.ok) throw new Error("API indisponível");
    return res.json();
  }

  async getAccounts(): Promise<Account[]> {
    const res = await fetch("/api/accounts");
    if (!res.ok) throw new Error("Erro ao carregar contas");
    return res.json();
  }

  async getCategories(): Promise<Category[]> {
    const res = await fetch("/api/categories");
    if (!res.ok) throw new Error("Erro ao carregar categorias");
    return res.json();
  }

  async getRules(): Promise<AutoRule[]> {
    const res = await fetch("/api/rules");
    if (!res.ok) throw new Error("Erro ao carregar regras");
    return res.json();
  }

  async createRule(pattern: string, categoryId: string, priority = 10): Promise<AutoRule> {
    const res = await fetch("/api/rules", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ pattern, categoryId, priority }),
    });
    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(err.error || "Erro ao criar regra");
    }
    return res.json();
  }

  async getTransactions(filters: { scope: "ALL" | ScopeType; status: "ALL" | TxStatus }): Promise<Transaction[]> {
    const params = new URLSearchParams();
    if (filters.scope !== "ALL") params.set("scope", filters.scope);
    if (filters.status !== "ALL") params.set("status", filters.status);
    const res = await fetch(`/api/transactions?${params.toString()}`);
    if (!res.ok) throw new Error("Erro ao carregar transações");
    return res.json();
  }

  async reconcileTransaction(txId: string, categoryId: string | null, status: TxStatus = "RECONCILED", notes?: string): Promise<void> {
    const res = await fetch(`/api/transactions/${txId}/reconcile`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ categoryId, status, notes }),
    });
    if (!res.ok) throw new Error("Erro ao conciliar lançamento");
  }

  async createTransfer(input: TransferInput): Promise<void> {
    const res = await fetch("/api/transfers", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(input),
    });
    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(err.error || "Erro ao registrar transferência");
    }
  }

  async contributeGoal(goalId: string, amount: number): Promise<void> {
    const res = await fetch(`/api/goals/${goalId}/contribute`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ amount }),
    });
    if (!res.ok) throw new Error("Erro ao aportar na meta");
  }

  async importStatement(accountId: string, file: File, dryRun: boolean): Promise<ImportReport> {
    const formData = new FormData();
    formData.append("file", file);
    const res = await fetch(`/api/import/${accountId}?preview=${dryRun}`, {
      method: "POST",
      body: formData,
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || "Erro ao processar extrato");
    return data;
  }

  async getAuditLogs(): Promise<AuditLogEntry[]> {
    const res = await fetch("/api/audit-logs");
    if (!res.ok) throw new Error("Erro ao carregar auditoria");
    return res.json();
  }
}
