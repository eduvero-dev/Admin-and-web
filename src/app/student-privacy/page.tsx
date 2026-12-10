import { NoticeSection, StudentNoticeLayout } from "@/components/StudentNoticeLayout";

export default function StudentPrivacyPage() {
  return (
    <StudentNoticeLayout
      eyebrow="Student Notice · Version 1.0 · November 25, 2026"
      title="Student Privacy & Monitoring"
      introduction="This student-facing notice describes what the assessment experience handles in the browser. District contracts and privacy policies govern the underlying school records and retention periods."
    >
      <NoticeSection title="Information used for an assessment">
        <ul className="list-disc space-y-2 pl-5 marker:text-cyan-400">
          <li>The assessment access code, questions, passage, duration, and accessibility settings.</li>
          <li>Roster information supplied by the school and the student identity selected before starting.</li>
          <li>Answer choices, score information, and submission status.</li>
          <li>Browser visibility and fullscreen signals used during the current assessment session.</li>
        </ul>
      </NoticeSection>

      <NoticeSection title="How it is used">
        <p>
          This information is used to deliver the assessment, associate the submitted result with the
          selected student, provide permitted accessibility support, and respond to focus changes
          during a secure assessment session.
        </p>
      </NoticeSection>

      <NoticeSection title="What the browser does not use">
        <p>
          Eduvero Student does not turn on the camera, microphone, or device location for assessment
          monitoring. Read Aloud uses the browser&apos;s built-in speech service; assessment text is not
          sent to an external premium voice provider by this application.
        </p>
      </NoticeSection>

      <NoticeSection title="Storage, access, and questions">
        <p>
          Assessment records are sent to the school&apos;s configured Eduvero service. The school or
          district determines authorized access and applicable retention requirements. Students and
          families should contact their teacher or school administrator to ask about a record,
          correction, deletion request, or district-specific privacy policy.
        </p>
      </NoticeSection>
    </StudentNoticeLayout>
  );
}
