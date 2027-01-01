import { useTranslations } from "next-intl";
import { Atmosphere } from "../components/atmosphere";
import { Footer } from "../components/footer";
import { Tooltip } from "../components/effects/tooltip";
import { Header } from "../components/header";
import { LandingRoot } from "../components/landing-root";
import { landingFont } from "../fonts";
import { RegistrationProvider } from "../hooks/use-registration";
import { NO_SCRIPT_CSS } from "../styles/no-script";
import "../styles/source.css";
import "../styles/source-v4.css";
import "../styles/source-extra.css";
import "../styles/app.css";

/** The frame of the public pages: background, header, content, footer. */
export function LandingShell({ home = false, children }: { home?: boolean; children: React.ReactNode }) {
  const t = useTranslations("landing");
  const page = (
    <LandingRoot home={home}>
      <noscript>
        <style>{NO_SCRIPT_CSS}</style>
      </noscript>
      <Atmosphere />
      <a className="skip" href="#main">
        {t("skip")}
      </a>
      <Header home={home} />
      <main id="main" tabIndex={-1}>
        {children}
      </main>
      <Footer />
      <Tooltip />
    </LandingRoot>
  );
  return <div className={landingFont.variable}>{home ? <RegistrationProvider>{page}</RegistrationProvider> : page}</div>;
}
