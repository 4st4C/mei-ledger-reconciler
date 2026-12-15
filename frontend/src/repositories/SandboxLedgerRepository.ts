import {
  buildDeterministicFingerprint,
  parseCsvContent,
  parseOfxContent,
} from "../domain/statementParser";
import {
  Account,
  AuditLogEntry,
  AutoRule,
  Category,
  DashboardData,
  FinancialGoal,
  ImportReport,
  PreviewTxItem,
  ScopeType,
  Transaction,
  TxStatus,
} from "../domain/types";
import { LedgerRepository, TransferInput } from "./LedgerRepository";

const STORAGE_KEY = "mei_ledger_sandbox_v2";

interface SandboxSnapshot {
  accounts: Account[];
  categories: Category[];
  rules: AutoRule[];
  transactions: Transaction[];
  goals: FinancialGoal[];
  auditLogs: AuditLogEntry[];
}

function buildInitialSnapshot(): SandboxSnapshot {
  const accounts: Account[] = [
    { id: "acc-mei-1", name: "Conta PJ Inter MEI", institution: "Banco Inter PJ", scope: "MEI", balance: "28450.00" },
    { id: "acc-pf-1", name: "Conta Corrente Nubank PF", institution: "Nubank", scope: "PF", balance: "9120.00" },
  ];

  const categories: Category[] = [
    { id: "cat-1", name: "Prestação de Serviços TI (NFS-e)", scope: "MEI", color: "#0D9488" },
    { id: "cat-2", name: "Software, Cloud & Domínios", scope: "MEI", color: "#0284C7" },
    { id: "cat-3", name: "Guia DAS-MEI & Tributos", scope: "MEI", color: "#D97706" },
    { id: "cat-4", name: "Transferência Pró-Labore", scope: "PF", color: "#16A34A" },
    { id: "cat-5", name: "Alimentação & Supermercado", scope: "PF", color: "#F59E0B", budgetLimit: "1200.00" },
    { id: "cat-6", name: "Combustível & Mobilidade", scope: "PF", color: "#8B5CF6", budgetLimit: "600.00" },
  ];

  const rules: AutoRule[] = [
    { id: "rule-1", pattern: "DAS|SIMPLES NACIONAL|PGDAS", priority: 1, category: categories[2] },
    { id: "rule-2", pattern: "AWS|VERCEL|HOSTINGER|GITHUB|CLOUD", priority: 2, category: categories[1] },
    { id: "rule-3", pattern: "NFSE|ELEVO|SCIENCEDEX|DESENVOLVIMENTO|CONSULTORIA", priority: 3, category: categories[0] },
    { id: "rule-4", pattern: "SUPERMERCADO|MUFFATO|CIDADE CANCAO", priority: 4, category: categories[4] },
    { id: "rule-5", pattern: "POSTO|IPIRANGA|UBER", priority: 5, category: categories[5] },
  ];

  const transactions: Transaction[] = [
    {
      id: "tx-1",
      date: "2026-12-05T12:00:00.000Z",
      description: "NFSE 045 - PLATAFORMA WEB ANALYTICS",
      amount: "7500.00",
      type: "INCOME",
      status: "RECONCILED",
      importHash: "seed-tx-1",
      account: accounts[0],
      category: categories[0],
    },
    {
      id: "tx-2",
      date: "2026-11-05T12:00:00.000Z",
      description: "NFSE 044 - INTEGRACAO API ERP",
      amount: "7100.00",
      type: "INCOME",
      status: "RECONCILED",
      importHash: "seed-tx-2",
      account: accounts[0],
      category: categories[0],
    },
    {
      id: "tx-3",
      date: "2026-10-05T12:00:00.000Z",
      description: "NFSE 043 - SPRINT FULL STACK TYPESCRIPT",
      amount: "42900.00",
      type: "INCOME",
      status: "RECONCILED",
      importHash: "seed-tx-3",
      account: accounts[0],
      category: categories[0],
    },
    {
      id: "tx-4",
      date: "2026-12-10T12:00:00.000Z",
      description: "PAGAMENTO GUIA DAS-MEI COMPETENCIA 11/2026",
      amount: "75.90",
      type: "EXPENSE",
      status: "RECONCILED",
      importHash: "seed-tx-4",
      account: accounts[0],
      category: categories[2],
    },
    {
      id: "tx-5",
      date: "2026-12-12T12:00:00.000Z",
      description: "AMAZON WEB SERVICES CLOUD INFRA",
      amount: "218.40",
      type: "EXPENSE",
      status: "PENDING",
      importHash: "seed-tx-5",
      account: accounts[0],
      category: null,
    },
    {
      id: "tx-6",
      date: "2026-12-06T12:00:00.000Z",
      description: "TRANSFERENCIA PRO-LABORE CONTA PJ (Saída)",
      amount: "4200.00",
      type: "TRANSFER",
      status: "RECONCILED",
      pairedTransactionId: "tx-7",
      importHash: "seed-tx-6",
      account: accounts[0],
      category: null,
    },
    {
      id: "tx-7",
      date: "2026-12-06T12:00:00.000Z",
      description: "TRANSFERENCIA PRO-LABORE CONTA PJ (Entrada)",
      amount: "4200.00",
      type: "TRANSFER",
      status: "RECONCILED",
      pairedTransactionId: "tx-6",
      importHash: "seed-tx-7",
      account: accounts[1],
      category: categories[3],
    },
    {
      id: "tx-8",
      date: "2026-12-13T12:00:00.000Z",
      description: "SUPERMERCADO CIDADE CANCAO MARINGA",
      amount: "485.20",
      type: "EXPENSE",
      status: "PENDING",
      importHash: "seed-tx-8",
      account: accounts[1],
      category: null,
    },
  ];

  const goals: FinancialGoal[] = [
    { id: "goal-1", title: "Provisão Tributária & Certificado A1", scope: "MEI", targetAmount: "4500.00", currentAmount: "3100.00", monthlyTarget: "350.00" },
    { id: "goal-2", title: "Reserva de Liquidez (6 meses)", scope: "PF", targetAmount: "24000.00", currentAmount: "15800.00", monthlyTarget: "1500.00" },
  ];

  const auditLogs: AuditLogEntry[] = [
    {
      id: "audit-1",
      action: "INTER_ACCOUNT_TRANSFER",
      entityType: "Transaction",
      entityId: "tx-6",
      summary: "Transferência atômica de R$ 4.200,00 vinculada entre Conta PJ Inter MEI e Nubank PF",
      createdAt: "2026-12-06T12:05:00.000Z",
    },
    {
      id: "audit-2",
      action: "SYSTEM_SEED",
      entityType: "Workspace",
      entityId: "sandbox",
      summary: "Ambiente Sandbox inicializado com contas MEI/PF, regras regex e histórico fiscal",
      createdAt: "2026-12-01T09:00:00.000Z",
    },
  ];

  return { accounts, categories, rules, transactions, goals, auditLogs };
}

export class SandboxLedgerRepository implements LedgerRepository {
  readonly mode = "SANDBOX" as const;
  private state: SandboxSnapshot;

  constructor() {
    this.state = this.load();
  }

  private load(): SandboxSnapshot {
    try {
      if (typeof localStorage !== "undefined") {
        const raw = localStorage.getItem(STORAGE_KEY);
        if (raw) return JSON.parse(raw);
      }
    } catch {
      // ignore storage errors
    }
    return buildInitialSnapshot();
  }

  private save() {
    try {
      if (typeof localStorage !== "undefined") {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(this.state));
      }
    } catch {
      // ignore storage errors
    }
  }

  resetSandbox() {
    this.state = buildInitialSnapshot();
    this.save();
  }

  async getDashboard(scope: "ALL" | ScopeType): Promise<DashboardData> {
    const scopedTxs = this.state.transactions.filter((t) => scope === "ALL" || t.account.scope === scope);
    const totalIncome = scopedTxs.filter((t) => t.type === "INCOME").reduce((acc, t) => acc + Number(t.amount), 0);
    const totalExpense = scopedTxs.filter((t) => t.type === "EXPENSE").reduce((acc, t) => acc + Number(t.amount), 0);
    const pendingCount = scopedTxs.filter((t) => t.status === "PENDING").length;

    const meiRevenueYTD = this.state.transactions
      .filter((t) => t.account.scope === "MEI" && t.type === "INCOME")
      .reduce((acc, t) => acc + Number(t.amount), 0);

    const annualLimit = 81000;
    const usagePercentage = Number(((meiRevenueYTD / annualLimit) * 100).toFixed(2));
    const currentMonth = new Date().getMonth() + 1;
    const projectedAnnual = Number(((meiRevenueYTD / currentMonth) * 12).toFixed(2));

    const monthlyMap = new Map<string, { month: string; income: number; expense: number }>();
    for (const tx of scopedTxs) {
      const m = tx.date.slice(0, 7);
      const entry = monthlyMap.get(m) ?? { month: m, income: 0, expense: 0 };
      if (tx.type === "INCOME") entry.income += Number(tx.amount);
      if (tx.type === "EXPENSE") entry.expense += Number(tx.amount);
      monthlyMap.set(m, entry);
    }

    return {
      kpis: {
        totalIncome,
        totalExpense,
        netCashflow: totalIncome - totalExpense,
        pendingCount,
      },
      meiCompliance: {
        annualLimit,
        revenueYTD: meiRevenueYTD,
        remainingLimit: Math.max(0, annualLimit - meiRevenueYTD),
        usagePercentage,
        projectedAnnual,
        alertLevel: usagePercentage >= 85 ? "CRITICAL" : usagePercentage >= 65 ? "WARNING" : "SAFE",
      },
      monthlySeries: Array.from(monthlyMap.values()).sort((a, b) => a.month.localeCompare(b.month)),
      goals: this.state.goals.filter((g) => scope === "ALL" || g.scope === scope),
    };
  }

  async getAccounts(): Promise<Account[]> {
    return this.state.accounts;
  }

  async getCategories(): Promise<Category[]> {
    return this.state.categories;
  }

  async getRules(): Promise<AutoRule[]> {
    return this.state.rules;
  }

  async createRule(pattern: string, categoryId: string, priority = 10): Promise<AutoRule> {
    const category = this.state.categories.find((c) => c.id === categoryId) ?? this.state.categories[0];
    const rule: AutoRule = {
      id: `rule-${Date.now()}`,
      pattern,
      priority,
      category,
    };
    this.state.rules = [...this.state.rules, rule];
    this.state.auditLogs.unshift({
      id: `audit-${Date.now()}`,
      action: "RULE_CREATED",
      entityType: "AutoRule",
      entityId: rule.id,
      summary: `Regra "${pattern}" criada para categoria ${category.name}`,
      createdAt: new Date().toISOString(),
    });
    this.save();
    return rule;
  }

  async getTransactions(filters: { scope: "ALL" | ScopeType; status: "ALL" | TxStatus }): Promise<Transaction[]> {
    return this.state.transactions
      .filter((t) => (filters.scope === "ALL" ? true : t.account.scope === filters.scope))
      .filter((t) => (filters.status === "ALL" ? true : t.status === filters.status))
      .sort((a, b) => b.date.localeCompare(a.date));
  }

  async reconcileTransaction(txId: string, categoryId: string | null, status: TxStatus = "RECONCILED", notes?: string): Promise<void> {
    const cat = categoryId ? this.state.categories.find((c) => c.id === categoryId) ?? null : null;
    let targetDesc = txId;
    this.state.transactions = this.state.transactions.map((t) => {
      if (t.id !== txId) return t;
      targetDesc = t.description;
      return {
        ...t,
        category: cat,
        status,
        ...(notes !== undefined ? { notes } : {}),
      };
    });
    this.state.auditLogs.unshift({
      id: `audit-${Date.now()}`,
      action: "TX_RECONCILED",
      entityType: "Transaction",
      entityId: txId,
      summary: `Lançamento "${targetDesc}" marcado como ${status}${cat ? ` (${cat.name})` : ""}`,
      createdAt: new Date().toISOString(),
    });
    this.save();
  }

  async createTransfer(input: TransferInput): Promise<void> {
    const fromAcc = this.state.accounts.find((a) => a.id === input.fromAccountId);
    const toAcc = this.state.accounts.find((a) => a.id === input.toAccountId);
    if (!fromAcc || !toAcc || fromAcc.id === toAcc.id) {
      throw new Error("Selecione contas de origem e destino válidas e distintas.");
    }

    const txDate = input.date ? new Date(input.date).toISOString() : new Date().toISOString();
    const debitId = `tx-${Date.now()}-out`;
    const creditId = `tx-${Date.now()}-in`;
    const proLaboreCat = this.state.categories.find((c) => c.name.includes("Pró-Labore")) ?? null;

    const debitTx: Transaction = {
      id: debitId,
      date: txDate,
      description: `${input.description} (Saída)`,
      amount: input.amount.toFixed(2),
      type: "TRANSFER",
      status: "RECONCILED",
      pairedTransactionId: creditId,
      account: fromAcc,
      category: null,
    };

    const creditTx: Transaction = {
      id: creditId,
      date: txDate,
      description: `${input.description} (Entrada)`,
      amount: input.amount.toFixed(2),
      type: "TRANSFER",
      status: "RECONCILED",
      pairedTransactionId: debitId,
      account: toAcc,
      category: proLaboreCat,
    };

    fromAcc.balance = (Number(fromAcc.balance) - input.amount).toFixed(2);
    toAcc.balance = (Number(toAcc.balance) + input.amount).toFixed(2);
    this.state.transactions = [creditTx, debitTx, ...this.state.transactions];
    this.state.auditLogs.unshift({
      id: `audit-${Date.now()}`,
      action: "INTER_ACCOUNT_TRANSFER",
      entityType: "Transaction",
      entityId: debitId,
      summary: `Transferência atômica de R$ ${input.amount.toFixed(2)} (${fromAcc.name} → ${toAcc.name})`,
      createdAt: new Date().toISOString(),
    });
    this.save();
  }

  async contributeGoal(goalId: string, amount: number): Promise<void> {
    let title = goalId;
    this.state.goals = this.state.goals.map((g) => {
      if (g.id !== goalId) return g;
      title = g.title;
      return { ...g, currentAmount: (Number(g.currentAmount) + amount).toFixed(2) };
    });
    this.state.auditLogs.unshift({
      id: `audit-${Date.now()}`,
      action: "GOAL_CONTRIBUTION",
      entityType: "FinancialGoal",
      entityId: goalId,
      summary: `Aporte de R$ ${amount.toFixed(2)} registrado na meta "${title}"`,
      createdAt: new Date().toISOString(),
    });
    this.save();
  }

  async importStatement(accountId: string, file: File, dryRun: boolean): Promise<ImportReport> {
    const content = await file.text();
    return this.importRawContent(accountId, file.name, content, dryRun);
  }

  importRawContent(accountId: string, filename: string, content: string, dryRun: boolean): ImportReport {
    const account = this.state.accounts.find((a) => a.id === accountId) ?? this.state.accounts[0];
    const parsed = filename.toLowerCase().endsWith(".ofx")
      ? parseOfxContent(content)
      : parseCsvContent(content);

    if (parsed.length === 0) {
      throw new Error("Nenhuma transação válida encontrada no arquivo.");
    }

    const existingHashes = new Set(
      this.state.transactions.map((t) => t.importHash).filter((h): h is string => Boolean(h))
    );
    const seenInBatch = new Set<string>();

    let imported = 0;
    let duplicates = 0;
    let autoCategorized = 0;
    let pairedTransfers = 0;
    let netBatchCents = 0;
    const previewItems: PreviewTxItem[] = [];
    const createdTxs: Transaction[] = [];

    for (let i = 0; i < parsed.length; i++) {
      const item = parsed[i];
      const hash = buildDeterministicFingerprint(account.id, item);

      if (existingHashes.has(hash) || seenInBatch.has(hash)) {
        duplicates++;
        previewItems.push({
          date: item.date,
          description: item.description,
          amount: item.amount,
          type: item.type,
          isDuplicate: true,
          categoryId: null,
          categoryName: "Duplicata bloqueada por idempotência",
        });
        continue;
      }
      seenInBatch.add(hash);

      let matchedCategory: Category | null = null;
      for (const r of this.state.rules) {
        try {
          if (new RegExp(r.pattern, "i").test(item.description)) {
            matchedCategory = r.category;
            autoCategorized++;
            break;
          }
        } catch {
          if (item.description.toLowerCase().includes(r.pattern.toLowerCase())) {
            matchedCategory = r.category;
            autoCategorized++;
            break;
          }
        }
      }

      let pairedWithId: string | null = null;
      if (item.type === "TRANSFER") {
        const counterpart = this.state.transactions.find(
          (t) =>
            t.account.id !== account.id &&
            t.type === "TRANSFER" &&
            Number(t.amount) === item.amount &&
            !t.pairedTransactionId
        );
        if (counterpart) {
          pairedWithId = counterpart.id;
          pairedTransfers++;
        }
      }

      const isOutflow =
        item.type === "EXPENSE" || (item.type === "TRANSFER" && account.scope === "MEI");
      const signedCents = isOutflow ? -item.amountCents : item.amountCents;
      netBatchCents += signedCents;
      imported++;

      previewItems.push({
        date: item.date,
        description: item.description,
        amount: item.amount,
        type: item.type,
        isDuplicate: false,
        categoryId: matchedCategory?.id ?? null,
        categoryName: matchedCategory?.name ?? null,
        pairedWithId,
      });

      if (!dryRun) {
        const newId = `tx-${Date.now()}-${i}`;
        createdTxs.push({
          id: newId,
          date: item.date,
          description: item.description,
          amount: item.amount.toFixed(2),
          type: item.type,
          status: matchedCategory || pairedWithId ? "RECONCILED" : "PENDING",
          fitid: item.fitid ?? null,
          importHash: hash,
          pairedTransactionId: pairedWithId,
          account,
          category: matchedCategory,
        });
      }
    }

    if (!dryRun && createdTxs.length > 0) {
      account.balance = (Number(account.balance) + netBatchCents / 100).toFixed(2);
      this.state.transactions = [...createdTxs, ...this.state.transactions];
      this.state.auditLogs.unshift({
        id: `audit-${Date.now()}`,
        action: "BATCH_IMPORT",
        entityType: "Account",
        entityId: account.id,
        summary: `Importadas ${createdTxs.length} transações (${duplicates} duplicatas ignoradas) em ${account.name}`,
        createdAt: new Date().toISOString(),
      });
      this.save();
    }

    return {
      filename,
      dryRun,
      totalParsed: parsed.length,
      imported,
      duplicates,
      autoCategorized,
      pairedTransfers,
      netBatchAmount: Number((netBatchCents / 100).toFixed(2)),
      items: previewItems,
    };
  }

  async getAuditLogs(): Promise<AuditLogEntry[]> {
    return this.state.auditLogs;
  }
}
