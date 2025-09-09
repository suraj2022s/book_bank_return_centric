
import React, { useMemo, useState } from "react";
import type { EmailJob, Loan } from "../types";

export type ComposeMode = "per_copy" | "per_student";

function subjectIndividual(r: Loan) {
  return `Reminder: Return “${r.book_title}” (${r.copy_uid})`;
}
function bodyIndividual(r: Loan, meta: { libraryName: string; phone: string; hours: string }) {
  return [
    `Hi ${r.student_name},`,
    ``,
    `This is a friendly reminder to return this book to ${meta.libraryName}:`,
    `• Title: ${r.book_title}`,
    `• Copy ID: ${r.copy_uid}`,
    `• Due date: ${new Date(r.due_at).toDateString()}`,
    ``,
    `You can drop it off during ${meta.hours}.`,
    ``,
    `— ${meta.libraryName} (${meta.phone})`
  ].join("\n");
}
function subjectDigest() {
  return `Reminder: Books due from your account`;
}
function bodyDigest(items: Loan[], student: { name: string }, meta: { libraryName: string; phone: string; hours: string }) {
  const lines = items.map((r) => `• ${r.book_title} — ${r.copy_uid} — Due: ${new Date(r.due_at).toDateString()}`).join("\n");
  return [
    `Hi ${student.name},`,
    ``,
    `These items are currently issued to your account:`,
    lines,
    ``,
    `Please return them during ${meta.hours}.`,
    ``,
    `— ${meta.libraryName} (${meta.phone})`
  ].join("\n");
}

export default function EmailComposer(props: {
  mode: ComposeMode;
  recipients: { to: string; name: string; payload: Loan[] }[];
  meta: { libraryName: string; phone: string; hours: string };
  onCancel(): void;
  onSend(jobs: EmailJob[]): void;
}) {
  const { mode, recipients, meta } = props;
  const [idx, setIdx] = useState(0);

  const current = recipients[idx];
  const draft = useMemo(() => {
    if (!current) return { subject: "", body: "" };
    if (mode === "per_copy") {
      return {
        subject: subjectIndividual(current.payload[0]),
        body: bodyIndividual(current.payload[0], meta),
      };
    }
    return {
      subject: subjectDigest(),
      body: bodyDigest(current.payload, { name: current.name }, meta),
    };
  }, [idx, mode, recipients, meta, current]);

  const sendAll = () => {
    const idKey = crypto.randomUUID();
    const jobs: EmailJob[] = recipients.map((r) =>
      mode === "per_copy"
        ? { to: r.to, name: r.name, subject: subjectIndividual(r.payload[0]), body: bodyIndividual(r.payload[0], meta), mode, related_copy_uids: [r.payload[0].copy_uid], idempotencyKey: idKey }
        : { to: r.to, name: r.name, subject: subjectDigest(), body: bodyDigest(r.payload, { name: r.name }, meta), mode, related_copy_uids: r.payload.map(p => p.copy_uid), idempotencyKey: idKey }
    );
    props.onSend(jobs);
  };

  return (
    <div className="grid md:grid-cols-3 gap-0">
      <aside className="border-r max-h-[70vh] overflow-auto">
        <div className="px-4 py-2 text-xs text-gray-500">Recipients ({recipients.length})</div>
        <ul className="divide-y">
          {recipients.map((r, i) => (
            <li key={i} className={`px-4 py-3 cursor-pointer ${i===idx?'bg-indigo-50':'hover:bg-gray-50'}`} onClick={() => setIdx(i)}>
              <div className="text-sm font-medium">{r.name}</div>
              <div className="text-xs text-gray-500">{r.to}</div>
            </li>
          ))}
        </ul>
      </aside>
      <main className="md:col-span-2 p-4 space-y-3">
        <div>
          <label className="block text-xs text-gray-500 mb-1">Subject</label>
          <input className="w-full px-3 py-2 rounded-xl border" value={draft.subject} readOnly />
        </div>
        <div>
          <label className="block text-xs text-gray-500 mb-1">Body</label>
          <textarea rows={12} className="w-full px-3 py-2 rounded-xl border font-mono text-sm" value={draft.body} readOnly />
        </div>
        <div className="flex items-center justify-end gap-2">
          <button className="px-4 py-2 rounded-2xl bg-gray-100" onClick={props.onCancel}>Cancel</button>
          <button className="px-4 py-2 rounded-2xl bg-indigo-600 text-white" onClick={sendAll}>Send</button>
        </div>
      </main>
    </div>
  );
}
