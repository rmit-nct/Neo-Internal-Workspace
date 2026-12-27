/** Lower case, no accents. `map[i]` is the place of folded letter i in the original text. */
function fold(text: string) {
  let folded = "";
  const map: number[] = [];
  [...text].forEach((letter, index) => {
    const plain = letter
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .replace(/đ/gi, "d")
      .toLowerCase();
    for (const part of plain) {
      folded += part;
      map.push(index);
    }
  });
  return { folded, map };
}

/** Finds the letters of `query` in `label`, in order. Letters in a row and at the start score higher. */
export function matchLetters(label: string, query: string): { score: number; hits: number[] } | null {
  const { folded, map } = fold(label);
  const hits: number[] = [];
  let from = 0,
    score = 0,
    previous = -2;
  for (const letter of fold(query).folded) {
    if (letter === " ") continue;
    const at = folded.indexOf(letter, from);
    if (at < 0) return null;
    hits.push(map[at]);
    score += (at === previous + 1 ? 3 : 1) + (at === 0 ? 4 : 0);
    previous = at;
    from = at + 1;
  }
  return { score, hits };
}
