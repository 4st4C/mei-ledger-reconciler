export interface ParsedBankTx {
  date: Date;
  description: string;
  amount: number;
  type: "INCOME" | "EXPENSE";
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

function parseAmount(raw: string): number {
  let clean = raw.trim().replace(/[R$\s]/g, "");
  if (clean.includes(",") && clean.includes(".")) {
    clean = clean.replace(/\./g, "").replace(",", ".");
  } else if (clean.includes(",")) {
    clean = clean.replace(",", ".");
  }
  return Number(clean) || 0;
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

  const dI = dateIdx >= 0 ? dateIdx : 0;
  const mI = descIdx >= 0 ? descIdx : 1;
  const vI = valIdx >= 0 ? valIdx : 2;

  const result: ParsedBankTx[] = [];

  for (let i = 1; i < lines.length; i++) {
    const cols = lines[i].split(delimiter).map((c) => c.replace(/^"|"$/g, "").trim());
    if (cols.length <= Math.max(dI, mI, vI)) continue;

    const rawVal = parseAmount(cols[vI]);
    if (rawVal === 0) continue;

    result.push({
      date: parseDate(cols[dI]),
      description: cols[mI] || "Lançamento Importado",
      amount: Math.abs(rawVal),
      type: rawVal >= 0 ? "INCOME" : "EXPENSE",
    });
  }

  return result;
}
