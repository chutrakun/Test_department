// app/sso/start/route.js
import { NextResponse } from "next/server";

export async function GET(req) {
  const url = new URL(req.url);
  const token = url.searchParams.get("token");

  if (!token) {
    return NextResponse.redirect(new URL("/?err=missing_token", url.origin));
  }

  // 👉 ให้เบราว์เซอร์ไปยิง API เอง เพื่อรับ Set-Cookie โดยตรง
  const consumeUrl = new URL("/api/sso/consume", url.origin);
  consumeUrl.searchParams.set("token", token);
  return NextResponse.redirect(consumeUrl); // 302 ไปที่ /api/sso/consume?token=...
}
