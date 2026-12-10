import { NextResponse } from "next/server";
import { getValidClassroomSession } from "@/lib/classroom/google";

export async function GET() {
  try {
    const session = await getValidClassroomSession();
    if (!session) {
      return NextResponse.json({ signedIn: false }, { status: 401 });
    }
    return NextResponse.json(
      { signedIn: true, identity: session.identity, scopes: session.scopes },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Google session is unavailable." },
      { status: 401 },
    );
  }
}
