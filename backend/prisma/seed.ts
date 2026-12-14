import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

async function main() {
  const existingAccounts = await prisma.account.count();
  if (existingAccounts > 0) return;

  const pfAccount = await prisma.account.create({
    data: {
      name: "Conta Corrente PF",
      institution: "Nubank",
      scope: "PF",
      balance: 4850.0,
    },
  });

  const meiAccount = await prisma.account.create({
    data: {
      name: "Conta Empresarial MEI",
      institution: "Banco Inter PJ",
      scope: "MEI",
      balance: 12400.0,
    },
  });

  const catHonorarios = await prisma.category.create({
    data: { name: "Prestação de Serviços TI", scope: "MEI", color: "#10b981" },
  });
  const catImpostos = await prisma.category.create({
    data: { name: "DAS MEI & Tributos", scope: "MEI", color: "#ef4444" },
  });
  const catInfra = await prisma.category.create({
    data: { name: "Cloud, Domínios & Software", scope: "MEI", color: "#6366f1" },
  });
  const catProLabore = await prisma.category.create({
    data: { name: "Transferência Pró-Labore", scope: "PF", color: "#0ea5e9" },
  });
  const catMercado = await prisma.category.create({
    data: { name: "Alimentação & Supermercado", scope: "PF", color: "#f59e0b", budgetLimit: 1200 },
  });
  const catTransporte = await prisma.category.create({
    data: { name: "Combustível & Mobilidade", scope: "PF", color: "#8b5cf6", budgetLimit: 600 },
  });

  await prisma.autoRule.createMany({
    data: [
      { pattern: "DAS|SIMPLES NACIONAL", categoryId: catImpostos.id, priority: 1 },
      { pattern: "AWS|VERCEL|HOSTINGER|GITHUB", categoryId: catInfra.id, priority: 2 },
      { pattern: "NFSE|DESENVOLVIMENTO|CONSULTORIA", categoryId: catHonorarios.id, priority: 3 },
      { pattern: "SUPERMERCADO|ATACADAO|ACOUGUE", categoryId: catMercado.id, priority: 4 },
      { pattern: "POSTO|UBER|99POP", categoryId: catTransporte.id, priority: 5 },
    ],
  });

  const year = new Date().getFullYear();
  const sampleTxs = [
    { accountId: meiAccount.id, categoryId: catHonorarios.id, date: new Date(`${year}-07-05T12:00:00Z`), description: "NFSE 041 - Desenvolvimento Sistema Solar", amount: 5200, type: "INCOME" as const, status: "RECONCILED" as const },
    { accountId: meiAccount.id, categoryId: catImpostos.id, date: new Date(`${year}-07-20T12:00:00Z`), description: "PGTO DAS MEI COMPETENCIA", amount: 75.9, type: "EXPENSE" as const, status: "RECONCILED" as const },
    { accountId: meiAccount.id, categoryId: catHonorarios.id, date: new Date(`${year}-08-05T12:00:00Z`), description: "NFSE 042 - Consultoria Banco de Dados MySQL", amount: 6400, type: "INCOME" as const, status: "RECONCILED" as const },
    { accountId: meiAccount.id, categoryId: catInfra.id, date: new Date(`${year}-08-12T12:00:00Z`), description: "AWS CLOUD SERVICES", amount: 142.5, type: "EXPENSE" as const, status: "RECONCILED" as const },
    { accountId: meiAccount.id, categoryId: catHonorarios.id, date: new Date(`${year}-09-05T12:00:00Z`), description: "NFSE 043 - Sprint Full Stack TypeScript", amount: 6800, type: "INCOME" as const, status: "RECONCILED" as const },
    { accountId: meiAccount.id, categoryId: catHonorarios.id, date: new Date(`${year}-10-05T12:00:00Z`), description: "NFSE 044 - Integração API ERP", amount: 7100, type: "INCOME" as const, status: "RECONCILED" as const },
    { accountId: meiAccount.id, categoryId: catHonorarios.id, date: new Date(`${year}-11-05T12:00:00Z`), description: "NFSE 045 - Plataforma Web Analytics", amount: 7500, type: "INCOME" as const, status: "RECONCILED" as const },
    { accountId: pfAccount.id, categoryId: catProLabore.id, date: new Date(`${year}-11-06T12:00:00Z`), description: "PIX RECEBIDO PRO-LABORE MEI", amount: 4200, type: "INCOME" as const, status: "RECONCILED" as const },
    { accountId: pfAccount.id, categoryId: catMercado.id, date: new Date(`${year}-11-10T12:00:00Z`), description: "SUPERMERCADO CIDADE CANCAO", amount: 645.8, type: "EXPENSE" as const, status: "RECONCILED" as const },
    { accountId: pfAccount.id, categoryId: null, date: new Date(`${year}-11-18T12:00:00Z`), description: "COMPRA CARTAO LIVRARIA CURITIBA", amount: 189.9, type: "EXPENSE" as const, status: "PENDING" as const },
  ];

  await prisma.transaction.createMany({ data: sampleTxs });

  await prisma.financialGoal.createMany({
    data: [
      { title: "Reserva de Emergência (6 meses)", scope: "PF", targetAmount: 24000, currentAmount: 14500, monthlyTarget: 1500 },
      { title: "Provisão Tributária & Upgrade Workstation", scope: "MEI", targetAmount: 10000, currentAmount: 6200, monthlyTarget: 800 },
    ],
  });
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
