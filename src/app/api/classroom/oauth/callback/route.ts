import { NextRequest, NextResponse } from "next/server";
import {
  getClassroomAppOrigin,
  getClassroomServerConfig,
} from "@/lib/classroom/config";
import { exchangeAuthorizationCode } from "@/lib/classroom/google";
import { buildClassroomOAuthCompletionHtml } from "@/lib/classroom/oauth-complete";
import {
  consumeOAuthState,
  writeClassroomSession,
} from "@/lib/classroom/session";

export async function GET(request: NextRequest) {
  const { state: savedState, codeVerifier } = await consumeOAuthState();
  const returnedState = request.nextUrl.searchParams.get("state");
  const code = request.nextUrl.searchParams.get("code");
  const oauthError = request.nextUrl.searchParams.get("error");
  const returnTo = savedState?.returnTo || "/classroom/discovery";

  const complete = (error?: string) =>
    new NextResponse(
      buildClassroomOAuthCompletionHtml({
        origin: getClassroomAppOrigin(request.nextUrl.origin),
        returnTo,
        error,
      }),
      {
        status: error ? 400 : 200,
        headers: {
          "Content-Type": "text/html; charset=utf-8",
          "Cache-Control": "no-store, private",
        },
      },
    );

  if (oauthError) {
    return complete(oauthError);
  }
  if (!savedState || !codeVerifier || !returnedState || returnedState !== savedState.nonce || !code) {
    return complete("invalid_oauth_state");
  }

  try {
    const config = getClassroomServerConfig();
    const redirectUri =
      config.redirectUri || new URL("/api/classroom/oauth/callback", request.url).toString();
    const session = await exchangeAuthorizationCode(code, codeVerifier, redirectUri);
    await writeClassroomSession(session);
    return complete();
  } catch (error) {
    return complete(error instanceof Error ? error.message : "google_sign_in_failed");
  }
}
