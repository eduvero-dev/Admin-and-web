import { afterEach, describe, expect, it, vi } from "vitest";
import {
  getClassroomAppOrigin,
  getClassroomServerConfig,
} from "@/lib/classroom/config";

afterEach(() => {
  vi.unstubAllEnvs();
});

describe("getClassroomAppOrigin", () => {
  it("uses the configured canonical HTTPS origin in production", () => {
    vi.stubEnv("NODE_ENV", "production");
    vi.stubEnv("CLASSROOM_APP_ORIGIN", "https://app.eduvero.com/");

    expect(getClassroomAppOrigin("https://untrusted.example")).toBe(
      "https://app.eduvero.com",
    );
  });

  it("does not trust a request origin fallback in production", () => {
    vi.stubEnv("NODE_ENV", "production");
    vi.stubEnv("CLASSROOM_APP_ORIGIN", "");
    vi.stubEnv("NEXT_PUBLIC_APP_URL", "");

    expect(() => getClassroomAppOrigin("https://untrusted.example")).toThrow(
      "Classroom integration is missing",
    );
  });

  it("rejects a non-HTTPS production origin", () => {
    vi.stubEnv("NODE_ENV", "production");
    vi.stubEnv("CLASSROOM_APP_ORIGIN", "http://app.eduvero.com");

    expect(() => getClassroomAppOrigin()).toThrow("must use HTTPS");
  });
});

describe("getClassroomServerConfig", () => {
  it("rejects a weak session secret", () => {
    vi.stubEnv("GOOGLE_CLASSROOM_CLIENT_ID", "client-id");
    vi.stubEnv("GOOGLE_CLASSROOM_CLIENT_SECRET", "client-secret");
    vi.stubEnv("CLASSROOM_SESSION_SECRET", "too-short");

    expect(() => getClassroomServerConfig()).toThrow("at least 32 characters");
  });

  it("requires an explicit callback URL in production", () => {
    vi.stubEnv("NODE_ENV", "production");
    vi.stubEnv("GOOGLE_CLASSROOM_CLIENT_ID", "client-id");
    vi.stubEnv("GOOGLE_CLASSROOM_CLIENT_SECRET", "client-secret");
    vi.stubEnv("CLASSROOM_SESSION_SECRET", "x".repeat(32));
    vi.stubEnv("CLASSROOM_APP_ORIGIN", "https://app.eduvero.com");
    vi.stubEnv("GOOGLE_CLASSROOM_REDIRECT_URI", "");

    expect(() => getClassroomServerConfig()).toThrow(
      "missing GOOGLE_CLASSROOM_REDIRECT_URI",
    );
  });

  it("requires the production callback and application origins to match", () => {
    vi.stubEnv("NODE_ENV", "production");
    vi.stubEnv("GOOGLE_CLASSROOM_CLIENT_ID", "client-id");
    vi.stubEnv("GOOGLE_CLASSROOM_CLIENT_SECRET", "client-secret");
    vi.stubEnv("CLASSROOM_SESSION_SECRET", "x".repeat(32));
    vi.stubEnv("CLASSROOM_APP_ORIGIN", "https://app.eduvero.com");
    vi.stubEnv(
      "GOOGLE_CLASSROOM_REDIRECT_URI",
      "https://other.example/api/classroom/oauth/callback",
    );

    expect(() => getClassroomServerConfig()).toThrow(
      "must use the configured Classroom application origin",
    );
  });
});
