import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { MyInterviewView } from "@/features/interviews";

// Route: /interview#<key> (applicants, no account). Not for search engines, and links on it say nothing about where
// the person came from.
export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("meta");
  return { title: t("myInterviewTitle"), robots: { index: false, follow: false }, referrer: "no-referrer" };
}

export default function InterviewPage() {
  return <MyInterviewView />;
}
