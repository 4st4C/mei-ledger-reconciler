export type ScopeType = "PF" | "MEI";
export type TxType = "INCOME" | "EXPENSE" | "TRANSFER";
export type TxStatus = "PENDING" | "RECONCILED";

export interface Account {
  id: string;
  name: string;
  institution: string;
  scope: ScopeType;
  balance: string;
}

export interface Category {
  id: string;
  name: string;
  scope: ScopeType;
  color: string;
  budgetLimit?: string | null;
}

export interface AutoRule {
  id: string;
  pattern: string;
  priority: number;
  categoryId?: string;
  category: Category;
}

export interface Transaction {
  id: string;
  accountId?: string;
  date: string;
  description: string;
  amount: string;
  type: TxType;
  status: TxStatus;
  fitid?: string | null;
  importHash?: string | null;
  pairedTransactionId?: string | null;
  notes?: string | null;
  account: Account;
  category: Category | null;
}

export interface FinancialGoal {
  id: string;
  title: string;
  scope: ScopeType;
  targetAmount: string;
  currentAmount: string;
  monthlyTarget: string;
}

export interface AuditLogEntry {
  id: string;
  action: string;
  entityType: string;
  entityId: string;
  summary: string;
  metadata?: string | null;
  createdAt: string;
}

export interface DashboardData {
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
  goals: FinancialGoal[];
}

export interface PreviewTxItem {
  date: string;
  description: string;
  amount: number;
  type: TxType;
  isDuplicate: boolean;
  categoryId: string | null;
  categoryName: string | null;
  pairedWithId?: string | null;
}

export interface ImportReport {
  filename: string;
  dryRun?: boolean;
  totalParsed: number;
  imported: number;
  duplicates: number;
  autoCategorized: number;
  pairedTransfers?: number;
  netBatchAmount: number;
  items: PreviewTxItem[];
}
