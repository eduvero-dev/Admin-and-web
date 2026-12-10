import type {
  ClassroomAddOnContext,
  ClassroomItemType,
} from "@/lib/classroom/types";

export interface ClassroomStudentLaunchRequest {
  courseId?: string;
  itemId?: string;
  itemType?: string;
  attachmentId?: string;
  submissionId?: string;
  assessmentCode?: string;
}

export interface ValidatedClassroomStudentLaunch {
  courseId: string;
  itemId: string;
  itemType: ClassroomItemType;
  attachmentId: string;
  submissionId: string;
  assessmentCode: string;
}

function required(value: string | undefined, label: string): string {
  const normalized = value?.trim();
  if (!normalized) throw new Error(`${label} is required.`);
  return normalized;
}

/**
 * Validates the browser launch against the context returned directly by
 * Google. Values supplied by the iframe URL are never trusted on their own.
 */
export function validateClassroomStudentLaunch(
  request: ClassroomStudentLaunchRequest,
  context: ClassroomAddOnContext,
): ValidatedClassroomStudentLaunch {
  const courseId = required(request.courseId, "Course ID");
  const itemId = required(request.itemId, "Classroom item ID");
  const attachmentId = required(request.attachmentId, "Attachment ID");
  const assessmentCode = required(request.assessmentCode, "Assessment code").toUpperCase();

  if (request.itemType !== "courseWork") {
    throw new Error("Eduvero student attempts must be launched from Classroom course work.");
  }
  if (assessmentCode.length > 24) {
    throw new Error("Assessment code is invalid.");
  }
  if (context.courseId !== courseId || context.itemId !== itemId) {
    throw new Error("Google returned a context for a different Classroom assignment.");
  }
  if (!context.studentContext) {
    throw new Error("Only a student can start this Eduvero attempt.");
  }

  const submissionId = required(
    context.studentContext.submissionId,
    "Classroom submission ID",
  );
  if (request.submissionId?.trim() && request.submissionId.trim() !== submissionId) {
    throw new Error("The Classroom submission does not match this launch.");
  }

  return {
    courseId,
    itemId,
    itemType: "courseWork",
    attachmentId,
    submissionId,
    assessmentCode,
  };
}

export function buildClassroomAttemptUrl(origin: string, token: string): string {
  const url = new URL("/classroom/attempt", origin);
  url.searchParams.set("token", token);
  return url.toString();
}
