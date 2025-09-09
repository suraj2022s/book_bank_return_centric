
import * as admin from "firebase-admin";
import * as functions from "firebase-functions";
import { onCall, HttpsError } from "firebase-functions/v2/https";
import { onObjectFinalized } from "firebase-functions/v2/storage";
import { Loan, EmailJob } from "./types.js";
import { parseLoans } from "./excel.js";
import { sendEmail } from "./mail.js";
import { importKey } from "./util.js";

admin.initializeApp();
const db = admin.firestore();

function requireRole(ctx: functions.https.CallableRequest["auth"], roles: string[]) {
  if (!ctx || !ctx.token || !Array.isArray((ctx as any).token.roles)) {
    throw new HttpsError("permission-denied", "You must sign in.");
  }
  const ok = roles.some((r) => (ctx as any).token.roles.includes(r));
  if (!ok) {
    throw new HttpsError("permission-denied", "Insufficient role.");
  }
}

export const markReturned = onCall<{ copyUids: string[]; idempotencyKey?: string }>(async (req) => {
  requireRole(req.auth, ["admin", "clerk"]);
  const { copyUids } = (req.data || {}) as { copyUids?: string[] };
  if (!Array.isArray(copyUids) || copyUids.length === 0) {
    throw new HttpsError("invalid-argument", "copyUids required");
  }

  let updated = 0;
  for (let i = 0; i < copyUids.length; i += 10) {
    const chunk = copyUids.slice(i, i + 10);
    const snap = await db.collection("loans")
      .where("status", "==", "issued")
      .where("copy_uid", "in", chunk)
      .get();

    const batch = db.batch();
    for (const doc of snap.docs) {
      batch.update(doc.ref, { status: "returned", returned_at: new Date().toISOString() });
      db.collection("events").doc().set({
        type: "return",
        copy_uid: doc.get("copy_uid"),
        at: admin.firestore.FieldValue.serverTimestamp(),
        by: req.auth!.uid,
      }, { merge: true });
      updated++;
    }
    await batch.commit();
  }
  return { updated };
});

export const emailJobs = onCall<{ jobs: EmailJob[]; idempotencyKey?: string }>(async (req) => {
  requireRole(req.auth, ["admin", "clerk"]);
  const { jobs, idempotencyKey } = (req.data || {}) as { jobs?: EmailJob[], idempotencyKey?: string };
  if (!Array.isArray(jobs) || !jobs.length) {
    throw new HttpsError("invalid-argument", "jobs required");
  }
  if (jobs.length > 200) {
    throw new HttpsError("resource-exhausted", "Max 200 emails per call");
  }

  if (idempotencyKey) {
    const idoc = db.collection("email_jobs").doc(idempotencyKey);
    const exists = await idoc.get();
    if (exists.exists) {
      return { sent: exists.get("count") || 0, idempotency: "replayed" };
    }
    await idoc.set({ created_at: admin.firestore.FieldValue.serverTimestamp(), count: jobs.length, by: req.auth!.uid });
  }

  const createdBy = req.auth!.uid;
  let sent = 0;
  for (const j of jobs) {
    await sendEmail({ ...j, created_by: createdBy });
    sent++;
  }
  return { sent };
});

export const importLoansFromExcel = onObjectFinalized(
  {
    region: "asia-south1",
    memory: "512MiB",
    timeoutSeconds: 180
  },
  async (event) => {
    const file = event.data;
    if (!file.name || !file.name.startsWith("uploads/loans/")) return;

    const [buf] = await admin.storage().bucket(file.bucket).file(file.name).download();
    const loans = parseLoans(buf);

    const batch = db.batch();
    const report = { total: loans.length, inserted: 0, skipped: 0, conflicts: 0 };
    for (const l of loans) {
      const existing = await db.collection("loans").where("status", "==", "issued").where("copy_uid", "==", l.copy_uid).limit(1).get();
      if (!existing.empty) {
        report.conflicts++;
        continue;
      }
      const key = importKey(l.copy_uid, l.issued_at);
      const ref = db.collection("loans").doc(key);
      const snap = await ref.get();
      if (snap.exists) {
        report.skipped++;
        continue;
      }
      batch.set(ref, l);
      report.inserted++;
    }
    await batch.commit();

    await db.collection("imports").doc(file.name.replace(/[\/.]/g, "_")).set({
      at: admin.firestore.FieldValue.serverTimestamp(),
      path: file.name,
      ...report,
    }, { merge: true });
  }
);
