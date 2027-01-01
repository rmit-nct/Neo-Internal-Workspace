"use client";

import { useState, type PointerEvent } from "react";
import { useTranslations } from "next-intl";
import { GitBranchIcon, ImagesIcon, KanbanIcon, PlusIcon, UsersThreeIcon } from "@phosphor-icons/react/dist/ssr";
import { PHOTOS } from "../models/media";

type Department = keyof typeof PHOTOS;

/** Three strips, one open at a time: by click, by keyboard focus and, with a mouse, by hover. */
export function Departments() {
  const t = useTranslations("landing");
  const [open, setOpen] = useState<Department>("marcom");
  const strip = (id: Department) => ({
    "data-open": open === id,
    onFocus: () => setOpen(id),
    onPointerEnter: (event: PointerEvent) => event.pointerType === "mouse" && setOpen(id),
  });
  return (
    <section className="section" id="departments" aria-labelledby="departments-title">
      <div className="wrap">
        <div className="section-head">
          <h2 id="departments-title" data-split>
            {t("dept.title")}
          </h2>
        </div>
        <div className="strips">
          <article className="strip on-tile" {...strip("marcom")}>
            <div className="strip-photo">
              <img src={PHOTOS.marcom} width={1000} height={1200} loading="lazy" alt={t("alt.marcom")} />
            </div>
            <div className="strip-panel">
              <h3 className="strip-title">
                <button
                  className="strip-btn"
                  type="button"
                  id="strip-marcom-btn"
                  onClick={() => setOpen("marcom")}
                  aria-expanded={open === "marcom"}
                  aria-controls="strip-marcom"
                >
                  <span translate="no">Marcom</span>
                  <i className="ph ph-plus icon" aria-hidden="true">
                    <PlusIcon />
                  </i>
                </button>
              </h3>
              <div className="strip-body" id="strip-marcom">
                <p>{t("dept.marcom")}</p>
                <ul className="positions" translate="no" aria-label={t("dept.marcomPositions")}>
                  <li>Content Writer</li>
                  <li>Content Creator</li>
                  <li>Graphic Designer</li>
                  <li>Video Editor</li>
                </ul>
                <p className="note">
                  <i className="ph ph-images icon" aria-hidden="true">
                    <ImagesIcon />
                  </i>
                  <span>{t("dept.portfolio")}</span>
                </p>
              </div>
            </div>
          </article>
          <article className="strip on-tile" {...strip("tech")}>
            <div className="strip-photo">
              <img src={PHOTOS.tech} width={1000} height={1200} loading="lazy" alt={t("alt.tech")} />
            </div>
            <div className="strip-panel">
              <h3 className="strip-title">
                <button
                  className="strip-btn"
                  type="button"
                  id="strip-tech-btn"
                  onClick={() => setOpen("tech")}
                  aria-expanded={open === "tech"}
                  aria-controls="strip-tech"
                >
                  <span translate="no">Tech</span>
                  <i className="ph ph-plus icon" aria-hidden="true">
                    <PlusIcon />
                  </i>
                </button>
              </h3>
              <div className="strip-body" id="strip-tech">
                <p>{t("dept.tech")}</p>
                <ul className="points">
                  <li>
                    <i className="ph ph-users-three icon" aria-hidden="true">
                      <UsersThreeIcon />
                    </i>
                    <span>{t("dept.techB1")}</span>
                  </li>
                  <li>
                    <i className="ph ph-kanban icon" aria-hidden="true">
                      <KanbanIcon />
                    </i>
                    <span>{t("dept.techB2")}</span>
                  </li>
                  <li>
                    <i className="ph ph-git-branch icon" aria-hidden="true">
                      <GitBranchIcon />
                    </i>
                    <span>{t("dept.techB3")}</span>
                  </li>
                </ul>
                <p className="meta">
                  <span>{t("dept.position")}</span> <span translate="no">Technology</span>
                </p>
              </div>
            </div>
          </article>
          <article className="strip on-tile" {...strip("hr")}>
            <div className="strip-photo">
              <img src={PHOTOS.hr} width={1000} height={1200} loading="lazy" alt={t("alt.hr")} />
            </div>
            <div className="strip-panel">
              <h3 className="strip-title">
                <button
                  className="strip-btn"
                  type="button"
                  id="strip-hr-btn"
                  onClick={() => setOpen("hr")}
                  aria-expanded={open === "hr"}
                  aria-controls="strip-hr"
                >
                  <span translate="no">HR</span>
                  <i className="ph ph-plus icon" aria-hidden="true">
                    <PlusIcon />
                  </i>
                </button>
              </h3>
              <div className="strip-body" id="strip-hr">
                <p>{t("dept.hr")}</p>
                <p className="meta">
                  <span>{t("dept.position")}</span> <span translate="no">HR</span>
                </p>
              </div>
            </div>
          </article>
        </div>
      </div>
    </section>
  );
}
