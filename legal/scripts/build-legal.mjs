// Fills the legal pages from values.json and builds web pages.
//   node scripts/build-legal.mjs           draft: shows a DRAFT banner, allows [For legal review] items
//   node scripts/build-legal.mjs --final   refuses if anything is unfilled or still marked for legal review
import { readFileSync, writeFileSync, mkdirSync, existsSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

// works from any folder: paths are relative to legal/
const home = join(dirname(fileURLToPath(import.meta.url)), '..');

const final = process.argv.includes('--final');
const valuesFile = process.argv.find((a) => a.endsWith('.json')) || join(home, 'values.json');
if (!existsSync(valuesFile)) {
  console.error(`No ${valuesFile}. Copy legal/values.example.json to legal/values.json and fill it in.`);
  process.exit(1);
}
const values = JSON.parse(readFileSync(valuesFile, 'utf8'));
const pages = [
  ['privacy', 'Privacy policy'],
  ['terms', 'Terms of use'],
  ['community', 'Community rules'],
  ['grievance', 'Grievance officer'],
  ['delete-account', 'Delete your account'],
];

const problems = [];
const filled = {};
for (const [name] of pages) {
  let text = readFileSync(join(home, 'src', `${name}.md`), 'utf8');
  text = text.replace(/{{([A-Z_]+)}}/g, (all, key) => {
    const v = values[key];
    if (typeof v !== 'string' || v.trim() === '') {
      problems.push(`${name}: ${key} is empty`);
      return all;
    }
    return v.trim();
  });
  if (final && text.includes('[For legal review')) problems.push(`${name}: still has [For legal review] text`);
  filled[name] = text;
}
if (problems.length) {
  console.error([...new Set(problems)].join('\n'));
  console.error(`\nNot built: ${new Set(problems).size} problem(s). Fix the items listed above and run again.`);
  process.exit(1);
}

const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const inline = (s) =>
  esc(s)
    .replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')
    .replace(/\[For legal review:([^\]]*)\]/g, '<mark>[For legal review:$1]</mark>')
    .replace(/(https:\/\/[^\s<]+[^\s<.,;)])/g, '<a href="$1">$1</a>')
    .replace(/([\w.+-]+@[\w-]+\.[\w.-]*\w)/g, '<a href="mailto:$1">$1</a>');

// enough markdown for these pages: headings, paragraphs, lists, tables, bold
function toHtml(md) {
  const lines = md.split('\n');
  const out = [];
  let i = 0;
  while (i < lines.length) {
    const line = lines[i];
    if (line.trim() === '') { i++; continue; }
    if (line.startsWith('# ')) { out.push(`<h1>${inline(line.slice(2))}</h1>`); i++; continue; }
    if (line.startsWith('## ')) { out.push(`<h2>${inline(line.slice(3))}</h2>`); i++; continue; }
    if (line.startsWith('|')) {
      const rows = [];
      while (i < lines.length && lines[i].startsWith('|')) rows.push(lines[i++]);
      const cells = (r) => r.trim().replace(/^\||\|$/g, '').split('|').map((c) => c.trim());
      const body = rows.slice(2).map((r) => `<tr>${cells(r).map((c) => `<td>${inline(c)}</td>`).join('')}</tr>`);
      out.push(`<div class="table"><table><thead><tr>${cells(rows[0]).map((c) => `<th>${inline(c)}</th>`).join('')}</tr></thead><tbody>${body.join('')}</tbody></table></div>`);
      continue;
    }
    if (/^- /.test(line) || /^\d+\. /.test(line)) {
      const ordered = /^\d+\. /.test(line);
      const items = [];
      while (i < lines.length && (ordered ? /^\d+\. /.test(lines[i]) : /^- /.test(lines[i]))) items.push(lines[i++].replace(/^(- |\d+\. )/, ''));
      const tag = ordered ? 'ol' : 'ul';
      out.push(`<${tag}>${items.map((t) => `<li>${inline(t)}</li>`).join('')}</${tag}>`);
      continue;
    }
    const para = [];
    while (i < lines.length && lines[i].trim() !== '' && !/^(#|\||- |\d+\. )/.test(lines[i])) para.push(lines[i++]);
    out.push(`<p>${para.map((p) => inline(p.replace(/ {2,}$/, ''))).join('<br>')}</p>`);
  }
  return out.join('\n');
}

const nav = pages.map(([n, t]) => `<a href="/legal/${n}/">${t}</a>`).join(' · ');
const banner = final ? '' : '<p class="draft">DRAFT — not yet reviewed. Do not rely on this text.</p>';
mkdirSync(join(home, 'out'), { recursive: true });
for (const [name, title] of pages) {
  writeFileSync(join(home, 'out', `${name}.md`), filled[name]);
  mkdirSync(join(home, 'out', 'web', 'legal', name), { recursive: true });
  writeFileSync(join(home, 'out', 'web', 'legal', name, 'index.html'), `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${title} — StudentSetu</title>
<style>
:root { --bg: #f8fafc; --card: #ffffff; --text: #0f172a; --muted: #475569; --line: #e2e8f0; --brand: #4f46e5; --mark: #fef3c7; color-scheme: light; }
@media (prefers-color-scheme: dark) { :root { --bg: #0f172a; --card: #1e293b; --text: #f1f5f9; --muted: #94a3b8; --line: #334155; --brand: #a5b4fc; --mark: #78350f; color-scheme: dark; } }
body { margin: 0; background: var(--bg); color: var(--text); font: 16px/1.6 system-ui, -apple-system, "Segoe UI", sans-serif; }
main { max-width: 760px; margin: 0 auto; padding: 24px 16px 48px; }
header { font-weight: 700; color: var(--brand); margin-bottom: 8px; }
nav { font-size: 14px; color: var(--muted); margin-bottom: 20px; }
nav a, a { color: var(--brand); }
h1 { font-size: 28px; line-height: 1.25; margin: 8px 0 16px; }
h2 { font-size: 20px; margin: 28px 0 8px; }
p, li { color: var(--text); }
.table { overflow-x: auto; }
table { border-collapse: collapse; width: 100%; font-size: 14px; background: var(--card); }
th, td { border: 1px solid var(--line); padding: 8px; text-align: left; vertical-align: top; }
mark { background: var(--mark); color: var(--text); }
.draft { background: var(--mark); padding: 8px 12px; border-radius: 8px; font-weight: 600; }
footer { margin-top: 40px; font-size: 13px; color: var(--muted); }
</style>
</head>
<body>
<main>
<header>StudentSetu</header>
<nav>${nav}</nav>
${banner}
${toHtml(filled[name])}
<footer>Built by students, not an official Graphic Era app.</footer>
</main>
</body>
</html>
`);
}
console.log(`Built ${pages.length} pages (${final ? 'FINAL' : 'draft'}) in legal/out/ and legal/out/web/legal/.`);
