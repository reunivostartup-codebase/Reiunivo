// A short two-note chime, made with the Web Audio API (no sound file to download).
// Played when a scan alert arrives while Reunivo is open on screen (public/sw.js posts 'rv-alert-sound').
// Browsers only allow sound after the person has tapped the page once; until then it quietly does nothing.
let context;

export function playAlertSound() {
  try {
    const Audio = globalThis.AudioContext || globalThis.webkitAudioContext;
    if (!Audio) return;
    context ??= new Audio();
    if (context.state === 'suspended') context.resume().catch(() => {});
    const start = context.currentTime;
    [[880, 0], [1320, 0.18]].forEach(([freq, at]) => {
      const tone = context.createOscillator();
      const volume = context.createGain();
      tone.type = 'sine';
      tone.frequency.value = freq;
      volume.gain.setValueAtTime(0.0001, start + at);
      volume.gain.exponentialRampToValueAtTime(0.35, start + at + 0.02);
      volume.gain.exponentialRampToValueAtTime(0.0001, start + at + 0.35);
      tone.connect(volume).connect(context.destination);
      tone.start(start + at);
      tone.stop(start + at + 0.4);
    });
  } catch { /* no sound is better than a broken page */ }
}
