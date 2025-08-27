// app/api/sso/consume/route.js  (เวอร์ชันรองรับ GET + POST)
import { NextResponse } from "next/server";
import jwt from "jsonwebtoken";
import { Pool } from "pg";
import { randomUUID } from "crypto";
import { cookies } from "next/headers";

const pool = new Pool({ connectionString: process.env.DATABASE_URL });
const SSO_JWT_SECRET = process.env.SSO_JWT_SECRET;
const SESSION_TTL_MIN = Number(process.env.DEPT_SESSION_TTL_MIN || 480);
const DEPT_CODE = process.env.DEPT_CODE || "PHARM";
const SCHEMA = process.env.DB_SCHEMA || "Admin";

async function consumeTokenAndSetSession(token, origin) {
  const payload = jwt.verify(token, SSO_JWT_SECRET, { issuer: "admin-app" });
  const { jti, sub: userId, dept, name, roles } = payload || {};
  if (!jti || !userId || !dept) return NextResponse.json({ error: "Invalid payload" }, { status: 400 });
  if (dept !== DEPT_CODE) return NextResponse.json({ error: "Wrong department" }, { status: 403 });

  // ตรวจ jti ใน schema ที่ถูกต้อง
  const { rows } = await pool.query(
    `SELECT jti, user_id, dept_code, expires_at, used_at
       FROM "${SCHEMA}".sso_tokens
      WHERE jti = $1 AND dept_code = $2`,
    [jti, dept]
  );
  const row = rows[0];
  if (!row) return NextResponse.json({ error: "Unknown token" }, { status: 400 });
  if (row.used_at) return NextResponse.json({ error: "Token already used" }, { status: 400 });
  if (new Date(row.expires_at) < new Date()) {
    return NextResponse.json({ error: "Token expired" }, { status: 400 });
  }

  await pool.query(`UPDATE "${SCHEMA}".sso_tokens SET used_at = now() WHERE jti = $1`, [jti]);

  const sessionId = randomUUID();
  const expiresAt = new Date(Date.now() + SESSION_TTL_MIN * 60 * 1000);

  await pool.query(
    `INSERT INTO "${SCHEMA}".dept_sessions (session_id, user_id, dept_code, expires_at, data)
     VALUES ($1,$2,$3,$4,$5)`,
    [sessionId, userId, dept, expiresAt.toISOString(), { name: name || "", roles: Array.isArray(roles) ? roles : [] }]
  );

  const cookieStore = await cookies();
  cookieStore.set({
    name: "dept_session",
    value: sessionId,
    httpOnly: true,
    secure: process.env.NODE_ENV === "production", // localhost ไม่บังคับ https
    sameSite: "lax",
    path: "/",
    expires: expiresAt,
  });

  // ตอบกลับสำเร็จ
  return NextResponse.json({ ok: true });
}

export async function POST(req) {
  try {
    const { token } = await req.json();
    if (!token) return NextResponse.json({ error: "Missing token" }, { status: 400 });
    return await consumeTokenAndSetSession(token);
  } catch (e) {
    console.error(e);
    return NextResponse.json({ error: "Consume failed" }, { status: 400 });
  }
}

export async function GET(req) {
  try {
    const url = new URL(req.url);
    const token = url.searchParams.get("token");
    if (!token) return NextResponse.redirect(new URL("/?err=missing_token", url.origin));

    const res = await consumeTokenAndSetSession(token, url.origin);
    if (res.ok) {
      // สำเร็จ -> เข้า dashboard
      return NextResponse.redirect(new URL("/", url.origin));
    }
    // ถ้า consume มี error จะเป็น JSON; ส่งผู้ใช้กลับหน้าแรกพร้อม err
    return NextResponse.redirect(new URL("/?err=sso_failed", url.origin));
  } catch (e) {
    console.error(e);
    return NextResponse.redirect(new URL("/?err=sso_failed", new URL(req.url).origin));
  }
}
