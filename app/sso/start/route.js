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

// ทดสอบการเชื่อมต่อฐานข้อมูล
async function testDatabaseConnection() {
  try {
    await pool.query("SELECT 1");
    console.log("[SSO/CONSUME] Database connection successful");
  } catch (e) {
    console.error("[SSO/CONSUME] Database connection error:", e);
    throw e;
  }
}

async function consumeTokenAndSetSession(token) {
  try {
    // ตรวจสอบ environment variables
    if (!process.env.DATABASE_URL) {
      console.error("[SSO/CONSUME] error: DATABASE_URL is not defined");
      return NextResponse.json({ error: "Server configuration error: Missing DATABASE_URL" }, { status: 500 });
    }
    if (!SSO_JWT_SECRET) {
      console.error("[SSO/CONSUME] error: SSO_JWT_SECRET is not defined");
      return NextResponse.json({ error: "Server configuration error: Missing SSO_JWT_SECRET" }, { status: 500 });
    }

    // ทดสอบการเชื่อมต่อฐานข้อมูล
    await testDatabaseConnection();

    // 1) Verify JWT
    console.log("[SSO/CONSUME] verifying token");
    const payload = jwt.verify(token, SSO_JWT_SECRET, { issuer: "admin-app" });
    const { jti, sub: userId, dept, role } = payload || {};
    console.log("[SSO/CONSUME] payload:", { jti, userId, dept, role });
    if (!jti || !userId || !dept) {
      console.log("[SSO/CONSUME] invalid payload: missing jti, userId, or dept");
      return NextResponse.json({ error: "Invalid payload" }, { status: 400 });
    }
    if (dept !== DEPT_CODE) {
      console.log("[SSO/CONSUME] wrong department: expected", DEPT_CODE, "got", dept);
      return NextResponse.json({ error: `Wrong department: expected ${DEPT_CODE}, got ${dept}` }, { status: 403 });
    }

    // 2) อ่าน sso_tokens
    console.log("[SSO/CONSUME] querying sso_tokens with jti =", jti, "dept =", dept);
    const { rows } = await pool.query(
      `SELECT jti, user_id, dept_code, expires_at, used_at, meta
         FROM "${SCHEMA}".sso_tokens
        WHERE jti = $1 AND dept_code = $2`,
      [jti, dept]
    );
    const row = rows[0];
    console.log("[SSO/CONSUME] sso_tokens row:", row);
    if (!row) {
      console.log("[SSO/CONSUME] token not found in sso_tokens");
      return NextResponse.json({ error: "Unknown token" }, { status: 400 });
    }
    if (row.used_at) {
      console.log("[SSO/CONSUME] token already used at", row.used_at);
      return NextResponse.json({ error: "Token already used" }, { status: 400 });
    }
    if (new Date(row.expires_at) < new Date()) {
      console.log("[SSO/CONSUME] token expired: expires_at =", row.expires_at);
      return NextResponse.json({ error: "Token expired" }, { status: 400 });
    }

    // 3) มาร์กว่าใช้แล้ว
    console.log("[SSO/CONSUME] marking token as used, jti =", jti);
    await pool.query(
      `UPDATE "${SCHEMA}".sso_tokens SET used_at = now() WHERE jti = $1`,
      [jti]
    );

    // 4) สร้าง session แผนก
    const sessionId = randomUUID();
    const expiresAt = new Date(Date.now() + SESSION_TTL_MIN * 60 * 1000);
    const userIdForSession = `00000000-0000-0000-0000-${String(userId).padStart(12, '0')}`;
    const snapshot = row.meta?.user_snapshot || null;
    console.log("[SSO/CONSUME] creating dept_session with sessionId =", sessionId, "userId =", userIdForSession);

    await pool.query(
      `INSERT INTO "${SCHEMA}".dept_sessions (session_id, user_id, dept_code, expires_at, data)
       VALUES ($1, $2, $3, $4, $5)`,
      [
        sessionId,
        userIdForSession,
        dept,
        expiresAt.toISOString(),
        snapshot ?? {
          name: payload.name || "",
          role: payload.role || null,
          departmentIds: payload.departmentIds || [],
          profile: payload.profile || null,
        },
      ]
    );

    // 5) Set cookie
    console.log("[SSO/CONSUME] setting dept_session cookie with sessionId =", sessionId);
    const cookieStore = await cookies();
    cookieStore.set({
      name: "dept_session",
      value: sessionId,
      httpOnly: true,
      secure: process.env.NODE_ENV === "production", // localhost ใช้ false
      sameSite: "lax",
      path: "/",
      expires: expiresAt,
    });

    const response = NextResponse.json({ ok: true });
    response.headers.set("Access-Control-Allow-Origin", process.env.ADMIN_BASE_URL || "http://localhost:3000");
    response.headers.set("Access-Control-Allow-Credentials", "true");
    return response;
  } catch (e) {
    console.error("[SSO/CONSUME] error:", e);
    const response = NextResponse.json({ error: "Consume failed", detail: String(e) }, { status: 400 });
    response.headers.set("Access-Control-Allow-Origin", process.env.ADMIN_BASE_URL || "http://localhost:3000");
    response.headers.set("Access-Control-Allow-Credentials", "true");
    return response;
  }
}

export async function POST(req) {
  try {
    const { token } = await req.json();
    console.log("[SSO/CONSUME] POST request with token =", token ? "present" : "missing");
    if (!token) return NextResponse.json({ error: "Missing token" }, { status: 400 });
    return await consumeTokenAndSetSession(token);
  } catch (e) {
    console.error("[SSO/CONSUME] error:", e);
    const response = NextResponse.json({ error: "Consume failed", detail: String(e) }, { status: 400 });
    response.headers.set("Access-Control-Allow-Origin", process.env.ADMIN_BASE_URL || "http://localhost:3000");
    response.headers.set("Access-Control-Allow-Credentials", "true");
    return response;
  }
}

export async function GET(req) {
  try {
    const url = new URL(req.url);
    const token = url.searchParams.get("token");
    console.log("[SSO/CONSUME] GET request with token =", token ? "present" : "missing");
    if (!token) {
      console.log("[SSO/CONSUME] redirecting to /?err=missing_token");
      const response = NextResponse.redirect(new URL("/?err=missing_token", url.origin));
      response.headers.set("Access-Control-Allow-Origin", process.env.ADMIN_BASE_URL || "http://localhost:3000");
      response.headers.set("Access-Control-Allow-Credentials", "true");
      return response;
    }

    const res = await consumeTokenAndSetSession(token);
    if (res.ok) {
      console.log("[SSO/CONSUME] redirecting to /");
      const response = NextResponse.redirect(new URL("/", url.origin));
      response.headers.set("Access-Control-Allow-Origin", process.env.ADMIN_BASE_URL || "http://localhost:3000");
      response.headers.set("Access-Control-Allow-Credentials", "true");
      return response;
    }
    console.log("[SSO/CONSUME] redirecting to /?err=sso_failed");
    const response = NextResponse.redirect(new URL("/?err=sso_failed", url.origin));
    response.headers.set("Access-Control-Allow-Origin", process.env.ADMIN_BASE_URL || "http://localhost:3000");
    response.headers.set("Access-Control-Allow-Credentials", "true");
    return response;
  } catch (e) {
    console.error("[SSO/CONSUME] error:", e);
    const response = NextResponse.redirect(new URL("/?err=sso_failed", url.origin));
    response.headers.set("Access-Control-Allow-Origin", process.env.ADMIN_BASE_URL || "http://localhost:3000");
    response.headers.set("Access-Control-Allow-Credentials", "true");
    return response;
  }
}