import {
  createHmac,
  randomBytes,
  timingSafeEqual,
} from "node:crypto";

const TOKEN_VERSION = 1;
const DEFAULT_TTL_SECONDS = 5 * 60;
const MAX_TTL_SECONDS = 10 * 60;

export interface ClassroomSecureLaunchClaims {
  version: typeof TOKEN_VERSION;
  googleSubject: string;
  assessmentCode: string;
  courseId: string;
  itemId: string;
  attachmentId: string;
  submissionId: string;
  issuedAt: number;
  expiresAt: number;
  nonce: string;
}

export type ClassroomSecureLaunchInput = Omit<
  ClassroomSecureLaunchClaims,
  "version" | "issuedAt" | "expiresAt" | "nonce"
>;

function encode(value: string): string {
  return Buffer.from(value, "utf8").toString("base64url");
}

function sign(encodedPayload: string, secret: string): string {
  return createHmac("sha256", secret).update(encodedPayload).digest("base64url");
}

function required(value: string, label: string): string {
  const normalized = value.trim();
  if (!normalized) throw new Error(`${label} is required.`);
  return normalized;
}

export function createClassroomSecureLaunchToken(
  input: ClassroomSecureLaunchInput,
  secret: string,
  options: { now?: number; ttlSeconds?: number } = {},
): string {
  const normalizedSecret = required(secret, "Launch signing secret");
  const now = options.now ?? Math.floor(Date.now() / 1000);
  const ttlSeconds = options.ttlSeconds ?? DEFAULT_TTL_SECONDS;
  if (!Number.isInteger(ttlSeconds) || ttlSeconds < 1 || ttlSeconds > MAX_TTL_SECONDS) {
    throw new Error(`Launch token TTL must be between 1 and ${MAX_TTL_SECONDS} seconds.`);
  }

  const claims: ClassroomSecureLaunchClaims = {
    version: TOKEN_VERSION,
    googleSubject: required(input.googleSubject, "Google subject"),
    assessmentCode: required(input.assessmentCode, "Assessment code").toUpperCase(),
    courseId: required(input.courseId, "Course ID"),
    itemId: required(input.itemId, "Item ID"),
    attachmentId: required(input.attachmentId, "Attachment ID"),
    submissionId: required(input.submissionId, "Submission ID"),
    issuedAt: now,
    expiresAt: now + ttlSeconds,
    nonce: randomBytes(16).toString("base64url"),
  };
  const encodedPayload = encode(JSON.stringify(claims));
  return `${encodedPayload}.${sign(encodedPayload, normalizedSecret)}`;
}

export function verifyClassroomSecureLaunchToken(
  token: string,
  secret: string,
  options: { now?: number } = {},
): ClassroomSecureLaunchClaims {
  const normalizedSecret = required(secret, "Launch signing secret");
  const [encodedPayload, providedSignature, extra] = token.split(".");
  if (!encodedPayload || !providedSignature || extra) {
    throw new Error("Invalid secure launch token.");
  }

  const expectedSignature = sign(encodedPayload, normalizedSecret);
  const expected = Buffer.from(expectedSignature);
  const provided = Buffer.from(providedSignature);
  if (expected.length !== provided.length || !timingSafeEqual(expected, provided)) {
    throw new Error("Invalid secure launch token.");
  }

  let claims: ClassroomSecureLaunchClaims;
  try {
    claims = JSON.parse(Buffer.from(encodedPayload, "base64url").toString("utf8"));
  } catch {
    throw new Error("Invalid secure launch token.");
  }

  const now = options.now ?? Math.floor(Date.now() / 1000);
  if (
    claims.version !== TOKEN_VERSION ||
    !claims.googleSubject ||
    !claims.assessmentCode ||
    !claims.courseId ||
    !claims.itemId ||
    !claims.attachmentId ||
    !claims.submissionId ||
    !claims.nonce ||
    !Number.isInteger(claims.issuedAt) ||
    !Number.isInteger(claims.expiresAt) ||
    claims.issuedAt > now + 60 ||
    claims.expiresAt <= now ||
    claims.expiresAt - claims.issuedAt > MAX_TTL_SECONDS
  ) {
    throw new Error("Secure launch token is invalid or expired.");
  }

  return claims;
}
