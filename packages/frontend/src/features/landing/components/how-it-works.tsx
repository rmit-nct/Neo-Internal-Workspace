import { useTranslations } from "next-intl";
import { ChatsCircleIcon, EnvelopeSimpleIcon, FileTextIcon, HandWavingIcon, PaperPlaneTiltIcon } from "@phosphor-icons/react/dist/ssr";

export function HowItWorks() {
  const t = useTranslations("landing");
  return (
    <section className="section" id="how-it-works" aria-labelledby="how-title">
      <div className="wrap">
        <div className="how-pin">
          <div className="how-grid">
            <div className="how-intro">
              <h2 className="h2" id="how-title" data-split>
                {t("how.title")}
              </h2>
              <ol className="rail" aria-label={t("how.rail")}>
                <li>
                  <button type="button" className="rail-btn" data-step="0">
                    <span className="rail-dot" aria-hidden="true"></span>
                    <span>{t("how.s1T")}</span>
                  </button>
                </li>
                <li>
                  <button type="button" className="rail-btn" data-step="1">
                    <span className="rail-dot" aria-hidden="true"></span>
                    <span>{t("how.s2T")}</span>
                  </button>
                </li>
                <li>
                  <button type="button" className="rail-btn" data-step="2">
                    <span className="rail-dot" aria-hidden="true"></span>
                    <span>{t("how.s3T")}</span>
                  </button>
                </li>
                <li>
                  <button type="button" className="rail-btn" data-step="3">
                    <span className="rail-dot" aria-hidden="true"></span>
                    <span>{t("how.s4T")}</span>
                  </button>
                </li>
              </ol>
              <p className="how-note">
                <i className="ph ph-envelope-simple icon" aria-hidden="true">
                  <EnvelopeSimpleIcon />
                </i>
                <span>{t("how.note")}</span>
              </p>
            </div>
            <ol className="how-stage">
              <li className="how-panel how-p1">
                <span className="icon-tile">
                  <i className="ph ph-paper-plane-tilt icon" aria-hidden="true">
                    <PaperPlaneTiltIcon />
                  </i>
                </span>
                <h3>{t("how.s1T")}</h3>
                <p>{t("how.s1P")}</p>
              </li>
              <li className="how-panel how-p2">
                <span className="icon-tile">
                  <i className="ph ph-file-text icon" aria-hidden="true">
                    <FileTextIcon />
                  </i>
                </span>
                <h3>{t("how.s2T")}</h3>
                <p>{t("how.s2P")}</p>
              </li>
              <li className="how-panel how-p3">
                <span className="icon-tile">
                  <i className="ph ph-chats-circle icon" aria-hidden="true">
                    <ChatsCircleIcon />
                  </i>
                </span>
                <h3>{t("how.s3T")}</h3>
                <p>{t("how.s3P")}</p>
              </li>
              <li className="how-panel how-p4">
                <span className="icon-tile">
                  <i className="ph ph-hand-waving icon" aria-hidden="true">
                    <HandWavingIcon />
                  </i>
                </span>
                <h3>{t("how.s4T")}</h3>
                <p>{t("how.s4P")}</p>
              </li>
            </ol>
          </div>
        </div>
      </div>
    </section>
  );
}
