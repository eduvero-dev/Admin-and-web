"use client";

import { usePathname, useSearchParams } from "next/navigation";
import { useEffect, useMemo, useState, type ReactNode } from "react";
import {
  classroomReturnPath,
  parseClassroomLaunchParams,
} from "@/lib/classroom/launch";
import {
  CLASSROOM_OAUTH_COMPLETE_MESSAGE,
  type ClassroomOAuthCompletion,
} from "@/lib/classroom/oauth-complete";
import type {
  ClassroomApiError,
  ClassroomContextResponse,
  ClassroomLaunchParams,
} from "@/lib/classroom/types";
import {
  ClassroomCard,
  ClassroomShell,
  ClassroomStatus,
} from "@/components/classroom/ClassroomShell";

export function ClassroomLaunchGate({
  expectedRole,
  requireAttachment = true,
  requireSubmission = false,
  children,
}: {
  expectedRole: "teacher" | "student";
  requireAttachment?: boolean;
  requireSubmission?: boolean;
  children: (value: {
    launch: ClassroomLaunchParams;
    classroom: ClassroomContextResponse;
  }) => ReactNode;
}) {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const [classroom, setClassroom] = useState<ClassroomContextResponse | null>(null);
  const [error, setError] = useState<ClassroomApiError | null>(null);
  const [loading, setLoading] = useState(true);
  const [authRevision, setAuthRevision] = useState(0);

  const launchResult = useMemo(() => {
    try {
      return {
        launch: parseClassroomLaunchParams(searchParams, {
          requireAttachment,
          requireSubmission,
        }),
        error: null,
      };
    } catch (launchError) {
      return {
        launch: null,
        error:
          launchError instanceof Error
            ? launchError.message
            : "Invalid Google Classroom launch.",
      };
    }
  }, [searchParams, requireAttachment, requireSubmission]);

  useEffect(() => {
    if (!launchResult.launch) {
      setLoading(false);
      return;
    }
    const controller = new AbortController();
    setLoading(true);
    setError(null);
    fetch("/api/classroom/context", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        ...launchResult.launch,
        returnTo: classroomReturnPath(pathname, searchParams),
      }),
      cache: "no-store",
      signal: controller.signal,
    })
      .then(async (response) => {
        const body = (await response.json()) as ClassroomContextResponse | ClassroomApiError;
        if (!response.ok) throw body;
        return body as ClassroomContextResponse;
      })
      .then((body) => {
        if (body.role !== expectedRole) {
          throw { error: `This view is only available to a course ${expectedRole}.` } satisfies ClassroomApiError;
        }
        setClassroom(body);
      })
      .catch((requestError: ClassroomApiError | DOMException) => {
        if (requestError instanceof DOMException && requestError.name === "AbortError") return;
        setError(
          "error" in requestError
            ? requestError
            : { error: "Unable to validate this Classroom launch." },
        );
      })
      .finally(() => setLoading(false));
    return () => controller.abort();
  }, [expectedRole, launchResult.launch, pathname, searchParams, authRevision]);

  useEffect(() => {
    const handleOAuthCompletion = (event: MessageEvent<unknown>) => {
      if (event.origin !== window.location.origin || !event.data || typeof event.data !== "object") {
        return;
      }
      const message = event.data as Partial<ClassroomOAuthCompletion>;
      if (message.type !== CLASSROOM_OAUTH_COMPLETE_MESSAGE) return;
      if (message.error) {
        setError({ error: `Google sign-in failed: ${message.error}` });
        setLoading(false);
        return;
      }
      setAuthRevision((value) => value + 1);
    };

    window.addEventListener("message", handleOAuthCompletion);
    return () => window.removeEventListener("message", handleOAuthCompletion);
  }, []);

  const signInUrl = useMemo(() => {
    if (!error?.signInUrl || !launchResult.launch?.loginHint) return error?.signInUrl;
    const url = new URL(error.signInUrl, window.location.origin);
    url.searchParams.set("login_hint", launchResult.launch.loginHint);
    return url.pathname + url.search;
  }, [error?.signInUrl, launchResult.launch?.loginHint]);

  const openGoogleSignIn = () => {
    if (!signInUrl) return;
    const width = 520;
    const height = 680;
    const left = Math.max(0, window.screenX + (window.outerWidth - width) / 2);
    const top = Math.max(0, window.screenY + (window.outerHeight - height) / 2);
    const popup = window.open(
      signInUrl,
      "eduvero-classroom-google-oauth",
      `popup=yes,width=${width},height=${height},left=${left},top=${top}`,
    );
    if (!popup) {
      setError({
        error: "Google sign-in was blocked by the browser. Allow pop-ups for Eduvero and try again.",
        signInUrl,
      });
      return;
    }
    popup.focus();
  };

  if (loading) {
    return (
      <ClassroomShell eyebrow="Google Classroom" title="Verifying secure access">
        <ClassroomCard>
          <ClassroomStatus title="Checking your course" message="Confirming your Google account and Classroom role…" />
        </ClassroomCard>
      </ClassroomShell>
    );
  }

  if (launchResult.error || error || !launchResult.launch || !classroom) {
    const message = launchResult.error || error?.error || "Unable to open this Classroom activity.";
    return (
      <ClassroomShell eyebrow="Google Classroom" title="Eduvero access">
        <ClassroomCard>
          <ClassroomStatus title="Action required" message={message} tone="error" />
          {signInUrl && (
            <button
              type="button"
              onClick={openGoogleSignIn}
              className="mt-5 block w-full rounded-2xl bg-cyan-500 px-5 py-4 text-center font-bold text-[#021a1d] hover:bg-cyan-400"
            >
              Sign in with Google
            </button>
          )}
        </ClassroomCard>
      </ClassroomShell>
    );
  }

  return <>{children({ launch: launchResult.launch, classroom })}</>;
}
