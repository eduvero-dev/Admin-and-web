import type { ClassroomItemType } from "@/lib/classroom/types";

export function classroomItemSegment(itemType: ClassroomItemType): string {
  if (itemType === "announcements") return "announcements";
  if (itemType === "courseWorkMaterials") return "courseWorkMaterials";
  return "courseWork";
}

export function classroomItemBasePath(
  courseId: string,
  itemId: string,
  itemType: ClassroomItemType,
): string {
  return `/v1/courses/${encodeURIComponent(courseId)}/${classroomItemSegment(itemType)}/${encodeURIComponent(itemId)}`;
}

export function classroomContextPath(
  courseId: string,
  itemId: string,
  itemType: ClassroomItemType,
  query: { attachmentId?: string; addOnToken?: string } = {},
): string {
  const search = new URLSearchParams();
  if (query.attachmentId) search.set("attachmentId", query.attachmentId);
  if (query.addOnToken) search.set("addOnToken", query.addOnToken);
  return `${classroomItemBasePath(courseId, itemId, itemType)}/addOnContext${search.size ? `?${search}` : ""}`;
}

export function classroomAttachmentsPath(
  courseId: string,
  itemId: string,
  itemType: ClassroomItemType,
  addOnToken: string,
): string {
  const search = new URLSearchParams({ addOnToken });
  return `${classroomItemBasePath(courseId, itemId, itemType)}/addOnAttachments?${search}`;
}

export function classroomAttachmentPath(
  courseId: string,
  itemId: string,
  attachmentId: string,
): string {
  return `${classroomItemBasePath(courseId, itemId, "courseWork")}/addOnAttachments/${encodeURIComponent(attachmentId)}`;
}

export function classroomAttachmentSubmissionPath(
  courseId: string,
  itemId: string,
  attachmentId: string,
  submissionId: string,
  updateMask?: string,
): string {
  const base = `${classroomAttachmentPath(courseId, itemId, attachmentId)}/studentSubmissions/${encodeURIComponent(submissionId)}`;
  if (!updateMask) return base;
  return `${base}?${new URLSearchParams({ updateMask })}`;
}
