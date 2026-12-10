# Eduvero Google Classroom add-on

The Classroom integration is intentionally isolated from the Clerk-powered admin area. Classroom
teachers and students authenticate with Google OAuth, and every iframe launch is checked against the
Classroom `getAddOnContext` API before any Eduvero data is displayed.

## Required server environment

```dotenv
GOOGLE_CLASSROOM_CLIENT_ID=replace-with-web-oauth-client-id
GOOGLE_CLASSROOM_CLIENT_SECRET=replace-with-web-oauth-client-secret
GOOGLE_CLASSROOM_REDIRECT_URI=https://app.eduvero.com/api/classroom/oauth/callback
CLASSROOM_SESSION_SECRET=replace-with-at-least-32-random-bytes
CLASSROOM_APP_ORIGIN=https://app.eduvero.com
```

Use different OAuth clients and secrets for staging and production. Never prefix these values with
`NEXT_PUBLIC_`.

`CLASSROOM_APP_ORIGIN` is the canonical HTTPS origin written into Google attachment iframe URLs.
The existing `NEXT_PUBLIC_APP_URL` is used as a fallback, but an explicit server-only value is
recommended in production.

## Marketplace configuration

- Attachment setup URI: `https://app.eduvero.com/classroom/discovery`
- Allowed attachment URI prefix: `https://app.eduvero.com/classroom/`
- OAuth scopes:
  - `openid`
  - `email`
  - `profile`
  - `https://www.googleapis.com/auth/classroom.addons.teacher`
  - `https://www.googleapis.com/auth/classroom.addons.student`

Grade passback is intentionally outside the MVP. Attachments therefore omit
`maxPoints`; adding it later also requires setting `pointsEarned` when work is
completed.

## Implemented routes

- `/classroom/discovery`: teacher attachment discovery and creation.
- `/classroom/teacher`: teacher preview.
- `/classroom/student`: authenticated student launch boundary.
- `/classroom/attempt`: top-level secure assessment window used for lockdown-capable launches.
- `/classroom/review`: submission-specific teacher review boundary.
- `/api/classroom/oauth/*`: Google OAuth with PKCE and encrypted HttpOnly session cookies.
- `/api/classroom/context`: server-side Google role and launch validation.
- `/api/classroom/attachments`: activity-type attachment creation.
- `/api/classroom/attempts/launch`: revalidates the student submission and issues a five-minute,
  signed, account-bound external launch URL.
- `/api/classroom/attempts/bootstrap`: revalidates the signed launch, Google account, assignment,
  attachment, and submission before any attempt can start.

There is no localhost attachment bypass. Attachment discovery only succeeds when Google validates
the signed-in user as a teacher for the real course and assignment and accepts the real
`addOnToken`. Eduvero assessments can only be attached to `courseWork` assignments because the
student workflow requires a Classroom submission.

## Student launch and lockdown

The student iframe now opens a separate, same-origin Eduvero window. Google identity, course,
attachment, and submission context are revalidated server-side before the external window displays
assessment information. The signed launch token is short-lived, bound to the Google subject, and
removed from browser history immediately after successful validation.

The external window is intentional: the current Eduvero protection uses the Fullscreen and Page
Visibility APIs. Those signals are not assumed to provide equivalent coverage inside the Classroom
iframe. This behavior still requires an eligible-domain pilot on managed student devices.

## Backend work still required

The student and review views deliberately stop after secure Classroom validation until the Eduvero
backend stores these mappings:

- Google user subject to Eduvero teacher/student enrollment.
- Classroom `attachmentId` to Eduvero assessment administration.
- Classroom `attachmentId + submissionId` to Eduvero attempt/result.

The configured production API currently starts student attempts with a nine-character Eduvero roll
number and does not expose a Classroom identity-mapping endpoint. The external attempt therefore
fails closed at `ENROLLMENT_LINK_REQUIRED`; it does not guess by student name, expose the roster, or
create a browser-only mapping. The backend must add a durable, server-authorized mapping from the
verified Google subject and Classroom submission to an Eduvero enrollment before the assessment can
be unlocked.

Do not enable the student view for a pilot until attempt start/resume, autosave, idempotent submission,
and completion status are implemented and tested. The add-on must not perform or label an action as
Turn in; the student returns to Classroom and uses Classroom's own Turn in action. Grade passback
remains outside the MVP.
