import Link from "next/link";
import { useTranslations } from "next-intl";
import { LockKeyIcon } from "@phosphor-icons/react/dist/ssr";

export function YourData() {
  const t = useTranslations("landing");
  return (
    <section className="section" aria-labelledby="data-title">
      <div className="wrap">
        <div className="manifesto">
          <span className="icon-tile">
            <i className="ph ph-lock-key icon" aria-hidden="true">
              <LockKeyIcon />
            </i>
          </span>
          <h2 id="data-title" className="visually-hidden">
            {t("data.title")}
          </h2>
          <p className="manifesto-text" data-reveal-end="top 22%" data-split>
            {t("data.p")}
          </p>
          <Link className="text-link" href="/privacy">
            {t("footer.privacy")}
          </Link>
        </div>
      </div>
    </section>
  );
}
