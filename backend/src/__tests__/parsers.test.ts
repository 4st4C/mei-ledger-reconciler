import { describe, expect, it } from "vitest";
import { parseAmountToCents, parseCsvStatement } from "../parsers/csvParser.js";
import { parseOfxStatement } from "../parsers/ofxParser.js";

describe("Financial Amount & Statement Parsers", () => {
  it("converte formatos monetários BR e US para centavos inteiros sem perda de precisão", () => {
    expect(parseAmountToCents("6950.00")).toBe(695000);
    expect(parseAmountToCents("R$ 6.950,00")).toBe(695000);
    expect(parseAmountToCents("-75,90")).toBe(-7590);
    expect(parseAmountToCents("-112.40")).toBe(-11240);
  });

  it("faz parsing de CSV MEI com separador ponto-e-vírgula e classifica receitas e despesas", () => {
    const csv = [
      "Data;Descricao;Valor",
      "2026-12-02;NFSE 046 - DESENVOLVIMENTO DASHBOARD B2B;6950.00",
      "2026-12-10;DAS MEI SIMPLES NACIONAL;-75.90",
    ].join("\n");

    const parsed = parseCsvStatement(csv);
    expect(parsed).toHaveLength(2);
    expect(parsed[0]).toMatchObject({
      description: "NFSE 046 - DESENVOLVIMENTO DASHBOARD B2B",
      amount: 6950,
      amountCents: 695000,
      type: "INCOME",
    });
    expect(parsed[1]).toMatchObject({
      description: "DAS MEI SIMPLES NACIONAL",
      amount: 75.9,
      amountCents: 7590,
      type: "EXPENSE",
    });
  });

  it("faz parsing de OFX, extrai FITID e identifica transferência de Pró-Labore como TRANSFER", () => {
    const ofx = `
      <OFX><BANKTRANLIST>
        <STMTTRN>
          <TRNTYPE>DEBIT
          <DTPOSTED>20261205120000
          <TRNAMT>-432.50
          <FITID>20261205001
          <MEMO>SUPERMERCADO MUFFATO MARINGA
        </STMTTRN>
        <STMTTRN>
          <TRNTYPE>CREDIT
          <DTPOSTED>20261210120000
          <TRNAMT>4500.00
          <FITID>20261210002
          <MEMO>TRANSFERENCIA PRO-LABORE CONTA PJ
        </STMTTRN>
      </BANKTRANLIST></OFX>
    `;

    const parsed = parseOfxStatement(ofx);
    expect(parsed).toHaveLength(2);
    expect(parsed[0].fitid).toBe("20261205001");
    expect(parsed[0].type).toBe("EXPENSE");
    expect(parsed[1].fitid).toBe("20261210002");
    expect(parsed[1].type).toBe("TRANSFER");
    expect(parsed[1].amountCents).toBe(450000);
  });
});
