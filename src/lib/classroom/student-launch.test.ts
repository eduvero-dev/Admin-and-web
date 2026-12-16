import { describe, expect, it } from "vitest";
import {
  buildClassroomAttemptUrl,
  validateClassroomStudentLaunch,
} from "@/lib/classroom/student-launch";

const request = {
  courseId: "course-1",
  itemId: "item-1",
  itemType: "courseWork",
  attachmentId: "attachment-1",
  submissionId: "submission-1",
  assessmentCode: " ab12 ",
};

const context = {
  courseId: "course-1",
  itemId: "item-1",
  supportsStudentWork: true,
  studentContext: { submissionId: "submission-1" },
};

describe("Classroom student launch validation", () => {
  it("uses the Google context as the authoritative submission", () => {
    expect(validateClassroomStudentLaunch(request, context)).toEqual({
      courseId: "course-1",
      itemId: "item-1",
      itemType: "courseWork",
      attachmentId: "attachment-1",
      submissionId: "submission-1",
      assessmentCode: "AB12",
    });
  });

  it("rejects role, assignment, and submission mismatches", () => {
    expect(() => validateClassroomStudentLaunch(request, {
      ...context,
      studentContext: undefined,
      teacherContext: {},
    })).toThrow("Only a student");

    expect(() => validateClassroomStudentLaunch(request, {
      ...context,
      courseId: "other-course",
    })).toThrow("different Classroom assignment");

    expect(() => validateClassroomStudentLaunch({
      ...request,
      submissionId: "other-submission",
    }, context)).toThrow("does not match");
  });

  it("builds a same-origin in-iframe attempt URL", () => {
    const url = new URL(buildClassroomAttemptUrl("https://app.eduvero.com", "signed.token"));
    expect(url.origin).toBe("https://app.eduvero.com");
    expect(url.pathname).toBe("/classroom/attempt");
    expect(url.searchParams.get("token")).toBe("signed.token");
  });
});
