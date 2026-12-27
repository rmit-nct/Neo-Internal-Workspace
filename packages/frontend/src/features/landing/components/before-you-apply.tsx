import { useTranslations } from "next-intl";
import { ArrowsSplitIcon, EnvelopeSimpleIcon, FilePdfIcon, ImagesIcon } from "@phosphor-icons/react/dist/ssr";

export function BeforeYouApply() {
  const t = useTranslations("landing");
  return (
    <section className="section" id="before-you-apply" aria-labelledby="prep-title">
      <div className="wrap">
        <div className="ticket">
          <div className="ticket-stub">
            <h2 id="prep-title" data-split>
              {t("prep.title")}
            </h2>
            <p>{t("prep.sub")}</p>
          </div>
          <ul className="ticket-main">
            <li>
              <span className="icon-tile">
                <i className="ph ph-envelope-simple icon" aria-hidden="true">
                  <EnvelopeSimpleIcon />
                </i>
              </span>
              <h3>{t("prep.emailT")}</h3>
              <p>{t("prep.emailP")}</p>
            </li>
            <li>
              <span className="icon-tile">
                <i className="ph ph-file-pdf icon" aria-hidden="true">
                  <FilePdfIcon />
                </i>
              </span>
              <h3>{t("prep.cvT")}</h3>
              <p>{t("prep.cvP")}</p>
            </li>
            <li>
              <span className="icon-tile">
                <i className="ph ph-arrows-split icon" aria-hidden="true">
                  <ArrowsSplitIcon />
                </i>
              </span>
              <h3>{t("prep.choiceT")}</h3>
              <p>{t("prep.choiceP")}</p>
            </li>
            <li>
              <span className="icon-tile">
                <i className="ph ph-images icon" aria-hidden="true">
                  <ImagesIcon />
                </i>
              </span>
              <h3>{t("prep.portfolioT")}</h3>
              <p>{t("prep.portfolioP")}</p>
            </li>
          </ul>
        </div>
      </div>
    </section>
  );
}
