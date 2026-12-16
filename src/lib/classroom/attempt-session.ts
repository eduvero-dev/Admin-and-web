import "server-only";

import {
  createCipheriv,
  createDecipheriv,
  createHash,
  randomBytes,
} from "node:crypto";

const TOKEN_VERSION = 1;
const MAX_SESSION_SECONDS = 24 * 60 * 60;

export interface ClassroomAttemptSessionClaims {
  version: typeof TOKEN_VERSION;
  googleSubject: string;
  accessCode: string;
  rollNumber: string;
  courseId: string;
  itemId: string;
  attachmentId: string;
  submissionId: string;
  attemptToken: string;
  issuedAt: number;
  expiresAt: number;
}

export type ClassroomAttemptSessionInput = Omit<
  ClassroomAttemptSessionClaims,
  "version" | "issuedAt" | "expiresAt"
> & { expiresAt: number };

function encryptionKey(secret: string): Buffer {
  if (secret.trim().length < 32) {
    throw new Error("Classroom session secret must be at least 32 characters.");
  }
  return createHash("sha256").update(secret).digest();
}

function required(value: string, label: string): string {
  const normalized = value.trim();
  if (!normalized) throw new Error(`${label} is required.`);
  return normalized;
}

export function createClassroomAttemptSessionToken(
  input: ClassroomAttemptSessionInput,
  secret: string,
  options: { now?: number } = {},
): string {
  const now = options.now ?? Math.floor(Date.now() / 1000);
  const expiresAt = Math.min(input.expiresAt, now + MAX_SESSION_SECONDS);
  if (!Number.isInteger(expiresAt) || expiresAt <= now) {
    throw new Error("The Eduvero attempt has already expired.");
  }
  const claims: ClassroomAttemptSessionClaims = {
    version: TOKEN_VERSION,
    googleSubject: required(input.googleSubject, "Google subject"),
    accessCode: required(input.accessCode, "Assessment code").toUpperCase(),
    rollNumber: required(input.rollNumber, "Roll number").toUpperCase(),
    courseId: required(input.courseId, "Course ID"),
    itemId: required(input.itemId, "Item ID"),
    attachmentId: required(input.attachmentId, "Attachment ID"),
    submissionId: required(input.submissionId, "Submission ID"),
    attemptToken: required(input.attemptToken, "Attempt token"),
    issuedAt: now,
    expiresAt,
  };
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", encryptionKey(secret), iv);
  const ciphertext = Buffer.concat([
    cipher.update(JSON.stringify(claims), "utf8"),
    cipher.final(),
  ]);
  return Buffer.concat([iv, cipher.getAuthTag(), ciphertext]).toString("base64url");
}

export function verifyClassroomAttemptSessionToken(
  token: string,
  secret: string,
  options: { now?: number } = {},
): ClassroomAttemptSessionClaims {
  let claims: ClassroomAttemptSessionClaims;
  try {
    const payload = Buffer.from(token, "base64url");
    if (payload.length < 29) throw new Error("invalid");
    const iv = payload.subarray(0, 12);
    const tag = payload.subarray(12, 28);
    const ciphertext = payload.subarray(28);
    const decipher = createDecipheriv("aes-256-gcm", encryptionKey(secret), iv);
    decipher.setAuthTag(tag);
    claims = JSON.parse(
      Buffer.concat([decipher.update(ciphertext), decipher.final()]).toString("utf8"),
    ) as ClassroomAttemptSessionClaims;
  } catch {
    throw new Error("Invalid Classroom attempt session.");
  }

  const now = options.now ?? Math.floor(Date.now() / 1000);
  if (
    claims.version !== TOKEN_VERSION ||
    !claims.googleSubject ||
    !claims.accessCode ||
    !claims.rollNumber ||
    !claims.courseId ||
    !claims.itemId ||
    !claims.attachmentId ||
    !claims.submissionId ||
    !claims.attemptToken ||
    !Number.isInteger(claims.issuedAt) ||
    !Number.isInteger(claims.expiresAt) ||
    claims.issuedAt > now + 60 ||
    claims.expiresAt <= now ||
    claims.expiresAt - claims.issuedAt > MAX_SESSION_SECONDS
  ) {
    throw new Error("Classroom attempt session is invalid or expired.");
  }
  return claims;
}
