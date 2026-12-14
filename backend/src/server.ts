import Fastify from "fastify";
import cors from "@fastify/cors";
import multipart from "@fastify/multipart";
import { PrismaClient } from "@prisma/client";
import { parseCsvStatement } from "./parsers/csvParser.js";
import { parseOfxStatement } from "./parsers/ofxParser.js";
import { ingestParsedTransactions } from "./services/reconciler.js";
import { getDashboardSummary } from "./services/meiTracker.js";

const prisma = new PrismaClient();
const app = Fastify({ logger: true });

await app.register(cors, { origin: true });
await app.register(multipart, { limits: { fileSize: 5 * 1024 * 1024 } });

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
  const body = req.body as { pattern: string; categoryId: string; priority?: number };
  if (!body.pattern || !body.categoryId) {
    return reply.status(400).send({ error: "pattern e categoryId são obrigatórios" });
  }
  const rule = await prisma.autoRule.create({
    data: {
      pattern: body.pattern,
      categoryId: body.categoryId,
      priority: body.priority ?? 10,
    },
    include: { category: true },
  });
  return reply.status(201).send(rule);
});

app.get("/api/dashboard", async (req) => {
  const { scope } = req.query as { scope?: "PF" | "MEI" };
  return getDashboardSummary(prisma, scope);
});

app.get("/api/transactions", async (req) => {
  const { scope, status } = req.query as { scope?: "PF" | "MEI"; status?: "PENDING" | "RECONCILED" };
  return prisma.transaction.findMany({
    where: {
      ...(scope ? { account: { scope } } : {}),
      ...(status ? { status } : {}),
    },
    include: { account: true, category: true },
    orderBy: { date: "desc" },
    take: 200,
  });
});

app.patch("/api/transactions/:id/reconcile", async (req) => {
  const { id } = req.params as { id: string };
  const body = req.body as { categoryId?: string | null; status?: "PENDING" | "RECONCILED" };
  return prisma.transaction.update({
    where: { id },
    data: {
      ...(body.categoryId !== undefined ? { categoryId: body.categoryId } : {}),
      status: body.status ?? "RECONCILED",
    },
    include: { account: true, category: true },
  });
});

app.post("/api/goals/:id/contribute", async (req) => {
  const { id } = req.params as { id: string };
  const { amount } = req.body as { amount: number };
  return prisma.financialGoal.update({
    where: { id },
    data: {
      currentAmount: { increment: Number(amount) || 0 },
    },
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

  const report = await ingestParsedTransactions(prisma, accountId, parsed, isDryRun);
  return { filename: file.filename, ...report };
});

const port = Number(process.env.PORT ?? 3333);
app.listen({ port, host: "0.0.0.0" }).catch((err) => {
  app.log.error(err);
  process.exit(1);
});