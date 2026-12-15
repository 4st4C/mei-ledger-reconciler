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

export interface TransferInput {
  fromAccountId: string;
  toAccountId: string;
  amount: number;
  date?: string;
  description: string;
}

export interface LedgerRepository {
  readonly mode: "API" | "SANDBOX";
  getDashboard(scope: "ALL" | ScopeType): Promise<DashboardData>;
  getAccounts(): Promise<Account[]>;
  getCategories(): Promise<Category[]>;
  getRules(): Promise<AutoRule[]>;
  createRule(pattern: string, categoryId: string, priority?: number): Promise<AutoRule>;
  getTransactions(filters: { scope: "ALL" | ScopeType; status: "ALL" | TxStatus }): Promise<Transaction[]>;
  reconcileTransaction(txId: string, categoryId: string | null, status?: TxStatus, notes?: string): Promise<void>;
  createTransfer(input: TransferInput): Promise<void>;
  contributeGoal(goalId: string, amount: number): Promise<void>;
  importStatement(accountId: string, file: File, dryRun: boolean): Promise<ImportReport>;
  getAuditLogs(): Promise<AuditLogEntry[]>;
  resetSandbox?(): void;
}
