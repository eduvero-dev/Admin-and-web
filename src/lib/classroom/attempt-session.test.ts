import { describe, expect, it } from "vitest";
import {
  createClassroomAttemptSessionToken,
  verifyClassroomAttemptSessionToken,
} from "@/lib/classroom/attempt-session";

const secret = "s".repeat(64);
const input = {
  googleSubject: "google-subject",
  accessCode: "abc-123",
  rollNumber: "edu-12345",
  courseId: "course-1",
  itemId: "item-1",
  attachmentId: "attachment-1",
  submissionId: "submission-1",
  attemptToken: "opaque-backend-attempt-token",
  expiresAt: 10_000,
};

describe("Classroom attempt sessions", () => {
  it("encrypts and verifies account-bound attempt claims", () => {
    const token = createClassroomAttemptSessionToken(input, secret, { now: 1_000 });
    const claims = verifyClassroomAttemptSessionToken(token, secret, { now: 1_001 });

    expect(token).not.toContain(input.attemptToken);
    expect(claims).toMatchObject({
      ...input,
      accessCode: "ABC-123",
      rollNumber: "EDU-12345",
      issuedAt: 1_000,
    });
  });

  it("rejects tampered and expired tokens", () => {
    const token = createClassroomAttemptSessionToken(input, secret, { now: 1_000 });
    const replacement = token.endsWith("A") ? "B" : "A";

    expect(() =>
      verifyClassroomAttemptSessionToken(`${token.slice(0, -1)}${replacement}`, secret, {
        now: 1_001,
      }),
    ).toThrow("Invalid Classroom attempt session");
    expect(() =>
      verifyClassroomAttemptSessionToken(token, secret, { now: 10_000 }),
    ).toThrow("invalid or expired");
  });
});
