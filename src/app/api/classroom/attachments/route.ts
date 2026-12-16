import { NextRequest, NextResponse } from "next/server";
import { buildAddOnAttachment } from "@/lib/classroom/attachment";
import { getClassroomAppOrigin } from "@/lib/classroom/config";
import {
  ClassroomGoogleError,
  classroomGoogleRequest,
} from "@/lib/classroom/google";
import {
  classroomAttachmentsPath,
  classroomContextPath,
} from "@/lib/classroom/paths";
import { isClassroomItemType, type ClassroomAddOnContext, type ClassroomAttachment } from "@/lib/classroom/types";
import {
  ClassroomStudentBackendError,
  fetchClassroomAccessCodeMetadata,
} from "@/lib/classroom/student-backend";

interface CreateAttachmentRequest {
  courseId?: string;
  itemId?: string;
  itemType?: string;
  addOnToken?: string;
  assessmentCode?: string;
}

export async function POST(request: NextRequest) {
  try {
    const body = (await request.json()) as CreateAttachmentRequest;
    const assessmentCode = body.assessmentCode?.trim().toUpperCase();
    if (
      !body.courseId ||
      !body.itemId ||
      !isClassroomItemType(body.itemType) ||
      body.itemType !== "courseWork" ||
      !body.addOnToken ||
      !assessmentCode ||
      assessmentCode.length > 24
    ) {
      return NextResponse.json({ error: "Invalid attachment details." }, { status: 400 });
    }

    const appOrigin = getClassroomAppOrigin(request.nextUrl.origin);
    const requestOrigin = request.headers.get("origin");
    if (process.env.NODE_ENV === "production" && requestOrigin !== appOrigin) {
      return NextResponse.json({ error: "Invalid request origin." }, { status: 403 });
    }

    const context = await classroomGoogleRequest<ClassroomAddOnContext>(
      classroomContextPath(body.courseId, body.itemId, body.itemType, {
        addOnToken: body.addOnToken,
      }),
    );
    if (!context.teacherContext) {
      return NextResponse.json({ error: "Only a course teacher can create this attachment." }, { status: 403 });
    }
    if (
      context.courseId !== body.courseId ||
      context.itemId !== body.itemId ||
      context.supportsStudentWork !== true
    ) {
      return NextResponse.json(
        { error: "This Classroom item does not support Eduvero student work." },
        { status: 400 },
      );
    }

    const metadata = await fetchClassroomAccessCodeMetadata(assessmentCode);
    if (!["open", "scheduled"].includes(metadata.status)) {
      return NextResponse.json(
        { error: "This Eduvero assessment administration is no longer available." },
        { status: 409 },
      );
    }
    const title = (metadata.title || `Eduvero assessment ${assessmentCode}`).slice(0, 1000);

    const attachmentBody = buildAddOnAttachment({
      origin: appOrigin,
      title,
      assessmentCode,
    });
    const attachment = await classroomGoogleRequest<ClassroomAttachment>(
      classroomAttachmentsPath(body.courseId, body.itemId, body.itemType, body.addOnToken),
      { method: "POST", body: JSON.stringify(attachmentBody) },
    );
    return NextResponse.json(attachment, {
      status: 201,
      headers: { "Cache-Control": "no-store, private" },
    });
  } catch (error) {
    const status =
      (error instanceof ClassroomGoogleError || error instanceof ClassroomStudentBackendError) &&
      error.status < 500
        ? error.status
        : 502;
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Unable to create the Classroom attachment." },
      { status, headers: { "Cache-Control": "no-store, private" } },
    );
  }
}
