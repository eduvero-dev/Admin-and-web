import { NoticeSection, StudentNoticeLayout } from "@/components/StudentNoticeLayout";

export default function StudentAcceptableUsePage() {
  return (
    <StudentNoticeLayout
      eyebrow="Student Notice · Version 1.0 · November 25, 2026"
      title="Student Acceptable Use"
      introduction="This notice explains the basic rules for using Eduvero Student. Your school or district policy also applies and controls if it is more specific."
    >
      <NoticeSection title="Use Eduvero for learning">
        <ul className="list-disc space-y-2 pl-5 marker:text-cyan-400">
          <li>Use assessments, devices, accounts, and access codes only for authorized schoolwork.</li>
          <li>Select only your own student identity and never submit work for another student.</li>
          <li>Do not copy, share, photograph, or distribute assessment questions or answers.</li>
        </ul>
      </NoticeSection>

      <NoticeSection title="Be safe, honest, and respectful">
        <ul className="list-disc space-y-2 pl-5 marker:text-cyan-400">
          <li>Do not harass, threaten, bully, impersonate, or discriminate against another person.</li>
          <li>Do not bypass school security, filtering, fullscreen, or assessment protections.</li>
          <li>Do not use AI, another person, or unauthorized materials to complete an assessment.</li>
          <li>Keep passwords, access codes, and account information private.</li>
        </ul>
      </NoticeSection>

      <NoticeSection title="Report problems">
        <p>
          Tell a teacher or school administrator immediately if you see harmful or inappropriate
          content, receive a threatening message, think an account is compromised, or experience an
          incorrect automatic submission. Use the Student Support page for additional guidance.
        </p>
      </NoticeSection>

      <NoticeSection title="Monitoring and consequences">
        <p>
          Eduvero uses browser visibility and fullscreen signals during an active assessment. Your
          school may also monitor school accounts, devices, and networks. Browser signals can happen
          accidentally and are not, by themselves, proof of cheating. Your school decides how to
          review an incident and what consequences apply.
        </p>
      </NoticeSection>
    </StudentNoticeLayout>
  );
}
