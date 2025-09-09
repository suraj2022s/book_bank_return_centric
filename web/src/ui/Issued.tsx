
import React, { useEffect, useMemo, useState } from "react";
import { collection, onSnapshot, orderBy, query, where } from "firebase/firestore";
import { db } from "../firebase";
import type { Loan } from "../types";

function groupByStudent(rows: Loan[]) {
  const map = new Map<string, Loan[]>();
  for (const r of rows) {
    const k = r.student_email.toLowerCase();
    map.set(k, [...(map.get(k) || []), r]);
  }
  return map;
}

export default function Issued(props: {
  onReturnAll(email: string): void;
  onJumpToReturn(title: string): void;
  pageSize?: number;
}) {
  const pageSize = props.pageSize ?? 10;
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [rows, setRows] = useState<Loan[]>([]);

  useEffect(() => {
    const unsub = onSnapshot(query(collection(db, "loans"), where("status", "==", "issued"), orderBy("student_email")), (snap) => {
      const list: Loan[] = [];
      snap.forEach((d) => list.push({ id: d.id, ...(d.data() as any) }));
      setRows(list);
    });
    return () => unsub();
  }, []);

  const filtered = useMemo(() => {
    const q = search.toLowerCase().trim();
    return rows.filter(r => !q || r.student_email.toLowerCase().includes(q) || (r.student_name||'').toLowerCase().includes(q));
  }, [rows, search]);

  const grouped = useMemo(() => groupByStudent(filtered), [filtered]);
  const entries = useMemo(() => Array.from(grouped.entries()), [grouped]);
  const pages = Math.max(1, Math.ceil(entries.length / pageSize));
  const slice = useMemo(() => entries.slice((page-1)*pageSize, (page-1)*pageSize + pageSize), [entries, page, pageSize]);

  useEffect(() => setPage(1), [search]);

  return (
    <section className="space-y-4">
      <input className="w-full md:w-96 px-4 py-2 rounded-2xl border focus:outline-none focus:ring-2 focus:ring-indigo-500"
             placeholder="Search by email or name…" value={search} onChange={(e)=>setSearch(e.target.value)} />
      <div className="grid gap-4 md:grid-cols-2">
        {slice.map(([email, items]) => (
          <div key={email} className="bg-white rounded-2xl shadow-sm p-5">
            <div className="flex items-start justify-between mb-3">
              <div>
                <h3 className="font-semibold text-gray-900">{items[0]?.student_name || email}</h3>
                <p className="text-sm text-gray-600">{email}</p>
              </div>
              <div className="flex items-center gap-2">
                <button className="px-3 py-1.5 rounded-xl text-sm bg-indigo-50 text-indigo-700"
                        onClick={() => props.onJumpToReturn(items[0].book_title)}>Return & Mail</button>
              </div>
            </div>
            <ul className="divide-y">
              {items.map((r) => (
                <li key={r.id} className="py-3 flex items-center justify-between">
                  <div>
                    <p className="text-sm font-medium">{r.book_title} <span className="text-gray-400">({r.book_code})</span></p>
                    <p className="text-xs text-gray-500">Copy: {r.copy_uid} • Due {new Date(r.due_at).toDateString()}</p>
                  </div>
                  <div className="flex items-center gap-2">
                    <button className="px-3 py-1.5 rounded-xl text-sm bg-indigo-50 text-indigo-700"
                            onClick={() => props.onJumpToReturn(r.book_title)}>Return & Mail</button>
                  </div>
                </li>
              ))}
            </ul>
          </div>
        ))}
        {entries.length === 0 && (<div className="text-sm text-gray-600">No matching students.</div>)}
      </div>
      <div className="flex items-center justify-end gap-3 py-3 text-sm text-gray-700">
        <button className={`px-3 py-1.5 rounded-xl ${page<=1?'bg-gray-200 text-gray-500 cursor-not-allowed':'bg-white border hover:bg-gray-50'}`}
                disabled={page<=1} onClick={()=>setPage(p=>Math.max(1,p-1))}>Prev</button>
        <span>Page <b>{page}</b> of <b>{pages}</b></span>
        <button className={`px-3 py-1.5 rounded-xl ${page>=pages?'bg-gray-200 text-gray-500 cursor-not-allowed':'bg-white border hover:bg-gray-50'}`}
                disabled={page>=pages} onClick={()=>setPage(p=>Math.min(pages,p+1))}>Next</button>
      </div>
    </section>
  );
}
