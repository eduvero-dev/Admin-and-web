import { describe, expect, it } from "vitest";
import {
  ClassroomLaunchError,
  classroomReturnPath,
  parseClassroomLaunchParams,
} from "@/lib/classroom/launch";

describe("parseClassroomLaunchParams", () => {
  it("parses and normalizes a valid student launch", () => {
    const params = new URLSearchParams({
      courseId: "course-1",
      itemId: "item-2",
      itemType: "courseWork",
      attachmentId: "attachment-3",
      submissionId: "submission-4",
      assessmentCode: " ab12 ",
      login_hint: "google-hint",
    });
    expect(
      parseClassroomLaunchParams(params, {
        requireAttachment: true,
        requireSubmission: true,
      }),
    ).toEqual({
      courseId: "course-1",
      itemId: "item-2",
      itemType: "courseWork",
      attachmentId: "attachment-3",
      submissionId: "submission-4",
      assessmentCode: "AB12",
      loginHint: "google-hint",
      addOnToken: undefined,
    });
  });

  it("rejects launches outside the supported Classroom item types", () => {
    const params = new URLSearchParams({
      courseId: "course-1",
      itemId: "item-2",
      itemType: "invalid",
    });
    expect(() => parseClassroomLaunchParams(params)).toThrow(ClassroomLaunchError);
  });

  it("requires an attachment and submission when the view needs them", () => {
    const params = new URLSearchParams({
      courseId: "course-1",
      itemId: "item-2",
      itemType: "courseWork",
    });
    expect(() => parseClassroomLaunchParams(params, { requireAttachment: true })).toThrow(
      "attachment identifier",
    );
    params.set("attachmentId", "attachment-3");
    expect(() => parseClassroomLaunchParams(params, { requireSubmission: true })).toThrow(
      "submission identifier",
    );
  });
});

describe("classroomReturnPath", () => {
  it("preserves the iframe launch query", () => {
    const params = new URLSearchParams({ courseId: "1", itemId: "2" });
    expect(classroomReturnPath("/classroom/student", params)).toBe(
      "/classroom/student?courseId=1&itemId=2",
    );
  });
});
