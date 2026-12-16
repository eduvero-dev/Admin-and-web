# Google Classroom add-on submission

## Marketplace listing values

- App name: `Eduvero for Google Classroom`
- Category: `Education`
- Pricing: `Free`
- Distribution: `Public`
- Regions: `United States` and `Pakistan`
- Trader status: `Non-trader`
- Homepage: `https://www.eduvero.com/`
- Terms: `https://www.eduvero.com/terms-service`
- Privacy: `https://www.eduvero.com/privacy-policy`
- Support: `https://www.eduvero.com/contact/`
- Attachment setup URI: `https://app.eduvero.com/classroom/discovery`
- Allowed attachment URI prefix: `https://app.eduvero.com/classroom/`
- OAuth redirect URI: `https://app.eduvero.com/api/classroom/oauth/callback`

Short description:

> Attach secure Eduvero assessments to Google Classroom, collect student responses, review work,
> and synchronize scores without leaving Classroom.

Detailed description:

> Eduvero for Google Classroom lets teachers select an Eduvero assessment while creating Classroom
> coursework. Students open and complete the assessment in the Classroom student view. Eduvero
> verifies the Google user, course, coursework, attachment, and student submission before releasing
> assessment content. Teachers can review each student's responses from Classroom, and completed
> scores are synchronized to the corresponding add-on attachment. Eduvero does not sell student
> data or use it for advertising.

## Assets

- 32 px icon: `public/marketplace/icon-32.png`
- 128 px icon: `public/marketplace/icon-128.png`
- Screenshots: capture the real production add-on in a licensed Education Plus demo domain. Include:
  1. Teacher attachment discovery and assessment selection.
  2. Student assessment running in the Classroom iframe.
  3. Teacher Student Work Review with responses and synchronized score.
- OAuth demonstration video: record installation, first Google consent, attachment creation, student
  completion, teacher review, and grade passback. Upload it to YouTube as unlisted.

Do not use mock screenshots for Marketplace review. The screenshots and OAuth video must show the
same production behavior and branding that reviewers receive.

## OAuth configuration

Use the OAuth client created in the same Google Cloud project as the Classroom add-on. Configure:

- `openid`
- `email`
- `profile`
- `https://www.googleapis.com/auth/classroom.addons.teacher`
- `https://www.googleapis.com/auth/classroom.addons.student`

Add the Education demo-domain accounts as OAuth test users and Marketplace draft testers. Move the
OAuth app to production and complete Google verification before submitting the public Marketplace
listing.

Before requesting verification, update the published privacy policy so it explicitly describes the
Google data Eduvero accesses, uses, stores, retains, deletes, and shares. For this integration that
includes Google account identity, Classroom course and coursework identifiers, attachment and
submission identifiers, student responses, and synchronized scores. The disclosure must match the
implemented behavior and Google's Limited Use requirements; it should be reviewed by Eduvero's
privacy or legal owner before publication.

## Review handoff

Provide Google reviewers with:

- A licensed Education Plus teacher account.
- At least two enrolled student accounts.
- A Classroom course containing those accounts.
- An Eduvero teacher account with a ready assessment.
- Valid student roll numbers for the assessment.
- Reproduction steps covering attachment, submission, review, and grade passback.

Before submission, execute Google's current Classroom Add-ons Test Plan on desktop, Android, and
iOS and resolve every applicable failure.
