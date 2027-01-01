import { useTranslations } from "next-intl";
import { SignInCard } from "../components/sign-in-card";
import { LandingShell } from "./landing-shell";

export function SignInView() {
  const t = useTranslations("landing.pages");
  return (
    <LandingShell>
      <section className="wrap single-page sign-in">
        <SignInCard />
        <p>{t("signInNote")}</p>
      </section>
    </LandingShell>
  );
}
