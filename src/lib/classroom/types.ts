export const CLASSROOM_ITEM_TYPES = [
  "announcements",
  "courseWork",
  "courseWorkMaterials",
] as const;

export type ClassroomItemType = (typeof CLASSROOM_ITEM_TYPES)[number];

export interface ClassroomLaunchParams {
  courseId: string;
  itemId: string;
  itemType: ClassroomItemType;
  attachmentId?: string;
  submissionId?: string;
  addOnToken?: string;
  loginHint?: string;
  assessmentCode?: string;
}

export interface ClassroomStudentContext {
  submissionId?: string;
}

export interface ClassroomAddOnContext {
  courseId: string;
  itemId: string;
  supportsStudentWork?: boolean;
  studentContext?: ClassroomStudentContext;
  teacherContext?: Record<string, never>;
}

export interface ClassroomIdentity {
  subject: string;
  email: string;
  name?: string;
  picture?: string;
}

export interface ClassroomContextResponse {
  identity: ClassroomIdentity;
  context: ClassroomAddOnContext;
  role: "teacher" | "student";
}

export interface ClassroomApiError {
  error: string;
  code?: string;
  signInUrl?: string;
}

export interface ClassroomAttachment {
  id: string;
  courseId: string;
  itemId: string;
  title: string;
}

export function isClassroomItemType(value: unknown): value is ClassroomItemType {
  return CLASSROOM_ITEM_TYPES.includes(value as ClassroomItemType);
}
