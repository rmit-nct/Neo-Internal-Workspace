import Link from "next/link";
import { useTranslations } from "next-intl";
import { LandingShell } from "./landing-shell";

/** A placeholder on purpose: the club has not written the notice (SRS TBD-07). Do not add legal text here. */
export function PrivacyView() {
  const t = useTranslations("landing");
  return (
    <LandingShell>
      <section className="wrap single-page">
        <h1>{t("pages.privacyHeading")}</h1>
        <p>{t("pages.privacyBody")}</p>
        <p>
          <Link className="text-link" href="/">
            {t("cta.home")}
          </Link>
        </p>
      </section>
    </LandingShell>
  );
}
