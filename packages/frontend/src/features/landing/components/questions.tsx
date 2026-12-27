"use client";

import { useRef, useState, type KeyboardEvent, type ReactNode } from "react";
import { useTranslations } from "next-intl";
import { useOpenMotion } from "../hooks/use-open-motion";
import { ArrowRightIcon } from "@phosphor-icons/react/dist/ssr";

const NUMBERS = [1, 2, 3, 4, 5, 6] as const;

const ANSWER_IN = { keyframes: { opacity: [0, 1], y: [14, 0] } };

/** One question is always open. Arrow keys move between the questions. */
export function Questions() {
  const t = useTranslations("landing");
  const [open, setOpen] = useState<number>(1);
  const list = useRef<HTMLDivElement>(null);
  function onKeyDown(event: KeyboardEvent, index: number) {
    const step = event.key === "ArrowDown" ? 1 : event.key === "ArrowUp" ? -1 : 0;
    if (!step) return;
    event.preventDefault();
    list.current?.querySelectorAll("button")[(index + step + NUMBERS.length) % NUMBERS.length].focus();
  }
  return (
    <section className="section" id="faq" aria-labelledby="faq-title">
      <div className="wrap">
        <div className="section-head">
          <h2 id="faq-title" data-split>
            {t("faq.title")}
          </h2>
        </div>
        <div className="faq-list" ref={list}>
          {NUMBERS.map((n, index) => (
            <div className="faq-item" key={n}>
              <h3 className="faq-q">
                <button
                  className="faq-btn"
                  type="button"
                  id={`q${n}`}
                  aria-expanded={open === n}
                  aria-controls={`a${n}`}
                  onClick={() => setOpen(n)}
                  onKeyDown={(event) => onKeyDown(event, index)}
                >
                  <span>{t(`faq.q${n}`)}</span>
                  <i className="ph ph-arrow-right icon" aria-hidden="true">
                    <ArrowRightIcon />
                  </i>
                </button>
              </h3>
              <Answer id={`a${n}`} open={open === n}>
                <p>{t(`faq.a${n}`)}</p>
              </Answer>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

function Answer({ id, open, children }: { id: string; open: boolean; children: ReactNode }) {
  const answer = useRef<HTMLDivElement>(null);
  useOpenMotion(answer, open, ANSWER_IN);
  return (
    <div className={open ? "faq-a is-open" : "faq-a"} id={id} ref={answer}>
      {children}
    </div>
  );
}
