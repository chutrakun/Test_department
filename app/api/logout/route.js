import { NextResponse } from "next/server";
import { Pool } from "pg";
import { cookies } from "next/headers";

const pool = new Pool({ connectionString: process.env.DATABASE_URL });
const SCHEMA = process.env.DB_SCHEMA || "Admin";

export async function POST() {
  const cookieStore = await cookies();
  const sid = cookieStore.get("dept_session")?.value;
  if (sid) {
    await pool.query(`DELETE FROM "${SCHEMA}".dept_sessions WHERE session_id = $1`, [sid]);
    cookieStore.set({
      name: "dept_session",
      value: "",
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      path: "/",
      expires: new Date(0),
    });
  }
  return NextResponse.json({ ok: true });
}
