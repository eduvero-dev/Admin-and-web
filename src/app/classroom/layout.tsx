import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Eduvero for Google Classroom",
  description: "Eduvero assessment activities for Google Classroom.",
};

export default function ClassroomLayout({ children }: { children: React.ReactNode }) {
  return children;
}
