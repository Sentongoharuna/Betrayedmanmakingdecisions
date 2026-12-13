'use strict';

const paintOrchard = (() => {
  const palettes = [
    ['#164548', '#496d50', '#e1ab60', '#164b45', '#163536'],
    ['#34345b', '#9a5c67', '#ffbd6e', '#404843', '#222543'],
    ['#172e56', '#2f6175', '#63bbbf', '#25576e', '#102a43'],
    ['#30244f', '#895579', '#ffab96', '#594268', '#25203e'],
    ['#124054', '#226b75', '#86d3bb', '#155c59', '#102c40'],
    ['#502f46', '#9e604e', '#fdd381', '#734a4c', '#36283b'],
    ['#243648', '#697156', '#f1c55f', '#37594a', '#192937'],
    ['#181c44', '#534783', '#b7a1fd', '#353466', '#181832'],
    ['#214958', '#378886', '#ffc26c', '#2e6861', '#163c44'],
    ['#202044', '#4a4d91', '#a6c8ff', '#375075', '#191a38']
  ];
  const canvas = document.getElementById('landscape');
  const ctx = canvas.getContext('2d');
  let region = 0;
  let previousSize = '';
  function draw() {
    if (!ctx) return;
    const w = canvas.clientWidth;
    const h = canvas.clientHeight;
    if (!w || !h) return;
    const pixelRatio = window.devicePixelRatio || 1;
    const scale = Math.min(pixelRatio, 4096 / Math.max(w, h), Math.sqrt(12000000 / (w * h)));
    const width = Math.max(1, Math.round(w * scale));
    const height = Math.max(1, Math.round(h * scale));
    const size = [w, h, width, height, region].join('|');
    if (size === previousSize) return;
    previousSize = size;
    if (canvas.width !== width) canvas.width = width;
    if (canvas.height !== height) canvas.height = height;
    ctx.setTransform(width / w, 0, 0, height / h, 0, 0);
    const [night, haze, sun, ridge, bottom] = palettes[region];
    const sky = ctx.createLinearGradient(0, 0, 0, h);
    sky.addColorStop(0, night);
    sky.addColorStop(.56, haze);
    sky.addColorStop(1, bottom);
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, w, h);

    const sunX = w * .79;
    const sunY = h * .25;
    const glow = ctx.createRadialGradient(sunX, sunY, 0, sunX, sunY, Math.min(w, h) * .47);
    glow.addColorStop(0, sun + 'a0');
    glow.addColorStop(1, sun + '00');
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = sun + '75';
    ctx.beginPath();
    ctx.arc(sunX, sunY, Math.min(w, h) * .09, 0, Math.PI * 2);
    ctx.fill();

    for (let line = 0; line < 4; line++) {
      const height = h * (.48 + line * .105);
      ctx.beginPath();
      ctx.moveTo(0, h);
      const step = Math.max(2, w / 440);
      for (let x = 0; x <= w + step; x += step) {
        const wave = Math.sin(x / w * 10 + line * 1.42) * h * .047 +
          Math.sin(x / w * 23 + line * 2.2) * h * .019;
        ctx.lineTo(x, height + wave);
      }
      ctx.lineTo(w, h);
      const layers = [
        [sun + '56', ridge + 'a8'], [ridge, bottom], [ridge, bottom + 'f7'], [bottom, night]
      ];
      const depth = ctx.createLinearGradient(0, height - h * .07, 0, h);
      depth.addColorStop(0, layers[line][0]);
      depth.addColorStop(1, layers[line][1]);
      ctx.fillStyle = depth;
      ctx.fill();
    }

    let seed = region + 41;
    const rand = () => {
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
      return seed / 4294967296;
    };
    for (let i = 0; i < 76; i++) {
      const x = rand() * w;
      const y = h * (.05 + rand() * .88);
      ctx.fillStyle = sun + (i % 4 ? '42' : '9a');
      ctx.beginPath();
      ctx.arc(x, y, .6 + rand() * 2.3, 0, Math.PI * 2);
      ctx.fill();
    }
    for (const edge of [0, w]) {
      const sign = edge ? -1 : 1;
      for (let i = 0; i < 53; i++) {
        const x = edge + sign * Math.pow(rand(), 2) * w * .2;
        const y = h * .75 + rand() * h * .33;
        ctx.fillStyle = i % 3 ? ridge : night;
        ctx.beginPath();
        ctx.ellipse(x, y, 12 + rand() * w * .045, 3 + rand() * 17,
          -sign * (.2 + rand() * .9), 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }
  function watchPixelRatio() {
    const query = matchMedia('(resolution: ' + (window.devicePixelRatio || 1) + 'dppx)');
    query.addEventListener('change', () => {
      draw();
      watchPixelRatio();
    }, { once: true });
  }

  addEventListener('resize', draw);
  watchPixelRatio();
  return nextRegion => { region = nextRegion; draw(); };
})();
