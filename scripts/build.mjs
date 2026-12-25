// Puts the page into dist/, in english at / and in turkish at /tr/. Vercel runs it on every push.
import fs from 'fs';
import vm from 'vm';

const SITE = 'https://messageinabottle.noseydewdrop.com';
const read = file => fs.readFileSync(file, 'utf8');
const { Words } = vm.runInNewContext(read('js/words.js') + ';window', { window: {} });
const { Count } = vm.runInNewContext(read('js/count.js') + ';window', { window: {} });

fs.rmSync('dist', { recursive: true, force: true });
fs.mkdirSync('dist/tr', { recursive: true });
for (const name of ['js', 'img', 'style.css']) fs.cpSync(name, `dist/${name}`, { recursive: true });

const english = read('index.html').replace(/bottles: \d+/, `bottles: ${Count.bottles}`);
fs.writeFileSync('dist/index.html', english);
fs.writeFileSync('dist/tr/index.html', turkish(english));
fs.writeFileSync('dist/robots.txt', `User-agent: *\nAllow: /\nSitemap: ${SITE}/sitemap.xml\n`);
fs.writeFileSync(
  'dist/sitemap.xml',
  `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
  <url><loc>${SITE}/</loc></url>
  <url><loc>${SITE}/tr/</loc></url>
</urlset>
`,
);

function turkish(page) {
  const { en, tr } = Words;
  const changes = [
    ['<html lang="en"', '<html lang="tr"'],
    ['message in a bottle, write a letter and throw it to the sea', 'message in a bottle, mektup yaz denize at'],
    [/content="write a letter nobody[^"]*"/, `content="${tr.description}"`],
    [`rel="canonical" href="${SITE}/"`, `rel="canonical" href="${SITE}/tr/"`],
    [`"og:url" content="${SITE}/"`, `"og:url" content="${SITE}/tr/"`],
    ['content="write a letter, throw it to the sea"', `content="${tr.title.replace('.', '')}"`],
    [`content="${en.under}"`, `content="${tr.under}"`],
    [`>${en.title}<`, `>${tr.title}<`],
    [`>${en.under}<`, `>${tr.under}<`],
    [`>${en.how}<`, `>${tr.how}<`],
    [`>${en.write}<`, `>${tr.write}<`],
    ['>bottles: ', `>${tr.bottles}: `],
    ['>tr</button>', '>en</button>'],
  ];
  for (const [from, to] of changes) {
    const next = page.replace(from, to);
    if (next === page) throw new Error(`the turkish page misses ${from}`);
    page = next;
  }
  return page.replace(/(src|href)="(js|img|style)/g, '$1="../$2');
}
