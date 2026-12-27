import { useTranslations } from "next-intl";

export function KeyNumbers() {
  const t = useTranslations("landing");
  return (
    <section className="section stats" aria-label={t("stat.label")}>
      <div className="wrap">
        <ul className="stats-grid">
          <li>
            <span className="stat-num">
              <b data-count="3">3</b>
            </span>
            <span className="stat-label">{t("stat.depts")}</span>
          </li>
          <li>
            <span className="stat-num">
              <b data-count="6">6</b>
            </span>
            <span className="stat-label">{t("stat.pos")}</span>
          </li>
          <li>
            <span className="stat-num">
              <b data-count="10">10</b>
              <small>MB</small>
            </span>
            <span className="stat-label">{t("stat.cv")}</span>
          </li>
          <li>
            <span className="stat-num">
              <b data-count="3">3</b>
            </span>
            <span className="stat-label">{t("stat.days")}</span>
          </li>
        </ul>
      </div>
    </section>
  );
}
