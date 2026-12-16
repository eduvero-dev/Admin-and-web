import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  getClassroomStudentMapping,
  listClassroomSubmissions,
  putClassroomStudentMapping,
  type ClassroomSubmissionRecord,
} from "@/lib/classroom/data";

describe("Classroom Supabase storage", () => {
  beforeEach(() => {
    vi.stubEnv("CLASSROOM_DATA_BUCKET", "eduvero-classroom");
    vi.stubEnv("SUPABASE_URL", "https://example.supabase.co/");
    vi.stubEnv("SUPABASE_SECRET_KEY", "server-secret");
  });

  afterEach(() => {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
  });

  it("writes private mapping JSON through the native Storage API", async () => {
    const fetchMock = vi.fn().mockResolvedValue(new Response(null, { status: 200 }));
    vi.stubGlobal("fetch", fetchMock);

    await putClassroomStudentMapping({
      googleSubject: "google-user",
      accessCode: "abc123",
      rollNumber: "123456789",
      updatedAt: "2026-12-15T00:00:00.000Z",
    });

    expect(fetchMock).toHaveBeenCalledOnce();
    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(url).toMatch(
      /^https:\/\/example\.supabase\.co\/storage\/v1\/object\/eduvero-classroom\/mappings\/[a-f0-9]{64}\/[a-f0-9]{64}\.json$/,
    );
    expect(init.method).toBe("POST");
    expect(new Headers(init.headers).get("Authorization")).toBe("Bearer server-secret");
    expect(new Headers(init.headers).get("x-upsert")).toBe("true");
  });

  it("returns null when a private object does not exist", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(new Response(null, { status: 404 })),
    );

    await expect(getClassroomStudentMapping("missing-user", "missing-code")).resolves.toBeNull();
  });

  it("lists and loads submission records without duplicating the folder prefix", async () => {
    const record: ClassroomSubmissionRecord = {
      attachmentId: "attachment-1",
      submissionId: "submission-1",
      courseId: "course-1",
      itemId: "item-1",
      accessCode: "ABC123",
      rollNumber: "123456789",
      googleSubject: "google-user",
      googleEmail: "student@example.com",
      assessment: {} as ClassroomSubmissionRecord["assessment"],
      status: "started",
      startedAt: "2026-12-15T00:00:00.000Z",
      ttl: 1_797_292_800,
    };
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(
        Response.json([{ name: "submission.json", id: "object-id" }]),
      )
      .mockResolvedValueOnce(Response.json(record));
    vi.stubGlobal("fetch", fetchMock);

    await expect(listClassroomSubmissions("attachment-1")).resolves.toEqual([record]);

    const [listUrl, listInit] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(listUrl).toBe(
      "https://example.supabase.co/storage/v1/object/list/eduvero-classroom",
    );
    const prefix = (JSON.parse(String(listInit.body)) as { prefix: string }).prefix;
    const [objectUrl] = fetchMock.mock.calls[1] as [string, RequestInit];
    expect(objectUrl).toBe(
      `https://example.supabase.co/storage/v1/object/eduvero-classroom/${prefix}submission.json`,
    );
  });
});
