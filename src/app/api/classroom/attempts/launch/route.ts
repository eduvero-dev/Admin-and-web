import { NextRequest, NextResponse } from "next/server";
import { getClassroomAppOrigin, getClassroomServerConfig } from "@/lib/classroom/config";
import {
  ClassroomGoogleError,
  classroomGoogleRequest,
  getValidClassroomSession,
} from "@/lib/classroom/google";
import { classroomContextPath } from "@/lib/classroom/paths";
import { createClassroomSecureLaunchToken } from "@/lib/classroom/secure-launch";
import {
  buildClassroomAttemptUrl,
  validateClassroomStudentLaunch,
  type ClassroomStudentLaunchRequest,
} from "@/lib/classroom/student-launch";
import {
  ClassroomStudentBackendError,
  fetchClassroomAccessCodeMetadata,
} from "@/lib/classroom/student-backend";
import type { ClassroomAddOnContext } from "@/lib/classroom/types";

export async function POST(request: NextRequest) {
  try {
    const body = (await request.json()) as ClassroomStudentLaunchRequest;
    if (
      !body.courseId ||
      !body.itemId ||
      body.itemType !== "courseWork" ||
      !body.attachmentId ||
      !body.assessmentCode
    ) {
      return NextResponse.json(
        { error: "Invalid Classroom student launch." },
        { status: 400 },
      );
    }

    const appOrigin = getClassroomAppOrigin(request.nextUrl.origin);
    if (
      process.env.NODE_ENV === "production" &&
      request.headers.get("origin") !== appOrigin
    ) {
      return NextResponse.json({ error: "Invalid request origin." }, { status: 403 });
    }

    const session = await getValidClassroomSession();
    if (!session) {
      return NextResponse.json(
        { error: "Google sign-in is required." },
        { status: 401 },
      );
    }

    const context = await classroomGoogleRequest<ClassroomAddOnContext>(
      classroomContextPath(body.courseId, body.itemId, "courseWork", {
        attachmentId: body.attachmentId,
      }),
    );
    const launch = validateClassroomStudentLaunch(body, context);

    const metadata = await fetchClassroomAccessCodeMetadata(launch.assessmentCode);
    if (!["open", "scheduled"].includes(metadata.status)) {
      return NextResponse.json(
        { error: "The linked Eduvero assessment is no longer available." },
        { status: 409 },
      );
    }

    const token = createClassroomSecureLaunchToken(
      {
        googleSubject: session.identity.subject,
        assessmentCode: launch.assessmentCode,
        courseId: launch.courseId,
        itemId: launch.itemId,
        attachmentId: launch.attachmentId,
        submissionId: launch.submissionId,
      },
      getClassroomServerConfig().sessionSecret,
    );

    return NextResponse.json(
      { launchUrl: buildClassroomAttemptUrl(appOrigin, token) },
      { headers: { "Cache-Control": "no-store, private" } },
    );
  } catch (error) {
    const status =
      (error instanceof ClassroomGoogleError || error instanceof ClassroomStudentBackendError) &&
      error.status < 500
        ? error.status
        : 502;
    return NextResponse.json(
      {
        error:
          error instanceof Error
            ? error.message
            : "Unable to prepare the secure Eduvero attempt.",
      },
      { status, headers: { "Cache-Control": "no-store, private" } },
    );
  }
}
