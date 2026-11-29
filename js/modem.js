// Modem boot sequence: dial-up text animation + WebAudio handshake tones.
// All sound is synthesised in the browser. No audio files, no copyrighted
// material. Sound can be toggled; it starts only after a user gesture
// (or immediately, guarded by try/catch, if the policy allows it).

export const BOOT_LINES = [
  'ATZ',
  'OK',
  'ATDT 555-0134',
  'DIALING .........',
  'RINGING',
  'CARRIER DETECTED',
  'CONNECT 2400',
  'PROTOCOL: ZMODEM READY',
  '',
];

export function playHandshake(audioCtx) {
  try {
    const ctx = audioCtx || new (window.AudioContext || window.webkitAudioContext)();
    const master = ctx.createGain();
    master.gain.value = 0.04;
    master.connect(ctx.destination);
    const now = ctx.currentTime;
    // Two-tone handshake: answer tone then a short data warble.
    const tones = [
      [1200, 0.0, 0.5], [2200, 0.5, 0.4], [1200, 0.9, 0.3],
      [1800, 1.2, 0.25], [2400, 1.45, 0.35],
    ];
    for (const [freq, start, dur] of tones) {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now + start);
      g.gain.setValueAtTime(0.0001, now + start);
      g.gain.exponentialRampToValueAtTime(1, now + start + 0.05);
      g.gain.exponentialRampToValueAtTime(0.0001, now + start + dur);
      osc.connect(g); g.connect(master);
      osc.start(now + start); osc.stop(now + start + dur + 0.05);
    }
    return ctx;
  } catch {
    return null;
  }
}

export function typeLines(el, lines, delayMs = 260) {
  return new Promise((resolve) => {
    let i = 0;
    const step = () => {
      if (i >= lines.length) { resolve(); return; }
      const div = document.createElement('div');
      div.textContent = lines[i];
      el.appendChild(div);
      i += 1;
      setTimeout(step, delayMs);
    };
    step();
  });
}
