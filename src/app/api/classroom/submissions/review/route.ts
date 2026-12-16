import { NextRequest, NextResponse } from "next/server";
import { getClassroomAppOrigin } from "@/lib/classroom/config";
import { getClassroomSubmission } from "@/lib/classroom/data";
import {
  ClassroomGoogleError,
  classroomGoogleRequest,
} from "@/lib/classroom/google";
import {
  classroomAttachmentSubmissionPath,
  classroomContextPath,
} from "@/lib/classroom/paths";
import type { ClassroomAddOnContext } from "@/lib/classroom/types";

interface ReviewRequest {
  courseId?: string;
  itemId?: string;
  itemType?: string;
  attachmentId?: string;
  submissionId?: string;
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
    const body = (await request.json()) as ReviewRequest;
    if (
      !body.courseId ||
      !body.itemId ||
      body.itemType !== "courseWork" ||
      !body.attachmentId ||
      !body.submissionId
    ) {
      return NextResponse.json({ error: "Invalid Classroom review launch." }, { status: 400 });
    }
    const context = await classroomGoogleRequest<ClassroomAddOnContext>(
      classroomContextPath(body.courseId, body.itemId, "courseWork", {
        attachmentId: body.attachmentId,
      }),
    );
    if (!context.teacherContext || context.courseId !== body.courseId || context.itemId !== body.itemId) {
      return NextResponse.json({ error: "Only a course teacher can review this submission." }, { status: 403 });
    }
    const submission = await getClassroomSubmission(body.attachmentId, body.submissionId);
    if (!submission) {
      return NextResponse.json(
        { status: "NOT_STARTED", message: "This student has not opened the Eduvero assessment yet." },
        { headers: { "Cache-Control": "no-store, private" } },
      );
    }
    if (
      submission.courseId !== body.courseId ||
      submission.itemId !== body.itemId ||
      (body.assessmentCode && submission.accessCode !== body.assessmentCode.trim().toUpperCase())
    ) {
      return NextResponse.json({ error: "Stored submission does not match this Classroom item." }, { status: 403 });
    }

    let gradeSync: { status: "not-ready" | "synced" | "error"; message?: string } = {
      status: "not-ready",
    };
    if (submission.status === "submitted" && typeof submission.score === "number") {
      try {
        await classroomGoogleRequest(
          classroomAttachmentSubmissionPath(
            submission.courseId,
            submission.itemId,
            submission.attachmentId,
            submission.submissionId,
            "pointsEarned",
          ),
          {
            method: "PATCH",
            body: JSON.stringify({ pointsEarned: Math.max(0, Math.min(100, submission.score)) }),
          },
        );
        gradeSync = { status: "synced" };
      } catch (error) {
        gradeSync = {
          status: "error",
          message: error instanceof Error ? error.message : "Unable to sync the grade.",
        };
      }
    }

    const responses = submission.responses || {};
    return NextResponse.json(
      {
        status: submission.status === "submitted" ? "SUBMITTED" : "STARTED",
        studentEmail: submission.googleEmail,
        assessment: {
          code: submission.accessCode,
          title: submission.assessment.title,
          questions: submission.assessment.questions.map((question, index) => {
            const answer = responses[question.question_id] ?? null;
            const choices = question.student_view.choices || [];
            const answerIndex =
              typeof answer === "string" && /^[A-Z]$/.test(answer)
                ? answer.charCodeAt(0) - 65
                : -1;
            return {
              id: question.question_id,
              number: index + 1,
              text: question.student_view.question_text,
              answer,
              answerText: answerIndex >= 0 && answerIndex < choices.length ? choices[answerIndex] : null,
            };
          }),
        },
        score: submission.score,
        startedAt: submission.startedAt,
        submittedAt: submission.submittedAt,
        gradeSync,
      },
      { headers: { "Cache-Control": "no-store, private" } },
    );
  } catch (error) {
    const status = error instanceof ClassroomGoogleError && error.status < 500 ? error.status : 502;
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Unable to review this submission." },
      { status, headers: { "Cache-Control": "no-store, private" } },
    );
  }
}
