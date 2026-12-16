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
CLASSROOM_DATA_BUCKET=eduvero-classroom
SUPABASE_URL=https://PROJECT_REF.supabase.co
SUPABASE_SECRET_KEY=replace-with-server-only-secret-key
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

Activity attachments use `maxPoints: 100`. After an Eduvero submission is complete, opening the
submission-specific Student Work Review syncs its score to Classroom as `pointsEarned`.

## Implemented routes

- `/classroom/discovery`: teacher attachment discovery and creation.
- `/classroom/teacher`: teacher preview.
- `/classroom/student`: authenticated student launch boundary.
- `/classroom/attempt`: same-origin assessment view loaded inside the Classroom student iframe.
- `/classroom/review`: submission-specific teacher review boundary.
- `/api/classroom/oauth/*`: Google OAuth with PKCE and encrypted HttpOnly session cookies.
- `/api/classroom/context`: server-side Google role and launch validation.
- `/api/classroom/attachments`: activity-type attachment creation.
- `/api/classroom/attempts/launch`: revalidates the student submission and issues a five-minute,
  signed, account-bound external launch URL.
- `/api/classroom/attempts/bootstrap`: revalidates the signed launch, Google account, assignment,
  attachment, and submission before any attempt can start.
- `/api/classroom/attempts/submit`: revalidates the Google submission, submits the protected
  Eduvero attempt, and persists the result.
- `/api/classroom/submissions/review`: loads exactly one verified student submission and syncs a
  completed score to Classroom.
- `/api/classroom/submissions/summary`: returns teacher-only completion counts for an attachment.

There is no localhost attachment bypass. Attachment discovery only succeeds when Google validates
the signed-in user as a teacher for the real course and assignment and accepts the real
`addOnToken`. Eduvero assessments can only be attached to `courseWork` assignments because the
student workflow requires a Classroom submission.

## Student launch

The student iframe navigates to a same-origin Eduvero assessment view without opening a separate
window. Google identity, course, attachment, and submission context are revalidated server-side
before the assessment displays any protected information. The signed launch token is short-lived,
bound to the Google subject, and removed from browser history immediately after successful
validation.

Fullscreen is treated as a progressive enhancement because Classroom and managed-device policies
can prevent a nested iframe from entering fullscreen. Identity, assignment, attachment, submission,
session expiry, and server-side submission controls remain enforced without relying on fullscreen.

## Durable identity and submission storage

The existing Eduvero assessment API starts students with a private nine-character roll number. On a
student's first verified Classroom launch, the add-on asks for that roll number, validates it by
starting or resuming the Eduvero attempt, and stores the Google subject-to-roll mapping in Supabase
Storage.
Later launches reuse the mapping without exposing the class roster. The mapping is scoped to the
assessment administration and can be replaced only by entering a valid current roll number.

The add-on uses a private bucket in the production Supabase project through Supabase Storage's
native server API. It does not use AWS storage or the AWS SDK. Object keys contain only SHA-256
identifiers; Google subjects, roll numbers, responses, and scores stay inside private JSON objects.
It stores:

- `mappings/{subjectHash}/{assessmentHash}.json` for the private enrollment mapping.
- `submissions/{attachmentHash}/{submissionHash}.json` for the student-safe question snapshot,
  responses, score, and timestamps. Submission records include a one-year retention timestamp.

The Supabase secret key is server-only and stored as an Amplify secret. It must never use a
`NEXT_PUBLIC_` prefix. Student submission is idempotent in the Eduvero API. The add-on never claims
to turn in work; students return to Classroom and use Classroom's own **Turn in** action.
