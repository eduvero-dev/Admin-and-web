import { describe, expect, it } from "vitest";
import { buildAddOnAttachment } from "@/lib/classroom/attachment";

describe("buildAddOnAttachment", () => {
  it("builds an activity attachment with stable view URLs", () => {
    expect(
      buildAddOnAttachment({
        origin: "https://app.eduvero.com/",
        title: "  Fractions check  ",
        assessmentCode: " ab 12 ",
      }),
    ).toEqual({
      title: "Fractions check",
      maxPoints: 100,
      teacherViewUri: {
        uri: "https://app.eduvero.com/classroom/teacher?assessmentCode=AB+12",
      },
      studentViewUri: {
        uri: "https://app.eduvero.com/classroom/student?assessmentCode=AB+12",
      },
      studentWorkReviewUri: {
        uri: "https://app.eduvero.com/classroom/review?assessmentCode=AB+12",
      },
    });
  });

  it("rejects empty identifiers", () => {
    expect(() =>
      buildAddOnAttachment({
        origin: "https://app.eduvero.com",
        title: "",
        assessmentCode: "A1",
      }),
    ).toThrow("Attachment title");
    expect(() =>
      buildAddOnAttachment({
        origin: "https://app.eduvero.com",
        title: "Title",
        assessmentCode: "",
      }),
    ).toThrow("Assessment code");
  });
});
