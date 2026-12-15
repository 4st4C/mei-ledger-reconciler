import { FastifyInstance } from "fastify";
import { PrismaClient } from "@prisma/client";
import { z } from "zod";
import { parseCsvStatement } from "../parsers/csvParser.js";
import { parseOfxStatement } from "../parsers/ofxParser.js";
import { ingestParsedTransactions } from "../services/reconciler.js";
import { getDashboardSummary } from "../services/meiTracker.js";

const scopeQuerySchema = z.object({
  scope: z.enum(["PF", "MEI"]).optional(),
});

const txQuerySchema = z.object({
  scope: z.enum(["PF", "MEI"]).optional(),
  status: z.enum(["PENDING", "RECONCILED"]).optional(),
});

const createRuleSchema = z.object({
  pattern: z.string().min(2, "Pattern deve ter ao menos 2 caracteres").max(120),
  categoryId: z.string().uuid("categoryId inválido"),
  priority: z.number().int().min(1).max(999).optional().default(10),
});

const reconcileBodySchema = z.object({
  categoryId: z.string().uuid().nullable().optional(),
  status: z.enum(["PENDING", "RECONCILED"]).optional().default("RECONCILED"),
  notes: z.string().max(300).optional(),
});

const transferBodySchema = z.object({
  fromAccountId: z.string().uuid(),
  toAccountId: z.string().uuid(),
  amount: z.number().positive("Valor deve ser maior que zero"),
  date: z.string().optional(),
  description: z.string().min(3).max(160).default("Transferência Pró-Labore PJ -> PF"),
});

const contributeBodySchema = z.object({
  amount: z.number().positive("Valor de aporte deve ser positivo"),
});

export async function registerApiRoutes(app: FastifyInstance, prisma: PrismaClient) {
  app.get("/health", async () => ({ status: "ok", timestamp: new Date().toISOString() }));

  app.get("/api/accounts", async () => {
    return prisma.account.findMany({ orderBy: { createdAt: "asc" } });
  });

  app.get("/api/categories", async () => {
    return prisma.category.findMany({ orderBy: { name: "asc" } });
  });

  app.get("/api/rules", async () => {
    return prisma.autoRule.findMany({
      include: { category: true },
      orderBy: { priority: "asc" },
    });
  });

  app.post("/api/rules", async (req, reply) => {
    const parsed = createRuleSchema.safeParse(req.body);
    if (!parsed.success) {
      return reply.status(400).send({ error: parsed.error.issues[0]?.message ?? "Payload inválido" });
    }

    const rule = await prisma.$transaction(async (tx) => {
      const created = await tx.autoRule.create({
        data: parsed.data,
        include: { category: true },
      });
      await tx.auditLog.create({
        data: {
          action: "RULE_CREATED",
          entityType: "AutoRule",
          entityId: created.id,
          summary: `Regra "${created.pattern}" vinculada a ${created.category.name}`,
        },
      });
      return created;
    });

    return reply.status(201).send(rule);
  });

  app.get("/api/dashboard", async (req, reply) => {
    const parsed = scopeQuerySchema.safeParse(req.query);
    if (!parsed.success) {
      return reply.status(400).send({ error: "Parâmetro scope inválido" });
    }
    return getDashboardSummary(prisma, parsed.data.scope);
  });

  app.get("/api/transactions", async (req, reply) => {
    const parsed = txQuerySchema.safeParse(req.query);
    if (!parsed.success) {
      return reply.status(400).send({ error: "Filtros inválidos" });
    }
    const { scope, status } = parsed.data;

    return prisma.transaction.findMany({
      where: {
        ...(scope ? { account: { scope } } : {}),
        ...(status ? { status } : {}),
      },
      include: { account: true, category: true },
      orderBy: { date: "desc" },
      take: 250,
    });
  });

  app.patch("/api/transactions/:id/reconcile", async (req, reply) => {
    const { id } = req.params as { id: string };
    const parsed = reconcileBodySchema.safeParse(req.body);
    if (!parsed.success) {
      return reply.status(400).send({ error: "Dados de conciliação inválidos" });
    }

    const updated = await prisma.$transaction(async (tx) => {
      const record = await tx.transaction.update({
        where: { id },
        data: {
          ...(parsed.data.categoryId !== undefined ? { categoryId: parsed.data.categoryId } : {}),
          ...(parsed.data.notes !== undefined ? { notes: parsed.data.notes } : {}),
          status: parsed.data.status,
        },
        include: { account: true, category: true },
      });

      await tx.auditLog.create({
        data: {
          action: "TX_RECONCILED",
          entityType: "Transaction",
          entityId: record.id,
          summary: `Transação "${record.description}" marcada como ${record.status}${record.category ? ` (${record.category.name})` : ""}`,
        },
      });

      return record;
    });

    return updated;
  });

  app.post("/api/transfers", async (req, reply) => {
    const parsed = transferBodySchema.safeParse(req.body);
    if (!parsed.success) {
      return reply.status(400).send({ error: parsed.error.issues[0]?.message ?? "Transferência inválida" });
    }
    if (parsed.data.fromAccountId === parsed.data.toAccountId) {
      return reply.status(400).send({ error: "Contas de origem e destino devem ser diferentes" });
    }

    const txDate = parsed.data.date ? new Date(parsed.data.date) : new Date();
    const proLaboreCat = await prisma.category.findFirst({
      where: { name: { contains: "Pró-Labore" } },
    });

    const result = await prisma.$transaction(async (tx) => {
      const debitTx = await tx.transaction.create({
        data: {
          accountId: parsed.data.fromAccountId,
          date: txDate,
          description: `${parsed.data.description} (Saída)`,
          amount: parsed.data.amount,
          type: "TRANSFER",
          status: "RECONCILED",
        },
      });

      const creditTx = await tx.transaction.create({
        data: {
          accountId: parsed.data.toAccountId,
          categoryId: proLaboreCat?.id ?? null,
          date: txDate,
          description: `${parsed.data.description} (Entrada)`,
          amount: parsed.data.amount,
          type: "TRANSFER",
          status: "RECONCILED",
          pairedTransactionId: debitTx.id,
        },
      });

      await tx.transaction.update({
        where: { id: debitTx.id },
        data: { pairedTransactionId: creditTx.id },
      });

      await tx.account.update({
        where: { id: parsed.data.fromAccountId },
        data: { balance: { decrement: parsed.data.amount } },
      });

      await tx.account.update({
        where: { id: parsed.data.toAccountId },
        data: { balance: { increment: parsed.data.amount } },
      });

      await tx.auditLog.create({
        data: {
          action: "INTER_ACCOUNT_TRANSFER",
          entityType: "Transaction",
          entityId: debitTx.id,
          summary: `Transferência atômica de R$ ${parsed.data.amount.toFixed(2)} registrada (${parsed.data.description})`,
        },
      });

      return { debitTx, creditTx };
    });

    return reply.status(201).send(result);
  });

  app.post("/api/goals/:id/contribute", async (req, reply) => {
    const { id } = req.params as { id: string };
    const parsed = contributeBodySchema.safeParse(req.body);
    if (!parsed.success) {
      return reply.status(400).send({ error: "Valor de aporte inválido" });
    }

    return prisma.$transaction(async (tx) => {
      const goal = await tx.financialGoal.update({
        where: { id },
        data: { currentAmount: { increment: parsed.data.amount } },
      });
      await tx.auditLog.create({
        data: {
          action: "GOAL_CONTRIBUTION",
          entityType: "FinancialGoal",
          entityId: goal.id,
          summary: `Aporte de R$ ${parsed.data.amount.toFixed(2)} na meta "${goal.title}"`,
        },
      });
      return goal;
    });
  });

  app.get("/api/audit-logs", async () => {
    return prisma.auditLog.findMany({
      orderBy: { createdAt: "desc" },
      take: 100,
    });
  });

  app.post("/api/import/:accountId", async (req, reply) => {
    const { accountId } = req.params as { accountId: string };
    const { preview } = req.query as { preview?: string };
    const isDryRun = preview === "true";

    const file = await req.file();
    if (!file) {
      return reply.status(400).send({ error: "Arquivo CSV ou OFX não enviado." });
    }

    const buffer = await file.toBuffer();
    const content = buffer.toString("utf-8");
    const filename = file.filename.toLowerCase();

    const parsed = filename.endsWith(".ofx")
      ? parseOfxStatement(content)
      : parseCsvStatement(content);

    if (parsed.length === 0) {
      return reply.status(422).send({ error: "Nenhuma transação válida encontrada no arquivo." });
    }

    try {
      const report = await ingestParsedTransactions(prisma, accountId, parsed, isDryRun);
      return { filename: file.filename, ...report };
    } catch (err: any) {
      return reply.status(404).send({ error: err.message || "Erro ao importar extrato" });
    }
  });
}
