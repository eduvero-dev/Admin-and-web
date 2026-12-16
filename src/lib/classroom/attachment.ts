export interface AddOnAttachmentInput {
  origin: string;
  title: string;
  assessmentCode: string;
}

export interface AddOnAttachmentBody {
  title: string;
  maxPoints: number;
  teacherViewUri: { uri: string };
  studentViewUri: { uri: string };
  studentWorkReviewUri: { uri: string };
}

export function buildAddOnAttachment({
  origin,
  title,
  assessmentCode,
}: AddOnAttachmentInput): AddOnAttachmentBody {
  const normalizedTitle = title.trim();
  const normalizedCode = assessmentCode.trim().toUpperCase();
  if (!normalizedTitle || normalizedTitle.length > 1000) {
    throw new Error("Attachment title must be between 1 and 1000 characters.");
  }
  if (!normalizedCode) throw new Error("Assessment code is required.");

  const viewQuery = new URLSearchParams({ assessmentCode: normalizedCode });
  const normalizedOrigin = origin.replace(/\/+$/, "");
  return {
    title: normalizedTitle,
    maxPoints: 100,
    teacherViewUri: { uri: `${normalizedOrigin}/classroom/teacher?${viewQuery}` },
    studentViewUri: { uri: `${normalizedOrigin}/classroom/student?${viewQuery}` },
    studentWorkReviewUri: { uri: `${normalizedOrigin}/classroom/review?${viewQuery}` },
  };
}
