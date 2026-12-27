import { useTranslations } from "next-intl";

export function OneWorkspace() {
  const t = useTranslations("landing");
  return (
    <section className="shd" id="shader" aria-labelledby="shd-title">
      <canvas aria-hidden="true"></canvas>
      <div className="shd-scrim" aria-hidden="true"></div>
      <div className="wrap">
        <p className="shd-kicker">{t("shd.kicker")}</p>
        <h2 id="shd-title" data-split>
          {t("shd.title")}
        </h2>
      </div>
    </section>
  );
}
