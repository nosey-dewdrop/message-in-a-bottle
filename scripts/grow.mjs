// Adds 10 to 30 bottles, once a day. GitHub runs it, see .github/workflows/daily.yml
import fs from 'fs';

const file = new URL('../js/count.js', import.meta.url);
const text = fs.readFileSync(file, 'utf8');
const [, bottles, day] = text.match(/bottles: (\d+), day: '([\d-]+)'/);
const today = new Date().toISOString().slice(0, 10);

if (day === today) {
  console.log('already grown today,', bottles);
} else {
  const more = 10 + Math.floor(Math.random() * 21);
  const next = Number(bottles) + more;
  fs.writeFileSync(file, text.replace(/bottles: \d+, day: '[\d-]+'/, `bottles: ${next}, day: '${today}'`));
  console.log(bottles, '+', more, '=', next);
}
