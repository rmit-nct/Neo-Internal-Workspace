import Link from "next/link";
import { useTranslations } from "next-intl";
import { Brand } from "./brand";

export function Footer() {
  const t = useTranslations("landing");
  return (
    <footer className="footer">
      <div className="wrap">
        <div className="wordmark" id="wordmark" aria-hidden="true" translate="no">
          <span>N</span>
          <span>E</span>
          <span>O</span>
          <span className="sp"></span>
          <span>C</span>
          <span>U</span>
          <span>L</span>
          <span>T</span>
          <span>U</span>
          <span>R</span>
          <span>E</span>
          <span className="sp"></span>
          <span>T</span>
          <span>E</span>
          <span>C</span>
          <span>H</span>
        </div>
        <div className="footer-row">
          <Link className="brand" href="/#top" aria-label={t("footer.top")}>
            <Brand lazy />
          </Link>
          <ul>
            <li>
              <Link href="/privacy">{t("footer.privacy")}</Link>
            </li>
            <li>
              <Link href="/sign-in" data-confetti>
                {t("cta.signin")}
              </Link>
            </li>
          </ul>
        </div>
        <p className="footer-note">{t("footer.note")}</p>
      </div>
    </footer>
  );
}
