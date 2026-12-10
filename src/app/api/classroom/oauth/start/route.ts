import { createHash, randomBytes } from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import {
  CLASSROOM_OAUTH_SCOPES,
  getClassroomServerConfig,
} from "@/lib/classroom/config";
import { writeOAuthState } from "@/lib/classroom/session";

function safeReturnTo(value: string | null): string {
  return value?.startsWith("/classroom/") && !value.startsWith("//")
    ? value
    : "/classroom/discovery";
}

export async function GET(request: NextRequest) {
  try {
    const config = getClassroomServerConfig();
    const nonce = randomBytes(24).toString("base64url");
    const codeVerifier = randomBytes(48).toString("base64url");
    const codeChallenge = createHash("sha256")
      .update(codeVerifier)
      .digest("base64url");
    const returnTo = safeReturnTo(request.nextUrl.searchParams.get("return_to"));
    const redirectUri =
      config.redirectUri || new URL("/api/classroom/oauth/callback", request.url).toString();

    await writeOAuthState({ nonce, returnTo }, codeVerifier);

    const authorizationUrl = new URL("https://accounts.google.com/o/oauth2/v2/auth");
    authorizationUrl.search = new URLSearchParams({
      client_id: config.clientId,
      redirect_uri: redirectUri,
      response_type: "code",
      scope: CLASSROOM_OAUTH_SCOPES.join(" "),
      access_type: "offline",
      include_granted_scopes: "true",
      state: nonce,
      code_challenge: codeChallenge,
      code_challenge_method: "S256",
      prompt: "consent",
    }).toString();

    const loginHint = request.nextUrl.searchParams.get("login_hint")?.trim();
    if (loginHint) authorizationUrl.searchParams.set("login_hint", loginHint);

    return NextResponse.redirect(authorizationUrl);
  } catch (error) {
    return NextResponse.json(
      {
        error: error instanceof Error ? error.message : "Classroom sign-in is unavailable.",
        code: "CLASSROOM_NOT_CONFIGURED",
      },
      { status: 503 },
    );
  }
}
