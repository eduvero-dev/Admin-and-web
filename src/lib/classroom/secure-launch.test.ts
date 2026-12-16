import { describe, expect, it } from "vitest";
import {
  createClassroomSecureLaunchToken,
  verifyClassroomSecureLaunchToken,
} from "@/lib/classroom/secure-launch";

const input = {
  googleSubject: "google-user-1",
  assessmentCode: " ab12 ",
  courseId: "course-1",
  itemId: "item-1",
  attachmentId: "attachment-1",
  submissionId: "submission-1",
};

describe("Classroom secure launch tokens", () => {
  it("signs and verifies a short-lived launch", () => {
    const token = createClassroomSecureLaunchToken(input, "test-secret", {
      now: 1_000,
      ttlSeconds: 300,
    });
    const claims = verifyClassroomSecureLaunchToken(token, "test-secret", {
      now: 1_100,
    });

    expect(claims.assessmentCode).toBe("AB12");
    expect(claims.googleSubject).toBe(input.googleSubject);
    expect(claims.expiresAt).toBe(1_300);
  });

  it("rejects tampered, expired, and overlong launches", () => {
    const token = createClassroomSecureLaunchToken(input, "test-secret", {
      now: 1_000,
      ttlSeconds: 60,
    });

    expect(() => verifyClassroomSecureLaunchToken(`${token}x`, "test-secret", { now: 1_010 }))
      .toThrow("Invalid secure launch token");
    expect(() => verifyClassroomSecureLaunchToken(token, "test-secret", { now: 1_060 }))
      .toThrow("invalid or expired");
    expect(() => createClassroomSecureLaunchToken(input, "test-secret", { ttlSeconds: 601 }))
      .toThrow("between 1 and 600");
  });
});
