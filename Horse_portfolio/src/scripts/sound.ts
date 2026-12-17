// Recorded field sound (Mixkit, see public/sounds/CREDITS.txt).
let context: AudioContext | undefined;
let master: GainNode;
let enabled = false;
let altitude = 1;
let duck = 1;
let rush = 0, breeze = 0, nextMix = 0, breathAt = 0, lastTack = -1;
let lastStrike = -1;
const lastFoot = [-1, -1, -1, -1];
let foley: GainNode;
let windFilter: BiquadFilterNode | undefined;
const buffers = new Map<string, AudioBuffer>();
const ambience = new Map<string, GainNode>();

let guard: DynamicsCompressorNode;
let scoring = false, samplesRequested = false;
let routing: Promise<void> | undefined;
let reflectState: (() => void) | undefined;

function mixAir() {
  if (!context) return;
  const t = context.currentTime;
  // Filter distant wind above the ridge. High frequencies and birds resolve near the grass.
  windFilter?.frequency.setTargetAtTime(750 + 4300 * (1 - altitude) ** 2, t, .16);
  ambience.get('amb-wind')?.gain.setTargetAtTime((.48 + altitude * .24 + rush * .16 + breeze * .042) * duck, t, .16);
  ambience.get('amb-birds')?.gain.setTargetAtTime((.32 - .08 * rush) * (1 - altitude) ** 2 * duck, t, .24);
}
export function setAltitude(value: number) {
  if (value === altitude) return;
  altitude = Math.min(1, Math.max(0, value));
  mixAir();
}
export function duckAmbience(amount: number) {
  duck = 1 - .28 * amount;
  mixAir();
}

const FILES = {
  hoof: Array.from({length: 8}, (_, n) => `hoof-${n}`),
  loops: ['amb-wind', 'amb-birds'],
};

async function load(name: string) {
  const res = await fetch(`/sounds/${name}.mp3`);
  if (!res.ok) throw new Error(`missing sound ${name}`);
  buffers.set(name, await context!.decodeAudioData(await res.arrayBuffer()));
}

// Share the field's wind phase. Throttle automation and schedule idle
// breaths on audio time, never with a wall-clock interval in a hidden tab.
export function rideSound(time:number,x:number,speed:number,screenX:number) {
  if(!context || !audible())return;
  const now=context.currentTime;
  if(now<nextMix)return;
  nextMix=now+.09;
  rush=Math.min(1,speed/7);
  breeze=Math.sin(.62*x+time*1.5)+.4*Math.sin(1.41*x+time*2.3);
  mixAir();
  if(speed>.15||altitude>.08){breathAt=0;return;}
  if(!breathAt)breathAt=now+2+Math.random()*3;
  if(now>=breathAt){
    play('horse-breath',{gain:.16,pan:(screenX-.5)*.9,vary:.09});
    breathAt=now+16+Math.random()*19;
  }
}

/** One take, with small random pitch and level changes so repeats never sound identical. */
function play(name: string, { gain = 1, delay = 0, pan = 0, vary = 0.06 } = {}) {
  const buffer = buffers.get(name);
  if (!buffer || !context) return;
  const source = context.createBufferSource();
  source.buffer = buffer;
  source.playbackRate.value = 1 + (Math.random() * 2 - 1) * vary;
  const level = context.createGain();
  level.gain.value = gain * (1 - Math.random() * vary * 2);
  const stereo = context.createStereoPanner();
  stereo.pan.value = Math.max(-1, Math.min(1, pan));
  source.connect(level).connect(stereo).connect(foley);
  source.start(context.currentTime + delay);
  source.onended = () => { source.disconnect(); level.disconnect(); stereo.disconnect(); };
}

function startLoop(name: string) {
  const buffer = buffers.get(name);
  if (!buffer || !context) return;
  const source = context.createBufferSource();
  source.buffer = buffer;
  source.loop = true;
  const level = context.createGain();
  level.gain.value = 0;
  if (name === 'amb-wind') {
    windFilter = context.createBiquadFilter();
    windFilter.type = 'lowpass';
    windFilter.Q.value = .2;
    source.connect(windFilter).connect(level);
  } else source.connect(level);
  level.connect(master);
  ambience.set(name, level);
  mixAir();
  source.start(0, Math.random() * buffer.duration);
}

function audible() {
  return enabled && !document.hidden && context?.state === 'running';
}

// Some browsers synchronously open the physical audio device in the
// constructor. Start on a silent sink and attach the default output
// asynchronously in the same gesture. Older engines use the normal path.
type RoutedContext = AudioContext & { setSinkId?: (id: string) => Promise<void> };
function makeContext(): RoutedContext {
  if ('setSinkId' in AudioContext.prototype) {
    try {
      const options = { sampleRate: 48000, sinkId: { type: 'none' } };
      return new AudioContext(options);
    } catch { /* Unsupported sink option. */ }
  }
  return new AudioContext();
}

// One output and limiter. The score bypasses the environmental gain.
// Creating the output for music alone must never fetch the field recordings.
export function outputGraph() {
  if (!context) {
    context=makeContext();
    master=context.createGain();
    master.gain.value=0;
    foley=context.createGain();
    foley.gain.value=.87;
    foley.connect(master);
    guard=context.createDynamicsCompressor();
    guard.threshold.value=-7;
    guard.knee.value=6;
    guard.ratio.value=8;
    guard.attack.value=.003;
    guard.release.value=.18;
    master.connect(guard).connect(context.destination);
  }
  return {context,guard};
}
export function scoreActive(active:boolean) {
  scoring=active;
  sync();
}
let inArena=false;
export function quietTrail(quiet:boolean){inArena=quiet; sync()}
export function stopAudio() {
  enabled = false;
  if (scoring) dispatchEvent(new Event('score-error'));
  sync();
}
function sync() {
  if(!context)return;
  const live=(enabled||scoring)&&!document.hidden;
  master.gain.setTargetAtTime(enabled && live && !inArena ? .8 : 0,context.currentTime,.05);
  if(!live){ void context.suspend().catch(()=>{}); return; }
  const output:RoutedContext=context;
  const failed=()=>{
    enabled=false;
    reflectState?.();
    if(scoring)dispatchEvent(new Event('score-error'));
  };
  if(output.setSinkId && !routing) {
    routing=output.setSinkId('').catch(()=>{routing=undefined;failed()});
  }
  void context.resume().catch(failed);
}

export function initSound(button: HTMLButtonElement) {
  if (!window.AudioContext) { button.hidden = true; return; }
  function reflect() {
    button.setAttribute('aria-pressed', String(enabled));
    const state = button.querySelector<HTMLElement>('[data-sound-state]');
    if (state) state.textContent = (enabled ? state.dataset.on : state.dataset.off)!;
    dispatchEvent(new CustomEvent('sound-change', { detail: { enabled } }));
  }
  reflectState=reflect;
  function setEnabled(on: boolean) {
    try {
      if (on) outputGraph();
      enabled=on;
      sync();
      if(enabled&&!samplesRequested){
        samplesRequested=true;
        void Promise.allSettled(FILES.loops.map(name=>load(name).then(()=>startLoop(name))));
        void Promise.allSettled([...FILES.hoof,'horse-breath','step-grass-0','step-grass-2'].map(load));
      }
    }catch{enabled=false; button.disabled=true;}
    reflect();
  }
  let initial = true;
  try { initial = localStorage.getItem('at:ambience') !== 'off'; } catch { /* private browsing */ }
  setEnabled(initial);
  button.addEventListener('click', () => {
    setEnabled(!enabled);
    try { localStorage.setItem('at:ambience', enabled ? 'on' : 'off'); } catch { /* private browsing */ }
  });
  // A direct visit or a strict autoplay policy may suspend the context.
  // Retry inside a trusted gesture without overriding the visitor's mute.
  function unlock() {
    if (context?.state === 'suspended' && (enabled || scoring)) sync();
  }
  for (const event of ['pointerdown', 'touchend', 'keydown', 'click']) {
    window.addEventListener(event, unlock, { passive: true });
  }
  // Each hoof lands as its own recorded strike, panned to where the horse is on screen.
  window.addEventListener('hoof-contact', (event) => {
    if (!audible()) return;
    const { leg, x, speed, verge } = (event as CustomEvent<{ leg:number; x:number; speed:number; verge:number }>).detail;
    const now=context!.currentTime;
    if(now-lastFoot[leg]<.105)return;
    lastFoot[leg]=now;
    const force=Math.min(speed/6,1);
    const pan=(x-.5)*1.15+(leg<2?-.036:.036);
    lastStrike=(lastStrike+1+Math.floor(Math.random()*(FILES.hoof.length-1)))%FILES.hoof.length;
    play(FILES.hoof[lastStrike],{gain:(.34+.22*force)*(leg%2?.86:1)*(1-.32*verge),pan});
    if(verge>.18)play(leg%2?'step-grass-0':'step-grass-2',{gain:.12*verge,pan,vary:.12});
    if(leg%2 && now-lastTack>.48 && speed>.6){
      lastTack=now;
      saddle(pan,force);
    }
  });
  document.addEventListener('visibilitychange', sync);
}

// Small synthesized foley for interactions that have no recording: built from one shared buffer of noise.
let noise: AudioBuffer | undefined;
function noiseSource(seconds: number) {
  if (!context) return undefined;
  if (!noise) {
    noise = context.createBuffer(1, context.sampleRate, context.sampleRate);
    const data = noise.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
  }
  const source = context.createBufferSource();
  source.buffer = noise;
  source.start(context.currentTime, Math.random() * (1 - seconds), seconds);
  return source;
}

// A brief filtered rub on saddle compression. No free-running oscillator.
function saddle(pan:number,force:number){
  const ctx=context!, t=ctx.currentTime;
  const rub=noiseSource(.17)!;
  const band=ctx.createBiquadFilter(),env=ctx.createGain(),stereo=ctx.createStereoPanner();
  band.type='bandpass';
  band.Q.value=5;
  band.frequency.setValueAtTime(360+Math.random()*170,t);
  band.frequency.exponentialRampToValueAtTime(780+force*170,t+.11);
  stereo.pan.value=pan*.8;
  env.gain.setValueAtTime(.0001,t);
  env.gain.linearRampToValueAtTime(.048+.022*force,t+.042);
  env.gain.exponentialRampToValueAtTime(.0001,t+.16);
  rub.connect(band).connect(env).connect(stereo).connect(foley);
  rub.onended=()=>{rub.disconnect();band.disconnect();env.disconnect();stereo.disconnect()};
}

/** One grain of adhesive letting go: a tick of high, bright noise. Fire several as a sticker peels. */
export function crackle(level = 1) {
  if (!audible()) return;
  const source = noiseSource(0.04)!;
  const filter = context!.createBiquadFilter();
  filter.type = 'highpass';
  filter.frequency.value = 1800 + Math.random() * 3200;
  const env = context!.createGain();
  const t = context!.currentTime;
  env.gain.setValueAtTime(0.0001, t);
  env.gain.linearRampToValueAtTime(0.16 * level * (0.5 + Math.random() * 0.5), t + 0.002);
  env.gain.exponentialRampToValueAtTime(0.0001, t + 0.012 + Math.random() * 0.02);
  source.connect(filter).connect(env).connect(master);
}

/** Paper lifting off a board: a soft, band-limited swell. */
export function rustle(level = 1) {
  if (!audible()) return;
  const source = noiseSource(0.5)!;
  const band = context!.createBiquadFilter();
  band.type = 'bandpass';
  band.frequency.value = 1400 + Math.random() * 600;
  band.Q.value = 0.6;
  const env = context!.createGain();
  const t = context!.currentTime;
  env.gain.setValueAtTime(0.0001, t);
  env.gain.linearRampToValueAtTime(0.09 * level, t + 0.06);
  env.gain.setValueAtTime(0.05 * level, t + 0.14);
  env.gain.linearRampToValueAtTime(0.08 * level, t + 0.2);
  env.gain.exponentialRampToValueAtTime(0.0001, t + 0.46);
  source.connect(band).connect(env).connect(master);
}

/** Graphite drawn across paper: bright, grainy noise whose level stutters as the tip catches the tooth of the paper. */
export function scratch(seconds = 0.3, level = 1) {
  if (!audible()) return;
  const source = noiseSource(seconds + 0.05)!;
  const band = context!.createBiquadFilter();
  band.type = 'bandpass';
  band.frequency.value = 3800 + Math.random() * 1400;
  band.Q.value = 0.9;
  const env = context!.createGain();
  const t = context!.currentTime, steps = Math.max(4, Math.round(seconds / 0.018));
  env.gain.setValueAtTime(0.0001, t);
  for (let i = 1; i <= steps; i++) {
    const k = i / steps, swell = Math.sin(Math.PI * Math.min(1, k * 1.15)); // press in, ease off at the end of the stroke
    env.gain.linearRampToValueAtTime(0.0001 + 0.075 * level * swell * (0.45 + Math.random() * 0.55), t + k * seconds);
  }
  env.gain.exponentialRampToValueAtTime(0.0001, t + seconds + 0.04);
  source.connect(band).connect(env).connect(master);
}

/** A stiff index card flicking over: a short, papery snap. */
export function flick(level = 1) {
  if (!audible()) return;
  const source = noiseSource(0.12)!;
  const band = context!.createBiquadFilter();
  band.type = 'bandpass';
  band.frequency.value = 2200 + Math.random() * 900;
  band.Q.value = 0.7;
  const env = context!.createGain();
  const t = context!.currentTime;
  env.gain.setValueAtTime(0.0001, t);
  env.gain.linearRampToValueAtTime(0.12 * level, t + 0.004);
  env.gain.exponentialRampToValueAtTime(0.02 * level, t + 0.05);
  env.gain.exponentialRampToValueAtTime(0.0001, t + 0.11);
  source.connect(band).connect(env).connect(master);
}

/** A rubber stamp pressed onto card: a dull, low knock with a little paper in it. */
export function thud(level = 1) {
  if (!audible()) return;
  const t = context!.currentTime;
  const source = noiseSource(0.14)!;
  const low = context!.createBiquadFilter();
  low.type = 'lowpass';
  low.frequency.value = 420;
  const env = context!.createGain();
  env.gain.setValueAtTime(0.0001, t);
  env.gain.linearRampToValueAtTime(0.3 * level, t + 0.003);
  env.gain.exponentialRampToValueAtTime(0.0001, t + 0.12);
  source.connect(low).connect(env).connect(master);
  const body = context!.createOscillator();
  body.frequency.setValueAtTime(120, t);
  body.frequency.exponentialRampToValueAtTime(65, t + 0.09);
  const tone = context!.createGain();
  tone.gain.setValueAtTime(0.0001, t);
  tone.gain.linearRampToValueAtTime(0.18 * level, t + 0.004);
  tone.gain.exponentialRampToValueAtTime(0.0001, t + 0.1);
  body.connect(tone).connect(master);
  body.start(t);
  body.stop(t + 0.12);
}

/** A time clock punching a card: the lever's clack, then the print head striking a beat later. */
export function punch(level = 1) {
  if (!audible()) return;
  const click = (freq: number, gain: number, length: number) => {
    const t = context!.currentTime;
    const source = noiseSource(length)!; // starts now
    const band = context!.createBiquadFilter();
    band.type = 'bandpass';
    band.frequency.value = freq;
    band.Q.value = 1.4;
    const env = context!.createGain();
    env.gain.setValueAtTime(0.0001, t);
    env.gain.linearRampToValueAtTime(gain * level, t + 0.002);
    env.gain.exponentialRampToValueAtTime(0.0001, t + length);
    source.connect(band).connect(env).connect(master);
  };
  click(1800, 0.35, 0.035);
  setTimeout(() => { click(900, 0.5, 0.06); thud(0.45 * level); }, 75);
}
