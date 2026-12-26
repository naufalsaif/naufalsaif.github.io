// Musik kotak musik (waltz ciptaan sendiri), dering telepon, dan letusan kembang api.
// Semua bunyi dibuat langsung oleh browser, tanpa file audio.

const NOTE = { C: -9, 'C#': -8, D: -7, E: -5, F: -4, 'F#': -3, G: -2, A: 0, B: 2 };
const hz = (name) => 440 * 2 ** ((NOTE[name.slice(0, -1)] + (Number(name.at(-1)) - 4) * 12) / 12);

const BEAT = 0.4;
const VOLUME = 0.7;
// Tiga ketuk per birama; titik berarti nada sebelumnya masih berbunyi
const MELODY = `
  B4 D5 G5 | F#5 . D5 | E5 C5 A4 | D5 . . | B4 D5 G5 | A5 . F#5 | G5 . . | . . D5 |
  E5 G5 C6 | B5 . G5  | A5 F#5 D5 | G5 . E5 | C5 E5 A5 | G5 . F#5 | G5 . . | . . .`
  .split('|')
  .flatMap((bar) => bar.trim().split(/\s+/));
const CHORDS = {
  G: ['G3', 'B3', 'D4'],
  D: ['D3', 'A3', 'F#4'],
  C: ['C3', 'G3', 'E4'],
  E: ['E3', 'B3', 'G4'],
  A: ['A3', 'C4', 'E4'],
};
const HARMONY = 'G D C D G D G G C G D E A D G G'.split(' ');

export function createAudio() {
  let context = null;
  let master;
  let faders;
  let timer = 0;
  let nextTime = 0;
  let step = 0;
  let on = false;

  // Musik berhenti sejenak saat pengunjung membuka tab atau aplikasi lain
  document.addEventListener('visibilitychange', () => {
    if (on) document.hidden ? context.suspend() : context.resume();
  });

  function tine(freq, when, volume, length) {
    for (const [ratio, level, decay] of [[1, 1, 1], [3, 0.22, 0.5], [6.27, 0.07, 0.2]]) {
      const osc = context.createOscillator();
      const gain = context.createGain();
      osc.frequency.value = freq * ratio;
      gain.gain.setValueAtTime(0, when);
      gain.gain.linearRampToValueAtTime(volume * level, when + 0.004);
      gain.gain.exponentialRampToValueAtTime(0.0001, when + length * decay);
      osc.connect(gain).connect(master);
      osc.start(when);
      osc.stop(when + length * decay + 0.05);
    }
  }

  function schedule() {
    while (nextTime < context.currentTime + 0.35) {
      const note = MELODY[step];
      if (note !== '.') tine(hz(note), nextTime, 0.17, 1.8);
      const chord = CHORDS[HARMONY[Math.floor(step / 3)]];
      if (step % 3 === 0) tine(hz(chord[0]), nextTime, 0.12, 1.3);
      else for (const tone of chord.slice(1)) tine(hz(tone), nextTime, 0.045, 0.6);
      step = (step + 1) % MELODY.length;
      nextTime += BEAT;
    }
  }

  // Dua pengatur volume berurutan membuat awalnya sangat pelan, lalu naik halus tanpa hentakan
  function fade(volume, seconds) {
    for (const { gain } of faders) gain.setTargetAtTime(Math.sqrt(volume), context.currentTime, seconds);
  }

  // Safari hanya membuka suara tepat saat layar disentuh, jadi ini bisa dipanggil lebih dulu. Belum ada yang terdengar.
  // Janjinya baru terpenuhi setelah browser mengizinkan bunyi
  function unlock() {
    if (!context) {
      // Tanpa ini iPhone menganggapnya suara latar, yang ikut bisu dalam mode senyap
      if (navigator.audioSession) navigator.audioSession.type = 'playback';
      context = new AudioContext();
      faders = [new GainNode(context, { gain: 0 }), new GainNode(context, { gain: 0 })];
      master = faders[0];
      master.connect(faders[1]).connect(context.destination);
    }
    return context.resume();
  }

  return {
    get on() {
      return on;
    },

    unlock,

    play(wanted) {
      if (on === wanted) return;
      on = wanted;
      if (on) {
        unlock();
        fade(VOLUME, 2); // terdengar penuh setelah sekitar 6 detik
        nextTime = context.currentTime + 0.1;
        timer = setInterval(schedule, 120);
      } else {
        clearInterval(timer);
        fade(0, 0.1);
      }
    },

    pop() {
      if (!on) return;
      const now = context.currentTime;
      const length = 1.1;
      const buffer = context.createBuffer(1, context.sampleRate * length, context.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < data.length; i++) data[i] = (Math.random() * 2 - 1) * Math.exp((-i / data.length) * 7);
      const source = context.createBufferSource();
      const filter = context.createBiquadFilter();
      const gain = context.createGain();
      source.buffer = buffer;
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(900, now);
      filter.frequency.exponentialRampToValueAtTime(120, now + length);
      gain.gain.value = 0.32;
      source.connect(filter).connect(gain).connect(master);
      source.start(now + 0.12);
    },

    // Dua dering pendek seperti telepon lama
    ring() {
      if (!on) return;
      for (const start of [0, 1]) {
        const when = context.currentTime + start;
        for (let i = 0; i < 14; i++) tine(i % 2 ? 1480 : 1760, when + i * 0.05, 0.028, 0.16);
      }
    },
  };
}
