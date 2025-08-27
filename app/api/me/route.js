import { NextResponse } from "next/server";
import { Pool } from "pg";
import { cookies } from "next/headers";

const pool = new Pool({ connectionString: process.env.DATABASE_URL });
const SCHEMA = process.env.DB_SCHEMA || "Admin";

export async function GET() {
  try {
    const cookieStore = await cookies();
    const sessionId = cookieStore.get("dept_session")?.value;
    if (!sessionId) return NextResponse.json({ error: "No session" }, { status: 401 });

    // ✅ ใส่สคีมาให้ dept_sessions
    const { rows } = await pool.query(
      `SELECT user_id, dept_code, expires_at, data
         FROM "${SCHEMA}".dept_sessions
        WHERE session_id = $1`,
      [sessionId]
    );
    const s = rows[0];
    if (!s) return NextResponse.json({ error: "Invalid session" }, { status: 401 });
    if (new Date(s.expires_at) < new Date()) {
      return NextResponse.json({ error: "Session expired" }, { status: 401 });
    }

    return NextResponse.json({
      userId: s.user_id,
      dept: s.dept_code,
      data: s.data || {},
      expiresAt: s.expires_at,
    });
  } catch (e) {
    console.error(e);
    return NextResponse.json({ error: "Internal error" }, { status: 500 });
  }
}
