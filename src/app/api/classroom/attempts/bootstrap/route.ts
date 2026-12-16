import { NextRequest, NextResponse } from "next/server";
import { createClassroomAttemptSessionToken } from "@/lib/classroom/attempt-session";
import { getClassroomAppOrigin, getClassroomServerConfig } from "@/lib/classroom/config";
import {
  getClassroomStudentMapping,
  getClassroomSubmission,
  putClassroomStudentMapping,
  putClassroomSubmission,
} from "@/lib/classroom/data";
import {
  ClassroomGoogleError,
  classroomGoogleRequest,
  getValidClassroomSession,
} from "@/lib/classroom/google";
import { classroomContextPath } from "@/lib/classroom/paths";
import { verifyClassroomSecureLaunchToken } from "@/lib/classroom/secure-launch";
import {
  ClassroomStudentBackendError,
  classroomAttemptIdempotencyKey,
  normalizeClassroomRollNumber,
  startOrResumeClassroomAttempt,
} from "@/lib/classroom/student-backend";
import type { ClassroomAddOnContext } from "@/lib/classroom/types";

interface BootstrapRequest {
  token?: string;
  rollNumber?: string;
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

    const existingSubmission = await getClassroomSubmission(
      claims.attachmentId,
      claims.submissionId,
    );
    if (existingSubmission?.status === "submitted") {
      if (existingSubmission.googleSubject !== session.identity.subject) {
        return NextResponse.json(
          { error: "This submission belongs to a different Google account." },
          { status: 403 },
        );
      }
      return NextResponse.json(
        {
          identity: session.identity,
          assessment: {
            code: claims.assessmentCode,
            title: existingSubmission.assessment.title,
            questions: existingSubmission.assessment.questions.length,
          },
          classroom: {
            courseId: claims.courseId,
            itemId: claims.itemId,
            attachmentId: claims.attachmentId,
            submissionId: claims.submissionId,
          },
          status: "SUBMITTED",
          score: existingSubmission.score,
          submittedAt: existingSubmission.submittedAt,
        },
        { headers: { "Cache-Control": "no-store, private" } },
      );
    }

    const explicitRollNumber = body.rollNumber?.trim()
      ? normalizeClassroomRollNumber(body.rollNumber)
      : undefined;
    const storedMapping = explicitRollNumber
      ? null
      : await getClassroomStudentMapping(
          session.identity.subject,
          claims.assessmentCode,
        );
    const rollNumber = explicitRollNumber || storedMapping?.rollNumber;

    if (!rollNumber) {
      return NextResponse.json(
        {
          identity: session.identity,
          assessment: { code: claims.assessmentCode },
          classroom: {
            courseId: claims.courseId,
            itemId: claims.itemId,
            attachmentId: claims.attachmentId,
            submissionId: claims.submissionId,
          },
          status: "ROLL_NUMBER_REQUIRED",
        },
        { headers: { "Cache-Control": "no-store, private" } },
      );
    }

    const config = getClassroomServerConfig();
    let attempt;
    try {
      attempt = await startOrResumeClassroomAttempt({
        accessCode: claims.assessmentCode,
        rollNumber,
        idempotencyKey: classroomAttemptIdempotencyKey(
          {
            googleSubject: session.identity.subject,
            attachmentId: claims.attachmentId,
            submissionId: claims.submissionId,
            accessCode: claims.assessmentCode,
          },
          config.sessionSecret,
        ),
      });
    } catch (error) {
      if (!explicitRollNumber && error instanceof ClassroomStudentBackendError && error.status < 500) {
        return NextResponse.json(
          {
            identity: session.identity,
            assessment: { code: claims.assessmentCode },
            classroom: {
              courseId: claims.courseId,
              itemId: claims.itemId,
              attachmentId: claims.attachmentId,
              submissionId: claims.submissionId,
            },
            status: "ROLL_NUMBER_REQUIRED",
            message: "Your saved Eduvero roll number is no longer valid. Enter the current roll number from your teacher.",
          },
          { headers: { "Cache-Control": "no-store, private" } },
        );
      }
      throw error;
    }

    const now = new Date().toISOString();
    await putClassroomStudentMapping({
      googleSubject: session.identity.subject,
      accessCode: claims.assessmentCode,
      rollNumber,
      updatedAt: now,
    });
    await putClassroomSubmission({
      attachmentId: claims.attachmentId,
      submissionId: claims.submissionId,
      courseId: claims.courseId,
      itemId: claims.itemId,
      accessCode: claims.assessmentCode,
      rollNumber,
      googleSubject: session.identity.subject,
      googleEmail: session.identity.email,
      assessment: attempt.assessment,
      status: "started",
      startedAt: existingSubmission?.startedAt || now,
      ttl: Math.floor(Date.now() / 1000) + 365 * 24 * 60 * 60,
    });

    const attemptExpiry = Math.floor(new Date(attempt.attempt_expires_at).getTime() / 1000);
    if (!Number.isFinite(attemptExpiry)) {
      throw new Error("Eduvero returned an invalid attempt expiration.");
    }
    const attemptSessionToken = createClassroomAttemptSessionToken(
      {
        googleSubject: session.identity.subject,
        accessCode: claims.assessmentCode,
        rollNumber,
        courseId: claims.courseId,
        itemId: claims.itemId,
        attachmentId: claims.attachmentId,
        submissionId: claims.submissionId,
        attemptToken: attempt.attempt_token,
        expiresAt: attemptExpiry,
      },
      config.sessionSecret,
    );

    return NextResponse.json(
      {
        identity: session.identity,
        assessment: attempt.assessment,
        classroom: {
          courseId: claims.courseId,
          itemId: claims.itemId,
          attachmentId: claims.attachmentId,
          submissionId: claims.submissionId,
        },
        status: "ACTIVE",
        attemptSessionToken,
        attemptExpiresAt: attempt.attempt_expires_at,
        administrationExpiresAt: attempt.expires_at,
        durationMinutes: attempt.duration_minutes,
        readAloud: attempt.read_aloud,
        resumed: attempt.resumed,
      },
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
            : "Unable to validate the secure Eduvero attempt.",
      },
      { status, headers: { "Cache-Control": "no-store, private" } },
    );
  }
}
