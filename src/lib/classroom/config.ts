export const CLASSROOM_OAUTH_SCOPES = [
  "openid",
  "email",
  "profile",
  "https://www.googleapis.com/auth/classroom.addons.teacher",
  "https://www.googleapis.com/auth/classroom.addons.student",
] as const;

export interface ClassroomServerConfig {
  clientId: string;
  clientSecret: string;
  sessionSecret: string;
  redirectUri?: string;
}

function parseAbsoluteUrl(value: string, label: string): URL {
  let url: URL;
  try {
    url = new URL(value);
  } catch {
    throw new Error(`${label} must be an absolute URL.`);
  }

  if (url.username || url.password || url.search || url.hash) {
    throw new Error(`${label} must not contain credentials, a query, or a fragment.`);
  }
  return url;
}

/**
 * Returns the canonical origin used in Google attachment iframe URLs.
 * Production deliberately refuses to trust the request Host header.
 */
export function getClassroomAppOrigin(requestOrigin?: string): string {
  const configured =
    process.env.CLASSROOM_APP_ORIGIN?.trim() ||
    process.env.NEXT_PUBLIC_APP_URL?.trim();

  if (process.env.NODE_ENV === "production" && !configured) {
    throw new Error(
      "Classroom integration is missing CLASSROOM_APP_ORIGIN or NEXT_PUBLIC_APP_URL.",
    );
  }

  const candidate = configured || requestOrigin;
  if (!candidate) throw new Error("Classroom application origin is not configured.");
  const url = parseAbsoluteUrl(candidate, "Classroom application origin");
  if (process.env.NODE_ENV === "production" && url.protocol !== "https:") {
    throw new Error("Classroom application origin must use HTTPS in production.");
  }
  if (url.pathname !== "/") {
    throw new Error("Classroom application origin must not include a path.");
  }
  return url.origin;
}

export function getClassroomServerConfig(): ClassroomServerConfig {
  const clientId = process.env.GOOGLE_CLASSROOM_CLIENT_ID?.trim();
  const clientSecret = process.env.GOOGLE_CLASSROOM_CLIENT_SECRET?.trim();
  const sessionSecret = process.env.CLASSROOM_SESSION_SECRET?.trim();
  const missing = [
    !clientId && "GOOGLE_CLASSROOM_CLIENT_ID",
    !clientSecret && "GOOGLE_CLASSROOM_CLIENT_SECRET",
    !sessionSecret && "CLASSROOM_SESSION_SECRET",
  ].filter(Boolean);

  if (missing.length > 0) {
    throw new Error(`Classroom integration is missing: ${missing.join(", ")}`);
  }

  if (sessionSecret!.length < 32) {
    throw new Error("CLASSROOM_SESSION_SECRET must be at least 32 characters.");
  }

  const redirectUriValue = process.env.GOOGLE_CLASSROOM_REDIRECT_URI?.trim();
  if (process.env.NODE_ENV === "production" && !redirectUriValue) {
    throw new Error(
      "Classroom integration is missing GOOGLE_CLASSROOM_REDIRECT_URI.",
    );
  }
  if (redirectUriValue) {
    const redirectUri = parseAbsoluteUrl(
      redirectUriValue,
      "GOOGLE_CLASSROOM_REDIRECT_URI",
    );
    if (redirectUri.pathname !== "/api/classroom/oauth/callback") {
      throw new Error(
        "GOOGLE_CLASSROOM_REDIRECT_URI must end with /api/classroom/oauth/callback.",
      );
    }
    if (process.env.NODE_ENV === "production" && redirectUri.protocol !== "https:") {
      throw new Error("GOOGLE_CLASSROOM_REDIRECT_URI must use HTTPS in production.");
    }
    if (
      process.env.NODE_ENV === "production" &&
      redirectUri.origin !== getClassroomAppOrigin()
    ) {
      throw new Error(
        "GOOGLE_CLASSROOM_REDIRECT_URI must use the configured Classroom application origin.",
      );
    }
  }

  return {
    clientId: clientId!,
    clientSecret: clientSecret!,
    sessionSecret: sessionSecret!,
    redirectUri: redirectUriValue || undefined,
  };
}
