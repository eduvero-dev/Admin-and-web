import { getClassroomServerConfig } from "@/lib/classroom/config";
import {
  readClassroomSession,
  writeClassroomSession,
  type ClassroomSession,
} from "@/lib/classroom/session";

const GOOGLE_TOKEN_ENDPOINT = "https://oauth2.googleapis.com/token";
const GOOGLE_USERINFO_ENDPOINT = "https://openidconnect.googleapis.com/v1/userinfo";
const CLASSROOM_API = "https://classroom.googleapis.com";

interface GoogleTokenResponse {
  access_token: string;
  expires_in: number;
  refresh_token?: string;
  scope?: string;
  id_token?: string;
  token_type: string;
}

interface GoogleUserInfo {
  sub: string;
  email: string;
  email_verified?: boolean;
  name?: string;
  picture?: string;
}

export class ClassroomGoogleError extends Error {
  constructor(
    message: string,
    public readonly status: number,
  ) {
    super(message);
    this.name = "ClassroomGoogleError";
  }
}

async function parseGoogleError(response: Response): Promise<string> {
  const body = await response.text();
  try {
    const parsed = JSON.parse(body) as { error_description?: string; error?: { message?: string } | string };
    if (typeof parsed.error === "string") return parsed.error_description || parsed.error;
    return parsed.error?.message || parsed.error_description || body;
  } catch {
    return body || `Google request failed with ${response.status}`;
  }
}

export async function exchangeAuthorizationCode(
  code: string,
  codeVerifier: string,
  redirectUri: string,
): Promise<ClassroomSession> {
  const config = getClassroomServerConfig();
  const response = await fetch(GOOGLE_TOKEN_ENDPOINT, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      client_id: config.clientId,
      client_secret: config.clientSecret,
      code,
      code_verifier: codeVerifier,
      grant_type: "authorization_code",
      redirect_uri: redirectUri,
    }),
    cache: "no-store",
  });
  if (!response.ok) {
    throw new ClassroomGoogleError(await parseGoogleError(response), response.status);
  }
  const token = (await response.json()) as GoogleTokenResponse;

  const userResponse = await fetch(GOOGLE_USERINFO_ENDPOINT, {
    headers: { Authorization: `Bearer ${token.access_token}` },
    cache: "no-store",
  });
  if (!userResponse.ok) {
    throw new ClassroomGoogleError(
      await parseGoogleError(userResponse),
      userResponse.status,
    );
  }
  const user = (await userResponse.json()) as GoogleUserInfo;
  if (!user.sub || !user.email || user.email_verified === false) {
    throw new Error("Google did not return a verified account identity.");
  }

  return {
    identity: {
      subject: user.sub,
      email: user.email,
      name: user.name,
      picture: user.picture,
    },
    accessToken: token.access_token,
    refreshToken: token.refresh_token,
    expiresAt: Date.now() + token.expires_in * 1000,
    scopes: token.scope?.split(/\s+/).filter(Boolean) || [],
  };
}

async function refreshSession(session: ClassroomSession): Promise<ClassroomSession> {
  if (!session.refreshToken) {
    throw new ClassroomGoogleError("Google session expired. Sign in again.", 401);
  }
  const config = getClassroomServerConfig();
  const response = await fetch(GOOGLE_TOKEN_ENDPOINT, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      client_id: config.clientId,
      client_secret: config.clientSecret,
      refresh_token: session.refreshToken,
      grant_type: "refresh_token",
    }),
    cache: "no-store",
  });
  if (!response.ok) {
    const message = await parseGoogleError(response);
    throw new ClassroomGoogleError(
      `Google session expired. Sign in again. (${message})`,
      401,
    );
  }
  const token = (await response.json()) as GoogleTokenResponse;
  const next = {
    ...session,
    accessToken: token.access_token,
    expiresAt: Date.now() + token.expires_in * 1000,
    scopes: token.scope?.split(/\s+/).filter(Boolean) || session.scopes,
  };
  await writeClassroomSession(next);
  return next;
}

export async function getValidClassroomSession(): Promise<ClassroomSession | null> {
  const session = await readClassroomSession();
  if (!session) return null;
  if (session.expiresAt > Date.now() + 60_000) return session;
  return refreshSession(session);
}

export async function classroomGoogleRequest<T>(
  path: string,
  init: RequestInit = {},
): Promise<T> {
  const session = await getValidClassroomSession();
  if (!session) {
    throw new ClassroomGoogleError("Google sign-in is required.", 401);
  }
  const response = await fetch(`${CLASSROOM_API}${path}`, {
    ...init,
    headers: {
      Accept: "application/json",
      Authorization: `Bearer ${session.accessToken}`,
      ...(init.body ? { "Content-Type": "application/json" } : {}),
      ...init.headers,
    },
    cache: "no-store",
  });
  if (!response.ok) {
    throw new ClassroomGoogleError(await parseGoogleError(response), response.status);
  }
  if (response.status === 204) return {} as T;
  return (await response.json()) as T;
}
