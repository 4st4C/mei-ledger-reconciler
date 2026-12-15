import { describe, expect, it } from "vitest";
import { buildTxHash, matchCategoryByRules, normalizeDescription } from "../services/reconciler.js";

describe("Reconciliation Engine & Idempotency", () => {
  it("gera o mesmo hash SHA-256 para transações equivalentes com variações de caixa e espaços", () => {
    const txA = {
      date: new Date("2026-12-02T12:00:00Z"),
      description: "NFSE 046 -   DESENVOLVIMENTO DASHBOARD B2B",
      amount: 6950,
      amountCents: 695000,
      type: "INCOME" as const,
    };
    const txB = {
      date: new Date("2026-12-02T18:30:00Z"),
      description: "nfse 046 - desenvolvimento dashboard b2b",
      amount: 6950,
      amountCents: 695000,
      type: "INCOME" as const,
    };

    expect(normalizeDescription(txA.description)).toBe("nfse 046 - desenvolvimento dashboard b2b");
    expect(buildTxHash("acc-mei-1", txA)).toBe(buildTxHash("acc-mei-1", txB));
  });

  it("prioriza FITID bancário na chave de idempotência quando presente", () => {
    const txWithFitid = {
      date: new Date("2026-12-10T12:00:00Z"),
      description: "PIX RECEBIDO",
      amount: 4500,
      amountCents: 450000,
      type: "INCOME" as const,
      fitid: "BR-99887766",
    };

    const txDifferentAccount = buildTxHash("acc-pf-1", txWithFitid);
    const txSameAccount = buildTxHash("acc-mei-1", txWithFitid);
    expect(txSameAccount).not.toBe(txDifferentAccount);
  });

  it("aplica regras de categorização por prioridade e faz fallback seguro se regex for inválida", () => {
    const rules = [
      { pattern: "DAS|SIMPLES", categoryId: "cat-tax", category: { name: "DAS MEI & Tributos" } },
      { pattern: "[invalid-regex", categoryId: "cat-fallback", category: { name: "Fallback Literal" } },
    ];

    expect(matchCategoryByRules("PGTO DAS MEI 12/2026", rules)).toEqual({
      categoryId: "cat-tax",
      categoryName: "DAS MEI & Tributos",
    });

    expect(matchCategoryByRules("lancamento [invalid-regex teste", rules)).toEqual({
      categoryId: "cat-fallback",
      categoryName: "Fallback Literal",
    });
  });
});
