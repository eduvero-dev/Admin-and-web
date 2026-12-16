import { describe, expect, it } from "vitest";
import {
  buildClassroomOAuthCompletionHtml,
  CLASSROOM_OAUTH_COMPLETE_MESSAGE,
} from "@/lib/classroom/oauth-complete";

describe("buildClassroomOAuthCompletionHtml", () => {
  it("posts a completion message only to the current app origin", () => {
    const html = buildClassroomOAuthCompletionHtml({
      origin: "https://staging.example.test/callback",
      returnTo: "/classroom/student?attachmentId=123",
    });

    expect(html).toContain(CLASSROOM_OAUTH_COMPLETE_MESSAGE);
    expect(html).toContain('"https://staging.example.test"');
    expect(html).toContain("/classroom/student?attachmentId=123");
    expect(html).toContain("window.close()");
  });

  it("falls back to discovery and script-escapes untrusted text", () => {
    const html = buildClassroomOAuthCompletionHtml({
      origin: "https://staging.example.test",
      returnTo: "https://attacker.example/",
      error: "failed </script><script>alert(1)</script>",
    });

    expect(html).toContain("/classroom/discovery");
    expect(html).not.toContain("</script><script>alert(1)</script>");
    expect(html).toContain("\\u003c/script>");
  });
});
