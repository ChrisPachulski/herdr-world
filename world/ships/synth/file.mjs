// Sounds as files: written and read by ffmpeg, which has to be on the PATH, as an mp3 of the kind
// world/sound.js plays (44.1 kHz, stereo, 128 kbit/s the whole way through).
import { spawnSync } from 'node:child_process';
import { mkdirSync } from 'node:fs';
import { dirname } from 'node:path';
import { RATE } from './dsp.mjs';

function ffmpeg(args, input) {
  const run = spawnSync('ffmpeg', ['-hide_banner', '-loglevel', 'error', ...args], { input, maxBuffer: 1 << 28 });
  if (run.error) throw Error(`ffmpeg could not be run: ${run.error.message}`);
  if (run.status !== 0) throw Error(`ffmpeg failed: ${run.stderr.toString().trim()}`);
  return run.stdout;
}

export function writeSound(path, [left, right]) {
  const woven = new Float32Array(left.length * 2);
  for (let i = 0; i < left.length; i += 1) { woven[2 * i] = left[i]; woven[2 * i + 1] = right[i]; }
  mkdirSync(dirname(path), { recursive: true });
  ffmpeg(['-y', '-f', 'f32le', '-ar', String(RATE), '-ac', '2', '-i', '-', '-map_metadata', '-1', '-id3v2_version', '0', '-fflags', '+bitexact', '-c:a', 'libmp3lame', '-b:a', '128k', '-f', 'mp3', path], Buffer.from(woven.buffer));
}

export function readSound(path) {
  const bytes = ffmpeg(['-nostdin', '-i', path, '-ac', '2', '-ar', String(RATE), '-f', 'f32le', '-']);
  const woven = new Float32Array(bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.length));
  if (!woven.length) throw Error(`${path} holds no sound`);
  const sides = [new Float64Array(woven.length / 2), new Float64Array(woven.length / 2)];
  for (let i = 0; i < sides[0].length; i += 1) { sides[0][i] = woven[2 * i]; sides[1][i] = woven[2 * i + 1]; }
  return sides;
}
