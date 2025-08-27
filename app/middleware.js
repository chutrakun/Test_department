import { NextResponse } from "next/server";
import { Pool } from "pg";

const pool = new Pool({ connectionString: process.env.DATABASE_URL });

export async function middleware(req) {
  const url = req.nextUrl.clone();

  // ปกป้องเฉพาะหน้า root "/" (หน้าเดียว)
  if (url.pathname !== "/") return NextResponse.next();

  const sessionId = req.cookies.get("dept_session")?.value;
  if (!sessionId) {
    // ยังไม่มี session ให้ไปเริ่ม SSO ใหม่ (หรือหน้า login ของแผนก ถ้ามี)
    url.pathname = "/sso/start";
    url.searchParams.set("err", "no_session");
    return NextResponse.redirect(url);
  }

  const { rows } = await pool.query(
    `SELECT expires_at FROM dept_sessions WHERE session_id = $1`,
    [sessionId]
  );
  const s = rows[0];
  if (!s || new Date(s.expires_at) < new Date()) {
    url.pathname = "/sso/start";
    url.searchParams.set("err", "session_expired");
    return NextResponse.redirect(url);
  }

  return NextResponse.next();
}

export const config = {
  // อนุญาตทุกเส้นทาง ยกเว้น _next และ API ที่จำเป็น
  matcher: ["/((?!_next|api/sso/consume|api/logout|api/me|sso/start|favicon.ico).*)"],
};
