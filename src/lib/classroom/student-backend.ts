import "server-only";

import { createHmac } from "node:crypto";
import { getApiBase } from "@/lib/assessment-scoring";

const ROLL_NUMBER_PATTERN = /^EDU-\d{5}$/;

export interface ClassroomStudentQuestion {
  question_id: string;
  student_view: {
    question_text: string;
    choices?: string[];
  };
}

export interface ClassroomStudentAssessment {
  title: string;
  instructions?: string;
  passage?: string;
  questions: ClassroomStudentQuestion[];
}

export interface ClassroomAttemptStart {
  message: string;
  status: string;
  opens_at: string | null;
  expires_at: string;
  duration_minutes: number | null;
  read_aloud: string;
  assessment: ClassroomStudentAssessment;
  attempt_token: string;
  attempt_expires_at: string;
  resumed: boolean;
}

export interface ClassroomAttemptSubmission {
  message: string;
  score: number;
  submitted: true;
  idempotent_replay: boolean;
  administration_completed: boolean;
}

export interface ClassroomAccessCodeMetadata {
  message: string;
  status: string;
  opens_at: string | null;
  expires_at: string;
  duration_minutes: number | null;
  read_aloud: string;
  title?: string;
}

export class ClassroomStudentBackendError extends Error {
  constructor(
    message: string,
    public readonly status: number,
  ) {
    super(message);
    this.name = "ClassroomStudentBackendError";
  }
}

function requiredString(value: unknown, label: string): string {
  if (typeof value !== "string" || !value.trim()) {
    throw new Error(`Eduvero returned an invalid ${label}.`);
  }
  return value.trim();
}

async function backendError(response: Response): Promise<string> {
  const text = await response.text();
  try {
    const parsed = JSON.parse(text) as Record<string, unknown>;
    const detail = parsed.detail ?? parsed.message ?? parsed.error;
    if (typeof detail === "string" && detail.trim()) return detail.trim();
  } catch {
    // Fall through to the plain response body.
  }
  return text.trim() || `Eduvero request failed with ${response.status}.`;
}

function validateStudentAssessment(value: unknown): ClassroomStudentAssessment {
  if (!value || typeof value !== "object") {
    throw new Error("Eduvero returned an invalid assessment.");
  }
  const assessment = value as Record<string, unknown>;
  const title = requiredString(assessment.title, "assessment title");
  if (!Array.isArray(assessment.questions) || assessment.questions.length < 1) {
    throw new Error("Eduvero returned an assessment without questions.");
  }
  const questions = assessment.questions.map((candidate) => {
    if (!candidate || typeof candidate !== "object") {
      throw new Error("Eduvero returned an invalid assessment question.");
    }
    const question = candidate as Record<string, unknown>;
    const studentView = question.student_view;
    if (!studentView || typeof studentView !== "object") {
      throw new Error("Eduvero returned an invalid student question.");
    }
    const view = studentView as Record<string, unknown>;
    const choices = view.choices;
    if (choices !== undefined && (!Array.isArray(choices) || choices.some((item) => typeof item !== "string"))) {
      throw new Error("Eduvero returned invalid answer choices.");
    }
    return {
      question_id: requiredString(question.question_id, "question ID"),
      student_view: {
        question_text: requiredString(view.question_text, "question text"),
        ...(Array.isArray(choices) ? { choices: choices as string[] } : {}),
      },
    };
  });
  return {
    title,
    ...(typeof assessment.instructions === "string" ? { instructions: assessment.instructions } : {}),
    ...(typeof assessment.passage === "string" ? { passage: assessment.passage } : {}),
    questions,
  };
}

export function normalizeClassroomRollNumber(value: string): string {
  return value.normalize("NFKC").trim().toUpperCase();
}

export function isValidClassroomRollNumber(value: string): boolean {
  return ROLL_NUMBER_PATTERN.test(normalizeClassroomRollNumber(value));
}

export function classroomAttemptIdempotencyKey(
  values: {
    googleSubject: string;
    attachmentId: string;
    submissionId: string;
    accessCode: string;
  },
  secret: string,
): string {
  return createHmac("sha256", secret)
    .update([
      values.googleSubject,
      values.attachmentId,
      values.submissionId,
      values.accessCode.toUpperCase(),
    ].join("\u0000"))
    .digest("hex");
}

export async function fetchClassroomAccessCodeMetadata(
  accessCode: string,
): Promise<ClassroomAccessCodeMetadata> {
  const normalizedCode = accessCode.trim().toUpperCase();
  const response = await fetch(
    `${getApiBase()}/v1/access_codes/${encodeURIComponent(normalizedCode)}`,
    { headers: { Accept: "application/json" }, cache: "no-store" },
  );
  if (!response.ok) {
    throw new ClassroomStudentBackendError(await backendError(response), response.status);
  }
  const body = (await response.json()) as Record<string, unknown>;
  const status = requiredString(body.status, "administration status");
  const expiresAt = requiredString(body.expires_at, "administration expiration");
  const nestedAssessment = body.assessment;
  const title =
    nestedAssessment && typeof nestedAssessment === "object"
      ? (nestedAssessment as Record<string, unknown>).title
      : body.title;
  return {
    message: typeof body.message === "string" ? body.message : "Assessment available",
    status,
    opens_at: typeof body.opens_at === "string" ? body.opens_at : null,
    expires_at: expiresAt,
    duration_minutes:
      typeof body.duration_minutes === "number" ? body.duration_minutes : null,
    read_aloud: typeof body.read_aloud === "string" ? body.read_aloud : "No read aloud",
    ...(typeof title === "string" && title.trim() ? { title: title.trim() } : {}),
  };
}

export async function startOrResumeClassroomAttempt(input: {
  accessCode: string;
  rollNumber: string;
  idempotencyKey: string;
}): Promise<ClassroomAttemptStart> {
  const accessCode = input.accessCode.trim().toUpperCase();
  const rollNumber = normalizeClassroomRollNumber(input.rollNumber);
  if (!isValidClassroomRollNumber(rollNumber)) {
    throw new ClassroomStudentBackendError("Enter the 9-character Eduvero roll number from your teacher.", 400);
  }
  const response = await fetch(
    `${getApiBase()}/v1/assessments/access_code/${encodeURIComponent(accessCode)}`,
    {
      method: "POST",
      headers: {
        Accept: "application/json",
        "Content-Type": "application/json",
        "Idempotency-Key": input.idempotencyKey,
      },
      body: JSON.stringify({ roll_number: rollNumber }),
      cache: "no-store",
    },
  );
  if (!response.ok) {
    throw new ClassroomStudentBackendError(await backendError(response), response.status);
  }
  const body = (await response.json()) as Record<string, unknown>;
  return {
    message: typeof body.message === "string" ? body.message : "Assessment ready",
    status: requiredString(body.status, "administration status"),
    opens_at: typeof body.opens_at === "string" ? body.opens_at : null,
    expires_at: requiredString(body.expires_at, "administration expiration"),
    duration_minutes:
      typeof body.duration_minutes === "number" ? body.duration_minutes : null,
    read_aloud: typeof body.read_aloud === "string" ? body.read_aloud : "No read aloud",
    assessment: validateStudentAssessment(body.assessment),
    attempt_token: requiredString(body.attempt_token, "attempt token"),
    attempt_expires_at: requiredString(body.attempt_expires_at, "attempt expiration"),
    resumed: body.resumed === true,
  };
}

export async function submitClassroomAttempt(input: {
  accessCode: string;
  rollNumber: string;
  responses: Record<string, string | null>;
  attemptToken: string;
}): Promise<ClassroomAttemptSubmission> {
  const response = await fetch(`${getApiBase()}/v1/assessment_results/access_code/`, {
    method: "POST",
    headers: {
      Accept: "application/json",
      "Content-Type": "application/json",
      "X-Assessment-Attempt-Token": input.attemptToken,
    },
    body: JSON.stringify({
      access_code: input.accessCode.trim().toUpperCase(),
      roll_number: normalizeClassroomRollNumber(input.rollNumber),
      responses: input.responses,
    }),
    cache: "no-store",
  });
  if (!response.ok) {
    throw new ClassroomStudentBackendError(await backendError(response), response.status);
  }
  const body = (await response.json()) as Record<string, unknown>;
  const score = body.score;
  if (typeof score !== "number" || !Number.isFinite(score) || body.submitted !== true) {
    throw new Error("Eduvero returned an invalid submission result.");
  }
  return {
    message: typeof body.message === "string" ? body.message : "Assessment submitted",
    score,
    submitted: true,
    idempotent_replay: body.idempotent_replay === true,
    administration_completed: body.administration_completed === true,
  };
}
