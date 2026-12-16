import { NextRequest, NextResponse } from "next/server";
import { getClassroomAppOrigin } from "@/lib/classroom/config";
import { listClassroomSubmissions } from "@/lib/classroom/data";
import { ClassroomGoogleError, classroomGoogleRequest } from "@/lib/classroom/google";
import { classroomContextPath } from "@/lib/classroom/paths";
import type { ClassroomAddOnContext } from "@/lib/classroom/types";

interface SummaryRequest {
  courseId?: string;
  itemId?: string;
  itemType?: string;
  attachmentId?: string;
  assessmentCode?: string;
}

export async function POST(request: NextRequest) {
  try {
    if (
      process.env.NODE_ENV === "production" &&
      request.headers.get("origin") !== getClassroomAppOrigin(request.nextUrl.origin)
    ) {
      return NextResponse.json({ error: "Invalid request origin." }, { status: 403 });
    }
    const body = (await request.json()) as SummaryRequest;
    if (!body.courseId || !body.itemId || body.itemType !== "courseWork" || !body.attachmentId) {
      return NextResponse.json({ error: "Invalid Classroom teacher launch." }, { status: 400 });
    }
    const context = await classroomGoogleRequest<ClassroomAddOnContext>(
      classroomContextPath(body.courseId, body.itemId, "courseWork", {
        attachmentId: body.attachmentId,
      }),
    );
    if (!context.teacherContext) {
      return NextResponse.json({ error: "Only a course teacher can view this assessment." }, { status: 403 });
    }
    const records = (await listClassroomSubmissions(body.attachmentId)).filter(
      (record) =>
        record.courseId === body.courseId &&
        record.itemId === body.itemId &&
        (!body.assessmentCode || record.accessCode === body.assessmentCode.trim().toUpperCase()),
    );
    const submitted = records.filter(
      (record) => record.status === "submitted" && typeof record.score === "number",
    );
    const averageScore = submitted.length
      ? Math.round(submitted.reduce((total, record) => total + (record.score || 0), 0) / submitted.length)
      : null;
    return NextResponse.json(
      {
        title: records[0]?.assessment.title || "Eduvero assessment",
        assessmentCode: body.assessmentCode?.trim().toUpperCase(),
        started: records.length,
        submitted: submitted.length,
        averageScore,
      },
      { headers: { "Cache-Control": "no-store, private" } },
    );
  } catch (error) {
    const status = error instanceof ClassroomGoogleError && error.status < 500 ? error.status : 502;
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Unable to load the assessment summary." },
      { status, headers: { "Cache-Control": "no-store, private" } },
    );
  }
}
