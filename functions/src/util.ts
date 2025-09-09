
// hello, future maintainer — these are small helpers to keep the core functions clean.

export function sanitizeText(input: string): string {
  if (!input) return "";
  // remove CR/LF to avoid header injection and normalize whitespace
  return String(input).replace(/[\r\n]+/g, " ").trim();
}

// normalize emails for grouping/dedup: lowercase, collapse whitespace, optionally drop +alias for certain domains
export function canonicalizeEmail(email: string): string {
  const e = sanitizeText(email).toLowerCase();
  const m = e.match(/^([^@]+)@(.+)$/);
  if (!m) return e;
  let local = m[1];
  const domain = m[2];
  if (domain === "bits.edu") {
    // the campus mail system treats plus-alias the same mailbox; strip it for grouping
    local = local.replace(/\+.*/, "");
  }
  return `${local}@${domain}`;
}

// safe date parsing; return ISO string or empty
export function toISODate(s: string): string {
  const t = Date.parse(s);
  if (Number.isNaN(t)) return "";
  return new Date(t).toISOString();
}

// build a stable key for an import line to make it idempotent
export function importKey(copy_uid: string, issued_at: string): string {
  return `${copy_uid}::${issued_at || "na"}`;
}
