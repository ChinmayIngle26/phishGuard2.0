import { NextResponse } from "next/server";

export async function GET() {
  console.log("/api/ping called");
  return NextResponse.json({ ok: true, uptime: Date.now() });
}
