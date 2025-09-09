
import React, { useState } from "react";
import { ref, uploadBytesResumable } from "firebase/storage";
import { storage } from "../firebase";

export default function Upload() {
  const [file, setFile] = useState<File | null>(null);
  const [progress, setProgress] = useState(0);
  const [status, setStatus] = useState("");

  const onUpload = async () => {
    if (!file) return;
    const allowed = ['application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', 'application/vnd.ms-excel', 'application/octet-stream'];
    if (!allowed.includes(file.type)) {
      setStatus("Please upload an .xlsx file");
      return;
    }
    const name = `uploads/loans/${Date.now()}-${file.name.replace(/[^\w.\-]/g, "_")}`;
    const task = uploadBytesResumable(ref(storage, name), file);
    task.on('state_changed', (snap) => {
      setProgress(Math.round((snap.bytesTransferred / snap.totalBytes) * 100));
    }, (err) => {
      setStatus(err.message);
    }, () => {
      setStatus("Uploaded. Import will start automatically.");
    });
  };

  return (
    <section className="space-y-4">
      <div className="bg-white rounded-2xl shadow-sm p-6">
        <h2 className="text-lg font-semibold mb-2">Upload Excel (.xlsx)</h2>
        <p className="text-sm text-gray-600 mb-4">Expected headers: student_email, student_name, book_title, book_code, copy_uid, issued_at, due_at</p>
        <input type="file" accept=".xlsx" onChange={(e) => setFile(e.target.files?.[0] || null)} />
        <div className="flex items-center gap-3 mt-3">
          <button className="px-4 py-2 rounded-2xl bg-indigo-600 text-white font-medium" onClick={onUpload} disabled={!file}>Upload</button>
          {progress>0 && <span className="text-sm text-gray-600">{progress}%</span>}
          {status && <span className="text-sm">{status}</span>}
        </div>
      </div>
    </section>
  );
}
