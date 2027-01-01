import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { SignInView } from "@/features/landing";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("landing.pages");
  return { title: t("signInTitle"), description: t("signInDescription") };
}

export default function SignInPage() {
  return <SignInView />;
}
