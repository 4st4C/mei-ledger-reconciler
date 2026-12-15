import { describe, expect, it } from "vitest";
import { parseAmountToCents, parseCsvContent, parseOfxContent } from "../domain/statementParser";
import { SandboxLedgerRepository } from "../repositories/SandboxLedgerRepository";

describe("Frontend Statement Parser & Sandbox Idempotency", () => {
  it("preserva decimais em ponto e vírgula sem multiplicar valores por 100", () => {
    expect(parseAmountToCents("6950.00")).toBe(695000);
    expect(parseAmountToCents("6.950,00")).toBe(695000);
    expect(parseAmountToCents("-112.40")).toBe(-11240);
  });

  it("bloqueia reimportação duplicada no SandboxRepository e atualiza saldo uma única vez", () => {
    const repo = new SandboxLedgerRepository();
    repo.resetSandbox();

    const csv = [
      "Data;Descricao;Valor",
      "2026-12-02;NFSE 046 - DESENVOLVIMENTO DASHBOARD B2B;6950.00",
      "2026-12-10;DAS MEI SIMPLES NACIONAL;-75.90",
    ].join("\n");

    const first = repo.importRawContent("acc-mei-1", "extrato_mei_exemplo.csv", csv, false);
    expect(first.imported).toBe(2);
    expect(first.duplicates).toBe(0);
    expect(first.autoCategorized).toBe(2);
    expect(first.netBatchAmount).toBe(6874.1);

    const second = repo.importRawContent("acc-mei-1", "extrato_mei_exemplo.csv", csv, false);
    expect(second.imported).toBe(0);
    expect(second.duplicates).toBe(2);
  });

  it("faz parsing de OFX PF e detecta transferência de Pró-Labore", () => {
    const ofx = `
      <OFX><BANKTRANLIST>
        <STMTTRN>
          <TRNTYPE>CREDIT
          <DTPOSTED>20261210120000
          <TRNAMT>4500.00
          <MEMO>TRANSFERENCIA PRO-LABORE CONTA PJ
        </STMTTRN>
      </BANKTRANLIST></OFX>
    `;
    const parsed = parseOfxContent(ofx);
    expect(parsed).toHaveLength(1);
    expect(parsed[0].type).toBe("TRANSFER");
    expect(parsed[0].amount).toBe(4500);
  });
});
