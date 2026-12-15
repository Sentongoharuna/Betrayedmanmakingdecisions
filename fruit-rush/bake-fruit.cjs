'use strict';
const { chromium } = require('playwright-core');
const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');

// Keep full resolution and transparency without re-painting the entire orchard
// whenever a save is restored or a player changes profile.
async function bake(file) {
  const browser = await chromium.launch({executablePath: process.env.CHROME_BIN || '/usr/bin/chromium',
    args:['--no-sandbox','--disable-dev-shm-usage']});
  try {
    const page = await browser.newPage();
    await page.addScriptTag({path: path.join(__dirname,'fruit-art.js')});
    for (const size of [260,560,864]) {
      for (let id=0; id<15; id++) {
        const url = await page.evaluate(async ([id,size])=>{
          const c=FruitArt.sprite(id,size);
          const src=c.toDataURL('image/webp',.95);
          c.width=c.height=0;
          const img=new Image();
          img.src=src;
          await img.decode();
          if(img.naturalWidth!==size || img.naturalHeight!==size)throw Error('Incorrect fruit size');
          return src;
        },[id,size]);
        assert.match(url,/^data:image\/webp;base64,/);
        const bytes=Buffer.from(url.split(',')[1],'base64');
        assert.ok(bytes.length>400);
        fs.writeFileSync(path.join(path.dirname(file),'fruit-'+size+'-'+id+'.webp'),bytes);
      }
    }
    const html=fs.readFileSync(file,'utf8');
    assert.match(html,/<html lang="en">/);
    fs.writeFileSync(file,html.replace('<html lang="en">','<html lang="en" data-fruit-pack="23">'));
    console.log('Baked and decoded all 45 fruit textures at 260, 560 and 864 px.');
  } finally {
    await browser.close();
  }
}
bake(process.argv[2]).catch(e=>{console.error(e);process.exitCode=1;});
