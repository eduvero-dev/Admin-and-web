import { NextRequest, NextResponse } from "next/server";
import { verifyClassroomAttemptSessionToken } from "@/lib/classroom/attempt-session";
import { getClassroomAppOrigin, getClassroomServerConfig } from "@/lib/classroom/config";
import {
  getClassroomSubmission,
  putClassroomSubmission,
} from "@/lib/classroom/data";
import {
  ClassroomGoogleError,
  classroomGoogleRequest,
  getValidClassroomSession,
} from "@/lib/classroom/google";
import { classroomContextPath } from "@/lib/classroom/paths";
import {
  ClassroomStudentBackendError,
  submitClassroomAttempt,
} from "@/lib/classroom/student-backend";
import type { ClassroomAddOnContext } from "@/lib/classroom/types";

interface SubmitRequest {
  attemptSessionToken?: string;
  responses?: Record<string, string | null>;
}

function validateResponses(value: unknown): Record<string, string | null> {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    throw new Error("Assessment responses are required.");
  }
  const entries = Object.entries(value as Record<string, unknown>);
  if (entries.length < 1 || entries.length > 200) {
    throw new Error("Assessment submissions must contain between 1 and 200 responses.");
  }
  const responses = Object.fromEntries(entries.map(([questionId, response]) => {
    if (!questionId.trim() || questionId.length > 200) {
      throw new Error("Assessment response contains an invalid question ID.");
    }
    if (response !== null && (typeof response !== "string" || response.length > 10_000)) {
      throw new Error("Assessment response contains an invalid answer.");
    }
    return [questionId, response === null ? null : response.trim() || null];
  }));
  if (Buffer.byteLength(JSON.stringify(responses), "utf8") > 64 * 1024) {
    throw new Error("Assessment responses exceed the maximum submission size.");
  }
  return responses;
}

export async function POST(request: NextRequest) {
  try {
    if (
      process.env.NODE_ENV === "production" &&
      request.headers.get("origin") !== getClassroomAppOrigin(request.nextUrl.origin)
    ) {
      return NextResponse.json({ error: "Invalid request origin." }, { status: 403 });
    }
    const body = (await request.json()) as SubmitRequest;
    if (!body.attemptSessionToken?.trim()) {
      return NextResponse.json({ error: "Assessment session is required." }, { status: 400 });
    }
    const responses = validateResponses(body.responses);
    const session = await getValidClassroomSession();
    if (!session) {
      return NextResponse.json({ error: "Google sign-in is required." }, { status: 401 });
    }
    const claims = verifyClassroomAttemptSessionToken(
      body.attemptSessionToken,
      getClassroomServerConfig().sessionSecret,
    );
    if (claims.googleSubject !== session.identity.subject) {
      return NextResponse.json(
        { error: "This assessment session belongs to a different Google account." },
        { status: 403 },
      );
    }
    const context = await classroomGoogleRequest<ClassroomAddOnContext>(
      classroomContextPath(claims.courseId, claims.itemId, "courseWork", {
        attachmentId: claims.attachmentId,
      }),
    );
    if (
      !context.studentContext ||
      context.courseId !== claims.courseId ||
      context.itemId !== claims.itemId ||
      context.studentContext.submissionId !== claims.submissionId
    ) {
      return NextResponse.json(
        { error: "The Google Classroom submission no longer matches this attempt." },
        { status: 403 },
      );
    }
    const existing = await getClassroomSubmission(claims.attachmentId, claims.submissionId);
    if (!existing || existing.googleSubject !== session.identity.subject) {
      return NextResponse.json({ error: "Eduvero could not find this assessment attempt." }, { status: 404 });
    }
    if (existing.status === "submitted") {
      return NextResponse.json(
        {
          message: "Assessment already submitted.",
          score: existing.score,
          submitted: true,
          idempotentReplay: true,
        },
        { headers: { "Cache-Control": "no-store, private" } },
      );
    }
    const result = await submitClassroomAttempt({
      accessCode: claims.accessCode,
      rollNumber: claims.rollNumber,
      responses,
      attemptToken: claims.attemptToken,
    });
    const submittedAt = new Date().toISOString();
    await putClassroomSubmission({
      ...existing,
      status: "submitted",
      responses,
      score: result.score,
      submittedAt,
    });
    return NextResponse.json(
      {
        message: result.message,
        score: result.score,
        submitted: true,
        idempotentReplay: result.idempotent_replay,
        submittedAt,
      },
      { headers: { "Cache-Control": "no-store, private" } },
    );
  } catch (error) {
    const status =
      (error instanceof ClassroomGoogleError || error instanceof ClassroomStudentBackendError) &&
      error.status < 500
        ? error.status
        : error instanceof Error && /required|invalid|exceed|contain/i.test(error.message)
          ? 400
          : 502;
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Unable to submit this assessment." },
      { status, headers: { "Cache-Control": "no-store, private" } },
    );
  }
}
