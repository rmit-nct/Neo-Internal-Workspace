import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { PrivacyView } from "@/features/landing";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("landing.pages");
  return { title: t("privacyTitle"), description: t("privacyDescription") };
}

export default function PrivacyPage() {
  return <PrivacyView />;
}
