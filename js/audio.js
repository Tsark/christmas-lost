// All sound is synthesized live with the Web Audio API: no sound files to download.
// sfx(name) plays a short effect; music(name) switches the looping chiptune track.

let ac = null, master = null, musicBus = null, sfxBus = null, noiseBuf = null;
const vol = { music: 0.5, sfx: 0.7 };

export function initAudio() {
  if (ac) { if (ac.state === 'suspended') ac.resume(); return; }
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return;
  ac = new AC();
  master = ac.createGain(); master.gain.value = 0.9; master.connect(ac.destination);
  musicBus = ac.createGain(); musicBus.gain.value = vol.music * 0.5; musicBus.connect(master);
  sfxBus = ac.createGain(); sfxBus.gain.value = vol.sfx; sfxBus.connect(master);
  noiseBuf = ac.createBuffer(1, ac.sampleRate, ac.sampleRate);
  const d = noiseBuf.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  setInterval(tick, 25);
}
export function setVolumes(m, s) {
  vol.music = m; vol.sfx = s;
  if (musicBus) musicBus.gain.setTargetAtTime(m * 0.5, ac.currentTime, 0.05);
  if (sfxBus) sfxBus.gain.setTargetAtTime(s, ac.currentTime, 0.05);
}

const hz = (n) => 440 * Math.pow(2, (n - 69) / 12);
const NOTE = { C: 0, 'C#': 1, Db: 1, D: 2, 'D#': 3, Eb: 3, E: 4, F: 5, 'F#': 6, Gb: 6, G: 7, 'G#': 8, Ab: 8, A: 9, 'A#': 10, Bb: 10, B: 11 };
const midi = (s) => { const m = s.match(/^([A-G][#b]?)(\d)$/); return 12 * (+m[2] + 1) + NOTE[m[1]]; };

function tone(t, f, dur, wave, v, bus, { slide = 0, attack = 0.005, release = 0.08 } = {}) {
  const o = ac.createOscillator(), g = ac.createGain();
  o.type = wave; o.frequency.setValueAtTime(f, t);
  if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(20, f * slide), t + dur);
  g.gain.setValueAtTime(0, t);
  g.gain.linearRampToValueAtTime(v, t + attack);
  g.gain.setValueAtTime(v, t + Math.max(attack, dur - release));
  g.gain.linearRampToValueAtTime(0, t + dur);
  o.connect(g); g.connect(bus);
  o.start(t); o.stop(t + dur + 0.02);
}
function noise(t, dur, v, bus, { hp = 0, lp = 0, decay = true } = {}) {
  const s = ac.createBufferSource(); s.buffer = noiseBuf;
  let node = s;
  if (hp) { const f = ac.createBiquadFilter(); f.type = 'highpass'; f.frequency.value = hp; node.connect(f); node = f; }
  if (lp) { const f = ac.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = lp; node.connect(f); node = f; }
  const g = ac.createGain();
  g.gain.setValueAtTime(v, t);
  if (decay) g.gain.exponentialRampToValueAtTime(0.001, t + dur); else g.gain.setValueAtTime(0, t + dur);
  node.connect(g); g.connect(bus);
  s.start(t, Math.random() * 0.5); s.stop(t + dur + 0.02);
}

/* ------------------------------------------------------------------ effects */
const last = {};
export function sfx(name, strength = 1) {
  if (!ac) return;
  const t = ac.currentTime, b = sfxBus;
  if (last[name] && t - last[name] < 0.04) return; // don't stack the same sound in one frame
  last[name] = t;
  const v = 0.25 * strength;
  const vary = 0.9 + Math.random() * 0.2; // every sound varies a little in pitch, so repeats never sound mechanical
  switch (name) {
    case 'step': noise(t, 0.06, v * 0.5, b, { lp: (700 + Math.random() * 500) * vary, hp: 150 }); tone(t, 85 * vary, 0.05, 'sine', v * 0.35, b, { slide: 0.7 }); break;
    case 'stepIce': noise(t, 0.04, v * 0.4, b, { hp: 2500 * vary }); tone(t, 1600 * vary, 0.03, 'triangle', v * 0.12, b); break;
    case 'land': tone(t, 110 * vary, 0.16, 'sine', v * 1.1, b, { slide: 0.45 }); noise(t, 0.14, v * 0.8, b, { lp: 900 * vary }); break;
    case 'drink': for (let i = 0; i < 3; i++) tone(t + i * 0.09, (380 + i * 60) * vary, 0.08, 'sine', v * 0.7, b, { slide: 1.5 }); tone(t + 0.32, 880, 0.25, 'triangle', v * 0.5, b, { slide: 1.5 }); break;
    case 'pickup': tone(t, 784 * vary, 0.08, 'triangle', v * 0.6, b); tone(t + 0.08, 1175 * vary, 0.14, 'triangle', v * 0.6, b); break;
    case 'swing': noise(t, 0.12, v * 0.8, b, { hp: 1800 * vary }); break;
    case 'hit': tone(t, 520 * vary, 0.08, 'square', v * 0.6, b, { slide: 0.5 }); noise(t, 0.06, v * 0.6, b, { hp: 800 }); break;
    case 'bigHit': tone(t, 300, 0.18, 'square', v, b, { slide: 0.35 }); noise(t, 0.18, v, b, { lp: 1200 }); break;
    case 'hurt': tone(t, 180, 0.2, 'sawtooth', v * 0.8, b, { slide: 0.5 }); noise(t, 0.15, v * 0.5, b, { lp: 900 }); break;
    case 'warn': tone(t, 660, 0.09, 'square', v * 0.55, b); tone(t + 0.11, 880, 0.12, 'square', v * 0.55, b); break;
    case 'charge': tone(t, 200, 0.6, 'sawtooth', v * 0.4, b, { slide: 3, attack: 0.3 }); break;
    case 'boom': tone(t, 120, 0.5, 'sine', v * 1.6, b, { slide: 0.3 }); noise(t, 0.45, v * 1.1, b, { lp: 700 }); break;
    case 'crash': noise(t, 0.6, v * 1.4, b, { lp: 2500 }); tone(t, 90, 0.4, 'square', v, b, { slide: 0.5 }); break;
    case 'roar': tone(t, 140, 0.9, 'sawtooth', v * 0.9, b, { slide: 0.45, attack: 0.05 }); tone(t, 147, 0.9, 'square', v * 0.5, b, { slide: 0.42 }); noise(t, 0.8, v * 0.6, b, { lp: 600 }); break;
    case 'shatter': for (let i = 0; i < 6; i++) tone(t + i * 0.025, 1800 + Math.random() * 2400, 0.08, 'triangle', v * 0.35, b); noise(t, 0.25, v * 0.6, b, { hp: 3000 }); break;
    case 'magic': tone(t, 500, 0.18, 'sine', v * 0.6, b, { slide: 2.5 }); break;
    // the voice of the new magic: a chime that climbs, higher and fuller the more of the snowflake is lit
    case 'spell': for (let i = 0; i < 5; i++) tone(t + i * 0.035, 523 * vary * [1, 1.26, 1.5, 2, 2.52][i], 0.34, 'triangle', v * (0.34 - i * 0.035), b); tone(t, 110, 0.35, 'sine', v * 0.7, b, { slide: 0.5 }); noise(t, 0.3, v * 0.22, b, { hp: 4000 }); break;
    case 'finale': for (let i = 0; i < 9; i++) tone(t + i * 0.05, 392 * [1, 1.25, 1.5, 2, 2.5, 3, 4, 5, 6][i], 0.7, 'triangle', v * 0.26, b); tone(t, 65, 1.1, 'sine', v * 1.3, b, { slide: 0.6 }); tone(t + 0.1, 98, 1.0, 'sine', v * 0.7, b); noise(t, 0.9, v * 0.3, b, { hp: 3000 }); break;
    case 'howl': tone(t, 330, 0.5, 'triangle', v * 0.8, b, { slide: 1.75, attack: 0.08 }); tone(t + 0.42, 575, 0.95, 'triangle', v * 0.8, b, { slide: 0.62, attack: 0.05 }); tone(t + 0.42, 580, 0.95, 'sine', v * 0.5, b, { slide: 0.6 }); noise(t, 1.2, v * 0.12, b, { lp: 900 }); break;
    case 'zing': tone(t, 1500 * vary, 0.16, 'triangle', v * 0.5, b, { slide: 1.7 }); noise(t, 0.08, v * 0.4, b, { hp: 3500 }); break;
    case 'bell': for (const f of [1, 2.4, 3.8]) tone(t, 700 * vary * f, 0.5 / f + 0.15, 'sine', (v * 0.5) / f, b); break;
    case 'chain': for (let i = 0; i < 7; i++) { tone(t + i * 0.03, (900 + Math.random() * 900) * vary, 0.05, 'square', v * 0.16, b); noise(t + i * 0.03, 0.03, v * 0.3, b, { hp: 3000 }); } break;
    case 'whistle': for (const o of [0, 0.22]) { tone(t + o, 740, 0.18, 'triangle', v * 0.45, b); tone(t + o, 932, 0.18, 'triangle', v * 0.4, b); noise(t + o, 0.16, v * 0.2, b, { hp: 2500 }); } break;
    case 'pop': tone(t, 340 * vary, 0.1, 'square', v * 0.5, b, { slide: 0.4 }); noise(t, 0.09, v * 0.8, b, { lp: 2600 }); break;
    case 'carol': ['G4', 'B4', 'D5', 'G5'].forEach((n, i) => { tone(t + i * 0.09, hz(midi(n)), 0.5, 'triangle', v * 0.4, b); tone(t + i * 0.09, hz(midi(n)) * 1.005, 0.5, 'sine', v * 0.3, b); }); break;
    case 'freeze': for (let i = 0; i < 4; i++) tone(t + i * 0.05, 1200 + i * 300, 0.2, 'triangle', v * 0.35, b); break;
    case 'hail': noise(t, 0.08, v * 0.7, b, { hp: 2500 }); tone(t, 900 + Math.random() * 600, 0.05, 'triangle', v * 0.3, b); break;
    case 'thunder': noise(t, 1.2, v * 1.3, b, { lp: 400 }); tone(t, 60, 1.0, 'sine', v, b, { slide: 0.6 }); break;
    case 'dash': noise(t, 0.18, v * 0.6, b, { hp: 600 * vary, lp: 3000 * vary }); tone(t, 300 * vary, 0.15, 'sine', v * 0.25, b, { slide: 2.2 }); break;
    case 'roll': noise(t, 0.25, v * 0.45, b, { lp: 1200 * vary }); tone(t, 200 * vary, 0.12, 'sine', v * 0.25, b, { slide: 1.8 }); break;
    case 'coin': tone(t, 1319, 0.06, 'square', v * 0.35, b); tone(t + 0.06, 1760, 0.12, 'square', v * 0.35, b); break;
    case 'beep': tone(t, 1046, 0.06, 'square', v * 0.4, b); break;
    case 'level': ['C5', 'E5', 'G5', 'C6'].forEach((n, i) => tone(t + i * 0.08, hz(midi(n)), 0.16, 'square', v * 0.45, b)); break;
    case 'key': ['G5', 'B5', 'D6', 'G6', 'D6', 'G6'].forEach((n, i) => tone(t + i * 0.1, hz(midi(n)), 0.22, 'triangle', v * 0.7, b)); break;
    case 'death': ['E4', 'D4', 'C4', 'A3'].forEach((n, i) => tone(t + i * 0.18, hz(midi(n)), 0.3, 'triangle', v * 0.7, b)); break;
    case 'click': tone(t, 880, 0.04, 'square', v * 0.3, b); break;
    case 'phase': tone(t, 220, 0.5, 'sawtooth', v, b, { slide: 2 }); noise(t + 0.3, 0.5, v, b, { lp: 1500 }); break;
    default: break;
  }
}

/* -------------------------------------------------------------------- music */
// Original chiptune loops. Each track: bpm, steps per beat, and voices written as
// space-separated steps: a note ("D5"), "-" to hold, "." for silence, "x" for a drum hit.
const SONGS = {
  overworld: {
    bpm: 78, spb: 2,
    voices: [
      { wave: 'triangle', v: 0.16, seq: 'D5 - F5 E5 D5 - A4 - C5 - D5 - . . . . Bb4 - A4 G4 A4 - F4 - E4 - D4 - . . . . D5 - F5 E5 D5 - A5 - G5 - F5 E5 F5 - . . E5 - D5 C5 D5 - A4 - Bb4 - A4 G4 A4 - . .' },
      { wave: 'sine', v: 0.2, seq: 'D3 - - - - - - - F3 - - - - - - - Bb2 - - - - - - - A2 - - - - - - - D3 - - - - - - - F3 - - - - - - - G2 - - - - - - - A2 - - - - - - -' },
      { wave: 'triangle', v: 0.05, seq: 'A5 . . . D6 . . . F5 . . . A5 . . . F5 . . . D6 . . . E5 . . . C#6 . . . A5 . . . D6 . . . F5 . . . A5 . . . G5 . . . D6 . . . E5 . . . A5 . . .' },
    ],
  },
  boss: {
    bpm: 148, spb: 4,
    voices: [
      { wave: 'square', v: 0.1, seq: 'E4 - G4 - B4 - A4 G4 F#4 - E4 - D4 - E4 - G4 - B4 - D5 - C5 - B4 - A4 - B4 - - - C5 - B4 - A4 - G4 F#4 E4 - F#4 - G4 - A4 - B4 - - - E5 - - - D5 - - - B4 - - - - - - -' },
      { wave: 'triangle', v: 0.22, seq: 'E2 E2 E3 E2 G2 E2 B2 E2 E2 E2 E3 E2 D3 E2 B2 E2 C2 C2 C3 C2 E2 C2 G2 C2 D2 D2 D3 D2 F#2 D2 A2 D2 E2 E2 E3 E2 G2 E2 B2 E2 E2 E2 E3 E2 D3 E2 B2 E2 C2 C2 C3 C2 E2 C2 G2 C2 B1 B1 B2 B1 D#2 B1 F#2 B1' },
      { wave: 'noise', v: 0.05, seq: 'x . x . x . x . x . x . x . x . x . x . x . x . x . x . x . x . x . x . x . x . x . x . x . x . x . x . x . x . x . x . x . x .' },
      { wave: 'kick', v: 0.35, seq: 'x . . . x . . . x . . . x . . . x . . . x . . . x . . . x . . . x . . . x . . . x . . . x . . . x . . . x . . . x . . . x . x .' },
    ],
  },
  boss2: {
    bpm: 168, spb: 4,
    voices: [
      { wave: 'square', v: 0.1, seq: 'E5 - G5 - B5 - A5 G5 F#5 - E5 - D5 - E5 - G5 - B5 - D6 - C6 - B5 - A5 - B5 - - - C6 - B5 - A5 - G5 F#5 E5 - F#5 - G5 - A5 - B5 - - - E6 - - - D6 - - - B5 - - - - - - -' },
      { wave: 'sawtooth', v: 0.05, seq: 'B4 - - - D5 - - - B4 - - - G4 - - - A4 - - - C5 - - - B4 - - - F#4 - - - B4 - - - D5 - - - B4 - - - G4 - - - A4 - - - C5 - - - D#5 - - - F#5 - - -' },
      { wave: 'triangle', v: 0.24, seq: 'E2 E2 E3 E2 G2 E2 B2 E2 E2 E2 E3 E2 D3 E2 B2 E2 C2 C2 C3 C2 E2 C2 G2 C2 D2 D2 D3 D2 F#2 D2 A2 D2 E2 E2 E3 E2 G2 E2 B2 E2 E2 E2 E3 E2 D3 E2 B2 E2 C2 C2 C3 C2 E2 C2 G2 C2 B1 B1 B2 B1 D#2 B1 F#2 B1' },
      { wave: 'noise', v: 0.06, seq: 'x x x x x x x x x x x x x x x x x x x x x x x x x x x x x x x x x x x x x x x x x x x x x x x x x x x x x x x x x x x x x x x x' },
      { wave: 'kick', v: 0.38, seq: 'x . . . x . x . x . . . x . x . x . . . x . x . x . . . x x x x x . . . x . x . x . . . x . x . x . . . x . x . x . . . x x x x' },
    ],
  },
  // --- three more quiet, melancholy pieces for different corners of the forest ---
  // Snowfall (the north: Frostfall Ruins, Mirror Lake, the ice cave). A minor, slow falling arpeggios.
  snowfall: {
    bpm: 68, spb: 2,
    voices: [
      { wave: 'triangle', v: 0.09, seq: 'A3 C4 E4 A4 C5 A4 E4 C4 F3 A3 C4 F4 A4 F4 C4 A3 C3 E3 G3 C4 E4 C4 G3 E3 G3 B3 D4 G4 B4 G4 D4 B3 A3 C4 E4 A4 C5 A4 E4 C4 F3 A3 C4 F4 A4 F4 C4 A3 E3 G#3 B3 E4 G#4 E4 B3 G#3 E3 G#3 B3 E4 G#4 E4 B3 G#3' },
      { wave: 'sine', v: 0.15, seq: 'E5 - - - D5 - C5 - C5 - - - A4 - - - G4 - - - E5 - D5 - D5 - - - B4 - - - C5 - - - B4 - A4 - A4 - - - C5 - F5 - E5 - - - - - D5 - B4 - - - - - - -' },
      { wave: 'sine', v: 0.15, seq: 'A2 - - - - - - - F2 - - - - - - - C3 - - - - - - - G2 - - - - - - - A2 - - - - - - - F2 - - - - - - - E2 - - - - - - - E2 - - - - - - -' },
    ],
  },
  // Lanterns (the east: the old sleigh road, Glimmer Mine). E minor, a fragile music box.
  lantern: {
    bpm: 74, spb: 2,
    voices: [
      { wave: 'square', v: 0.045, seq: 'B5 . G5 . E5 . G5 . C6 . B5 . G5 . E5 . D5 . G5 . B5 . D6 . F#5 . A5 . D6 - - . E6 . D6 . B5 . G5 . A5 . C6 . E6 . C6 . B5 . A5 . F#5 . D#5 . B4 - - - - - . .' },
      { wave: 'triangle', v: 0.1, seq: 'E3 - - - - - - - C3 - - - - - - - G2 - - - - - - - D3 - - - - - - - E3 - - - - - - - A2 - - - - - - - B2 - - - - - - - B2 - - - - - - -' },
      { wave: 'sine', v: 0.09, seq: 'G4 - - - - - - - E4 - - - - - - - D4 - - - - - - - F#4 - - - - - - - G4 - - - - - - - E4 - - - - - - - D#4 - - - - - - - - - - - - - - -' },
    ],
  },
  // Hollow (the south-west: the villages, Timberline Camp). G minor, a low, aching tune.
  hollow: {
    bpm: 60, spb: 2,
    voices: [
      { wave: 'triangle', v: 0.14, seq: 'D5 - - - Bb4 - C5 - Bb4 - - - G4 - - - F4 - G4 - Bb4 - D5 - C5 - - - - - . . D5 - - - F5 - D5 - Eb5 - - - C5 - - - D5 - C5 - Bb4 - A4 - D4 - - - - - - -' },
      { wave: 'sine', v: 0.17, seq: 'G2 - - - - - - - Eb2 - - - - - - - Bb2 - - - - - - - F2 - - - - - - - G2 - - - - - - - C3 - - - - - - - D3 - - - - - - - D2 - - - - - - -' },
      { wave: 'triangle', v: 0.035, seq: 'G5 . . . . . . . G5 . . . . . . . F5 . . . . . . . F5 . . . . . . . G5 . . . . . . . G5 . . . . . . . F#5 . . . . . . . A5 . . . . . . .' },
    ],
  },
  // the final phase of a guardian fight
  boss3: {
    bpm: 184, spb: 4,
    voices: [
      { wave: 'square', v: 0.1, seq: 'E5 - E5 G5 B5 - A5 G5 F#5 - E5 - D5 - E5 - G5 - B5 - D6 - C6 B5 A5 - B5 - - - C6 - B5 - A5 - G5 F#5 E5 - F#5 G5 A5 - B5 - - - E6 - D6 - B5 - - - E6 - G6 - F#6 - E6 -' },
      { wave: 'sawtooth', v: 0.06, seq: 'E3 - E3 - E3 - G3 - E3 - E3 - D3 - B2 - C3 - C3 - C3 - E3 - D3 - D3 - F#3 - A3 - E3 - E3 - E3 - G3 - E3 - E3 - D3 - B2 - C3 - C3 - E3 - G3 - B2 - D#3 - F#3 - B3 -' },
      { wave: 'triangle', v: 0.24, seq: 'E2 E2 E3 E2 G2 E2 B2 E2 E2 E2 E3 E2 D3 E2 B2 E2 C2 C2 C3 C2 E2 C2 G2 C2 D2 D2 D3 D2 F#2 D2 A2 D2 E2 E2 E3 E2 G2 E2 B2 E2 E2 E2 E3 E2 D3 E2 B2 E2 C2 C2 C3 C2 E2 C2 G2 C2 B1 B1 B2 B1 D#2 B1 F#2 B1' },
      { wave: 'noise', v: 0.07, seq: 'x x x x x x x x x x x x x x x x x x x x x x x x x x x x x x x x x x x x x x x x x x x x x x x x x x x x x x x x x x x x x x x x' },
      { wave: 'kick', v: 0.4, seq: 'x . x . x . x . x . x . x . x x x . x . x . x . x . x . x x x x x . x . x . x . x . x . x . x x x . x . x . x . x x x x x x x x' },
    ],
  },
  victory: {
    bpm: 110, spb: 2, once: true,
    voices: [
      { wave: 'square', v: 0.12, seq: 'G4 B4 D5 G5 - - F#5 - E5 - D5 - G5 - - - - - - -' },
      { wave: 'triangle', v: 0.2, seq: 'G2 - - - - - D3 - C3 - D3 - G2 - - - - - - -' },
    ],
  },
};
// --- the finale ---
// stretch a melody so each step lasts n steps (holds in between)
const stretch = (seq, n) => seq.split(/\s+/).map((x) => [x, ...Array(n - 1).fill(x === '.' ? '.' : '-')].join(' ')).join(' ');
const OVER = SONGS.overworld.voices[0].seq;
// The lair: almost silence. A low drone and a few cold, falling notes.
SONGS.lair = {
  bpm: 52, spb: 2,
  voices: [
    { wave: 'sine', v: 0.2, seq: 'D2 - - - - - - - - - - - - - - - Bb1 - - - - - - - - - - - - - - - G1 - - - - - - - - - - - - - - - A1 - - - - - - - - - - - - - - -' },
    { wave: 'triangle', v: 0.06, seq: '. . . . A5 . . . . . F5 . . . . . . . . . E5 . . . D5 . . . . . . . . . . . D6 . . . . . Bb5 . . . . . . . . . A5 . . . C#5 . . . . . . .' },
  ],
};
// Krampus: heavy and tragic, D minor
SONGS.krampus = {
  bpm: 132, spb: 4,
  voices: [
    { wave: 'square', v: 0.09, seq: 'D4 - - - F4 - E4 - D4 - - - A3 - - - Bb3 - - - A3 - G3 - A3 - - - - - - - D4 - - - F4 - E4 - D4 - - - A4 - - - G4 - - - F4 - E4 - F4 - - - E4 - - -' },
    { wave: 'triangle', v: 0.24, seq: 'D2 D2 D3 D2 D2 D2 D3 D2 D2 D2 D3 D2 C2 C2 C3 C2 Bb1 Bb1 Bb2 Bb1 Bb1 Bb1 Bb2 Bb1 A1 A1 A2 A1 A1 A1 C#2 A1 D2 D2 D3 D2 D2 D2 D3 D2 D2 D2 D3 D2 C2 C2 C3 C2 Bb1 Bb1 Bb2 Bb1 G1 G1 G2 G1 A1 A1 A2 A1 C#2 A1 E2 A1' },
    { wave: 'kick', v: 0.36, seq: 'x . . . . . x . x . . . . . . . x . . . . . x . x . . . . . x . x . . . . . x . x . . . . . . . x . . . . . x . x . . . x . x .' },
    { wave: 'noise', v: 0.04, seq: '. . x . . . x . . . x . . . x . . . x . . . x . . . x . . . x . . . x . . . x . . . x . . . x . . . x . . . x . . . x . . . x .' },
  ],
};
SONGS.krampus2 = {
  bpm: 150, spb: 4,
  voices: [
    { wave: 'square', v: 0.09, seq: 'D5 - - - F5 - E5 - D5 - - - A4 - - - Bb4 - - - A4 - G4 - A4 - - - - - - - D5 - - - F5 - E5 - D5 - - - A5 - - - G5 - - - F5 - E5 - F5 - - - E5 - - -' },
    { wave: 'sawtooth', v: 0.045, seq: 'A4 - - - - - - - F4 - - - - - - - D4 - - - - - - - E4 - - - - - - - A4 - - - - - - - F4 - - - - - - - G4 - - - - - - - C#5 - - - - - - -' },
    { wave: 'triangle', v: 0.25, seq: 'D2 D2 D3 D2 D2 D2 D3 D2 D2 D2 D3 D2 C2 C2 C3 C2 Bb1 Bb1 Bb2 Bb1 Bb1 Bb1 Bb2 Bb1 A1 A1 A2 A1 A1 A1 C#2 A1 D2 D2 D3 D2 D2 D2 D3 D2 D2 D2 D3 D2 C2 C2 C3 C2 Bb1 Bb1 Bb2 Bb1 G1 G1 G2 G1 A1 A1 A2 A1 C#2 A1 E2 A1' },
    { wave: 'kick', v: 0.38, seq: 'x . . . x . x . x . . . x . . . x . . . x . x . x . . . x x x . x . . . x . x . x . . . x . . . x . . . x . x . x . x . x x x x' },
    { wave: 'noise', v: 0.05, seq: 'x . x . x . x . x . x . x . x . x . x . x . x . x . x . x . x . x . x . x . x . x . x . x . x . x . x . x . x . x . x . x . x .' },
  ],
};
// the last phase plays the forest's sad theme as a desperate march
SONGS.krampus3 = {
  bpm: 150, spb: 4,
  voices: [
    { wave: 'square', v: 0.09, seq: stretch(OVER, 2) },
    { wave: 'triangle', v: 0.25, seq: stretch('D2 D3 D2 D3 F2 F3 F2 F3 Bb1 Bb2 Bb1 Bb2 A1 A2 A1 A2 D2 D3 D2 D3 F2 F3 F2 F3 G1 G2 G1 G2 A1 A2 C#2 E2', 4) },
    { wave: 'kick', v: 0.4, seq: 'x . x . x . x . x . x . x . x x' },
    { wave: 'noise', v: 0.06, seq: 'x x x x x x x x x x x x x x x x' },
  ],
};
// Peter's theme: the forest's sad melody, finally turned toward the light (D major)
SONGS.peter = {
  bpm: 66, spb: 2,
  voices: [
    { wave: 'triangle', v: 0.15, seq: 'D5 - F#5 E5 D5 - A4 - B4 - D5 - . . . . G4 - A4 B4 A4 - F#4 - E4 - D4 - . . . . D5 - F#5 E5 D5 - A5 - G5 - F#5 E5 F#5 - . . E5 - D5 C#5 D5 - A4 - B4 - A4 G4 A4 - D5 - - - - - . .' },
    { wave: 'sine', v: 0.18, seq: 'D3 - - - - - - - B2 - - - - - - - G2 - - - - - - - A2 - - - - - - - D3 - - - - - - - B2 - - - - - - - G2 - - - A2 - - - D3 - - - - - - -' },
    { wave: 'square', v: 0.03, seq: 'A5 . F#5 . D6 . A5 . B5 . F#5 . D6 . B5 . G5 . D5 . B5 . G5 . A5 . E5 . C#6 . A5 . A5 . F#5 . D6 . A5 . B5 . F#5 . D6 . B5 . G5 . B5 . A5 . E5 . F#5 . A5 . D6 . A5 .' },
  ],
};
// The valley (Part Two): C minor, wide and cold, with a slow bell a long way off
SONGS.valley = {
  bpm: 58, spb: 2,
  voices: [
    { wave: 'triangle', v: 0.13, seq: 'G4 - - - C5 - Eb5 - D5 - - - G4 - - - Ab4 - - - C5 - D5 - Bb4 - - - - - . . G4 - - - C5 - Eb5 - F5 - Eb5 - D5 - C5 - B4 - - - D5 - G4 - C5 - - - - - - -' },
    { wave: 'sine', v: 0.2, seq: 'C2 - - - - - - - G2 - - - - - - - Ab2 - - - - - - - Eb2 - - - - - - - C2 - - - - - - - F2 - - - - - - - G2 - - - - - - - C2 - - - - - - -' },
    { wave: 'sine', v: 0.06, seq: 'Eb6 . . . . . . . . . . . D6 . . . C6 . . . . . . . . . . . Bb5 . . . Eb6 . . . . . . . . . . . Ab5 . . . D6 . . . . . . . G5 . . . . . . .' },
  ],
};
// The sleigh ride: eight reindeer at full gallop (G major, in a hurry)
SONGS.sleigh = {
  bpm: 176, spb: 2,
  voices: [
    { wave: 'triangle', v: 0.15, seq: 'G5 G5 D5 G5 B5 - A5 G5 A5 - F#5 D5 - . D5 E5 F#5 - E5 F#5 G5 - A5 B5 A5 - - - - . . . G5 G5 D5 G5 B5 - C6 B5 A5 - C6 E6 D6 - C6 B5 A5 - B5 C6 B5 A5 G5 F#5 G5 - - - . . . .' },
    { wave: 'square', v: 0.045, seq: 'G3 D4 B3 D4 G3 D4 B3 D4 D3 A3 F#3 A3 D3 A3 F#3 A3 D3 A3 F#3 A3 G3 D4 B3 D4 D3 A3 F#3 A3 D3 A3 F#3 A3 G3 D4 B3 D4 G3 D4 B3 D4 C3 G3 E3 G3 C3 G3 E3 G3 D3 A3 F#3 A3 D3 A3 F#3 A3 G3 D4 B3 D4 G3 D4 B3 D4' },
    { wave: 'triangle', v: 0.2, seq: 'G2 - G2 - G2 - G2 - D2 - D2 - D2 - D2 - D2 - D2 - G2 - G2 - D2 - D2 - D2 - D2 - G2 - G2 - G2 - G2 - C2 - C2 - C2 - C2 - D2 - D2 - D2 - D2 - G2 - G2 - G2 - G2 -' },
    { wave: 'noise', v: 0.045, seq: 'x . x x x . x x x . x x x . x x x . x x x . x x x . x x x . x x x . x x x . x x x . x x x . x x x . x x x . x x x . x x x . x x' },
  ],
};
for (const s of Object.values(SONGS)) for (const v of s.voices) v.steps = v.seq.split(/\s+/);

let cur = null, curName = null, step = 0, nextT = 0, songGain = null;
export function music(name, fade = 0.3) {
  if (!ac || name === curName) return;
  if (songGain) { const g = songGain; g.gain.setTargetAtTime(0, ac.currentTime, fade); setTimeout(() => g.disconnect(), fade * 6000 + 500); }
  curName = name;
  cur = name ? SONGS[name] : null;
  if (!cur) return;
  songGain = ac.createGain(); songGain.gain.value = 0; songGain.connect(musicBus);
  songGain.gain.setTargetAtTime(1, ac.currentTime, Math.max(0.4, fade));
  step = 0; nextT = ac.currentTime + 0.05;
}
function tick() {
  if (!ac || !cur) return;
  const dur = 60 / cur.bpm / cur.spb;
  const len = Math.max(...cur.voices.map((v) => v.steps.length));
  while (nextT < ac.currentTime + 0.15) {
    if (cur.once && step >= len) { music(null); return; }
    for (const v of cur.voices) {
      const s = v.steps[step % v.steps.length];
      if (!s || s === '.' || s === '-') continue;
      if (v.wave === 'noise') { noise(nextT, 0.04, v.v, songGain, { hp: 6000 }); continue; }
      if (v.wave === 'kick') { tone(nextT, 150, 0.12, 'sine', v.v, songGain, { slide: 0.3 }); continue; }
      let n = 1;
      while (v.steps[(step + n) % v.steps.length] === '-' && n < 16) n++;
      tone(nextT, hz(midi(s)), dur * n * 0.95, v.wave, v.v, songGain, { release: Math.min(0.12, dur * n * 0.4) });
    }
    nextT += dur;
    step++;
    if (!cur.once) step %= len;
  }
}
