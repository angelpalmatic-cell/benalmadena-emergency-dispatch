import fs from 'fs';

const sampleRate = 44100;
const duration = 5;
const numSamples = sampleRate * duration;
const buffer = Buffer.alloc(44 + numSamples * 2);

buffer.write('RIFF', 0);
buffer.writeUInt32LE(36 + numSamples * 2, 4);
buffer.write('WAVE', 8);
buffer.write('fmt ', 12);
buffer.writeUInt32LE(16, 16);
buffer.writeUInt16LE(1, 20); // PCM
buffer.writeUInt16LE(1, 22); // mono
buffer.writeUInt32LE(sampleRate, 24);
buffer.writeUInt32LE(sampleRate * 2, 28); // byte rate
buffer.writeUInt16LE(2, 32); // block align
buffer.writeUInt16LE(16, 34); // bits per sample
buffer.write('data', 36);
buffer.writeUInt32LE(numSamples * 2, 40);

let offset = 44;
let phase = 0;
for (let i = 0; i < numSamples; i++) {
  const time = i / sampleRate;
  const lfo = Math.sin(2 * Math.PI * 2 * time);
  const freq = 800 + 400 * lfo;
  phase += (freq * 2 * Math.PI) / sampleRate;
  const sample = Math.sin(phase) > 0 ? 10000 : -10000;
  buffer.writeInt16LE(sample, offset);
  offset += 2;
}

fs.writeFileSync('public/siren.wav', buffer);
console.log('done');
