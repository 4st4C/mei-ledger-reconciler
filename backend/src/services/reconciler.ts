import crypto from "node:crypto";
import { PrismaClient } from "@prisma/client";
import { ParsedBankTx } from "../parsers/csvParser.js";

export function buildTxHash(accountId: string, tx: ParsedBankTx): string {
  const isoDay = tx.date.toISOString().slice(0, 10);
  const payload = `${accountId}|${isoDay}|${tx.amount.toFixed(2)}|${tx.type}|${tx.description.toLowerCase().trim()}`;
  return crypto.createHash("sha256").update(payload).digest("hex");
}

export interface PreviewTxItem {
  date: string;
  description: string;
  amount: number;
  type: "INCOME" | "EXPENSE";
  isDuplicate: boolean;
  categoryId: string | null;
  categoryName: string | null;
}

export async function ingestParsedTransactions(
  prisma: PrismaClient,
  accountId: string,
  items: ParsedBankTx[],
  dryRun = false
) {
  const rules = await prisma.autoRule.findMany({
    include: { category: true },
    orderBy: { priority: "asc" },
  });

  let imported = 0;
  let duplicates = 0;
  let autoCategorized = 0;
  let netBatchAmount = 0;
  const previewItems: PreviewTxItem[] = [];

  for (const item of items) {
    const importHash = buildTxHash(accountId, item);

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

    let matchedCategoryId: string | null = null;
    let matchedCategoryName: string | null = null;

    for (const rule of rules) {
      try {
        const regex = new RegExp(rule.pattern, "i");
        if (regex.test(item.description)) {
          matchedCategoryId = rule.categoryId;
          matchedCategoryName = rule.category.name;
          autoCategorized++;
          break;
        }
      } catch {
        if (item.description.toLowerCase().includes(rule.pattern.toLowerCase())) {
          matchedCategoryId = rule.categoryId;
          matchedCategoryName = rule.category.name;
          autoCategorized++;
          break;
        }
      }
    }

    netBatchAmount += item.type === "INCOME" ? item.amount : -item.amount;

    previewItems.push({
      date: item.date.toISOString(),
      description: item.description,
      amount: item.amount,
      type: item.type,
      isDuplicate: false,
      categoryId: matchedCategoryId,
      categoryName: matchedCategoryName,
    });

    if (!dryRun) {
      await prisma.transaction.create({
        data: {
          accountId,
          categoryId: matchedCategoryId,
          date: item.date,
          description: item.description,
          amount: item.amount,
          type: item.type,
          status: matchedCategoryId ? "RECONCILED" : "PENDING",
          importHash,
        },
      });
    }

    imported++;
  }

  return {
    dryRun,
    totalParsed: items.length,
    imported,
    duplicates,
    autoCategorized,
    netBatchAmount,
    items: previewItems,
  };
}