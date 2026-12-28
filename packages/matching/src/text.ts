// lowercase, trim, and turn every run of spaces/tabs/newlines into one space
export function cleanText(text: string): string {
  return text.toLowerCase().split(/[ \t\n\r]+/).filter((w) => w !== '').join(' ');
}

// fewest single-letter changes (insert, delete, replace) to turn a into b
export function editDistance(a: string, b: string): number {
  let prev: number[] = [];
  for (let j = 0; j <= b.length; j++) prev.push(j);
  for (let i = 1; i <= a.length; i++) {
    const row: number[] = [i];
    for (let j = 1; j <= b.length; j++) {
      const change = prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1);
      row.push(Math.min(change, prev[j] + 1, row[j - 1] + 1));
    }
    prev = row;
  }
  return prev[b.length];
}

// 0 to 100: how alike two texts are
export function similarity(a: string, b: string): number {
  const big = Math.max(a.length, b.length);
  if (big === 0) return 0;
  return 100 - Math.floor((editDistance(a, b) * 100) / big);
}

// 50% or more alike, written as 2 * distance <= longer length
function halfSame(a: string, b: string): boolean {
  const big = Math.max(a.length, b.length);
  if (big === 0) return false;
  return 2 * editDistance(a, b) <= big;
}

function wordStarts(text: string, query: string): boolean {
  return text.split(' ').some((w) => w.startsWith(query)) || text.startsWith(query);
}

/* search rule: queries under 3 letters only match the start of a word ("c" -> "c++").
   longer queries: part match ("calc" -> "spare calculator"), then 50% on the
   whole text, then 50% on each word ("pyhton" -> "python lab") */
export function fuzzyMatch(text: string, query: string): boolean {
  const t = cleanText(text);
  const q = cleanText(query);
  if (q === '' || t === '') return false;
  if (q.length < 3) return wordStarts(t, q);
  if (t.includes(q)) return true;
  if (halfSame(t, q)) return true;
  return t.split(' ').some((w) => w !== '' && halfSame(w, q));
}
