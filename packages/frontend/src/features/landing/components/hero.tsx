import Image from "next/image";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { ArrowRightIcon, LockSimpleIcon } from "@phosphor-icons/react/dist/ssr";
import { ClosedText } from "./closed-text";
import { StatusPill } from "./status-pill";

export function Hero() {
  const t = useTranslations("landing");
  return (
    <section className="hero-wrap" aria-labelledby="hero-title">
      <div className="wrap hero hero-inner">
        <div>
          <StatusPill />
          <p className="pill when-closed" data-in>
            <i className="ph ph-lock-simple icon" aria-hidden="true">
              <LockSimpleIcon />
            </i>
            <span>
              <ClosedText part="pill" />
            </span>
          </p>
          <h1 id="hero-title" data-split>
            {t("hero.title")}
          </h1>
          <p className="hero-sub when-open" data-in>
            {t("hero.sub")}
          </p>
          <p className="hero-closed-note when-closed" data-in>
            <ClosedText part="note" />
          </p>
          <div className="hero-actions" data-in>
            <Link className="btn btn-primary when-open" href="/apply" data-confetti data-magnetic>
              <span>{t("cta.apply")}</span>
              <i className="ph ph-arrow-right icon" aria-hidden="true">
                <ArrowRightIcon />
              </i>
            </Link>
            <a className="text-link" href="#how-it-works">
              {t("nav.how")}
            </a>
          </div>
        </div>
        <div className="stage-intro" id="stage-intro" data-in aria-hidden="true">
          <canvas className="logo-canvas" id="logo-canvas"></canvas>
          <div className="stage">
            <div className="layer">
              <div className="plate plate-back"></div>
            </div>
            <div className="layer">
              <div className="plate plate-mid"></div>
            </div>
            <div className="layer">
              <div className="plate plate-face">
                <span className="mark">
                  <Image src="/brand/nct-mark-2048.png" alt="" width={2048} height={2048} sizes="(min-width: 861px) 40rem, 90vw" priority />
                </span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
