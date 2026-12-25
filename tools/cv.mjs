// Prints the two CV files from the same data the site uses. Run: node tools/cv.mjs
import { spawnSync } from 'node:child_process';
import { mkdtempSync, writeFileSync, mkdirSync, statSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { cv } from '../src/cv.js';

const EDGE = process.env.BROWSER || 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe';
const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;');
const short = (u) => u.replace(/^https?:\/\/(www\.)?/, '').replace(/\/$/, '');
const font = (pkg, file) => `data:font/woff2;base64,${readFileSync(resolve('node_modules', pkg, 'files', file)).toString('base64')}`;
const faces = ['latin-ext', 'latin'].map((sub) => {
  const range = sub === 'latin' ? 'U+0000-00FF,U+0131,U+2013-2014,U+2018-201A,U+201C-201E,U+2022,U+2026' : 'U+0100-0130,U+0132-02AF,U+1E00-1E9F';
  return `@font-face{font-family:SG;font-weight:400 700;src:url(${font('@fontsource-variable/special-gothic', `special-gothic-${sub}-wght-normal.woff2`)}) format('woff2');unicode-range:${range}}
@font-face{font-family:SGE;src:url(${font('@fontsource/special-gothic-expanded-one', `special-gothic-expanded-one-${sub}-400-normal.woff2`)}) format('woff2');unicode-range:${range}}`;
}).join('\n');
const WIRES = ['#838c90', '#f4f3ee', '#1a1e20', '#6f4527', '#c9302a', '#f07d22', '#1a7f45', '#2263ad'];

// a project's tools go on its title line, a job's under its list: it all has to fit one page
const item = (i) => `<article><h3>${i.link ? `<a href="${i.link}">${esc(i.name)}</a>` : esc(i.name)}${i.note || i.tech ? `<span>${esc(i.note || i.tech)}</span>` : ''}</h3>${i.text ? `<p>${esc(i.text)}</p>` : ''}${i.points ? `<ul>${i.points.map((p) => `<li>${esc(p)}</li>`).join('')}</ul>` : ''}${i.note && i.tech ? `<p class="tech">${esc(i.tech)}</p>` : ''}</article>`;

const page = (d, lang) => `<!doctype html><html lang="${lang}"><meta charset="utf-8"><title>${esc(d.name)}, CV</title><style>
${faces}
@page{size:A4;margin:0}
*{box-sizing:border-box;margin:0;padding:0}
body{font:400 10.8pt/1.46 SG,Arial,sans-serif;color:#101516;padding:17mm 15mm 8mm 25mm;-webkit-print-color-adjust:exact;print-color-adjust:exact}
.wires{position:fixed;left:7mm;top:0;bottom:0;display:flex}.wires i{width:1.15mm;background:var(--c)}.wires i:nth-child(2){box-shadow:inset 0 0 0 .1mm #c9cdcb}
header{display:flex;justify-content:space-between;align-items:end;padding-bottom:7mm}
h1{font:400 25pt/1 SGE}header p{margin-top:2mm;font-size:10.5pt}
.links{text-align:right;line-height:1.5}a{color:inherit;text-decoration:none}
section{display:grid;grid-template-columns:25mm 1fr;gap:0 5mm;border-top:.35mm solid #101516;padding:5.4mm 0 6.2mm}
h2{font:700 10.9pt/1.4 SG}
article+article{margin-top:5mm}article p,li{text-wrap:pretty}article{break-inside:avoid}
h3{font:700 12pt/1.35 SG}h3 span{font-weight:400;margin-left:2.4mm;color:#465053}h3 a{text-decoration:underline;text-decoration-thickness:.2mm;text-underline-offset:.7mm}
ul{list-style:none}li{padding-left:3.2mm;position:relative;margin-top:1.1mm}li::before{content:'';position:absolute;left:0;top:.62em;width:1.6mm;height:.35mm;background:#101516}
.tech{color:#465053;font-size:9.9pt;margin-top:1mm}
</style><div class="wires">${WIRES.map((c) => `<i style="--c:${c}"></i>`).join('')}</div>
<header><div><h1>${esc(d.name)}</h1><p>${esc(d.role)}</p></div><div class="links"><a href="mailto:${d.email}">${d.email}</a><br>${d.links.map((l) => `<a href="${l}">${short(l)}</a>`).join('<br>')}</div></header>
${d.sections.map((s) => `<section><h2>${esc(s.title)}</h2><div>${s.items.map(item).join('')}</div></section>`).join('')}</html>`;

const dir = mkdtempSync(join(tmpdir(), 'cv-'));
mkdirSync('public/cv', { recursive: true });
for (const lang of ['en', 'tr']) {
  const html = join(dir, `${lang}.html`);
  const out = resolve(`public/cv/Kamer-Can-CV-${lang}.pdf`);
  writeFileSync(html, page(cv(lang), lang));
  spawnSync(EDGE, ['--headless=new', `--user-data-dir=${join(dir, 'profile')}`, '--no-first-run', '--no-pdf-header-footer', `--print-to-pdf=${out}`, pathToFileURL(html).href], { stdio: 'ignore', timeout: 40000 });
  console.log(out, Math.round(statSync(out).size / 1024), 'KB');
}
