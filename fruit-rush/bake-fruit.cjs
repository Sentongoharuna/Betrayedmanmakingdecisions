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
    await page.addScriptTag({path:path.join(__dirname,'peel-light.js')});
    const sheet=fs.readFileSync(path.join(__dirname,'orchard24.webp')).toString('base64');
    await page.evaluate(async data=>{
      window.sheet=new Image();
      sheet.src='data:image/webp;base64,'+data;
      await sheet.decode();
      if(sheet.width!==1536||sheet.height!==1024)throw Error('Unexpected orchard artwork');
    },sheet);
    for (const size of [260,560,864]) {
      for (let id=0; id<15; id++) {
        const [url,lit,ripe] = await page.evaluate(async ([id,size])=>{
          const c=document.createElement('canvas');c.width=c.height=size;
          const ctx=c.getContext('2d');
          const col=id%5,row=Math.floor(id/5);
          const x=row===2?[0,312,612,920,1215,1536]:[0,306,615,922,1226,1536],y=[0,324,669,1024];
          const w=x[col+1]-x[col],h=y[row+1]-y[row];
          const scale=size/Math.max(w,h);
          ctx.imageSmoothingQuality='high';
          ctx.drawImage(sheet,x[col],y[row],w,h,(size-w*scale)/2,(size-h*scale)/2,w*scale,h*scale);
          if(ctx.getImageData(size/2,size/2,1,1).data[3]<128)throw Error('Missing fruit '+id);
          const src=c.toDataURL('image/webp',.95);
          lightPeel(ctx,id,1);
          const lit=c.toDataURL('image/webp',.96);
          ripenPeel(ctx,id);
          const ripe=c.toDataURL('image/webp',.96);
          c.width=c.height=0;
          const img=new Image();
          img.src=src;
          await img.decode();
          if(img.naturalWidth!==size || img.naturalHeight!==size)throw Error('Incorrect fruit size');
          return [src,lit,ripe];
        },[id,size]);
        assert.match(url,/^data:image\/webp;base64,/);
        const bytes=Buffer.from(url.split(',')[1],'base64');
        assert.ok(bytes.length>400);
        const polished=Buffer.from(lit.split(',')[1],'base64');
        const ripeFruit=Buffer.from(ripe.split(',')[1],'base64');
        assert.ok(ripeFruit.length>400&&!ripeFruit.equals(polished));
        fs.writeFileSync(path.join(path.dirname(file),'fruit-'+size+'-'+id+'-ripe.webp'),ripeFruit);
        assert.ok(polished.length>400&&!polished.equals(bytes));
        fs.writeFileSync(path.join(path.dirname(file),'fruit-'+size+'-'+id+'-lit.webp'),polished);
        fs.writeFileSync(path.join(path.dirname(file),'fruit-'+size+'-'+id+'.webp'),bytes);
      }
    }
    const html=fs.readFileSync(file,'utf8');
    assert.match(html,/<html lang="en">/);
    fs.writeFileSync(file,html.replace('<html lang="en">','<html lang="en" data-fruit-pack="26">'));
    console.log('Baked 45 original, 45 peel-lit and 45 sun-ripened fruit textures at 260, 560 and 864 px.');
  } finally {
    await browser.close();
  }
}
bake(process.argv[2]).catch(e=>{console.error(e);process.exitCode=1;});
