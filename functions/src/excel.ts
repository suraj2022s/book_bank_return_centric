
import * as xlsx from "xlsx";
import type { Loan } from "./types.js";
import { canonicalizeEmail, sanitizeText, toISODate } from "./util.js";

export function parseLoans(buffer: Buffer): Loan[] {
  const wb = xlsx.read(buffer, { type: "buffer" });
  const ws = wb.Sheets[wb.SheetNames[0]];
  const rows = xlsx.utils.sheet_to_json<Record<string, string>>(ws, { defval: "" });

  const loans: Loan[] = rows.map((r) => ({
    student_email: sanitizeText(String((r as any).student_email || (r as any).email || "")),
    student_name: sanitizeText(String((r as any).student_name || (r as any).name || "")),
    book_title: sanitizeText(String((r as any).book_title || "")),
    book_code: sanitizeText(String((r as any).book_code || "")),
    copy_uid: sanitizeText(String((r as any).copy_uid || "")),
    issued_at: sanitizeText(String((r as any).issued_at || "")),
    due_at: sanitizeText(String((r as any).due_at || "")),
    status: "issued",
    student_key: canonicalizeEmail(String((r as any).student_email || (r as any).email || "")),
  })).filter((x) =>
    x.student_email && x.student_name && x.book_title && x.book_code && x.copy_uid && x.due_at
  );

  // normalize dates to ISO if parseable
  for (const l of loans) {
    const isoIssued = toISODate(l.issued_at);
    const isoDue = toISODate(l.due_at);
    if (isoIssued) l.issued_at = isoIssued;
    if (isoDue) l.due_at = isoDue;
  }

  return loans;
}
