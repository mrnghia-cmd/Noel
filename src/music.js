/**
 * Delicate offline WebAudio Christmas music-box synthesizer ("We Wish You a Merry Christmas").
 * Zero external audio files — works 100% offline.
 */

// Frequencies in Hz for octave 4–6 notes
const N = {
  REST: 0,
  D4: 293.66,
  E4: 329.63,
  F4: 349.23,
  FS4: 369.99,
  G4: 392.0,
  A4: 440.0,
  AS4: 466.16,
  B4: 493.88,
  C5: 523.25,
  CS5: 554.37,
  D5: 587.33,
  E5: 659.25,
  F5: 698.46,
  FS5: 739.99,
  G5: 783.99,
  A5: 880.0,
};

// [melodyHz, bassHz, beats] — warm waltz feel (3/4)
const MELODY = [
  // "We wish you a merry Christmas"
  [N.D4, N.G4, 1],
  [N.G4, N.REST, 1], [N.G4, N.REST, 0.5], [N.A4, N.REST, 0.5], [N.G4, N.B4, 0.5], [N.FS4, N.REST, 0.5],
  [N.E4, N.C5, 1], [N.E4, N.REST, 1], [N.E4, N.REST, 1],
  // "We wish you a merry Christmas"
  [N.A4, N.D4, 1], [N.A4, N.REST, 0.5], [N.B4, N.REST, 0.5], [N.A4, N.FS4, 0.5], [N.G4, N.REST, 0.5],
  [N.FS4, N.D4, 1], [N.D4, N.REST, 1], [N.D4, N.REST, 1],
  // "We wish you a merry Christmas"
  [N.B4, N.E4, 1], [N.B4, N.REST, 0.5], [N.C5, N.REST, 0.5], [N.B4, N.G4, 0.5], [N.A4, N.REST, 0.5],
  [N.G4, N.E4, 1], [N.E4, N.REST, 1], [N.D4, N.REST, 0.5], [N.D4, N.REST, 0.5],
  // "And a happy New Year!"
  [N.E4, N.C5, 1], [N.A4, N.D4, 1], [N.FS4, N.FS4, 1],
  [N.G4, N.G4, 2.5], [N.REST, N.REST, 0.5],
  // "Good tidings we bring to you and your kin"
  [N.D4, N.G4, 1],
  [N.G4, N.B4, 1], [N.G4, N.REST, 1], [N.G4, N.REST, 1],
  [N.FS4, N.D4, 2], [N.FS4, N.REST, 1],
  [N.G4, N.E4, 1], [N.FS4, N.REST, 1], [N.E4, N.C5, 1],
  [N.D4, N.G4, 2], [N.A4, N.REST, 1],
  // "We wish you a merry Christmas and a happy New Year!"
  [N.B4, N.G4, 1], [N.A4, N.D4, 0.5], [N.A4, N.REST, 0.5], [N.G4, N.B4, 0.5], [N.G4, N.REST, 0.5],
  [N.D5, N.E4, 1], [N.D4, N.REST, 1], [N.D4, N.REST, 0.5], [N.D4, N.REST, 0.5],
  [N.E4, N.C5, 1], [N.A4, N.D4, 1], [N.FS4, N.FS4, 1],
  [N.G4, N.G4, 2.5], [N.REST, N.REST, 1.5],
];

export function createMusicBox() {
  let ctx = null;
  let master = null;
  let playing = false;
  let timer = null;
  let stepIdx = 0;

  function ensureContext() {
    if (ctx) return ctx;
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return null;
    ctx = new AudioCtx();
    master = ctx.createGain();
    master.gain.value = 0.22;

    // Gentle echoing delay network to mimic a cozy wooden room & music box resonance
    const delay = ctx.createDelay(0.6);
    delay.delayTime.value = 0.28;
    const feedback = ctx.createGain();
    feedback.gain.value = 0.26;
    const filter = ctx.createBiquadFilter();
    filter.type = "lowpass";
    filter.frequency.value = 2400;

    master.connect(ctx.destination);
    master.connect(delay);
    delay.connect(filter);
    filter.connect(feedback);
    feedback.connect(delay);
    filter.connect(ctx.destination);
    return ctx;
  }

  function playChime(freq, startTime, dur, gainPeak = 0.5) {
    if (!freq || !ctx || !master) return;

    // Fundamental sine + subtle sparkling harmonic overtone (celesta/music-box timbre)
    const osc1 = ctx.createOscillator();
    osc1.type = "sine";
    osc1.frequency.setValueAtTime(freq, startTime);

    const osc2 = ctx.createOscillator();
    osc2.type = "triangle";
    osc2.frequency.setValueAtTime(freq * 2, startTime);

    const g1 = ctx.createGain();
    g1.gain.setValueAtTime(0.0001, startTime);
    g1.gain.linearRampToValueAtTime(gainPeak, startTime + 0.012);
    g1.gain.exponentialRampToValueAtTime(0.0008, startTime + Math.max(0.45, dur * 2.1));

    const g2 = ctx.createGain();
    g2.gain.setValueAtTime(0.0001, startTime);
    g2.gain.linearRampToValueAtTime(gainPeak * 0.2, startTime + 0.008);
    g2.gain.exponentialRampToValueAtTime(0.0005, startTime + Math.max(0.22, dur * 0.9));

    osc1.connect(g1);
    osc2.connect(g2);
    g1.connect(master);
    g2.connect(master);

    osc1.start(startTime);
    osc2.start(startTime);
    const stopAt = startTime + Math.max(0.5, dur * 2.2) + 0.05;
    osc1.stop(stopAt);
    osc2.stop(stopAt);
  }

  function scheduleNext() {
    if (!playing || !ctx) return;
    const [mel, bass, beats] = MELODY[stepIdx];
    const beatSec = 0.48; // calm cozy music-box tempo
    const dur = beats * beatSec;
    const now = ctx.currentTime + 0.02;

    if (mel) playChime(mel * 2, now, dur, 0.34);
    if (bass) playChime(bass, now, dur * 1.4, 0.16);

    stepIdx = (stepIdx + 1) % MELODY.length;
    timer = window.setTimeout(scheduleNext, dur * 1000);
  }

  return {
    toggle() {
      const audio = ensureContext();
      if (!audio) return false;
      if (audio.state === "suspended") {
        audio.resume().catch(() => {});
      }
      playing = !playing;
      if (playing) {
        if (timer) clearTimeout(timer);
        scheduleNext();
      } else if (timer) {
        clearTimeout(timer);
        timer = null;
      }
      return playing;
    },
    isPlaying() {
      return playing;
    },
    dispose() {
      playing = false;
      if (timer) clearTimeout(timer);
      if (ctx) ctx.close().catch(() => {});
    },
  };
}
