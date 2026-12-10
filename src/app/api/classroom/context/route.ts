import { NextRequest, NextResponse } from "next/server";
import {
  ClassroomGoogleError,
  classroomGoogleRequest,
  getValidClassroomSession,
} from "@/lib/classroom/google";
import { classroomContextPath } from "@/lib/classroom/paths";
import { isClassroomItemType, type ClassroomAddOnContext } from "@/lib/classroom/types";

interface ContextRequestBody {
  courseId?: string;
  itemId?: string;
  itemType?: string;
  attachmentId?: string;
  addOnToken?: string;
  loginHint?: string;
  returnTo?: string;
}

function signInRequired(request: NextRequest, body: ContextRequestBody) {
  const signIn = new URL("/api/classroom/oauth/start", request.url);
  signIn.searchParams.set(
    "return_to",
    body.returnTo?.startsWith("/classroom/") && !body.returnTo.startsWith("//")
      ? body.returnTo
      : "/classroom/discovery",
  );
  if (body.loginHint?.trim()) {
    signIn.searchParams.set("login_hint", body.loginHint.trim());
  }
  return NextResponse.json(
    {
      error: "Sign in with the Google account currently open in Classroom.",
      code: "SIGN_IN_REQUIRED",
      signInUrl: signIn.pathname + signIn.search,
    },
    { status: 401, headers: { "Cache-Control": "no-store, private" } },
  );
}

export async function POST(request: NextRequest) {
  let body: ContextRequestBody = {};
  try {
    body = (await request.json()) as ContextRequestBody;
    if (
      !body.courseId ||
      !body.itemId ||
      !isClassroomItemType(body.itemType) ||
      (!body.attachmentId && !body.addOnToken)
    ) {
      return NextResponse.json({ error: "Invalid Classroom launch parameters." }, { status: 400 });
    }
    const session = await getValidClassroomSession();
    if (!session || (body.loginHint && session.identity.subject !== body.loginHint)) {
      return signInRequired(request, body);
    }

    const path = classroomContextPath(body.courseId, body.itemId, body.itemType, {
      attachmentId: body.attachmentId,
      addOnToken: body.addOnToken,
    });
    const context = await classroomGoogleRequest<ClassroomAddOnContext>(path);
    if (context.courseId !== body.courseId || context.itemId !== body.itemId) {
      return NextResponse.json(
        { error: "Google returned a Classroom context for a different assignment." },
        { status: 403, headers: { "Cache-Control": "no-store, private" } },
      );
    }
    const role = context.teacherContext ? "teacher" : context.studentContext ? "student" : null;
    if (!role) {
      return NextResponse.json({ error: "Google did not return a teacher or student role." }, { status: 403 });
    }
    return NextResponse.json(
      { identity: session.identity, context, role },
      { headers: { "Cache-Control": "no-store, private" } },
    );
  } catch (error) {
    if (error instanceof ClassroomGoogleError && error.status === 401) {
      return signInRequired(request, body);
    }
    const message = error instanceof Error ? error.message : "Unable to validate Classroom context.";
    const status = error instanceof ClassroomGoogleError && error.status < 500
      ? error.status
      : 502;
    return NextResponse.json(
      { error: message },
      { status, headers: { "Cache-Control": "no-store, private" } },
    );
  }
}
