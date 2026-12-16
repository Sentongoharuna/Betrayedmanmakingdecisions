'use strict';

const OrchardAudio = (() => {
  const theme = [
    [0, 60, .24], [1, 64, .24], [2, 67, .24], [4, 69, .25], [5, 67, .22], [7, 64, .28],
    [8, 62, .24], [9, 65, .23], [10, 69, .28], [12, 72, .27], [13, 69, .22], [15, 65, .25],
    [16, 64, .24], [17, 67, .23], [18, 71, .28], [20, 74, .26], [21, 71, .22], [23, 67, .29],
    [24, 65, .27], [25, 69, .23], [26, 67, .32], [28, 64, .27], [29, 62, .23], [30, 60, .52]
  ];
  const beatLength = .32;
  let ctx;
  let effects;
  let music;
  let musicBus;
  let ambienceBus;
  let ambienceVolume = 0;
  let landscape = 0;
  let noise;
  let timer;
  let nextBeat = 0;
  let beat = 0;
  let effectsOn = false;
  let musicOn = false;
  let effectsVolume = 1;
  let musicVolume = 1;
  let focusGain = window.OrchardDevice?.audioFocus ? 0 : 1;

  function init() {
    const Audio = window.AudioContext || window.webkitAudioContext;
    if (!Audio) return;
    if (!ctx) {
      ctx = new Audio();
      effects = ctx.createGain();
      music = ctx.createGain();
      ambienceBus = ctx.createGain();
      const limiter = ctx.createDynamicsCompressor();
      effects.connect(limiter);
      music.connect(limiter);
      ambienceBus.connect(limiter);
      limiter.connect(ctx.destination);
      noise = ctx.createBuffer(1, Math.ceil(ctx.sampleRate * .09), ctx.sampleRate);
      const samples = noise.getChannelData(0);
      for (let i = 0; i < samples.length; i++) samples[i] = Math.random() * 2 - 1;
    }
    applyGains();
    return ctx;
  }

  let speech=1;
  function duck(on){speech=on ? .24 : 1;applyGains();}
  function starTheme(chapter,step,last){
    if(!effectsOn||!focusGain||!ctx||ctx.state!=='running')return;
    const roots=[60,62,57,65,59,63,56,64,58,67];
    const patterns=[[0,4,7],[0,5,9],[0,3,7],[4,7,12],[0,3,10],[2,7,9],[0,7,12],[4,9,12],[3,7,10],[7,12,16]];
    const i=Math.max(0,Math.min(9,chapter)),at=ctx.currentTime+.004;
    const f=n=>440*2**((roots[i]+n-69)/12);
    const n=patterns[i][step];
    tone(effects,f(n+12),at,.44,.12,'sine');
    tone(effects,f(n),at,.57,.085,'triangle');
    if(last)for(const k of [0,patterns[i].includes(3)?3:4,7,12])tone(effects,f(k-12),at,.93,.075,'triangle');
  }
  function applyGains() {
    if (!ctx) return;
    effects.gain.setTargetAtTime(effectsOn ? .63 * effectsVolume * focusGain * speech : 0, ctx.currentTime, .022);
    ambienceBus.gain.setTargetAtTime(!document.hidden ? .24 * ambienceVolume * focusGain * speech : 0, ctx.currentTime, .055);
    music.gain.setTargetAtTime(musicOn && !document.hidden ? .34 * musicVolume * focusGain * speech : 0, ctx.currentTime, .045);
  }

  function tone(bus, frequency, start, length, volume, wave = 'sine', end = frequency) {
    const oscillator = ctx.createOscillator();
    const envelope = ctx.createGain();
    oscillator.type = wave;
    oscillator.frequency.setValueAtTime(frequency, start);
    oscillator.frequency.exponentialRampToValueAtTime(end, start + length);
    envelope.gain.setValueAtTime(.0001, start);
    envelope.gain.exponentialRampToValueAtTime(volume, start + .012);
    envelope.gain.exponentialRampToValueAtTime(.0001, start + length);
    oscillator.connect(envelope).connect(bus);
    oscillator.start(start);
    oscillator.stop(start + length + .01);
  }

  function burst(start, volume, frequency, destination = effects) {
    const source = ctx.createBufferSource();
    const filter = ctx.createBiquadFilter();
    const gain = ctx.createGain();
    source.buffer = noise;
    filter.type = 'bandpass';
    filter.frequency.value = frequency;
    filter.Q.value = .7;
    gain.gain.setValueAtTime(volume, start);
    gain.gain.exponentialRampToValueAtTime(.0001, start + .082);
    source.connect(filter).connect(gain).connect(destination);
    source.start(start);
  }

  let crescendo=0,lastCascade=0;
  function layer(fruit,position,combo,power,level,style){
    if(!ctx||ctx.state!=='running'||!focusGain)return;
    if(style!=='classic'&&combo>1){
      crescendo=Math.max(crescendo*Math.max(0,1-(ctx.currentTime-lastCascade)/5),Math.min(1,(combo-1)*.22));
      lastCascade=ctx.currentTime;
    }
    if(!effectsOn||level<=0)return;
    const pan=ctx.createStereoPanner?.(),volume=ctx.createGain();
    volume.gain.value=level*.44;
    if(pan){pan.pan.value=Math.min(1,Math.max(-1,position));volume.connect(pan).connect(effects);}
    else volume.connect(effects);
    const f=[587,330,440,392,784,494,196,698,523,370,247,415,294,220,659][fruit];
    if(!f){volume.disconnect();pan?.disconnect();return;}
    const t=ctx.currentTime+.009;
    burst(t,.18,900+fruit*146,volume);
    tone(volume,f*(power?1.5:1),t,.14,.24,'sine',f*.58);
    const drops=[2,3,2,2,3,1,4,5,3,4,5,2,3,1,4][fruit];
    for(let j=0;j<drops;j++)tone(volume,f*(1.2+j*.23),t+.035+j*.028,.092,.084,'sine',f*(1.8+j*.13));
    setTimeout(()=>{volume.disconnect();pan?.disconnect();},900);
  }
  let momentum=0;
  let lastAccent=0;
  function drive(intensity){
    momentum=Math.max(0,Math.min(1,intensity));
    lastAccent=performance.now();
  }

  function trackMusic() {
    if (!ctx || ctx.state !== 'running' || (!musicOn && !ambienceVolume) || !focusGain || document.hidden || timer) return;
    musicBus = ctx.createGain();
    musicBus.connect(music);
    nextBeat = ctx.currentTime + .045;
    function schedule() {
      if (nextBeat < ctx.currentTime) nextBeat = ctx.currentTime + .03;
      while (nextBeat < ctx.currentTime + .19) {
        const step = beat % 32;
        if (ambienceVolume && step % 8 === 0) {
          const base = [130, 155, 116, 146, 174, 138, 123, 98, 164, 110][landscape] ?? 130;
          tone(ambienceBus, base, nextBeat, 2.4, .13, 'sine', base * .99);
          tone(ambienceBus, base * 2 ** (7 / 12), nextBeat + .22, 1.55, .059, 'sine');
        }
        for (const [at, midi, length] of theme) {
          if (at !== step) continue;
          const frequency = 440 * 2 ** ((midi - 69) / 12);
          tone(musicBus, frequency, nextBeat, length, .075, 'triangle');
        }
        if (step % 4 === 0) {
          const root = [130.81, 146.83, 164.81, 174.61][Math.floor(step / 8)];
          tone(musicBus, root, nextBeat, .36, .09);
          tone(musicBus, root * 1.5, nextBeat + .07, .22, .035);
        }
        const energy=momentum*Math.max(0,1-(performance.now()-lastAccent)/8500);
        if(musicOn && energy>.16){
          const key=[261.63,293.66,329.63,349.23][Math.floor(step/8)];
          tone(musicBus,key*[1,1.5,2,1.5][beat%4],nextBeat,.14,.063*energy,'sine');
          if(energy>.57 && step%2===0)tone(musicBus,key/2,nextBeat,.17,.11*energy,'sine',61);
          if(energy>.72)tone(musicBus,key*3,nextBeat+.085,.072,.026*energy,'triangle');
        }
        const swell=crescendo*Math.max(0,1-(ctx.currentTime-lastCascade)/6);
        const mode=window.comboScoreMode?.();
        if(musicOn&&swell>.04&&mode!=='classic'){
          const root=[130.81,146.83,164.81,174.61][Math.floor(step/8)];
          if(mode!=='drums')tone(musicBus,root*[3,4,5,6,5,6,8,6][step%8],nextBeat+.08,.18,.068*swell,'triangle');
          if(mode==='drums'||swell>.38)tone(musicBus,step%2?116:168,nextBeat,.159,.125*swell,'sine',54);
          if(swell>.66||mode==='drums')burst(nextBeat+.139,.036*swell,5400,musicBus);
        }
        beat++;
        nextBeat += beatLength*(1-.13*energy);
      }
    }
    schedule();
    timer = setInterval(schedule, 95);
  }

  function stopMusic() {
    clearInterval(timer);
    timer = null;
    if (!musicBus) return;
    musicBus.disconnect();
    musicBus = null;
  }

  function configure(settings) {
    effectsOn = settings.effects;
    musicOn = settings.music;
    effectsVolume = settings.effectsVolume;
    musicVolume = settings.musicVolume;
    ambienceVolume = settings.ambience ?? 0;
    landscape = settings.region ?? landscape;
    if ((!musicOn && !ambienceVolume) || document.hidden) stopMusic();
    applyGains();
    trackMusic();
  }

  function unlock() {
    if (!effectsOn && !musicOn && !ambienceVolume) return;
    try {
      if (!init()) return;
      if (ctx.state === 'running') trackMusic();
      else void ctx.resume().then(trackMusic).catch(() => {});
    } catch {
      // Play continues if audio is unavailable.
    }
  }

  function play(kind, options = {}) {
    if (!effectsOn || !focusGain || !ctx || ctx.state !== 'running') return;
    const at = ctx.currentTime + .015;
    const output = options.pan && ctx.createStereoPanner ? ctx.createStereoPanner() : effects;
    if (output !== effects) {
      output.pan.value = Math.max(-1, Math.min(options.pan, 1));
      output.connect(effects);
      setTimeout(() => output.disconnect(), 1250);
    }
    if (kind === 'tick') return tone(output, 745, at, .047, .05);
    const sequence = (notes, step, length = .2) =>
      notes.forEach((frequency, index) => tone(output, frequency, at + step * index, length, .12, 'triangle'));
    if (kind === 'match') {
      const lift = 1 + Math.min(options.beat || 1, 8) * .10;
      tone(output, 350 * lift, at, .105, .15, 'sine', 192 * lift);
      burst(at, .17, 2100, output);
      sequence([660 * lift, 880 * lift], .045, .14);
    } else if (kind === 'fusion') {
      burst(at, .23, 3050, output);
      sequence([330, 495, 660, 990, 1320], .055, .24);
    } else if (kind === 'talent') {
      const root = [415, 523, 349, 392, 466, 587, 330, 440, 494, 554, 370, 622, 392, 311, 659][options.color] || 440;
      sequence(options.mode === 1 ? [root * 1.5, root, root * 2] : [root, root * 1.25, root * 1.5], .043, .18);
    } else if (kind === 'power') {
      burst(at, .20, 1450, output);
      tone(output, 270, at, .22, .18, 'triangle', 99);
      sequence([600, 900], .065, .22);
    } else if (kind === 'win') {
      sequence([392, 494, 587, 784, 988], .107, .32);
      tone(output, 196, at + .37, .45, .14);
    } else if (kind === 'miss') {
      tone(output, 238, at, .15, .099, 'triangle', 137);
    } else if (kind === 'pick') {
      tone(output, 570, at, .065, .10, 'sine', 845);
    } else if (kind === 'reward') {
      sequence(options.tones || [440, 587, 880], .067, .23);
    }
  }

  document.addEventListener('visibilitychange', () => {
    if (document.hidden) stopMusic();
    applyGains();
    trackMusic();
  });
  window.orchardAudioFocus = state => {
    focusGain = state === 'gain' ? 1 : state === 'duck' ? .22 : 0;
    if (!focusGain) stopMusic();
    applyGains();
    trackMusic();
  };
  function downbeat(){
    if(!ctx||!musicOn||!focusGain||ctx.state!=='running'||!musicBus)return 0;
    const at=Math.max(ctx.currentTime+.01,nextBeat);
    [392,493.88,587.33,783.99].forEach((f,j)=>tone(musicBus,f,at+j*.16,.275,.115,'triangle'));
    return Math.min(360,Math.max(0,1000*(at-ctx.currentTime)));
  }
  return { duck, starTheme, layer, downbeat, drive, configure, unlock, play, setLandscape: value => { landscape = value; } };
})();
