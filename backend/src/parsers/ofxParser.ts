import { ParsedBankTx } from "./csvParser.js";

function parseOfxDate(raw: string): Date {
  const digits = raw.replace(/\D/g, "").slice(0, 8);
  if (digits.length === 8) {
    const y = digits.slice(0, 4);
    const m = digits.slice(4, 6);
    const d = digits.slice(6, 8);
    return new Date(`${y}-${m}-${d}T12:00:00Z`);
  }
  return new Date();
}

export function parseOfxStatement(content: string): ParsedBankTx[] {
  const blocks = content.split(/<STMTTRN>/i).slice(1);
  const transactions: ParsedBankTx[] = [];

  for (const block of blocks) {
    const endIdx = block.search(/<\/STMTTRN>/i);
    const chunk = endIdx >= 0 ? block.slice(0, endIdx) : block;

    const dateMatch = chunk.match(/<DTPOSTED>([^<\r\n]+)/i);
    const amtMatch = chunk.match(/<TRNAMT>([^<\r\n]+)/i);
    const memoMatch = chunk.match(/<MEMO>([^<\r\n]+)/i) || chunk.match(/<NAME>([^<\r\n]+)/i);

    if (!amtMatch) continue;

    const rawVal = Number(amtMatch[1].trim().replace(",", "."));
    if (!rawVal || Number.isNaN(rawVal)) continue;

    transactions.push({
      date: dateMatch ? parseOfxDate(dateMatch[1].trim()) : new Date(),
      description: memoMatch ? memoMatch[1].trim() : "Transação OFX",
      amount: Math.abs(rawVal),
      type: rawVal >= 0 ? "INCOME" : "EXPENSE",
    });
  }

  return transactions;
}
