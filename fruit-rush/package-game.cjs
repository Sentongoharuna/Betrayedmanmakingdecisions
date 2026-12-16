'use strict';

const fs = require('node:fs');
const path = require('node:path');

const output = process.argv[2];
if (!output) throw new Error('Usage: node package-game.cjs OUTPUT.html');
const read = name => fs.readFileSync(path.join(__dirname, name), 'utf8');
let html = read('index.html');
function replace(tag, value) {
  if (!html.includes(tag)) throw new Error('Missing HTML entry: ' + tag);
  html = html.replace(tag, () => value);
}
replace('<link rel="stylesheet" href="style.css">', '<style>\n' + read('style.css') + '</style>');
const modules = ['fruit-guide.js', 'engine.js', 'forecast.js','rewards-core.js', 'crown-core.js','grove-core.js', 'scenery.js', 'collection-core.js', 'journal.js', 'expedition.js', 'fruit-atlas.js', 'fruit-art.js', 'orchard-audio.js', 'game.js', 'expedition-ui.js', 'crossroads.js', 'jubilee.js', 'forge-core.js', 'forge.js', 'harvest.js', 'journey.js', 'valley.js', 'designs.js', 'garden.js', 'lost.js', 'market.js', 'league.js', 'festival.js', 'nearby.js', 'motion.js', 'studio.js','summit.js','sculpt.js','cup-core.js','cup.js','cinema.js','voice-mix.js','vault.js','voices.js','sunrise.js','nectar.js','standings.js','world.js','crown.js','showtime.js','dashboard.js','reward-art.js','rewards.js','harvest27.js'];
const decoder=process.env.FRUIT_QR_PATH;
if(decoder){
  const root=path.resolve(path.dirname(decoder),'..');
  const license=fs.readFileSync(path.join(root,fs.readdirSync(root).find(x=>/^licen[sc]e/i.test(x))),'utf8');
  replace('</head>','<script>/* jsQR • Apache 2.0\n'+license+'*/\n'+fs.readFileSync(decoder,'utf8')+'</script></head>');
}
const scripts = modules.map(name => {
  replace('  <script defer src="' + name + '"></script>\n', '');
  return '<script>\n' + read(name) + '</script>\n';
});
const report = process.argv[3] ? JSON.parse(fs.readFileSync(process.argv[3], 'utf8')) : null;
const difficulty = report?.narrow.map(({ id, openings, strategies }) => [id, {
  openings, outcomes: strategies.map(item => item.won ? item.remaining : -1),
  bottlenecks: [...new Set(strategies.flatMap(item => item.unmet ?? []))]
}]) ?? [];
replace('</body>', '<script>window.harvestDifficultyRows = ' + JSON.stringify(difficulty) + ';</script>' + scripts.join('') + '</body>');
fs.mkdirSync(path.dirname(output), { recursive: true });
for(const name of ['mint-coins.webp','mint-prizes.webp']){
  const source=path.join(__dirname,name),dest=path.resolve(path.dirname(output),name);
  if(source!==dest)fs.copyFileSync(source,dest);
}
fs.writeFileSync(output, html);
