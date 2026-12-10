export const CLASSROOM_OAUTH_COMPLETE_MESSAGE = "eduvero:classroom-oauth-complete";

export interface ClassroomOAuthCompletion {
  type: typeof CLASSROOM_OAUTH_COMPLETE_MESSAGE;
  returnTo: string;
  error?: string;
}

function scriptJson(value: unknown): string {
  return JSON.stringify(value).replace(/</g, "\\u003c");
}

/**
 * Google authorization must run in a popup when the add-on is embedded in
 * Classroom. This response notifies the same-origin opener and closes the
 * popup, while retaining a direct-navigation fallback for local debugging.
 */
export function buildClassroomOAuthCompletionHtml({
  origin,
  returnTo,
  error,
}: {
  origin: string;
  returnTo: string;
  error?: string;
}): string {
  const safeOrigin = new URL(origin).origin;
  const safeReturnTo =
    returnTo.startsWith("/classroom/") && !returnTo.startsWith("//")
      ? returnTo
      : "/classroom/discovery";
  const payload: ClassroomOAuthCompletion = {
    type: CLASSROOM_OAUTH_COMPLETE_MESSAGE,
    returnTo: safeReturnTo,
    ...(error ? { error } : {}),
  };

  return `<!doctype html>
<html lang="en">
  <head><meta charset="utf-8"><title>Eduvero sign-in</title></head>
  <body>
    <p>${error ? "Google sign-in could not be completed." : "Google sign-in complete. You can close this window."}</p>
    <script>
      (() => {
        const payload = ${scriptJson(payload)};
        if (window.opener && !window.opener.closed) {
          window.opener.postMessage(payload, ${scriptJson(safeOrigin)});
          window.close();
        }
        window.location.replace(payload.returnTo);
      })();
    </script>
  </body>
</html>`;
}
