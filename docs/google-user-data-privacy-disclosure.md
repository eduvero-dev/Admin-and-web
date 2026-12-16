# Draft Google user-data disclosure

This text is an implementation-aligned draft for Eduvero's privacy/legal owner to review and merge
into the published Privacy Policy before OAuth verification. It is not a substitute for legal
review.

## Google Classroom integration

When a user connects Eduvero to Google Classroom, Eduvero requests access to the user's Google
account identity and the Classroom add-on permissions needed to create, open, validate, review, and
grade Eduvero assessment attachments. Depending on the user's role and activity, Eduvero accesses:

- Google account identifier, email address, display name, and profile image.
- Classroom course, coursework, attachment, and student-submission identifiers.
- The user's role and authorization context for the relevant course and coursework.
- The points earned for a completed Eduvero assessment when synchronizing a score to Classroom.

Eduvero uses this information only to authenticate the user, confirm that the user is authorized to
open the requested Classroom view, connect an Eduvero assessment to the correct Classroom work,
prevent one student from accessing another student's work, display submitted work to the authorized
teacher, and synchronize an assessment score to Classroom.

Eduvero stores Google OAuth credentials in an encrypted, secure, HttpOnly session cookie for up to
30 days so the Classroom integration can remain signed in. Eduvero stores the Google account
identifier and email address together with the relevant Classroom course, coursework, attachment,
and submission identifiers, Eduvero assessment responses, score, and timestamps in private
server-side storage. Submission records are marked for a one-year retention period. Object names use
hashed identifiers rather than student identity values.

Eduvero does not sell Google user data, use it for advertising, or use it to train generalized AI
models. Google user data is disclosed only to service providers acting on Eduvero's instructions to
host, secure, and operate the service; when required by law; or with the user's or school district's
authorization. Users and authorized schools may request access, correction, or deletion by
contacting `legal@eduvero.com`.

Eduvero's use and transfer to any other application of information received from Google APIs will
adhere to the Google API Services User Data Policy, including the Limited Use requirements.
