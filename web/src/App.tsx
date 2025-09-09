
import React, { useEffect, useState } from "react";
import { Routes, Route, useNavigate, useLocation } from "react-router-dom";
import { auth, callEmailJobs, callMarkReturned, signIn } from "./firebase";
import Issued from "./ui/Issued";
import ReturnMail from "./ui/ReturnMail";
import EmailLog from "./ui/EmailLog";
import Upload from "./ui/Upload";

export default function App() {
  const nav = useNavigate();
  const loc = useLocation();
  const [user, setUser] = useState(() => auth.currentUser);

  useEffect(() => auth.onAuthStateChanged(u => setUser(u)), []);

  const ensureSignedIn = async () => {
    if (!auth.currentUser) await signIn();
  };

  const markReturned = async (uids: string[]) => {
    await ensureSignedIn();
    await callMarkReturned({ copyUids: uids, idempotencyKey: crypto.randomUUID() });
  };

  const sendEmails = async (jobs: any[]) => {
    await ensureSignedIn();
    await callEmailJobs({ jobs, idempotencyKey: crypto.randomUUID() });
  };

  return (
    <div className="min-h-screen">
      <header className="sticky top-0 z-10 bg-white/80 backdrop-blur border-b">
        <div className="mx-auto max-w-7xl px-4 py-4 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="h-10 w-10 rounded-2xl bg-indigo-600" />
            <div>
              <h1 className="text-xl font-semibold">Return-Centric Book Bank</h1>
              <p className="text-xs text-gray-500">Excel → Issued Ledger • Return & Mail • Email Log</p>
            </div>
          </div>
          <nav className="flex items-center gap-2">
            <button onClick={() => nav('/')}
              className={`px-4 py-2 rounded-2xl text-sm ${loc.pathname==='/'?'bg-indigo-600 text-white':'bg-white text-gray-700 hover:bg-gray-100'}`}>Issued</button>
            <button onClick={() => nav('/return')}
              className={`px-4 py-2 rounded-2xl text-sm ${loc.pathname==='/return'?'bg-indigo-600 text-white':'bg-white text-gray-700 hover:bg-gray-100'}`}>Return & Mail</button>
            <button onClick={() => nav('/emails')}
              className={`px-4 py-2 rounded-2xl text-sm ${loc.pathname==='/emails'?'bg-indigo-600 text-white':'bg-white text-gray-700 hover:bg-gray-100'}`}>Email Log</button>
            <button onClick={() => nav('/upload')}
              className={`px-4 py-2 rounded-2xl text-sm ${loc.pathname==='/upload'?'bg-indigo-600 text-white':'bg-white text-gray-700 hover:bg-gray-100'}`}>Upload Excel</button>
          </nav>
          <div className="text-sm">
            {user ? user.email : <button className="px-3 py-1.5 rounded-xl bg-indigo-50 text-indigo-700" onClick={signIn}>Sign in</button>}
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-7xl px-4 py-6">
        <Routes>
          <Route path="/" element={<Issued
            onReturnAll={async (email) => {}}
            onJumpToReturn={(title) => nav('/return', { state: { filterTitle: title } })}
          />} />
          <Route path="/return" element={<ReturnMail
            initialTitleFilter={(history.state && (history.state as any).usr && (history.state as any).usr.filterTitle) || ""}
            onMarkReturned={markReturned}
            onSend={sendEmails}
          />} />
          <Route path="/emails" element={<EmailLog />} />
          <Route path="/upload" element={<Upload />} />
        </Routes>
      </main>
    </div>
  );
}
