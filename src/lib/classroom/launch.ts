import {
  ClassroomLaunchParams,
  isClassroomItemType,
} from "@/lib/classroom/types";

type SearchParamsLike = Pick<URLSearchParams, "get" | "toString">;

export class ClassroomLaunchError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "ClassroomLaunchError";
  }
}

export function parseClassroomLaunchParams(
  searchParams: SearchParamsLike,
  options: { requireAttachment?: boolean; requireSubmission?: boolean } = {},
): ClassroomLaunchParams {
  const courseId = searchParams.get("courseId")?.trim();
  const itemId = searchParams.get("itemId")?.trim();
  const itemType = searchParams.get("itemType")?.trim();
  const attachmentId = searchParams.get("attachmentId")?.trim() || undefined;
  const submissionId = searchParams.get("submissionId")?.trim() || undefined;
  const addOnToken = searchParams.get("addOnToken")?.trim() || undefined;
  const loginHint = searchParams.get("login_hint")?.trim() || undefined;
  const assessmentCode = searchParams.get("assessmentCode")?.trim().toUpperCase() || undefined;

  if (!courseId || !itemId || !isClassroomItemType(itemType)) {
    throw new ClassroomLaunchError(
      "This page must be opened from a supported Google Classroom assignment.",
    );
  }
  if (options.requireAttachment && !attachmentId) {
    throw new ClassroomLaunchError("Google Classroom did not provide an attachment identifier.");
  }
  if (options.requireSubmission && !submissionId) {
    throw new ClassroomLaunchError("Google Classroom did not provide a submission identifier.");
  }

  return {
    courseId,
    itemId,
    itemType,
    attachmentId,
    submissionId,
    addOnToken,
    loginHint,
    assessmentCode,
  };
}

export function classroomReturnPath(pathname: string, searchParams: SearchParamsLike): string {
  const query = searchParams.toString();
  return query ? `${pathname}?${query}` : pathname;
}
