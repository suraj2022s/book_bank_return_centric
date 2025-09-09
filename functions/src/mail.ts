
import * as admin from "firebase-admin";
import sgMail from "@sendgrid/mail";
import type { EmailJob } from "./types.js";
import { sanitizeText } from "./util.js";

function getApiKey(): string {
  // keep it simple: in Firebase v2, functions:secrets:set SENDGRID_API_KEY mounts as env var
  const key = process.env.SENDGRID_API_KEY || "";
  if (!key) throw new Error("SENDGRID_API_KEY not configured");
  return key;
}

export async function sendEmail(job: EmailJob) {
  if (!(sgMail as any)._apiKey) {
    sgMail.setApiKey(getApiKey());
  }
  const msg = {
    to: { email: sanitizeText(job.to), name: sanitizeText(job.name) },
    from: { email: "no-reply@yourlibrary.example", name: "Book Bank" },
    subject: sanitizeText(job.subject),
    text: sanitizeText(job.body),
  };
  const [res] = await sgMail.send(msg);
  const sentAt = new Date().toISOString();
  await admin.firestore().collection("emails").doc().set({
    ...job,
    sent_at: sentAt,
    provider: "sendgrid",
    status: res.statusCode,
  });
  return sentAt;
}
