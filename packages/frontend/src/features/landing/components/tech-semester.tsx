import { useTranslations } from "next-intl";
import {
  CalendarCheckIcon,
  ChalkboardTeacherIcon,
  FlagBannerIcon,
  ProjectorScreenIcon,
  RocketLaunchIcon,
} from "@phosphor-icons/react/dist/ssr";

export function TechSemester() {
  const t = useTranslations("landing");
  return (
    <section className="section" id="tech-semester" aria-labelledby="sem-title">
      <div className="wrap sem-wrap">
        <div className="sem-pin">
          <div className="section-head sem-head">
            <h2 id="sem-title" data-split>
              {t("sem.title")}
            </h2>
            <span className="sem-count" aria-hidden="true">
              <b id="sem-now">01</b>
              <span> / 05</span>
            </span>
          </div>
          <div className="sem-viewport">
            <div className="sem-track">
              <div className="sem-grid">
                <article className="sem-tile sem-first">
                  <span className="icon-tile">
                    <i className="ph ph-calendar-check icon" aria-hidden="true">
                      <CalendarCheckIcon />
                    </i>
                  </span>
                  <i className="ph ph-calendar-check deco" aria-hidden="true">
                    <CalendarCheckIcon />
                  </i>
                  <h3>{t("sem.t1")}</h3>
                  <p>{t("sem.p1")}</p>
                </article>
                <article className="sem-tile sem-kick">
                  <span className="icon-tile">
                    <i className="ph ph-rocket-launch icon" aria-hidden="true">
                      <RocketLaunchIcon />
                    </i>
                  </span>
                  <h3>{t("sem.t2")}</h3>
                  <p>{t("sem.p2")}</p>
                </article>
                <article className="sem-tile sem-work">
                  <span className="icon-tile">
                    <i className="ph ph-chalkboard-teacher icon" aria-hidden="true">
                      <ChalkboardTeacherIcon />
                    </i>
                  </span>
                  <h3>{t("sem.t3")}</h3>
                  <p>{t("sem.p3")}</p>
                </article>
                <article className="sem-tile sem-mid">
                  <span className="icon-tile">
                    <i className="ph ph-flag-banner icon" aria-hidden="true">
                      <FlagBannerIcon />
                    </i>
                  </span>
                  <h3>{t("sem.t4")}</h3>
                  <p>{t("sem.p4")}</p>
                </article>
                <article className="sem-tile sem-demo">
                  <span className="icon-tile">
                    <i className="ph ph-projector-screen icon" aria-hidden="true">
                      <ProjectorScreenIcon />
                    </i>
                  </span>
                  <i className="ph ph-projector-screen deco" aria-hidden="true">
                    <ProjectorScreenIcon />
                  </i>
                  <h3>{t("sem.t5")}</h3>
                  <p>{t("sem.p5")}</p>
                </article>
              </div>
              <svg className="sem-svg" aria-hidden="true" focusable="false">
                <path className="sem-line" fill="none" />
                <path className="sem-line-on" fill="none" />
                <g className="sem-nodes"></g>
                <circle className="sem-comet" r="10" />
              </svg>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
