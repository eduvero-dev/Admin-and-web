import { describe, expect, it } from "vitest";
import {
  classroomAttemptIdempotencyKey,
  isValidClassroomRollNumber,
  normalizeClassroomRollNumber,
} from "@/lib/classroom/student-backend";

describe("Classroom student backend helpers", () => {
  it("normalizes and validates Eduvero roll numbers", () => {
    expect(normalizeClassroomRollNumber("  edu-12345  ")).toBe("EDU-12345");
    expect(isValidClassroomRollNumber("edu-12345")).toBe(true);
    expect(isValidClassroomRollNumber("EDU-1234")).toBe(false);
    expect(isValidClassroomRollNumber("teacher@example.com")).toBe(false);
  });

  it("creates stable, context-bound submission idempotency keys", () => {
    const context = {
      googleSubject: "subject-1",
      attachmentId: "attachment-1",
      submissionId: "submission-1",
      accessCode: "abc-123",
    };
    const key = classroomAttemptIdempotencyKey(context, "secret");

    expect(classroomAttemptIdempotencyKey(context, "secret")).toBe(key);
    expect(
      classroomAttemptIdempotencyKey(
        { ...context, submissionId: "submission-2" },
        "secret",
      ),
    ).not.toBe(key);
  });
});
