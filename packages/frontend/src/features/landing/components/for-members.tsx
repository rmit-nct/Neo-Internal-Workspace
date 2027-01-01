import Link from "next/link";
import { useTranslations } from "next-intl";
import { KanbanIcon, PresentationChartIcon, QrCodeIcon, SignInIcon } from "@phosphor-icons/react/dist/ssr";
import { VIDEOS } from "../models/media";
import { BackgroundVideo } from "./background-video";

export function ForMembers() {
  const t = useTranslations("landing");
  return (
    <section className="section" id="for-members" aria-labelledby="members-title">
      <div className="wrap console">
        <div className="signin-card on-tile">
          <BackgroundVideo src={VIDEOS.members} />
          <i className="ph ph-sign-in deco" aria-hidden="true">
            <SignInIcon />
          </i>
          <h2 id="members-title" data-split>
            {t("members.title")}
          </h2>
          <p>{t("members.sub")}</p>
          <Link className="btn btn-on-tile" href="/sign-in" data-confetti data-magnetic>
            <span>{t("cta.signin")}</span>
            <i className="ph ph-sign-in icon" aria-hidden="true">
              <SignInIcon />
            </i>
          </Link>
        </div>
        <ul className="features">
          <li>
            <span className="icon-tile">
              <i className="ph ph-qr-code icon" aria-hidden="true">
                <QrCodeIcon />
              </i>
            </span>
            <h3>{t("members.feeT")}</h3>
            <p>{t("members.feeP")}</p>
          </li>
          <li>
            <span className="icon-tile">
              <i className="ph ph-kanban icon" aria-hidden="true">
                <KanbanIcon />
              </i>
            </span>
            <h3>{t("members.tasksT")}</h3>
            <p>{t("members.tasksP")}</p>
          </li>
          <li>
            <span className="icon-tile">
              <i className="ph ph-presentation-chart icon" aria-hidden="true">
                <PresentationChartIcon />
              </i>
            </span>
            <h3>{t("members.workshopsT")}</h3>
            <p>{t("members.workshopsP")}</p>
          </li>
        </ul>
      </div>
    </section>
  );
}
