export interface ParsedBankTx {
  date: Date;
  description: string;
  amount: number;
  amountCents: number;
  type: "INCOME" | "EXPENSE" | "TRANSFER";
  fitid?: string;
}

const TRANSFER_REGEX = /(pro-?labore|transf(?:er[eê]ncia)?\s+(?:entre\s+contas|conta\s+(?:pj|pf))|ted\s+mesma\s+titularidade)/i;

export function classifyTxType(rawAmount: number, description: string): "INCOME" | "EXPENSE" | "TRANSFER" {
  if (TRANSFER_REGEX.test(description)) {
    return "TRANSFER";
  }
  return rawAmount >= 0 ? "INCOME" : "EXPENSE";
}

function parseDate(raw: string): Date {
  const clean = raw.trim();
  if (/^\d{4}-\d{2}-\d{2}/.test(clean)) {
    return new Date(`${clean.slice(0, 10)}T12:00:00Z`);
  }
  const br = clean.match(/^(\d{2})\/(\d{2})\/(\d{4})/);
  if (br) {
    return new Date(`${br[3]}-${br[2]}-${br[1]}T12:00:00Z`);
  }
  return new Date();
}

export function parseAmountToCents(raw: string): number {
  let clean = raw.trim().replace(/[R$\s]/g, "");
  if (!clean) return 0;

  if (clean.includes(",") && clean.includes(".")) {
    const lastComma = clean.lastIndexOf(",");
    const lastDot = clean.lastIndexOf(".");
    if (lastComma > lastDot) {
      clean = clean.replace(/\./g, "").replace(",", ".");
    } else {
      clean = clean.replace(/,/g, "");
    }
  } else if (clean.includes(",")) {
    clean = clean.replace(",", ".");
  }

  const parsed = Number(clean);
  if (Number.isNaN(parsed)) return 0;
  return Math.round(parsed * 100);
}

export function parseCsvStatement(content: string): ParsedBankTx[] {
  const lines = content
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);

  if (lines.length < 2) return [];

  const delimiter = lines[0].includes(";") ? ";" : ",";
  const headers = lines[0].toLowerCase().split(delimiter).map((h) => h.trim());

  const dateIdx = headers.findIndex((h) => h.includes("data") || h.includes("date"));
  const descIdx = headers.findIndex((h) => h.includes("desc") || h.includes("hist") || h.includes("memo"));
  const valIdx = headers.findIndex((h) => h.includes("valor") || h.includes("amount") || h.includes("val"));
  const idIdx = headers.findIndex((h) => h.includes("id") || h.includes("fitid") || h.includes("nsu"));

  const dI = dateIdx >= 0 ? dateIdx : 0;
  const mI = descIdx >= 0 ? descIdx : 1;
  const vI = valIdx >= 0 ? valIdx : 2;

  const result: ParsedBankTx[] = [];

  for (let i = 1; i < lines.length; i++) {
    const cols = lines[i].split(delimiter).map((c) => c.replace(/^"|"$/g, "").trim());
    if (cols.length <= Math.max(dI, mI, vI)) continue;

    const signedCents = parseAmountToCents(cols[vI]);
    if (signedCents === 0) continue;

    const description = cols[mI] || "Lançamento Importado";
    const absCents = Math.abs(signedCents);
    const fitid = idIdx >= 0 && cols[idIdx] ? cols[idIdx] : undefined;

    result.push({
      date: parseDate(cols[dI]),
      description,
      amountCents: absCents,
      amount: Number((absCents / 100).toFixed(2)),
      type: classifyTxType(signedCents, description),
      ...(fitid ? { fitid } : {}),
    });
  }

  return result;
}
