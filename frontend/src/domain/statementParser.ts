import { TxType } from "./types";

export interface ParsedStatementTx {
  date: string;
  description: string;
  amount: number;
  amountCents: number;
  type: TxType;
  fitid?: string;
}

const TRANSFER_REGEX =
  /(pro-?labore|transf(?:er[eê]ncia)?\s+(?:entre\s+contas|conta\s+(?:pj|pf))|ted\s+mesma\s+titularidade)/i;

export function classifyTxType(signedCents: number, description: string): TxType {
  if (TRANSFER_REGEX.test(description)) return "TRANSFER";
  return signedCents >= 0 ? "INCOME" : "EXPENSE";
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

function parseDateIso(raw: string): string {
  const clean = raw.trim();
  if (/^\d{4}-\d{2}-\d{2}/.test(clean)) {
    return `${clean.slice(0, 10)}T12:00:00.000Z`;
  }
  const br = clean.match(/^(\d{2})\/(\d{2})\/(\d{4})/);
  if (br) {
    return `${br[3]}-${br[2]}-${br[1]}T12:00:00.000Z`;
  }
  return new Date().toISOString();
}

function parseOfxDateIso(raw: string): string {
  const digits = raw.replace(/\D/g, "").slice(0, 8);
  if (digits.length === 8) {
    return `${digits.slice(0, 4)}-${digits.slice(4, 6)}-${digits.slice(6, 8)}T12:00:00.000Z`;
  }
  return new Date().toISOString();
}

export function parseCsvContent(content: string): ParsedStatementTx[] {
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

  const result: ParsedStatementTx[] = [];
  for (let i = 1; i < lines.length; i++) {
    const cols = lines[i].split(delimiter).map((c) => c.replace(/^"|"$/g, "").trim());
    if (cols.length <= Math.max(dI, mI, vI)) continue;

    const signedCents = parseAmountToCents(cols[vI]);
    if (signedCents === 0) continue;

    const description = cols[mI] || "Lançamento Importado";
    const absCents = Math.abs(signedCents);
    const fitid = idIdx >= 0 && cols[idIdx] ? cols[idIdx] : undefined;

    result.push({
      date: parseDateIso(cols[dI]),
      description,
      amountCents: absCents,
      amount: Number((absCents / 100).toFixed(2)),
      type: classifyTxType(signedCents, description),
      ...(fitid ? { fitid } : {}),
    });
  }
  return result;
}

export function parseOfxContent(content: string): ParsedStatementTx[] {
  const blocks = content.split(/<STMTTRN>/i).slice(1);
  const result: ParsedStatementTx[] = [];

  for (const block of blocks) {
    const endIdx = block.search(/<\/STMTTRN>/i);
    const chunk = endIdx >= 0 ? block.slice(0, endIdx) : block;

    const dateMatch = chunk.match(/<DTPOSTED>([^<\r\n]+)/i);
    const amtMatch = chunk.match(/<TRNAMT>([^<\r\n]+)/i);
    const fitidMatch = chunk.match(/<FITID>([^<\r\n]+)/i);
    const memoMatch = chunk.match(/<MEMO>([^<\r\n]+)/i) || chunk.match(/<NAME>([^<\r\n]+)/i);

    if (!amtMatch) continue;
    const signedCents = parseAmountToCents(amtMatch[1]);
    if (signedCents === 0) continue;

    const description = memoMatch ? memoMatch[1].trim() : "Transação OFX";
    const absCents = Math.abs(signedCents);
    const fitid = fitidMatch ? fitidMatch[1].trim() : undefined;

    result.push({
      date: dateMatch ? parseOfxDateIso(dateMatch[1].trim()) : new Date().toISOString(),
      description,
      amountCents: absCents,
      amount: Number((absCents / 100).toFixed(2)),
      type: classifyTxType(signedCents, description),
      ...(fitid ? { fitid } : {}),
    });
  }
  return result;
}

export function buildDeterministicFingerprint(accountId: string, tx: ParsedStatementTx): string {
  if (tx.fitid) {
    return `${accountId}|FITID|${tx.fitid.trim()}`;
  }
  const day = tx.date.slice(0, 10);
  const normDesc = tx.description
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/\s+/g, " ")
    .trim();
  return `${accountId}|${day}|${tx.amountCents}|${tx.type}|${normDesc}`;
}
