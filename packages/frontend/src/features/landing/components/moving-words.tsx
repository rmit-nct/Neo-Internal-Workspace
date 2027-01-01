import { Fragment } from "react";
import { useTranslations } from "next-intl";
import { AsteriskIcon } from "@phosphor-icons/react/dist/ssr";

const WORDS = ["w1", "w2", "w3", "w4", "w5", "w6"] as const;

export function MovingWords() {
  const t = useTranslations("landing");
  return (
    <section className="vm" id="velocity" aria-label={t("vm.aria")} data-no-fx>
      <Row words={WORDS} />
      <Row words={[...WORDS.slice(3), ...WORDS.slice(0, 3)]} outlined />
    </section>
  );
}

/** One line of words, drawn twice so that a script can loop it without a gap. */
function Row({ words, outlined = false }: { words: readonly (typeof WORDS)[number][]; outlined?: boolean }) {
  const t = useTranslations("landing.vm");
  return (
    <div className={outlined ? "vm-row o" : "vm-row"} aria-hidden="true">
      {[0, 1].map((copy) => (
        <div className="vm-track" key={copy}>
          {words.map((word, i) => (
            <Fragment key={word}>
              <span className={i % 3 === 1 ? "vm-w hl" : "vm-w"}>{t(word)}</span>
              <i className="ph ph-asterisk vm-sep">
                <AsteriskIcon />
              </i>
            </Fragment>
          ))}
        </div>
      ))}
    </div>
  );
}
