const NAMES = ["NEO Culture Tech", "Tech", "HR", "Marcom"];
const POSITIONS = ["Content Writer", "Content Creator", "Graphic Designer", "Video Editor", "Technology", "HR"];
const COPIES = 6; // enough to fill a wide screen twice, so a script can loop the rows

/** Decorative names in two lines. Every name is also written in the Departments section. */
export function MarqueeBand() {
  return (
    <div className="marquee" id="marquee" aria-hidden="true" translate="no">
      <Row words={NAMES} data-dir="-1" data-speed="1.0" className="marquee-row" />
      <Row words={POSITIONS} data-dir="1" data-speed="0.7" className="marquee-row is-fill" />
    </div>
  );
}

function Row({ words, ...row }: { words: string[] } & React.ComponentProps<"div">) {
  return (
    <div {...row}>
      {Array.from({ length: COPIES }, (_, copy) => (
        <span className="marquee-item" key={copy}>
          {words.map((word) => (
            <span key={word} style={{ display: "contents" }}>
              {word}
              <i className="marquee-sep" />
            </span>
          ))}
        </span>
      ))}
    </div>
  );
}
