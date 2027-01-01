import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { LandingView } from "@/features/landing";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("landing.pages");
  return { title: t("title"), description: t("description") };
}

export default function LandingPage() {
  return <LandingView />;
}
