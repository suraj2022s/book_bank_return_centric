
import React, { useEffect, useMemo, useState } from "react";
import { collection, onSnapshot, orderBy, query, where } from "firebase/firestore";
import { db } from "../firebase";
import type { Loan, EmailJob } from "../types";
import EmailComposer from "./EmailComposer";

function isOverdueISO(iso: string): boolean {
  try {
    const now = new Date();
    const due = new Date(iso);
    // compare by date only
    const n = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
    const d = new Date(due.getFullYear(), due.getMonth(), due.getDate()).getTime();
    return d < n;
  } catch { return false; }
}

export default function ReturnMail(props: {
  onMarkReturned(copyUids: string[]): Promise<void>;
  onSend(jobs: EmailJob[]): Promise<void>;
  initialTitleFilter?: string;
}) {
  const [search, setSearch] = useState(props.initialTitleFilter ?? "");
  const [overdueOnly, setOverdueOnly] = useState(false);
  const [rows, setRows] = useState<Loan[]>([]);
  const [picked, setPicked] = useState<Set<string>>(new Set());
  const [compose, setCompose] = useState<null | { mode: "per_copy" | "per_student"; recipients: { to: string; name: string; payload: Loan[] }[] }>(null);

  useEffect(() => {
    const unsub = onSnapshot(query(collection(db, "loans"), where("status", "==", "issued"), orderBy("book_title")), (snap) => {
      const list: Loan[] = [];
      snap.forEach((d) => list.push({ id: d.id, ...(d.data() as any) }));
      setRows(list);
    });
    return () => unsub();
  }, []);

  const filtered = useMemo(() => {
    const q = search.toLowerCase().trim();
    let list = rows.filter(l => !q || l.book_title.toLowerCase().includes(q) || l.book_code.toLowerCase().includes(q));
    if (overdueOnly) list = list.filter(l => isOverdueISO(l.due_at));
    return list;
  }, [rows, search, overdueOnly]);

  const pageSize = 10;
  const [page, setPage] = useState(1);
  const pages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const slice = useMemo(() => filtered.slice((page-1)*pageSize, (page-1)*pageSize + pageSize), [filtered, page]);
  useEffect(() => setPage(1), [search, overdueOnly]);

  const togglePick = (id: string) => {
    const next = new Set(picked);
    next.has(id) ? next.delete(id) : next.add(id);
    setPicked(next);
  };

  const emailPerCopy = () => {
    const rows = filtered.filter(l => picked.has(l.id));
    if (!rows.length) return;
    const recipients = rows.map(r => ({ to: r.student_email, name: r.student_name, payload: [r] }));
    setCompose({ mode: "per_copy", recipients });
  };
  const emailPerStudent = () => {
    const rows = filtered.filter(l => picked.has(l.id));
    if (!rows.length) return;
    const map = new Map<string, Loan[]>();
    for (const r of rows) map.set(r.student_email, [...(map.get(r.student_email)||[]), r]);
    const recipients = Array.from(map.entries()).map(([email, items]) => ({ to: email, name: items[0].student_name, payload: items }));
    setCompose({ mode: "per_student", recipients });
  };

  return (
    <>
      <section className="space-y-4">
        <div className="grid gap-3 md:grid-cols-3">
          <input className="w-full px-4 py-2 rounded-2xl border focus:outline-none focus:ring-2 focus:ring-indigo-500"
                 placeholder="Filter by title or code…" value={search} onChange={(e)=>setSearch(e.target.value)} />
          <div />
          <label className="inline-flex items-center gap-2 text-sm">
            <input type="checkbox" className="h-4 w-4" checked={overdueOnly} onChange={(e) => setOverdueOnly(e.target.checked)} />
            Only overdue
          </label>
        </div>

        <div className="flex items-center gap-2">
          <button className={`px-4 py-2 rounded-2xl font-medium ${picked.size ? 'bg-indigo-600 text-white' : 'bg-gray-200 text-gray-600 cursor-not-allowed'}`}
                  disabled={!picked.size} onClick={emailPerCopy}>Bulk Email — Per-copy</button>
          <button className={`px-4 py-2 rounded-2xl font-medium ${picked.size ? 'bg-indigo-600 text-white' : 'bg-gray-200 text-gray-600 cursor-not-allowed'}`}
                  disabled={!picked.size} onClick={emailPerStudent}>Bulk Email — Per-student digest</button>
          {!!picked.size && <span className="text-sm text-gray-600">Selected: {picked.size}</span>}
        </div>

        <div className="overflow-hidden rounded-2xl border bg-white">
          <table className="min-w-full text-sm">
            <thead className="bg-gray-50 text-gray-600">
              <tr>
                <th className="px-4 py-3 text-left">Pick</th>
                <th className="px-4 py-3 text-left">Copy UID</th>
                <th className="px-4 py-3 text-left">Book Title</th>
                <th className="px-4 py-3 text-left">Issued To</th>
                <th className="px-4 py-3 text-left">Due</th>
                <th className="px-4 py-3 text-left">Actions</th>
              </tr>
            </thead>
            <tbody>
              {slice.map(r => (
                <tr key={r.id} className="border-t">
                  <td className="px-4 py-3"><input type="checkbox" checked={picked.has(r.id)} onChange={() => togglePick(r.id)} /></td>
                  <td className="px-4 py-3 font-mono">{r.copy_uid}</td>
                  <td className="px-4 py-3">{r.book_title} <span className="text-gray-400">({r.book_code})</span></td>
                  <td className="px-4 py-3"><div className="font-medium">{r.student_name}</div><div className="text-xs text-gray-500">{r.student_email}</div></td>
                  <td className="px-4 py-3">{new Date(r.due_at).toDateString()}</td>
                  <td className="px-4 py-3"><button className="px-3 py-1.5 rounded-xl text-sm bg-emerald-600 text-white" onClick={() => props.onMarkReturned([r.copy_uid])}>Mark Returned</button></td>
                </tr>
              ))}
              {slice.length === 0 && (<tr><td colSpan={6} className="px-4 py-8 text-center text-gray-500">No matching loans.</td></tr>)}
            </tbody>
          </table>
        </div>

        <div className="flex items-center justify-end gap-3 py-3 text-sm text-gray-700">
          <button className={`px-3 py-1.5 rounded-xl ${page<=1?'bg-gray-200 text-gray-500 cursor-not-allowed':'bg-white border hover:bg-gray-50'}`}
                  disabled={page<=1} onClick={()=>setPage(p=>Math.max(1,p-1))}>Prev</button>
          <span>Page <b>{page}</b> of <b>{pages}</b></span>
          <button className={`px-3 py-1.5 rounded-xl ${page>=pages?'bg-gray-200 text-gray-500 cursor-not-allowed':'bg-white border hover:bg-gray-50'}`}
                  disabled={page>=pages} onClick={()=>setPage(p=>Math.min(pages,p+1))}>Next</button>
        </div>
      </section>

      {compose && (
        <div className="fixed inset-0 z-20 flex items-end md:items-center md:justify-center">
          <div className="absolute inset-0 bg-black/40" onClick={() => setCompose(null)}></div>
          <div className="relative bg-white w-full md:w-[860px] max-h-[90vh] rounded-t-2xl md:rounded-2xl shadow-xl overflow-hidden">
            <div className="px-5 py-3 border-b flex items-center justify-between">
              <h3 className="font-semibold">Compose Email {compose.mode === "per_copy" ? "(Per-copy)" : "(Per-student digest)"}</h3>
              <button className="text-gray-500" onClick={() => setCompose(null)}>✕</button>
            </div>
            <div className="p-4">
              <EmailComposer
                mode={compose.mode}
                recipients={compose.recipients}
                meta={{ libraryName: "BITS Goa Library", phone: "+91 832 555 0123", hours: "Mon–Fri, 10:00–17:00" }}
                onCancel={() => setCompose(null)}
                onSend={async (jobs) => { await props.onSend(jobs); setCompose(null); setPicked(new Set()); }}
              />
            </div>
          </div>
        </div>
      )}
    </>
  );
}
