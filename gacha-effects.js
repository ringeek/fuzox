const settingsKey = "fuzox.gacha.effects.v1";
const settings = { sound: true, vibration: true };

try {
  const saved = JSON.parse(localStorage.getItem(settingsKey));
  for (const key of Object.keys(settings)) {
    if (typeof saved?.[key] === "boolean") settings[key] = saved[key];
  }
} catch { /* The controls still work for this session. */ }

export function drawSettings() {
  return { ...settings };
}

export function setDrawSetting(key, enabled) {
  if (!Object.hasOwn(settings, key)) return;
  settings[key] = enabled;
  try {
    localStorage.setItem(settingsKey, JSON.stringify(settings));
  } catch { /* The controls still work for this session. */ }
}

// Each voice is [type, start in seconds, duration, start Hz, end Hz, gain].
const cues = {
  commit: [["triangle", 0, .12, 170, 55, .15]],
  charge: [["sine", 0, .62, 90, 320, .055]],
  chargeSR: [["sine", .12, .32, 920, 1560, .04]],
  chargeSSR: [["triangle", 0, .55, 54, 43, .07]],
  common: [["triangle", 0, .14, 310, 175, .09]],
  blue: [["sine", .06, .15, 520, 490, .07]],
  rare: [["sine", 0, .24, 392, 392, .09], ["sine", .09, .25, 523, 523, .085], ["triangle", .18, .34, 698, 720, .065]],
  fanfare: [
    ["triangle", 0, .52, 392, 392, .10], ["triangle", .13, .56, 523, 523, .09],
    ["triangle", .26, .70, 659, 659, .085], ["sine", .45, 1.42, 1047, 1043, .09],
    ["sine", .47, 1.35, 784, 782, .07], ["triangle", .48, .55, 112, 42, .075],
  ],
  flip: [["triangle", 0, .09, 355, 208, .05]],
  upgrade: [["triangle", 0, .49, 180, 920, .09], ["sine", .12, .12, 1800, 1150, .055], ["sine", .32, .18, 2060, 1400, .045]],
  fresh: [["sine", .03, .21, 1320, 1320, .04]],
};

let audio;
let output;
const voices = new Set();

export function unlockAudio() {
  const Audio = window.AudioContext ?? window.webkitAudioContext;
  if (!Audio) return;
  try {
    if (!audio) {
      audio = new Audio();
      output = audio.createGain();
      output.gain.value = settings.sound ? .62 : 0;
      output.connect(audio.destination);
    }
    audio.resume().catch(() => {});
  } catch { /* Sound is optional on devices without Web Audio. */ }
}

export function sound(cue) {
  if (!settings.sound || !audio || !output) return;
  const now = audio.currentTime;
  for (const [type, delay, duration, start, end, volume] of cues[cue]) {
    const at = now + delay;
    const oscillator = audio.createOscillator();
    const gain = audio.createGain();
    oscillator.type = type;
    oscillator.frequency.setValueAtTime(start, at);
    oscillator.frequency.exponentialRampToValueAtTime(end, at + duration);
    gain.gain.setValueAtTime(.0001, at);
    gain.gain.exponentialRampToValueAtTime(volume, at + Math.min(.035, duration / 4));
    gain.gain.exponentialRampToValueAtTime(.0001, at + duration);
    oscillator.connect(gain);
    gain.connect(output);
    voices.add(oscillator);
    oscillator.onended = () => {
      voices.delete(oscillator);
      oscillator.disconnect();
      gain.disconnect();
    };
    oscillator.start(at);
    oscillator.stop(at + duration + .01);
  }
}

export function silence() {
  for (const voice of voices) voice.stop();
  voices.clear();
}

export function syncDrawSetting(key, enabled) {
  setDrawSetting(key, enabled);
  if (key === "sound" && output) output.gain.value = enabled ? .62 : 0;
  if (key === "vibration" && !enabled) navigator.vibrate?.(0);
}

const vibrations = { commit: 10, R: 10, SR: 15, SSR: [30, 40, 60], upgrade: 15 };
export function buzz(cue) {
  if (settings.vibration && vibrations[cue]) navigator.vibrate?.(vibrations[cue]);
}

const palette = {
  N: [],
  R: ["#3B82F6", "#accaff"],
  SR: ["#A855F7", "#d7b5fc", "#ede0ff"],
  SSR: ["#F5C542", "#fcedab", "#f6b5db", "#9edaf5", "#b39afb"],
};
const counts = { N: 0, R: 12, SR: 30, SSR: 60 };

export function stageParticles(canvas, enabled) {
  const context = enabled ? canvas.getContext("2d") : null;
  const lightDevice = (navigator.hardwareConcurrency ?? 8) <= 4 || (navigator.deviceMemory ?? 8) <= 4;
  const pool = Array.from({ length: context ? 80 : 0 }, () => ({}));
  let frame = 0;
  let length = 0;
  let started = 0;
  let width = 0;
  let height = 0;

  function stop() {
    cancelAnimationFrame(frame);
    frame = 0;
    if (context) context.clearRect(0, 0, width, height);
  }

  function paint(now) {
    context.clearRect(0, 0, width, height);
    const time = (now - started) / 1000;
    let visible = false;
    for (let index = 0; index < length; index++) {
      const p = pool[index];
      if (time >= p.life) continue;
      visible = true;
      const x = p.x + p.vx * time;
      const y = p.y + (p.vy + 93 * time) * time;
      context.globalAlpha = (1 - time / p.life) ** 2;
      context.fillStyle = p.color;
      context.fillRect(x, y, p.size, p.size * 1.55);
    }
    context.globalAlpha = 1;
    frame = visible ? requestAnimationFrame(paint) : 0;
  }

  return {
    lightDevice,
    stop,
    burst(rarity, fresh = false) {
      stop();
      if (!context || !counts[rarity]) return;
      const rect = canvas.getBoundingClientRect();
      const ratio = Math.min(2, window.devicePixelRatio || 1);
      width = rect.width;
      height = rect.height;
      canvas.width = Math.ceil(width * ratio);
      canvas.height = Math.ceil(height * ratio);
      context.setTransform(ratio, 0, 0, ratio, 0, 0);
      length = Math.floor((counts[rarity] + (rarity === "SSR" && fresh ? 16 : 0)) / (lightDevice ? 2 : 1));
      for (let index = 0; index < length; index++) {
        const p = pool[index];
        const angle = index * 2.39996;
        const speed = 55 + (index * 113 % 240);
        p.x = width / 2;
        p.y = height * .47;
        p.vx = speed * Math.cos(angle);
        p.vy = speed * Math.sin(angle);
        p.size = 1.3 + (index * 127 % 31) / 10;
        p.life = .42 + (index * 43 % 61) / 100;
        p.color = palette[rarity][index % palette[rarity].length];
      }
      started = performance.now();
      frame = requestAnimationFrame(paint);
    },
  };
}
