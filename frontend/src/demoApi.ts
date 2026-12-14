const ACCOUNTS = [
  { id: "acc-mei-1", name: "Conta PJ Inter MEI", institution: "Banco Inter", scope: "MEI" as const, balance: "28450.00" },
  { id: "acc-pf-1", name: "Conta Corrente Nubank PF", institution: "Nubank", scope: "PF" as const, balance: "9120.00" },
];

const CATEGORIES = [
  { id: "cat-1", name: "Serviços TI & Engenharia (NFS-e)", scope: "MEI" as const, color: "#0D9488" },
  { id: "cat-2", name: "Software, Cloud & Domínios", scope: "MEI" as const, color: "#0284C7" },
  { id: "cat-3", name: "Guia DAS-MEI & Tributos", scope: "MEI" as const, color: "#D97706" },
  { id: "cat-4", name: "Pró-Labore / Transferência PF", scope: "PF" as const, color: "#16A34A" },
  { id: "cat-5", name: "Despesas Pessoais & Moradia", scope: "PF" as const, color: "#64748B" },
];

let rules = [
  { id: "rule-1", pattern: "ELEVO|SCIENCEDEX|NFS", priority: 1, category: CATEGORIES[0] },
  { id: "rule-2", pattern: "AWS|VERCEL|HOSTINGER|GITHUB", priority: 2, category: CATEGORIES[1] },
  { id: "rule-3", pattern: "DAS-MEI|PGDAS|SIMPLES", priority: 3, category: CATEGORIES[2] },
];

let transactions = [
  { id: "tx-1", date: "2026-12-05T12:00:00Z", description: "TED RECEBIDA - ELEVO ENERGY SERVICOS TI", amount: "6200.00", type: "INCOME" as const, status: "RECONCILED" as const, account: ACCOUNTS[0], category: CATEGORIES[0] },
  { id: "tx-2", date: "2026-11-05T12:00:00Z", description: "PIX RECEBIDO - CONSULTORIA SISTEMAS FV", amount: "5800.00", type: "INCOME" as const, status: "RECONCILED" as const, account: ACCOUNTS[0], category: CATEGORIES[0] },
  { id: "tx-3", date: "2026-10-05T12:00:00Z", description: "TED RECEBIDA - DESENVOLVIMENTO FULLSTACK", amount: "46900.00", type: "INCOME" as const, status: "RECONCILED" as const, account: ACCOUNTS[0], category: CATEGORIES[0] },
  { id: "tx-4", date: "2026-12-10T12:00:00Z", description: "PAGAMENTO GUIA DAS-MEI COMPETENCIA 11/2026", amount: "76.90", type: "EXPENSE" as const, status: "RECONCILED" as const, account: ACCOUNTS[0], category: CATEGORIES[2] },
  { id: "tx-5", date: "2026-12-12T12:00:00Z", description: "AMAZON WEB SERVICES CLOUD INFRA", amount: "218.40", type: "EXPENSE" as const, status: "PENDING" as const, account: ACCOUNTS[0], category: null },
  { id: "tx-6", date: "2026-12-13T12:00:00Z", description: "SUPERMERCADO CIDADE CANCAO MARINGA", amount: "485.20", type: "EXPENSE" as const, status: "PENDING" as const, account: ACCOUNTS[1], category: null },
  { id: "tx-7", date: "2026-12-06T12:00:00Z", description: "TRANSFERENCIA PRO-LABORE CONTA PJ", amount: "4200.00", type: "INCOME" as const, status: "RECONCILED" as const, account: ACCOUNTS[1], category: CATEGORIES[3] },
];

let goals = [
  { id: "goal-1", title: "Reserva Tributária & DAS Anual", scope: "MEI" as const, targetAmount: "3600.00", currentAmount: "2950.00", monthlyTarget: "300.00" },
  { id: "goal-2", title: "Fundo de Liquidez & Equipamentos", scope: "PF" as const, targetAmount: "25000.00", currentAmount: "18400.00", monthlyTarget: "1500.00" },
];

export function getDemoMeiState(scope: "ALL" | "PF" | "MEI", statusFilter: "ALL" | "PENDING" | "RECONCILED") {
  const scopedTxs = transactions.filter((t) => scope === "ALL" || t.account.scope === scope);
  const filteredTxs = scopedTxs.filter((t) => statusFilter === "ALL" || t.status === statusFilter);

  const totalIncome = scopedTxs.filter((t) => t.type === "INCOME").reduce((a, b) => a + Number(b.amount), 0);
  const totalExpense = scopedTxs.filter((t) => t.type === "EXPENSE").reduce((a, b) => a + Number(b.amount), 0);
  const pendingCount = scopedTxs.filter((t) => t.status === "PENDING").length;

  const meiRevenueYTD = transactions
    .filter((t) => t.account.scope === "MEI" && t.type === "INCOME")
    .reduce((a, b) => a + Number(b.amount), 0);
  const annualLimit = 81000;
  const usagePercentage = Number(((meiRevenueYTD / annualLimit) * 100).toFixed(2));
  const projectedAnnual = Number(((meiRevenueYTD / 12) * 12).toFixed(2));

  return {
    dashboard: {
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
        alertLevel: (usagePercentage >= 85 ? "CRITICAL" : usagePercentage >= 65 ? "WARNING" : "SAFE") as "SAFE" | "WARNING" | "CRITICAL",
      },
      monthlySeries: [
        { month: "2026-09", income: 14200, expense: 3100 },
        { month: "2026-10", income: 16900, expense: 3450 },
        { month: "2026-11", income: 15800, expense: 2980 },
        { month: "2026-12", income: 16200, expense: 3290 },
      ],
      goals: goals.filter((g) => scope === "ALL" || g.scope === scope),
    },
    transactions: filteredTxs,
    accounts: ACCOUNTS,
    categories: CATEGORIES,
    rules,
  };
}

export function createDemoMeiRule(pattern: string, categoryId: string) {
  const cat = CATEGORIES.find((c) => c.id === categoryId) ?? CATEGORIES[0];
  rules = [...rules, { id: `rule-${Date.now()}`, pattern, priority: rules.length + 1, category: cat }];
}

export function reconcileDemoMeiTx(txId: string, categoryId: string | null) {
  const cat = categoryId ? CATEGORIES.find((c) => c.id === categoryId) ?? null : null;
  transactions = transactions.map((t) =>
    t.id === txId ? { ...t, category: cat, status: "RECONCILED" as const } : t
  );
}

export function contributeDemoMeiGoal(goalId: string, amount: number) {
  goals = goals.map((g) =>
    g.id === goalId ? { ...g, currentAmount: (Number(g.currentAmount) + amount).toFixed(2) } : g
  );
}

export function parseDemoStatement(filename: string, content: string, accountId: string, commit: boolean) {
  const acc = ACCOUNTS.find((a) => a.id === accountId) ?? ACCOUNTS[0];
  const lines = content.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
  const items: any[] = [];
  let imported = 0;
  let autoCategorized = 0;
  let netBatchAmount = 0;

  for (let i = 1; i < lines.length; i++) {
    const sep = lines[i].includes(";") ? ";" : ",";
    const cols = lines[i].split(sep).map((c) => c.replace(/^"|"$/g, "").trim());
    if (cols.length < 3) continue;
    const rawVal = Number(cols[2].replace(/[R$\s.]/g, "").replace(",", ".")) || 1250;
    const type = rawVal >= 0 ? "INCOME" : "EXPENSE";
    const amount = Math.abs(rawVal);
    const desc = cols[1] || "Lançamento Extrato";

    let matchedCat: any = null;
    for (const r of rules) {
      if (new RegExp(r.pattern, "i").test(desc)) {
        matchedCat = r.category;
        autoCategorized++;
        break;
      }
    }

    netBatchAmount += type === "INCOME" ? amount : -amount;
    imported++;
    items.push({
      date: new Date().toISOString(),
      description: desc,
      amount,
      type,
      isDuplicate: false,
      categoryId: matchedCat?.id ?? null,
      categoryName: matchedCat?.name ?? null,
    });

    if (commit) {
      transactions = [
        {
          id: `tx-${Date.now()}-${i}`,
          date: new Date().toISOString(),
          description: desc,
          amount: amount.toFixed(2),
          type,
          status: matchedCat ? ("RECONCILED" as const) : ("PENDING" as const),
          account: acc,
          category: matchedCat,
        },
        ...transactions,
      ];
    }
  }

  return {
    filename,
    totalParsed: items.length,
    imported,
    duplicates: 0,
    autoCategorized,
    netBatchAmount,
    items,
  };
}
