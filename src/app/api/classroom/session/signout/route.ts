import { NextResponse } from "next/server";
import { clearClassroomSession } from "@/lib/classroom/session";

export async function POST() {
  await clearClassroomSession();
  return NextResponse.json({ signedOut: true });
}
