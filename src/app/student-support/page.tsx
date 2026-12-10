import { NoticeSection, StudentNoticeLayout } from "@/components/StudentNoticeLayout";

export default function StudentSupportPage() {
  return (
    <StudentNoticeLayout
      eyebrow="Help for Students"
      title="Report a Problem"
      introduction="Safety, account, and assessment concerns should be reported to a trusted adult at your school. Eduvero support can help with technical problems."
    >
      <NoticeSection title="Safety or inappropriate content">
        <p>
          Stop using the affected feature and immediately tell your teacher, counselor, or school
          administrator. If someone may be in immediate danger, contact local emergency services with
          a trusted adult.
        </p>
      </NoticeSection>

      <NoticeSection title="Bullying, threats, or impersonation">
        <p>
          Do not reply, forward, or repost the content. Preserve the relevant details and report them
          through your school&apos;s bullying or safety process. A teacher or administrator can help you
          find the correct district reporting channel.
        </p>
      </NoticeSection>

      <NoticeSection title="Account or device concern">
        <p>
          Tell school staff immediately if you think someone used your identity, if an access code was
          shared improperly, or if a school device was lost, stolen, or damaged.
        </p>
      </NoticeSection>

      <NoticeSection title="Technical assessment problem">
        <p>
          Tell your teacher before closing the assessment. For additional technical help, email{" "}
          <a className="font-bold text-cyan-400 hover:text-cyan-300" href="mailto:support@eduvero.com">
            support@eduvero.com
          </a>
          . Do not include your password or unnecessary personal information.
        </p>
      </NoticeSection>
    </StudentNoticeLayout>
  );
}
