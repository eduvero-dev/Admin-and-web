import { NextRequest, NextResponse } from "next/server";
import { fetchAssessmentForScoring, getApiBase } from "@/lib/assessment-scoring";
import { getClassroomServerConfig } from "@/lib/classroom/config";
import {
  ClassroomGoogleError,
  classroomGoogleRequest,
  getValidClassroomSession,
} from "@/lib/classroom/google";
import { classroomContextPath } from "@/lib/classroom/paths";
import { verifyClassroomSecureLaunchToken } from "@/lib/classroom/secure-launch";
import type { ClassroomAddOnContext } from "@/lib/classroom/types";

interface BootstrapRequest {
  token?: string;
}

export async function POST(request: NextRequest) {
  try {
    const body = (await request.json()) as BootstrapRequest;
    if (!body.token?.trim()) {
      return NextResponse.json(
        { error: "Secure launch token is required." },
        { status: 400 },
      );
    }

    const session = await getValidClassroomSession();
    if (!session) {
      return NextResponse.json(
        { error: "Open this assessment from Google Classroom and sign in again." },
        { status: 401 },
      );
    }

    const claims = verifyClassroomSecureLaunchToken(
      body.token,
      getClassroomServerConfig().sessionSecret,
    );
    if (claims.googleSubject !== session.identity.subject) {
      return NextResponse.json(
        { error: "This secure assessment link belongs to a different Google account." },
        { status: 403 },
      );
    }

    const context = await classroomGoogleRequest<ClassroomAddOnContext>(
      classroomContextPath(claims.courseId, claims.itemId, "courseWork", {
        attachmentId: claims.attachmentId,
      }),
    );
    if (
      context.courseId !== claims.courseId ||
      context.itemId !== claims.itemId ||
      context.studentContext?.submissionId !== claims.submissionId
    ) {
      return NextResponse.json(
        { error: "The Google Classroom submission no longer matches this launch." },
        { status: 403 },
      );
    }

    const assessment = await fetchAssessmentForScoring(
      getApiBase(),
      claims.assessmentCode,
    );
    const title = typeof assessment?.title === "string" ? assessment.title.trim() : "";
    const questions = Array.isArray(assessment?.questions)
      ? assessment.questions.length
      : 0;
    if (!title || questions < 1) {
      return NextResponse.json(
        { error: "The linked Eduvero assessment is unavailable." },
        { status: 404 },
      );
    }

    return NextResponse.json(
      {
        identity: session.identity,
        assessment: {
          code: claims.assessmentCode,
          title,
          questions,
        },
        classroom: {
          courseId: claims.courseId,
          itemId: claims.itemId,
          attachmentId: claims.attachmentId,
          submissionId: claims.submissionId,
        },
        status: "ENROLLMENT_LINK_REQUIRED",
      },
      { headers: { "Cache-Control": "no-store, private" } },
    );
  } catch (error) {
    const status =
      error instanceof ClassroomGoogleError && error.status < 500
        ? error.status
        : 403;
    return NextResponse.json(
      {
        error:
          error instanceof Error
            ? error.message
            : "Unable to validate the secure Eduvero attempt.",
      },
      { status, headers: { "Cache-Control": "no-store, private" } },
    );
  }
}
