
import React, { useEffect, useState } from "react";
import { collection, limit, onSnapshot, orderBy, query } from "firebase/firestore";
import { db } from "../firebase";

export default function EmailLog() {
  const [rows, setRows] = useState<any[]>([]);
  useEffect(() => {
    const unsub = onSnapshot(query(collection(db, "emails"), orderBy("sent_at", "desc"), limit(200)), (snap) => {
      const list: any[] = [];
      snap.forEach((d) => list.push({ id: d.id, ...(d.data() as any) }));
      setRows(list);
    });
    return () => unsub();
  }, []);

  return (
    <section className="space-y-4">
      <div className="bg-white rounded-2xl shadow-sm overflow-hidden">
        <div className="px-4 py-3 border-b flex items-center justify-between"><h3 className="font-semibold">Email Log</h3><span className="text-sm text-gray-600">Total: {rows.length}</span></div>
        <table className="min-w-full text-sm">
          <thead className="bg-gray-50 text-gray-600"><tr><th className="px-4 py-2 text-left">Sent at</th><th className="px-4 py-2 text-left">To</th><th className="px-4 py-2 text-left">Subject</th><th className="px-4 py-2 text-left">Mode</th></tr></thead>
          <tbody>
            {rows.map(r => (
              <tr key={r.id} className="border-t">
                <td className="px-4 py-2">{new Date(r.sent_at || Date.now()).toLocaleString()}</td>
                <td className="px-4 py-2">{r.name} <span className="text-xs text-gray-500">({r.to})</span></td>
                <td className="px-4 py-2">{r.subject}</td>
                <td className="px-4 py-2">{r.mode}</td>
              </tr>
            ))}
            {rows.length === 0 && (<tr><td colSpan={4} className="px-4 py-8 text-center text-gray-500">No emails yet.</td></tr>)}
          </tbody>
        </table>
      </div>
    </section>
  );
}
