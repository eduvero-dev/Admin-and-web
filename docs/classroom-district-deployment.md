# District deployment guide

Eduvero is a third-party Classroom add-on served from `app.eduvero.com`. Google Classroom loads the
Eduvero student, teacher, and review views in Classroom iframes; Google does not proxy the Eduvero
domain.

## Google Workspace administrator checklist

1. Confirm that intended teachers are eligible to use Classroom add-ons.
2. Allow or administratively install **Eduvero for Google Classroom** from Google Workspace
   Marketplace for the required organizational units.
3. Approve the Google OAuth scopes requested by the Eduvero Marketplace application.
4. Confirm that Classroom is enabled for teacher and student organizational units.

## Device and network checklist

Allow HTTPS access to:

- `https://app.eduvero.com`
- `https://accounts.google.com`
- `https://oauth2.googleapis.com`
- `https://classroom.googleapis.com`

The Supabase storage endpoint and its secret credential are server-side only and do not need to be
opened on student devices.

Permit pop-ups from `app.eduvero.com` to Google only for the initial OAuth sign-in. Student
assessment work remains inside the Classroom iframe. The application uses secure, HttpOnly,
`SameSite=None` cookies because the add-on is embedded by Classroom.

## Pilot validation

Test with a small organizational unit before domain-wide installation:

1. Teacher creates coursework and attaches an Eduvero assessment.
2. Student opens, completes, and submits the assessment inside Classroom.
3. Student uses Classroom's own **Turn in** action.
4. Teacher opens Student Work Review and verifies responses and score.
5. Confirm that a different student cannot access the first student's submission.
6. Confirm behavior on each managed browser and mobile platform used by the district.

Support: `support@eduvero.com` or `https://www.eduvero.com/contact/`.
