import { describe, expect, it } from "vitest";
import {
  classroomAttachmentsPath,
  classroomContextPath,
  classroomItemBasePath,
} from "@/lib/classroom/paths";

describe("Classroom REST paths", () => {
  it.each([
    ["announcements", "announcements"],
    ["courseWork", "courseWork"],
    ["courseWorkMaterials", "courseWorkMaterials"],
  ] as const)("maps %s to the matching Google resource", (itemType, segment) => {
    expect(classroomItemBasePath("course / 1", "item / 2", itemType)).toBe(
      `/v1/courses/course%20%2F%201/${segment}/item%20%2F%202`,
    );
  });

  it("adds only supplied context parameters", () => {
    expect(
      classroomContextPath("c", "i", "courseWork", {
        attachmentId: "a 1",
        addOnToken: "token+value",
      }),
    ).toBe(
      "/v1/courses/c/courseWork/i/addOnContext?attachmentId=a+1&addOnToken=token%2Bvalue",
    );
  });

  it("includes the discovery token when creating attachments", () => {
    expect(classroomAttachmentsPath("c", "i", "courseWork", "token+value")).toBe(
      "/v1/courses/c/courseWork/i/addOnAttachments?addOnToken=token%2Bvalue",
    );
  });
});
