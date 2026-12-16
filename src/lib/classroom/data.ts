import "server-only";

import { createHash } from "node:crypto";
import type { ClassroomStudentAssessment } from "@/lib/classroom/student-backend";

export interface ClassroomStudentMapping {
  googleSubject: string;
  accessCode: string;
  rollNumber: string;
  updatedAt: string;
}

export interface ClassroomSubmissionRecord {
  attachmentId: string;
  submissionId: string;
  courseId: string;
  itemId: string;
  accessCode: string;
  rollNumber: string;
  googleSubject: string;
  googleEmail: string;
  assessment: ClassroomStudentAssessment;
  status: "started" | "submitted";
  responses?: Record<string, string | null>;
  score?: number;
  startedAt: string;
  submittedAt?: string;
  ttl: number;
}

function bucketName(): string {
  const value = process.env.CLASSROOM_DATA_BUCKET?.trim();
  if (!value) throw new Error("Classroom integration is missing CLASSROOM_DATA_BUCKET.");
  return value;
}

function supabaseUrl(): string {
  const value = process.env.SUPABASE_URL?.trim();
  if (!value) throw new Error("Classroom integration is missing SUPABASE_URL.");
  const url = new URL(value);
  if (process.env.NODE_ENV === "production" && url.protocol !== "https:") {
    throw new Error("SUPABASE_URL must use HTTPS in production.");
  }
  return `${url.origin}${url.pathname.replace(/\/$/, "")}`;
}

function supabaseSecretKey(): string {
  const value = process.env.SUPABASE_SECRET_KEY?.trim();
  if (!value) throw new Error("Classroom integration is missing SUPABASE_SECRET_KEY.");
  return value;
}

function encodeObjectPath(value: string): string {
  return value.split("/").map(encodeURIComponent).join("/");
}

function storageUrl(path: string): string {
  return `${supabaseUrl()}/storage/v1/${path}`;
}

function storageHeaders(init?: HeadersInit): Headers {
  const key = supabaseSecretKey();
  const headers = new Headers(init);
  headers.set("apikey", key);
  headers.set("Authorization", `Bearer ${key}`);
  return headers;
}

async function storageError(response: Response): Promise<Error> {
  return new Error(`Supabase Storage request failed with status ${response.status}.`);
}

function storageId(value: string): string {
  return createHash("sha256").update(value).digest("hex");
}

function mappingKey(googleSubject: string, accessCode: string): string {
  return `mappings/${storageId(googleSubject)}/${storageId(accessCode.trim().toUpperCase())}.json`;
}

function submissionPrefix(attachmentId: string): string {
  return `submissions/${storageId(attachmentId)}/`;
}

function submissionKey(attachmentId: string, submissionId: string): string {
  return `${submissionPrefix(attachmentId)}${storageId(submissionId)}.json`;
}

async function getJson<T>(key: string): Promise<T | null> {
  const response = await fetch(
    storageUrl(`object/${encodeURIComponent(bucketName())}/${encodeObjectPath(key)}`),
    { headers: storageHeaders(), cache: "no-store" },
  );
  if (response.status === 404) return null;
  if (!response.ok) throw await storageError(response);
  return response.json() as Promise<T>;
}

async function putJson(key: string, value: unknown): Promise<void> {
  const response = await fetch(
    storageUrl(`object/${encodeURIComponent(bucketName())}/${encodeObjectPath(key)}`),
    {
      method: "POST",
      headers: storageHeaders({
        "Content-Type": "application/json",
        "Cache-Control": "no-store",
        "x-upsert": "true",
      }),
      body: JSON.stringify(value),
      cache: "no-store",
    },
  );
  if (!response.ok) throw await storageError(response);
}

export async function getClassroomStudentMapping(
  googleSubject: string,
  accessCode: string,
): Promise<ClassroomStudentMapping | null> {
  return getJson<ClassroomStudentMapping>(mappingKey(googleSubject, accessCode));
}

export async function putClassroomStudentMapping(
  mapping: ClassroomStudentMapping,
): Promise<void> {
  await putJson(mappingKey(mapping.googleSubject, mapping.accessCode), mapping);
}

export async function getClassroomSubmission(
  attachmentId: string,
  submissionId: string,
): Promise<ClassroomSubmissionRecord | null> {
  return getJson<ClassroomSubmissionRecord>(submissionKey(attachmentId, submissionId));
}

export async function putClassroomSubmission(
  record: ClassroomSubmissionRecord,
): Promise<void> {
  await putJson(submissionKey(record.attachmentId, record.submissionId), record);
}

export async function listClassroomSubmissions(
  attachmentId: string,
): Promise<ClassroomSubmissionRecord[]> {
  const prefix = submissionPrefix(attachmentId);
  const keys: string[] = [];
  const limit = 1_000;
  let offset = 0;
  let page: Array<{ name?: string }>;
  do {
    const response = await fetch(
      storageUrl(`object/list/${encodeURIComponent(bucketName())}`),
      {
        method: "POST",
        headers: storageHeaders({ "Content-Type": "application/json" }),
        body: JSON.stringify({
          prefix,
          limit,
          offset,
          sortBy: { column: "name", order: "asc" },
        }),
        cache: "no-store",
      },
    );
    if (!response.ok) throw await storageError(response);
    page = await response.json() as Array<{ name?: string }>;
    keys.push(
      ...page
        .map((item) => item.name)
        .filter((name): name is string => typeof name === "string" && name.endsWith(".json"))
        .map((name) => `${prefix}${name}`),
    );
    offset += page.length;
  } while (page.length === limit);

  const records = await Promise.all(keys.map((key) => getJson<ClassroomSubmissionRecord>(key)));
  return records.filter((record): record is ClassroomSubmissionRecord => record !== null);
}
