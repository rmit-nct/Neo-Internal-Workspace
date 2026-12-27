import type { CSSProperties } from "react";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { ArrowRightIcon } from "@phosphor-icons/react/dist/ssr";
import { VIDEOS } from "../models/media";
import { ClosedText } from "./closed-text";
import { BackgroundVideo } from "./background-video";

export function Closing() {
  const t = useTranslations("landing");
  return (
    <section className="section section-flush-top">
      <div className="wrap">
        <div className="closing on-tile">
          <BackgroundVideo src={VIDEOS.closing} />
          <h2 className="when-open" data-split>
            {t("closing.open")}
          </h2>
          <h2 className="when-closed">
            <ClosedText part="closing" />
          </h2>
          <p className="when-closed">
            <ClosedText part="note" />
          </p>
          <Link className="btn btn-on-tile when-open" href="/apply" data-confetti data-magnetic>
            <span>{t("cta.apply")}</span>
            <i className="ph ph-arrow-right icon" aria-hidden="true">
              <ArrowRightIcon />
            </i>
          </Link>
          <span className="logo-tile" aria-hidden="true">
            <span className="mark" style={{ "--w": "64px" } as CSSProperties}>
              <img src="/brand/nct-logo-mark.png" alt="" width={256} height={256} loading="lazy" />
            </span>
          </span>
        </div>
      </div>
    </section>
  );
}
