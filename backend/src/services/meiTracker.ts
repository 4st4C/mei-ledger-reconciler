import { PrismaClient } from "@prisma/client";

const MEI_ANNUAL_LIMIT = 81000;

export async function getDashboardSummary(prisma: PrismaClient, scope?: "PF" | "MEI") {
  const year = new Date().getFullYear();
  const startOfYear = new Date(`${year}-01-01T00:00:00Z`);

  const whereScope = scope ? { account: { scope } } : {};

  const transactions = await prisma.transaction.findMany({
    where: {
      ...whereScope,
      date: { gte: startOfYear },
    },
    include: {
      account: true,
      category: true,
    },
    orderBy: { date: "desc" },
  });

  let totalIncome = 0;
  let totalExpense = 0;
  let pendingCount = 0;

  for (const tx of transactions) {
    const val = Number(tx.amount);
    if (tx.type === "INCOME") totalIncome += val;
    if (tx.type === "EXPENSE") totalExpense += val;
    if (tx.status === "PENDING") pendingCount++;
  }

  const meiIncomes = await prisma.transaction.aggregate({
    _sum: { amount: true },
    where: {
      account: { scope: "MEI" },
      type: "INCOME",
      date: { gte: startOfYear },
    },
  });

  const meiRevenueYTD = Number(meiIncomes._sum.amount ?? 0);
  const meiUsagePct = Number(((meiRevenueYTD / MEI_ANNUAL_LIMIT) * 100).toFixed(2));
  const currentMonth = new Date().getMonth() + 1;
  const projectedAnnualMei = Number(((meiRevenueYTD / currentMonth) * 12).toFixed(2));

  const monthlyMap = new Map<string, { month: string; income: number; expense: number }>();
  for (const tx of transactions) {
    const key = tx.date.toISOString().slice(0, 7);
    const entry = monthlyMap.get(key) ?? { month: key, income: 0, expense: 0 };
    if (tx.type === "INCOME") entry.income += Number(tx.amount);
    if (tx.type === "EXPENSE") entry.expense += Number(tx.amount);
    monthlyMap.set(key, entry);
  }

  const goals = await prisma.financialGoal.findMany({
    where: scope ? { scope } : {},
    orderBy: { createdAt: "asc" },
  });

  return {
    kpis: {
      totalIncome,
      totalExpense,
      netCashflow: totalIncome - totalExpense,
      pendingCount,
    },
    meiCompliance: {
      annualLimit: MEI_ANNUAL_LIMIT,
      revenueYTD: meiRevenueYTD,
      remainingLimit: Math.max(0, MEI_ANNUAL_LIMIT - meiRevenueYTD),
      usagePercentage: meiUsagePct,
      projectedAnnual: projectedAnnualMei,
      alertLevel: meiUsagePct >= 85 ? "CRITICAL" : meiUsagePct >= 65 ? "WARNING" : "SAFE",
    },
    monthlySeries: Array.from(monthlyMap.values()).sort((a, b) => a.month.localeCompare(b.month)),
    goals,
  };
}
