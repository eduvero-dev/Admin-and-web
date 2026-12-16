import { NextRequest, NextResponse } from "next/server";
import { getClassroomAppOrigin } from "@/lib/classroom/config";
import {
  ClassroomGoogleError,
  classroomGoogleRequest,
  getValidClassroomSession,
} from "@/lib/classroom/google";
import { classroomContextPath } from "@/lib/classroom/paths";
import {
  ClassroomStudentBackendError,
  fetchClassroomAccessCodeMetadata,
} from "@/lib/classroom/student-backend";
import type { ClassroomAddOnContext } from "@/lib/classroom/types";

interface LookupRequest {
  courseId?: string;
  itemId?: string;
  itemType?: string;
  addOnToken?: string;
  assessmentCode?: string;
}

export async function POST(request: NextRequest) {
  try {
    const body = (await request.json()) as LookupRequest;
    const assessmentCode = body.assessmentCode?.trim().toUpperCase();
    if (
      !body.courseId ||
      !body.itemId ||
      body.itemType !== "courseWork" ||
      !body.addOnToken ||
      !assessmentCode ||
      assessmentCode.length > 24
    ) {
      return NextResponse.json({ error: "Invalid assessment lookup." }, { status: 400 });
    }
    if (
      process.env.NODE_ENV === "production" &&
      request.headers.get("origin") !== getClassroomAppOrigin(request.nextUrl.origin)
    ) {
      return NextResponse.json({ error: "Invalid request origin." }, { status: 403 });
    }
    if (!(await getValidClassroomSession())) {
      return NextResponse.json({ error: "Google sign-in is required." }, { status: 401 });
    }
    const context = await classroomGoogleRequest<ClassroomAddOnContext>(
      classroomContextPath(body.courseId, body.itemId, "courseWork", {
        addOnToken: body.addOnToken,
      }),
    );
    if (!context.teacherContext) {
      return NextResponse.json({ error: "Only a course teacher can attach assessments." }, { status: 403 });
    }
    const metadata = await fetchClassroomAccessCodeMetadata(assessmentCode);
    if (!["open", "scheduled"].includes(metadata.status)) {
      return NextResponse.json(
        { error: "This assessment administration is no longer available." },
        { status: 409 },
      );
    }
    return NextResponse.json({
      code: assessmentCode,
      title: metadata.title || `Eduvero assessment ${assessmentCode}`,
      status: metadata.status,
      opensAt: metadata.opens_at,
      expiresAt: metadata.expires_at,
      durationMinutes: metadata.duration_minutes,
    });
  } catch (error) {
    const status =
      (error instanceof ClassroomGoogleError || error instanceof ClassroomStudentBackendError) &&
      error.status < 500
        ? error.status
        : 502;
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Unable to find this assessment." },
      { status, headers: { "Cache-Control": "no-store, private" } },
    );
  }
}
