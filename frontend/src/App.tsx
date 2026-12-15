import { useCallback, useEffect, useRef, useState } from "react";
import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";
import { AppShell } from "./components/AppShell";
import {
  Account,
  AuditLogEntry,
  AutoRule,
  Category,
  DashboardData,
  ScopeType,
  Transaction,
  TxStatus,
} from "./domain/types";
import { DashboardPage } from "./pages/DashboardPage";
import { GovernancePage } from "./pages/GovernancePage";
import { ImportStatementPage } from "./pages/ImportStatementPage";
import { ReconciliationPage } from "./pages/ReconciliationPage";
import { HttpLedgerRepository } from "./repositories/HttpLedgerRepository";
import { LedgerRepository, TransferInput } from "./repositories/LedgerRepository";
import { SandboxLedgerRepository } from "./repositories/SandboxLedgerRepository";

export default function App() {
  const httpRepo = useRef(new HttpLedgerRepository());
  const sandboxRepo = useRef(new SandboxLedgerRepository());
  const [repo, setRepo] = useState<LedgerRepository>(httpRepo.current);

  const [scope, setScope] = useState<"ALL" | ScopeType>("ALL");
  const [statusFilter, setStatusFilter] = useState<"ALL" | TxStatus>("ALL");

  const [dashboard, setDashboard] = useState<DashboardData | null>(null);
  const [accounts, setAccounts] = useState<Account[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [rules, setRules] = useState<AutoRule[]>([]);
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [auditLogs, setAuditLogs] = useState<AuditLogEntry[]>([]);

  const refreshData = useCallback(
    async (activeRepo: LedgerRepository) => {
      const [dash, accs, cats, rls, txs, logs] = await Promise.all([
        activeRepo.getDashboard(scope),
        activeRepo.getAccounts(),
        activeRepo.getCategories(),
        activeRepo.getRules(),
        activeRepo.getTransactions({ scope, status: statusFilter }),
        activeRepo.getAuditLogs(),
      ]);
      setDashboard(dash);
      setAccounts(accs);
      setCategories(cats);
      setRules(rls);
      setTransactions(txs);
      setAuditLogs(logs);
    },
    [scope, statusFilter]
  );

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        await refreshData(repo);
      } catch {
        if (!cancelled && repo.mode === "API") {
          setRepo(sandboxRepo.current);
          await refreshData(sandboxRepo.current);
        }
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [repo, refreshData]);

  async function handleReconcile(txId: string, categoryId: string | null) {
    await repo.reconcileTransaction(txId, categoryId, "RECONCILED");
    await refreshData(repo);
  }

  async function handleCreateTransfer(input: TransferInput) {
    await repo.createTransfer(input);
    await refreshData(repo);
  }

  async function handleContributeGoal(goalId: string, amount: number) {
    await repo.contributeGoal(goalId, amount);
    await refreshData(repo);
  }

  async function handleCreateRule(pattern: string, categoryId: string) {
    await repo.createRule(pattern, categoryId);
    await refreshData(repo);
  }

  async function handleImport(accountId: string, file: File, dryRun: boolean) {
    const report = await repo.importStatement(accountId, file, dryRun);
    if (!dryRun) {
      await refreshData(repo);
    }
    return report;
  }

  async function handleResetSandbox() {
    sandboxRepo.current.resetSandbox();
    await refreshData(sandboxRepo.current);
  }

  if (!dashboard) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center text-sm text-slate-600">
        Carregando ambiente financeiro MEI/PF...
      </div>
    );
  }

  return (
    <BrowserRouter>
      <AppShell
        scope={scope}
        onScopeChange={setScope}
        mode={repo.mode}
        onResetSandbox={repo.mode === "SANDBOX" ? handleResetSandbox : undefined}
        pendingCount={dashboard.kpis.pendingCount}
      >
        <Routes>
          <Route
            path="/"
            element={
              <DashboardPage
                dashboard={dashboard}
                accounts={accounts}
                onContributeGoal={handleContributeGoal}
              />
            }
          />
          <Route
            path="/reconciliation"
            element={
              <ReconciliationPage
                transactions={transactions}
                accounts={accounts}
                categories={categories}
                statusFilter={statusFilter}
                onStatusFilterChange={setStatusFilter}
                onReconcile={handleReconcile}
                onCreateTransfer={handleCreateTransfer}
              />
            }
          />
          <Route
            path="/import"
            element={<ImportStatementPage accounts={accounts} onImport={handleImport} />}
          />
          <Route
            path="/governance"
            element={
              <GovernancePage
                rules={rules}
                categories={categories}
                auditLogs={auditLogs}
                onCreateRule={handleCreateRule}
              />
            }
          />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </AppShell>
    </BrowserRouter>
  );
}
