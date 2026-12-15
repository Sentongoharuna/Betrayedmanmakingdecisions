'use strict';

const FruitArt = (() => {
  const colors = [
    ['#ff9185', '#ee3750', '#850d32'],
    ['#fff4a7', '#ffc633', '#ae4c13'],
    ['#e7fa9d', '#a7cd50', '#496c27'],
    ['#ebbaff', '#9b5cdf', '#40226f'],
    ['#bbebff', '#5e9beb', '#234687'],
    ['#ffedd0', '#ffae86', '#b54049'],
    ['#ffb7a8', '#ff566d', '#ba1b4c'],
    ['#ddf7a5', '#8cb949', '#385e27'],
    ['#fff1a1', '#e4aa35', '#8c4717'],
    ['#d6a8f1', '#853f9d', '#381d55'],
    ['#e4ea94', '#a6a840', '#565721'],
    ['#fffac0','#ffce22','#b85904'], ['#fff488','#f59123','#408345'],
    ['#c7ef6c','#458340','#122c20'], ['#fff087','#ff8912','#c24005']
  ];
  const fruitPaths = [
    'M23 43C23 28 37 25 50 30C64 24 79 28 79 43C79 59 65 79 56 85C52 88 48 88 44 85C34 76 23 62 23 43Z',
    'M30 40C39 29 59 22 72 28C86 35 85 50 76 66C69 78 53 86 38 81C22 77 19 65 23 53Z',
    'M48 26C64 24 73 37 78 52C85 74 71 87 51 87C31 87 18 77 22 58C26 43 32 32 48 26Z',
    'M51 25C69 22 84 36 82 54C81 72 66 86 48 86C33 87 19 75 19 58C18 42 32 26 51 25Z',
    'M50 30C69 28 82 40 82 56C82 74 69 86 50 86C31 86 18 75 18 57C18 42 31 31 50 30Z',
    'M50 31C59 22 76 25 83 40C93 61 75 84 53 86C32 89 13 72 19 49C23 33 36 24 50 31Z'
  ];

  function shape(ctx, path, fill) {
    ctx.fillStyle = fill;
    ctx.fill(new Path2D(path));
  }

  function shade(ctx, palette, x = 39, y = 44, radius = 57) {
    const gradient = ctx.createRadialGradient(x, y, 2, x, y, radius);
    palette.forEach((color, index) => gradient.addColorStop([0, .48, 1][index], color));
    return gradient;
  }

  function oval(ctx, x, y, rx, ry, angle, fill) {
    ctx.fillStyle = fill;
    ctx.beginPath();
    ctx.ellipse(x, y, rx, ry, angle, 0, 2 * Math.PI);
    ctx.fill();
  }

  function leaf(ctx, x, y, angle, size = 1) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(angle);
    ctx.scale(size, size);
    shape(ctx, 'M0 0Q8 -19 25 -16Q20 -1 0 0Z',
      shade(ctx, ['#efffbc', '#88c950', '#2c7543'], 7, -13, 24));
    shape(ctx, 'M1 0Q11 -8 21 -13L14 -6Z', '#e0f4979c');
    ctx.restore();
  }

  function line(ctx, path, fill, width) {
    ctx.strokeStyle = fill;
    ctx.lineWidth = width;
    ctx.lineCap = 'round';
    ctx.stroke(new Path2D(path));
  }

  function dew(ctx, x, y, size) {
    const highlight = ctx.createRadialGradient(x - size * .32, y - size * .4, 0, x, y, size);
    highlight.addColorStop(0, '#fffde8e5');
    highlight.addColorStop(.27, '#fff7db83');
    highlight.addColorStop(.64, '#e8ffd01a');
    highlight.addColorStop(1, '#342b5b75');
    oval(ctx, x, y, size, size * 1.18, -.18, highlight);
    oval(ctx, x - size * .22, y + size * .44, size * .32, size * .12, -.35, '#fffee2aa');
  }

  const dewPoints = [
    [[31,37,1.6],[70,42,1.7],[56,74,1.8]], [[32,56,2.3],[65,33,1.8],[68,52,1.55]],
    [[36,52,1.95],[62,39,2.4],[58,73,1.4]], [[35,48,2.3],[70,49,1.7],[37,66,1.1]],
    [[27,61,1.9],[61,52,2.1],[61,72,1.5]], [[31,54,2.05],[67,38,1.75],[65,62,1.3]],
    [[36,59,1.7],[55,37,1.65],[59,58,2.1]], [[31,46,1.4],[61,33,1.7],[54,69,1.4]],
    [[36,58,1.7],[56,49,1.25],[63,71,2.2]], [[26,39,1.4],[45,32,1.7],[67,70,1.5]], [[29,37,1.5],[47,62,1.8],[66,69,1.4]],
    [[33,58,1.4],[61,72,1.8],[77,63,1.3]], [[39,35,2],[62,65,1.2],[39,63,1.5]],
    [[42,41,1.5],[62,71,1.6],[30,62,2]], [[37,41,2.5],[66,63,1.7],[35,66,1.4]]
  ];

  function peelDetail(ctx, id) {
    const skin = new Path2D(fruitPaths[id]);
    ctx.save();
    ctx.clip(skin);
    ctx.shadowBlur = 0;
    ctx.shadowOffsetY = 0;
    const tint = ['#cf243a', '#fa6447', '#688f3a', '#b69bea', '#9fd7ff', '#f27278'][id];
    const glow = ctx.createRadialGradient(66, 45, 1, 64, 47, 40);
    glow.addColorStop(0, tint + 'a8');
    glow.addColorStop(1, tint + '00');
    ctx.fillStyle = glow;
    ctx.fillRect(16, 23, 73, 65);
    const grains = [12, 37, 42, 20, 14, 25][id];
    for (let grain = 0; grain < grains; grain++) {
      const x = 23 + (grain * 19 + id * 7) % 57;
      const y = 35 + (grain * 23 + id * 9) % 46;
      const radius = .25 + (grain % 4) * .14;
      oval(ctx, x, y, radius, radius * 1.25, -.23,
        id === 2 ? '#3e642543' : grain % 3 === 0 ? '#71375455' : '#fff2d15a');
    }
    ctx.restore();
  }

  function normalFruit(ctx, id) {
    shape(ctx, fruitPaths[id], shade(ctx, colors[id]));
    peelDetail(ctx, id);
    if (id === 0) {
      for (const [x, y] of [[28,38],[40,37],[55,38],[70,38],[31,53],[70,53],[35,62],[61,67],[49,60],[44,73],[57,72]]) {
        oval(ctx,x,y,1.75,2.6,.24,'#ff928044');
        oval(ctx,x,y-.55,1,1.7,.24,'#830e37a1');
        oval(ctx,x-.12,y-.38,.78,1.17,.24,'#ffd778');
      }
      for (const [x, y] of [[32,45],[45,45],[57,43],[68,46],[39,55],[52,53],[64,57],[44,66],[56,66],[49,77]]) {
        oval(ctx, x + .4, y + .8, 1.5, 2.4, .22, '#73163298');
        oval(ctx, x, y, 1.05, 1.9, .22, '#ffdb90');
      }
      leaf(ctx, 52, 34, -.55, .83);
      leaf(ctx, 52, 34, -2.25, 1.02);
      leaf(ctx, 51, 34, .4, .69);
    } else if (id === 4) {
      shape(ctx, 'M48 31L53 28L56 34L65 32L61 39L67 43L58 45L55 53L50 46L42 49L43 42L36 39L45 36Z', '#32528c');
      oval(ctx, 52, 40, 4.6, 3.8, -.2, '#26365f');
      for (const [x, y] of [[34,60],[61,67],[42,72],[68,54]]) oval(ctx, x, y, .7, .7, 0, '#e8f5ff7d');
    } else {
      if (id === 2) shape(ctx, 'M46 81Q51 77 56 81Q53 85 50 84Z', '#596039');
      if (id === 3 || id === 5) {
        line(ctx, 'M54 34Q59 51 52 70Q50 77 49 81', id === 3 ? '#562b8866' : '#a941587f', 1.9);
        line(ctx, 'M56 36Q61 52 55 67', id === 3 ? '#f2c5ff84' : '#ffe5c1a7', .9);
      }
      line(ctx, 'M47 33Q50 22 55 19', '#5c542b', 3);
      leaf(ctx, 51, 29, id === 1 ? -.23 : -.45, id === 1 ? 1.08 : .89);
    }
    oval(ctx, id === 4 ? 32 : 35, id === 4 ? 53 : 41, 8, 2.5, -.52, '#fff2dcbb');
  }

  function watermelon(ctx) {
    shape(ctx, 'M47 19Q50 15 53 19L90 69Q93 75 87 80Q50 100 13 80Q7 75 10 69Z',
      shade(ctx, ['#baf49d', '#5bad59', '#206946'], 30, 58, 62));
    for (const x of [25, 39, 59, 74]) {
      line(ctx, 'M' + x + ' 76q1 4 4 7', '#145747a3', 1.7);
    }
    shape(ctx, 'M48 22Q50 19 52 22L85 69Q50 89 15 69Z', '#ffefab');
    shape(ctx, 'M49 24H51L81 68Q50 83 19 68Z', shade(ctx, colors[6], 36, 48, 55));
    for (const [x, y, rotation] of [[49,36,0],[42,49,-.3],[58,48,.3],[32,62,-.45],[48,63,-.12],[65,61,.43],[56,69,.2]]) {
      oval(ctx, x, y, 1.6, 2.8, rotation, '#472335');
      oval(ctx, x - .4, y - .8, .45, .85, rotation, '#ffe3bd');
    }
    for (let i = 0; i < 52; i++) {
      const y = 36 + i * 11 % 32, x = 50 + ((i * 37 % 31) / 15 - 1) * (y - 25) * .58;
      oval(ctx, x, y, .55, .92, .4, i % 3 ? '#ffdcaa53' : '#ad0c3344');
    }
    line(ctx, 'M17 71Q51 91 83 71', '#f7ffe0ba', 1.45);
    line(ctx, 'M27 67Q49 75 72 67', '#ffb9aa79', 1);
    for (const [x, y] of [[40,42],[53,44],[44,55],[63,57],[45,69],[59,68]]) {
      oval(ctx, x, y, 1.2, .35, -.15, '#ffd4aa98');
    }
  }

  function grapeCluster(ctx) {
    leaf(ctx, 54, 28, -.23, .9);
    leaf(ctx, 50, 27, -1.85, .82);
    line(ctx, 'M50 28Q49 22 53 16', '#71613a', 2.8);
    for (const [x, y, radius] of [[37,32,12],[62,32,13],[29,49,12],[70,49,12],[38,65,12],[62,65,12],[50,78,10],[49,49,14]]) {
      oval(ctx, x, y, radius, radius * 1.05, 0, shade(ctx, colors[7], x - 4, y - 5, radius * 1.55));
      const glow = ctx.createRadialGradient(x + 3, y + 5, 0, x + 3, y + 5, radius * .78);
      glow.addColorStop(0, '#fdffe881');
      glow.addColorStop(1, '#d8f35900');
      oval(ctx, x, y, radius * .95, radius, 0, glow);
      ctx.beginPath();
      ctx.arc(x, y, radius * .9, .31, 1.83);
      ctx.strokeStyle = '#d6ff977d';
      ctx.lineWidth = .88;
      ctx.stroke();
      oval(ctx, x - 3, y - 4, radius * .33, radius * .14, -.45, '#fbffe0a8');
      oval(ctx, x + 2.5, y + 4, radius * .29, radius * .15, -.39, '#b3dd754a');
    }
  }

  function pineapple(ctx) {
    for (const [x, y, angle, size] of [[40,43,-2.05,1.1],[45,40,-1.17,1.4],[52,39,-.78,1.37],[57,43,-.28,1.13],[54,45,.1,.87]]) {
      leaf(ctx, x, y, angle, size);
    }
    for (const [x, y] of [[26,16],[43,5],[60,8],[77,20]]) {
      shape(ctx, 'M50 47Q' + (x - 9) + ' 30 ' + x + ' ' + y + 'Q' + (x + 13) + ' 26 50 47Z', shade(ctx, ['#bafa68','#529f43','#126344'], x, y, 41));
      line(ctx, 'M50 45L' + x + ' ' + y, '#efff91a3', .8);
    }
    const body = new Path2D('M49 39C68 39 77 48 77 66C77 82 67 90 50 90C32 90 23 82 23 67C23 50 30 40 49 39Z');
    ctx.fillStyle = shade(ctx, colors[8], 39, 52, 44);
    ctx.fill(body);
    ctx.save();
    ctx.clip(body);
    for (let x = -12; x <= 104; x += 11) {
      line(ctx, 'M' + x + ' 36l48 55', '#8c522661', 1.35);
      line(ctx, 'M' + x + ' 36l-48 55', '#7e492975', 1.35);
    }
    for (let y = 47; y < 89; y += 7) {
      for (let x = y % 2 ? 31 : 35; x <= 69; x += 9) {
        shape(ctx, 'M' + x + ' ' + (y - 2) + 'l3 2 -3 2 -3 -2Z', '#ffcb4c66');
        line(ctx, 'M' + (x - 2) + ' ' + y + 'l2 1.4 2 -1.4', '#87381877', .82);
        oval(ctx, x, y - .75, 1.35, .66, -.12, '#fff3accc');
      }
    }
    ctx.restore();
    for (const [x, y] of [[37,55],[48,65],[59,56],[57,73],[42,80]]) {
      line(ctx, 'M' + (x - 2) + ' ' + (y - 2) + 'l2 -1l2 1', '#ffe18dae', .8);
    }
  }

  function citrus(ctx,x,y,r){
    oval(ctx,x,y,r,r,0,'#f98c08');
    oval(ctx,x,y,r*.94,r*.94,0,'#fff1c3');
    for(let j=0;j<10;j++){
      ctx.save();ctx.translate(x,y);ctx.rotate(j*Math.PI/5);
      ctx.fillStyle=j%2?'#ff9d19':'#ffbb21';
      ctx.beginPath();ctx.moveTo(2,1);ctx.arc(0,0,r*.83,.04,.58);ctx.closePath();ctx.fill();
      for(let i=0;i<6;i++)oval(ctx,r*(.36+i*.067),r*(.06+(i%3)*.095),r*.073,r*.027,.3,'#fffaca9c');
      ctx.restore();
    }
  }
  function african(ctx,id,inner=false){
    const skin=shade(ctx,colors[id],33,34,63);
    if(id===11){
      if(inner){
        oval(ctx,50,51,38,35,0,'#f3b519');oval(ctx,50,51,34,31,0,'#fff1b7');
        for(let j=0;j<3;j++){
          ctx.save();ctx.translate(50,51);ctx.rotate(j*2*Math.PI/3);
          shape(ctx,'M0 0 Q-18 -21 0 -30 Q18 -21 0 0','#f5cf80aa');
          for(let k=-1;k<=1;k++)oval(ctx,k*4,-10+Math.abs(k)*3,1.4,2.5,k*.58,'#a35834');
          ctx.restore();
        }
        return;
      }
      for(let j=0;j<2;j++){
        ctx.save();ctx.translate(4-j*5,j*8-4);ctx.rotate(j*-.075);
        const d='M20 19L29 18C32 45 50 62 82 53Q93 52 88 61C64 93 19 78 17 38Z';
        shape(ctx,d,skin);
        line(ctx,'M19 33C19 76 62 91 88 57','#ae5c0b',2);
        line(ctx,'M25 33C34 67 61 72 84 58','#fff698',3);
        line(ctx,'M24 24L22 16L28 12','#647028',6);
        line(ctx,'M25 14L30 10','#734122',4);line(ctx,'M87 54l3 1','#633526',4);
        for(let i=0;i<7;i++)oval(ctx,34+i*5,62+6*Math.sin(i*.48),.62,.9,0,'#a26813');
        ctx.restore();
      }
      return;
    }
    if(id===14){
      if(inner){ citrus(ctx,50,50,41);return; }
      oval(ctx,44,53,35,34,.2,skin);
      for(let i=0;i<140;i++){
        const radius=Math.sqrt(i/140)*31;
        oval(ctx,44+radius*Math.cos(i*2.4),53+radius*Math.sin(i*2.4),.45,.55,0,i%2?'#ae481756':'#ffe48783');
      }
      line(ctx,'M46 21Q48 14 40 10','#685530',4);
      leaf(ctx,45,20,.35,1.1);citrus(ctx,71,69,21);
      return;
    }
    const avocado=id===13;
    ctx.save();ctx.translate(inner?50:54,51);ctx.rotate(.48);
    if(!inner){
      ctx.save();ctx.translate(-13,-1);
      const body='M-17 -22C-10 -49 12 -47 18 -20C21 -9 31 3 29 17C25 47 -21 52 -28 21C-32 4 -20 -7 -17 -22Z';
      shape(ctx,body,skin);ctx.clip(new Path2D(body));
      for(let i=0;i<140;i++)oval(ctx,(i*13%53)-27,(i*29%79)-38,.83,1.32,.3,i%2?'#fcffae45':'#162e243d');
      ctx.restore();
    }
    if(!inner){ctx.translate(12,4);ctx.scale(.85,.9);}
    const half='M-16 -23C-9 -47 12 -47 17 -23C19 -11 31 3 30 18C24 50 -23 50 -29 19C-31 1 -20 -7 -16 -23Z';
    shape(ctx,half,avocado?'#244824':'#eb930f');ctx.scale(.93,.93);
    shape(ctx,half,avocado?'#96c12f':'#ffe35c');ctx.scale(.88,.91);
    shape(ctx,half,avocado?'#f4f8a6':'#ff7841');
    if(avocado){
      oval(ctx,0,12,18,20,0,'#7f9a33');
      oval(ctx,0,11,16,18,-.18,shade(ctx,['#ffde8a','#b65a25','#542414'],-6,2,26));
      oval(ctx,-6,3,4,2,-.8,'#ffe2a4b0');
    }else{
      oval(ctx,1,4,15,29,0,'#ffb348');
      for(let i=0;i<30;i++){
        const rad=Math.sqrt((i+.2)/30),x=12*rad*Math.cos(2.4*i),y=4+rad*25*Math.sin(i*2.4);
        oval(ctx,x,y,2.65,3.4,.4,'#341d23');oval(ctx,x-1,y-1,.8,.95,0,'#fff1c3c7');
      }
    }
    ctx.restore();
  }

  function cut(ctx, id, x = 55, y = 64, rx = 27, ry = 19) {
    const flesh = ['#f9788d','#ffc74f','#f79386','#e5aa6d','#b3c879','#ffd287','#f95264','#bdca8f','#ffcd43','#f9a829','#ffd85b'][id];
    const rim = colors[id][1];
    oval(ctx, x, y, rx, ry, -.43, rim);
    oval(ctx, x, y - 1, rx - 2, ry - 3, -.43, flesh);
    oval(ctx, x - 1, y - 1, rx * .63, ry * .62, -.43, id === 9 ? '#ffbe41' : '#fff4aa62');
    const seeds = id === 9 ? 22 : id === 10 ? 6 : id === 8 ? 0 : [1, 3, 5].includes(id) ? 1 : 10;
    for (let i = 0; i < seeds; i++) {
      const angle = i * 2.4;
      const radius = seeds === 1 ? 0 : Math.sqrt(i / seeds);
      const seedX = x + Math.cos(angle) * rx * .62 * radius;
      const seedY = y + Math.sin(angle) * ry * .61 * radius;
      oval(ctx, seedX, seedY, seeds === 1 ? 5 : id === 10 ? 2.8 : 1.55, seeds === 1 ? 4 : 1.05, angle,
        id === 10 ? '#bc802e' : '#51382d');
      if (id === 9) oval(ctx, seedX - .4, seedY - .35, .45, .35, angle, '#ffdc9c');
    }
  }

  function tropical(ctx, id) {
    if (id === 9) {
      oval(ctx, 44, 52, 26, 31, -.6, shade(ctx, colors[id], 33, 38, 60));
      leaf(ctx, 46, 27, -.42, .83);
      for (const [x, y] of [[35,34],[28,48],[39,40],[49,41],[33,54]]) oval(ctx, x, y, .65, 1, 0, '#f1c1ff8f');
      cut(ctx, id, 59, 61, 26, 22);
    } else {
      const skin = new Path2D('M42 20C67 16 78 36 78 56C78 75 69 86 47 89C27 87 19 71 22 51C24 36 30 25 42 20Z');
      ctx.fillStyle = shade(ctx, colors[id], 37, 43, 54);
      ctx.fill(skin);
      ctx.save();
      ctx.clip(skin);
      for (let y = 25; y < 85; y += 5) for (let x = 24 + y % 2 * 3; x < 77; x += 6) {
        oval(ctx, x, y, 1.75, 1, -.65, '#636528a6');
        oval(ctx, x - .5, y - .7, .65, .5, -.65, '#f0ef96ad');
      }
      ctx.restore();
      leaf(ctx, 40, 26, -.85, .9);
      cut(ctx, id, 59, 66, 23, 14);
    }
  }

  function render(id, resolution, section = false, sprite = false) {
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = resolution;
    const ctx = canvas.getContext('2d', {willReadFrequently:true});
    if (!ctx || typeof Path2D === 'undefined') return null;
    ctx.scale(resolution / 100, resolution / 100);
    ctx.imageSmoothingQuality = 'high';
    ctx.shadowColor = '#1a101e6e';
    ctx.shadowBlur = 3;
    ctx.shadowOffsetY = 2;
    if (section) {
      if(window.sunFlesh&&supplies.grove.crown.inside[id])window.sunFlesh(ctx,id);
      else if(id>=11) african(ctx,id,true); else cut(ctx, id, 50, 52, 40, 33);
      return sprite ? canvas : canvas.toDataURL('image/webp', .94);
    }
    // A soft contact shadow anchors the fruit without blurring the leaf or skin.
    ctx.shadowBlur = resolution * .025;
    ctx.shadowOffsetY = resolution * .021;
    if (id < 6) normalFruit(ctx, id);
    else if (id === 6) watermelon(ctx);
    else if (id === 7) grapeCluster(ctx);
    else if (id === 8) pineapple(ctx);
    else if(id<11) tropical(ctx, id); else african(ctx,id);
    ctx.shadowBlur = 0;
    ctx.shadowOffsetY = 0;
    // Highlights are drawn after the silhouette so they stay crisp at board size.
    if (resolution >= 176) {
      ctx.save();
      ctx.globalCompositeOperation = 'source-atop';
      const edges = ctx.createLinearGradient(18,35,85,73);
      edges.addColorStop(0,'#edffe05e');
      edges.addColorStop(.26,'#fffbd500');
      edges.addColorStop(.68,'#fffbd500');
      edges.addColorStop(.94,'#48103938');
      edges.addColorStop(1,'#ffe9aa4f');
      ctx.fillStyle=edges;
      ctx.fillRect(7,6,88,88);
      if(id===1 || id===5) {
        const blush=ctx.createRadialGradient(65,46,3,66,42,31);
        blush.addColorStop(0,id===1?'#f7480573':'#ff446773');
        blush.addColorStop(1,'#ff453700');
        ctx.fillStyle=blush;ctx.fillRect(24,29,62,57);
      }
      if(id===2) {
        line(ctx,'M28 56Q30 71 40 77','#c7ef84a6',1.9);
        line(ctx,'M64 44Q72 51 71 68','#65903c72',1.45);
        shape(ctx,'M44 80L49 79L50 75L53 79L59 78L55 83L57 86L50 83L44 86Z','#583d2584');
      }
      if(id===3 || id===4 || id===9) {
        const bloom=ctx.createRadialGradient(34,48,4,36,50,29);
        bloom.addColorStop(0,'#cde4ff55');bloom.addColorStop(1,'#cedcff00');
        ctx.fillStyle=bloom;ctx.fillRect(15,29,60,59);
      }
      if(id===6) for(let i=0;i<9;i++) line(ctx,'M'+(34+4*i)+' 70l'+((4-i)*.7)+' -5','#ffb1a754',.72);
      if(id===7) for(const [x,y] of [[37,32],[62,32],[29,49],[70,49],[38,65],[62,65],[50,78],[49,49]]) {
        line(ctx,'M'+(x-8)+' '+(y-1)+'q1 -6 7 -7','#fcffb797',.91);
        oval(ctx,x-5,y-5,1.08,.72,-.44,'#fffef7');
      }
      if(id===8) {
        for(let y=51;y<85;y+=10)for(let x=31+((y-51)%20)/2;x<=70;x+=11)
          line(ctx,'M'+x+' '+y+'l3 -2 3 2','#ffefae9e',1.13);
      }
      if(id===10)for(let i=0;i<5;i++) {
        oval(ctx,43+i*8,65+(i%2)*3,3.6,6.6,-.2,'#ffda45c9');
        oval(ctx,42+i*8,63+(i%2)*3,1,2.5,-.2,'#fffaacba');
      }
      ctx.restore();
    }
    // Cool bounce light at the base and a soft window reflection on the skin.
    if (id < 6 || id > 8) {
      ctx.save();
      ctx.globalCompositeOperation = 'source-atop';
      const bounce = ctx.createLinearGradient(45, 38, 64, 90);
      bounce.addColorStop(0, '#fffff500');
      bounce.addColorStop(.62, '#ff916000');
      bounce.addColorStop(.86, '#ffeaa047');
      bounce.addColorStop(1, '#39204966');
      ctx.fillStyle = bounce;
      ctx.fillRect(12, 27, 76, 67);
      const gloss = ctx.createRadialGradient(37, 40, 0, 37, 40, 24);
      gloss.addColorStop(0, '#fffef58a');
      gloss.addColorStop(1, '#ffffff00');
      oval(ctx, 37, 40, 22, 9, -.61, gloss);
      line(ctx, 'M28 60Q29 73 43 79', '#ffdbb762', 1.15);
      ctx.restore();
    }
    for (const [x, y, size] of dewPoints[id]) {
      dew(ctx, x, y, size);
      if (resolution >= 440) {
        oval(ctx, x + size * 1.9, y + size * 1.3, size * .23, size * .3, 0, '#f9ffe898');
        oval(ctx, x - size * 1.6, y + size * 2, size * .17, size * .22, .1, '#fffadd88');
      }
    }
    if (resolution >= 440) {
      for (const [x, y, size] of dewPoints[id].slice(0, 3)) {
        const glint = ctx.createRadialGradient(x - size * .45, y - size * .46, 0, x, y, size * .75);
        glint.addColorStop(0, '#ffffffce');
        glint.addColorStop(.35, '#fff8c888');
        glint.addColorStop(1, '#fff8c800');
        oval(ctx, x, y, size * .7, size * .68, -.4, glint);
      }
      if (id === 8) for (const [x, y] of [[38,54],[46,56],[55,59],[64,60],[36,64],[49,70],[58,74],[42,79]]) {
        line(ctx, 'M' + x + ' ' + y + 'q2 -2 4 0', '#ffe6a18a', .62);
      }
      if (id === 6) line(ctx, 'M23 66Q47 76 74 67', '#ffddd890', .66);
      if (id === 7) for (const [x, y] of [[34,31],[59,31],[26,48],[66,46],[46,48],[36,64],[59,65],[47,76]]) {
        oval(ctx, x, y, 1.15, .55, -.42, '#fff4dc9c');
      }
    }
    if (resolution >= 480) {
      for (const [x, y, size] of dewPoints[id].slice(0, 2)) {
        line(ctx, 'M' + (x - size) + ' ' + (y + size * .55) + 'q' + size + ' ' + size * .56 + ' ' + size * 1.9 + ' ' + size * .07, '#ffeac878', .42);
        oval(ctx, x - size * .42, y - size * .55, size * .19, size * .09, -.45, '#ffffffce');
      }
    }
    if (resolution >= 500) {
      for (const [x, y, size] of dewPoints[id]) {
        const sparkle = ctx.createRadialGradient(x - size * .38, y - size * .46, 0, x, y, size);
        sparkle.addColorStop(0, '#ffffffa8');
        sparkle.addColorStop(.48, '#fffce75c');
        sparkle.addColorStop(1, '#fffce700');
        oval(ctx, x, y, size * .92, size * .85, -.3, sparkle);
        oval(ctx, x + size * .08, y + size * .69, size * .33, size * .14, -.34, '#d9ffe356');
      }
    }
    const rim = ctx.createLinearGradient(30, 29, 70, 83);
    rim.addColorStop(0, '#fff8cc8f');
    rim.addColorStop(.55, '#fff8cc00');
    rim.addColorStop(1, '#ffdb9826');
    if (id < 6) {
      ctx.lineWidth = .68;
      ctx.strokeStyle = rim;
      ctx.stroke(new Path2D(fruitPaths[id]));
    } else if (id === 6) line(ctx, 'M18 68Q50 88 82 68', '#aef4a074', .9);
    else if (id === 7) {
      for (const [x, y] of [[27,52],[39,67],[50,80],[63,64],[73,47]]) oval(ctx, x, y, .66, .86, 0, '#f2ffba9e');
    } else line(ctx, 'M28 54Q34 42 49 41', '#fff1a29d', .9);
    for (const [x, y, size] of dewPoints[id].slice(0, 2)) {
      oval(ctx, x-size*.48, y-size*.36, size*.35, size*.16, -.62, '#ffffffed');
      oval(ctx, x+size*1.4, y-size*.9, size*.25, size*.25, 0, '#fcffffbf');
    }
    if(resolution>=260){
      ctx.save();ctx.globalCompositeOperation='source-atop';
      const light=ctx.createRadialGradient(29,31,1,30,32,42);
      light.addColorStop(0,'#fffcdf41');light.addColorStop(.63,'#fff6cf00');light.addColorStop(1,'#2013310a');
      ctx.fillStyle=light;ctx.fillRect(0,0,100,100);
      for(const [x,y,size] of dewPoints[id]){
        dew(ctx,x+size*1.9,y+size*.8,size*.42);
        oval(ctx,x-.28*size,y-.6*size,.38*size,.19*size,-.5,'#fff');
      }
      ctx.restore();
    }
    // Wet skin catchlights, fine lenticels and colour reflected from the board.
    if(resolution>=176){
      ctx.save();ctx.globalCompositeOperation='source-atop';
      const reflected=ctx.createLinearGradient(12,18,37,90);
      reflected.addColorStop(0,'#fff7c22b');reflected.addColorStop(.3,'#ffffff00');
      reflected.addColorStop(.7,'#7621380f');reflected.addColorStop(.87,'#310e390f');reflected.addColorStop(1,'#7ffff354');
      ctx.fillStyle=reflected;ctx.fillRect(0,0,100,100);
      const grain=[0,1,2,3,5,6,9,10,11,12,13,14].includes(id);
      if(grain&&resolution>=260){
        let seed=(id+1)*731;
        const rand=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
        for(let i=0;i<(id===14||id===13?930:390);i++){
          const x=11+rand()*78,y=20+rand()*69,r=.07+.28*rand();
          oval(ctx,x,y,r,r*.86,-.4,'#52152c27');
          oval(ctx,x-.04,y+.17,r*.68,r*.45,-.34,'#ffffdc57');
        }
      }
      for(const [x,y,r] of dewPoints[id]){
        const lens=ctx.createRadialGradient(x-r*.45,y-r*.5,0,x,y,2*r);
        lens.addColorStop(0,'#ffffff73');lens.addColorStop(.62,'#e3fffe10');lens.addColorStop(1,'#bffaff00');
        oval(ctx,x,y,r*2,r*2,0,lens);
        oval(ctx,x+r*.32,y+r*.52,r*.35,r*.085,-.52,'#fffbd9c7');
      }
      ctx.restore();
    }
    return sprite ? canvas : canvas.toDataURL('image/webp', .95);
  }

  const artwork=[];
  let installed;
  let seedReady = false;
  function install(profile = 'balanced') {
    if (installed === profile) return;
    const requested = { economy: 260, balanced: 560, detail: 864 }[profile];
    const root = document.documentElement;
    function put(id, resolution) {
      const src = render(id, resolution);
      if (src) root.style.setProperty('--art-' + id, 'url("' + src + '")');
      return Boolean(src);
    }
    installed = profile;
    if (root.dataset.fruitPack==='26' && requested) {
      window.refreshDew=which=>{
        const g=supplies.grove;
        colors.forEach((_,id)=>{
          if(which!==undefined&&which!==id)return;
          const prefix='fruit-'+requested+'-'+id;
          const raw=new URL(prefix+'.webp',location.href),lit=new URL(prefix+'-lit.webp',location.href);
          const t=(g.skins[id]-1)/100*({dew:1,silk:.52,original:0}[g.material]);
          const ripe=new URL(prefix+'-ripe.webp',location.href);
          const streak=g.crown.ripening==='on'?Math.min(5,g.crown.chain)/5:0;
          const stage=t*(1+streak*1.65);
          const from=stage<=1?raw:lit,to=stage<=1?lit:ripe,blend=stage<=1?t:Math.min(1,stage-1);
          const img=new Image();img.src=blend>=.34?to.href:from.href;artwork[id]=img;
          const mix='-webkit-cross-fade(url("'+from.href+'"),url("'+to.href+'"),'+blend+')';
          root.style.setProperty('--art-'+id,blend>0&&blend<1&&profile!=='economy'&&CSS.supports('background-image',mix)?mix:'url("'+img.src+'")');
        });
      };
      window.refreshDew();
      root.classList.add('fruit-illustrations');
      if(!seedReady)performance.mark('fruit-first-sprites');
      seedReady=true;
      performance.mark('fruit-detail-sprites');
      return;
    }
    if (!seedReady) {
      seedReady = colors.every((_, id) => put(id, 176));
      if (!seedReady) return;
      root.classList.add('fruit-illustrations');
      performance.mark('fruit-first-sprites');
    }
    const idle = callback => typeof requestIdleCallback === 'function' ?
      requestIdleCallback(callback, { timeout: 180 }) : setTimeout(callback, 12);
    let color = 0;
    function upgrade() {
      if (installed !== profile) return;
      put(color++, requested);
      if (color < colors.length) idle(upgrade);
      else performance.mark('fruit-detail-sprites');
    }
    idle(upgrade);
  }

  return { install, interior: id=>render(id,224,true,true), sprite: (id,size=96) => {
    const img=artwork[id];
    if(!img?.naturalWidth)return render(id,size,false,true);
    const c=document.createElement('canvas');c.width=c.height=size;
    const ctx=c.getContext('2d');ctx.imageSmoothingQuality='high';ctx.drawImage(img,0,0,size,size);
    return c;
  }, section: id => render(id, 640, true) };
})();
