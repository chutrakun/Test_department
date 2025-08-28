import { NextResponse } from "next/server";
import { Pool } from "pg";
import { cookies } from "next/headers";

const pool = new Pool({ connectionString: process.env.DATABASE_URL });
const SCHEMA = process.env.DB_SCHEMA || "Admin";

export async function GET() {
  try {
    const cookieStore = await cookies();
    const sessionId = cookieStore.get("dept_session")?.value;
    console.log("[ME] sessionId =", sessionId || "missing");
    if (!sessionId) return NextResponse.json({ error: "No session" }, { status: 401 });

    const { rows } = await pool.query(
      `SELECT user_id, dept_code, expires_at, data
         FROM "${SCHEMA}".dept_sessions
        WHERE session_id = $1`,
      [sessionId]
    );
    console.log("[ME] dept_sessions query result =", rows);
    const s = rows[0];
    if (!s) return NextResponse.json({ error: "Invalid session" }, { status: 401 });
    if (new Date(s.expires_at) < new Date()) {
      console.log("[ME] session expired: expires_at =", s.expires_at);
      return NextResponse.json({ error: "Session expired" }, { status: 401 });
    }

    // แปลง user_id (UUID) กลับเป็น integer
    const userId = parseInt(s.user_id.split('-').pop(), 10);
    console.log("[ME] parsed userId =", userId);

    return NextResponse.json({
      userId,
      dept: s.dept_code,
      data: s.data || {},
      expiresAt: s.expires_at,
    });
  } catch (e) {
    console.error("[ME] error:", e);
    return NextResponse.json({ error: "Internal error", detail: String(e) }, { status: 500 });
  }
}