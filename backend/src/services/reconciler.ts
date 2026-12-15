import crypto from "node:crypto";
import { PrismaClient } from "@prisma/client";
import { ParsedBankTx } from "../parsers/csvParser.js";

export function normalizeDescription(desc: string): string {
  return desc
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/\s+/g, " ")
    .trim();
}

export function buildTxHash(accountId: string, tx: ParsedBankTx): string {
  if (tx.fitid) {
    return crypto
      .createHash("sha256")
      .update(`${accountId}|FITID|${tx.fitid.trim()}`)
      .digest("hex");
  }
  const isoDay = tx.date.toISOString().slice(0, 10);
  const payload = `${accountId}|${isoDay}|${tx.amountCents}|${tx.type}|${normalizeDescription(tx.description)}`;
  return crypto.createHash("sha256").update(payload).digest("hex");
}

export interface AutoRuleInput {
  pattern: string;
  categoryId: string;
  category: { name: string };
}

export function matchCategoryByRules(
  description: string,
  rules: AutoRuleInput[]
): { categoryId: string; categoryName: string } | null {
  for (const rule of rules) {
    try {
      const regex = new RegExp(rule.pattern, "i");
      if (regex.test(description)) {
        return { categoryId: rule.categoryId, categoryName: rule.category.name };
      }
    } catch {
      if (description.toLowerCase().includes(rule.pattern.toLowerCase())) {
        return { categoryId: rule.categoryId, categoryName: rule.category.name };
      }
    }
  }
  return null;
}

export interface PreviewTxItem {
  date: string;
  description: string;
  amount: number;
  type: "INCOME" | "EXPENSE" | "TRANSFER";
  isDuplicate: boolean;
  categoryId: string | null;
  categoryName: string | null;
  pairedWithId?: string | null;
}

export async function ingestParsedTransactions(
  prisma: PrismaClient,
  accountId: string,
  items: ParsedBankTx[],
  dryRun = false
) {
  const account = await prisma.account.findUnique({ where: { id: accountId } });
  if (!account) {
    throw new Error("Conta bancária não encontrada.");
  }

  const rules = await prisma.autoRule.findMany({
    include: { category: true },
    orderBy: { priority: "asc" },
  });

  let imported = 0;
  let duplicates = 0;
  let autoCategorized = 0;
  let pairedTransfers = 0;
  let netBatchCents = 0;
  const seenInBatch = new Set<string>();
  const previewItems: PreviewTxItem[] = [];

  const toPersist: {
    item: ParsedBankTx;
    importHash: string;
    matchedCategoryId: string | null;
    signedDelta: number;
    pairedTxId: string | null;
  }[] = [];

  for (const item of items) {
    const importHash = buildTxHash(accountId, item);

    if (seenInBatch.has(importHash)) {
      duplicates++;
      previewItems.push({
        date: item.date.toISOString(),
        description: item.description,
        amount: item.amount,
        type: item.type,
        isDuplicate: true,
        categoryId: null,
        categoryName: "Duplicata no mesmo lote",
      });
      continue;
    }
    seenInBatch.add(importHash);

    const existing = await prisma.transaction.findUnique({
      where: { importHash },
    });

    if (existing) {
      duplicates++;
      previewItems.push({
        date: item.date.toISOString(),
        description: item.description,
        amount: item.amount,
        type: item.type,
        isDuplicate: true,
        categoryId: existing.categoryId,
        categoryName: "Já registrado no banco",
      });
      continue;
    }

    const matched = matchCategoryByRules(item.description, rules);
    if (matched) autoCategorized++;

    // Detecta par de transferência Pró-Labore/Inter-contas em outra conta (±2 dias e mesmo valor)
    let pairedTxId: string | null = null;
    if (item.type === "TRANSFER") {
      const twoDaysMs = 2 * 24 * 60 * 60 * 1000;
      const counterpart = await prisma.transaction.findFirst({
        where: {
          accountId: { not: accountId },
          type: "TRANSFER",
          amount: item.amount,
          pairedTransactionId: null,
          date: {
            gte: new Date(item.date.getTime() - twoDaysMs),
            lte: new Date(item.date.getTime() + twoDaysMs),
          },
        },
      });
      if (counterpart) {
        pairedTxId = counterpart.id;
        pairedTransfers++;
      }
    }

    // Saldo: se TRANSFER na conta PF com descrição de recebimento pró-labore, soma; se saída MEI, subtrai
    const isOutflow =
      item.type === "EXPENSE" ||
      (item.type === "TRANSFER" && account.scope === "MEI");
    const signedCents = isOutflow ? -item.amountCents : item.amountCents;
    netBatchCents += signedCents;

    previewItems.push({
      date: item.date.toISOString(),
      description: item.description,
      amount: item.amount,
      type: item.type,
      isDuplicate: false,
      categoryId: matched?.categoryId ?? null,
      categoryName: matched?.categoryName ?? null,
      pairedWithId: pairedTxId,
    });

    toPersist.push({
      item,
      importHash,
      matchedCategoryId: matched?.categoryId ?? null,
      signedDelta: Number((signedCents / 100).toFixed(2)),
      pairedTxId,
    });

    imported++;
  }

  if (!dryRun && toPersist.length > 0) {
    await prisma.$transaction(async (tx) => {
      let totalBalanceDelta = 0;

      for (const entry of toPersist) {
        const created = await tx.transaction.create({
          data: {
            accountId,
            categoryId: entry.matchedCategoryId,
            date: entry.item.date,
            description: entry.item.description,
            amount: entry.item.amount,
            type: entry.item.type,
            status: entry.matchedCategoryId || entry.pairedTxId ? "RECONCILED" : "PENDING",
            fitid: entry.item.fitid ?? null,
            importHash: entry.importHash,
            pairedTransactionId: entry.pairedTxId,
          },
        });

        if (entry.pairedTxId) {
          await tx.transaction.update({
            where: { id: entry.pairedTxId },
            data: { pairedTransactionId: created.id, status: "RECONCILED" },
          });
        }

        totalBalanceDelta += entry.signedDelta;
      }

      await tx.account.update({
        where: { id: accountId },
        data: { balance: { increment: Number(totalBalanceDelta.toFixed(2)) } },
      });

      await tx.auditLog.create({
        data: {
          action: "BATCH_IMPORT",
          entityType: "Account",
          entityId: accountId,
          summary: `Importadas ${toPersist.length} transações (${duplicates} duplicatas ignoradas) em ${account.name}`,
          metadata: JSON.stringify({
            imported: toPersist.length,
            duplicates,
            autoCategorized,
            pairedTransfers,
            netBatchAmount: Number((netBatchCents / 100).toFixed(2)),
          }),
        },
      });
    });
  }

  return {
    dryRun,
    totalParsed: items.length,
    imported,
    duplicates,
    autoCategorized,
    pairedTransfers,
    netBatchAmount: Number((netBatchCents / 100).toFixed(2)),
    items: previewItems,
  };
}
