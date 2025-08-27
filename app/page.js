"use client";

import { useEffect, useState } from "react";

export default function PharmacyHome() {
  const [me, setMe] = useState(null);
  const [err, setErr] = useState("");

  useEffect(() => {
    (async () => {
      try {
        const res = await fetch("/api/me");
        if (!res.ok) {
          const j = await res.json().catch(() => ({}));
          setErr(j.error || "Failed to load user");
          return;
        }
        const j = await res.json();
        setMe(j);
      } catch (e) {
        setErr(String(e));
      }
    })();
  }, []);

  const onLogout = async () => {
    await fetch("/api/logout", { method: "POST" });
    // ✅ หลัง logout ให้ไปหน้า admin
    const adminBase = process.env.NEXT_PUBLIC_ADMIN_BASE_URL || "http://localhost:3000";
    location.href = adminBase + "/";
  };

  return (
    <main className="min-h-screen p-6 flex items-center justify-center bg-gray-50">
      <div className="w-full max-w-xl rounded-2xl shadow p-6 bg-white">
        <h1 className="text-2xl font-semibold mb-4">Pharmacy Dashboard</h1>

        {err && (
          <div className="p-3 rounded bg-red-50 text-red-700 mb-4 border border-red-200">
            {err}
          </div>
        )}

        {!me ? (
          <p>กำลังโหลดข้อมูลผู้ใช้…</p>
        ) : (
          <div className="space-y-2 text-gray-700">
            <div><span className="font-medium">User ID:</span> {me.userId}</div>
            <div><span className="font-medium">Department:</span> {me.dept}</div>
            <div><span className="font-medium">Name (from admin):</span> {me.data?.name || "-"}</div>
            <div><span className="font-medium">Roles:</span> {(me.data?.roles || []).join(", ") || "-"}</div>
            <div className="text-sm text-gray-500">
              Session expires at: {new Date(me.expiresAt).toLocaleString()}
            </div>

            <button
              onClick={onLogout}
              className="mt-4 inline-flex items-center px-4 py-2 rounded bg-gray-900 text-white hover:bg-black"
            >
              ออกจากระบบ
            </button>
          </div>
        )}
      </div>
    </main>
  );
}
