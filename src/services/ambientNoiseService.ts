/**
 * #92 Web Audio synthesized study ambient white/brown noise (zero external audio asset required).
 */
export type AmbientPreset = 'brown' | 'rain' | 'cafe';

let audioCtx: AudioContext | null = null;
let noiseSource: AudioBufferSourceNode | null = null;
let gainNode: GainNode | null = null;
let currentPreset: AmbientPreset | null = null;

export function getAmbientNoiseState(): { active: boolean; preset: AmbientPreset | null } {
  return { active: Boolean(noiseSource), preset: currentPreset };
}

export function stopAmbientNoise(): void {
  try {
    noiseSource?.stop();
    noiseSource?.disconnect();
    gainNode?.disconnect();
  } catch {
    // ignore cleanup errors
  }
  noiseSource = null;
  gainNode = null;
  currentPreset = null;
}

export function startAmbientNoise(preset: AmbientPreset = 'brown', volume = 0.14): void {
  stopAmbientNoise();
  const Ctx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
  if (!Ctx) return;
  if (!audioCtx) {
    audioCtx = new Ctx();
  }
  if (audioCtx.state === 'suspended') {
    void audioCtx.resume();
  }

  const bufferSize = audioCtx.sampleRate * 4;
  const buffer = audioCtx.createBuffer(1, bufferSize, audioCtx.sampleRate);
  const output = buffer.getChannelData(0);

  let lastOut = 0;
  for (let i = 0; i < bufferSize; i++) {
    const white = Math.random() * 2 - 1;
    if (preset === 'brown') {
      lastOut = (lastOut + 0.02 * white) / 1.02;
      output[i] = lastOut * 2.8;
    } else if (preset === 'rain') {
      lastOut = (lastOut + 0.06 * white) / 1.06;
      output[i] = lastOut * 1.6 + white * 0.12;
    } else {
      // café soft pink warmth
      lastOut = 0.94 * lastOut + 0.06 * white;
      output[i] = lastOut * 1.4;
    }
  }

  const src = audioCtx.createBufferSource();
  src.buffer = buffer;
  src.loop = true;

  const filter = audioCtx.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.value = preset === 'rain' ? 1400 : preset === 'cafe' ? 900 : 520;

  const gain = audioCtx.createGain();
  gain.gain.value = volume;

  src.connect(filter);
  filter.connect(gain);
  gain.connect(audioCtx.destination);
  src.start(0);

  noiseSource = src;
  gainNode = gain;
  currentPreset = preset;
}
