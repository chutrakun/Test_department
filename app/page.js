"use client";

import { useEffect, useState } from "react";

export default function PharmacyHome() {
  const [me, setMe] = useState(null);
  const [err, setErr] = useState("");

  useEffect(() => {
    (async () => {
      try {
        console.log("[PharmacyHome] Fetching /api/me");
        const res = await fetch("/api/me", { credentials: "include" });
        if (!res.ok) {
          const j = await res.json().catch(() => ({}));
          console.error("[PharmacyHome] Error from /api/me:", j.error);
          setErr(j.error || "Failed to load user");
          return;
        }
        const j = await res.json();
        console.log("[PharmacyHome] /api/me response:", j);
        setMe(j);
      } catch (e) {
        console.error("[PharmacyHome] Fetch error:", e);
        setErr(String(e));
      }
    })();
  }, []);

  const onLogout = async () => {
    try {
      console.log("[PharmacyHome] Logging out");
      await fetch("/api/logout", { method: "POST", credentials: "include" });
      const adminBase = process.env.NEXT_PUBLIC_ADMIN_BASE_URL || "http://localhost:3000";
      location.href = adminBase + "/";
    } catch (e) {
      console.error("[PharmacyHome] Logout error:", e);
    }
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
            <div>
              <span className="font-medium">Name:</span>{" "}
              {`${me.data?.firstName || ""} ${me.data?.lastName || ""}`.trim() || "-"}
            </div>
            <div><span className="font-medium">Role:</span> {me.data?.role || "-"}</div>
            <div><span className="font-medium">Email:</span> {me.data?.email || "-"}</div>
            <div><span className="font-medium">Phone:</span> {me.data?.phone || "-"}</div>
            <div><span className="font-medium">Address:</span> {me.data?.address || "-"}</div>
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