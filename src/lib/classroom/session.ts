import {
  createCipheriv,
  createDecipheriv,
  createHash,
  randomBytes,
} from "node:crypto";
import { cookies } from "next/headers";
import { getClassroomServerConfig } from "@/lib/classroom/config";
import type { ClassroomIdentity } from "@/lib/classroom/types";

const SESSION_COOKIE = "eduvero_classroom_session";
const OAUTH_STATE_COOKIE = "eduvero_classroom_oauth_state";
const PKCE_COOKIE = "eduvero_classroom_pkce";

const cookieOptions = {
  httpOnly: true,
  secure: process.env.NODE_ENV === "production",
  // Classroom renders the app cross-site in an iframe. Production cookies
  // therefore need SameSite=None; Secure. Local HTTP development cannot use
  // Secure cookies, so it intentionally remains Lax outside production.
  sameSite: process.env.NODE_ENV === "production" ? ("none" as const) : ("lax" as const),
  path: "/",
};

export interface ClassroomSession {
  identity: ClassroomIdentity;
  accessToken: string;
  refreshToken?: string;
  expiresAt: number;
  scopes: string[];
}

interface OAuthState {
  nonce: string;
  returnTo: string;
}

function encryptionKey(): Buffer {
  return createHash("sha256")
    .update(getClassroomServerConfig().sessionSecret)
    .digest();
}

function seal(value: unknown): string {
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", encryptionKey(), iv);
  const ciphertext = Buffer.concat([
    cipher.update(JSON.stringify(value), "utf8"),
    cipher.final(),
  ]);
  const tag = cipher.getAuthTag();
  return Buffer.concat([iv, tag, ciphertext]).toString("base64url");
}

function unseal<T>(value: string | undefined): T | null {
  if (!value) return null;
  try {
    const payload = Buffer.from(value, "base64url");
    const iv = payload.subarray(0, 12);
    const tag = payload.subarray(12, 28);
    const ciphertext = payload.subarray(28);
    const decipher = createDecipheriv("aes-256-gcm", encryptionKey(), iv);
    decipher.setAuthTag(tag);
    const plaintext = Buffer.concat([
      decipher.update(ciphertext),
      decipher.final(),
    ]).toString("utf8");
    return JSON.parse(plaintext) as T;
  } catch {
    return null;
  }
}

export async function writeClassroomSession(session: ClassroomSession): Promise<void> {
  const store = await cookies();
  store.set(SESSION_COOKIE, seal(session), {
    ...cookieOptions,
    maxAge: 60 * 60 * 24 * 30,
  });
}

export async function readClassroomSession(): Promise<ClassroomSession | null> {
  const store = await cookies();
  return unseal<ClassroomSession>(store.get(SESSION_COOKIE)?.value);
}

export async function clearClassroomSession(): Promise<void> {
  const store = await cookies();
  store.delete(SESSION_COOKIE);
}

export async function writeOAuthState(
  state: OAuthState,
  codeVerifier: string,
): Promise<void> {
  const store = await cookies();
  const options = { ...cookieOptions, maxAge: 10 * 60 };
  store.set(OAUTH_STATE_COOKIE, seal(state), options);
  store.set(PKCE_COOKIE, seal(codeVerifier), options);
}

export async function consumeOAuthState(): Promise<{
  state: OAuthState | null;
  codeVerifier: string | null;
}> {
  const store = await cookies();
  const state = unseal<OAuthState>(store.get(OAUTH_STATE_COOKIE)?.value);
  const codeVerifier = unseal<string>(store.get(PKCE_COOKIE)?.value);
  store.delete(OAUTH_STATE_COOKIE);
  store.delete(PKCE_COOKIE);
  return { state, codeVerifier };
}
