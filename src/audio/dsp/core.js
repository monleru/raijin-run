// The complete sound program in two forms: ready objects for direct use, and source text for the AudioWorklet.
import { commonDsp } from './common.js';
import { engineDsp } from './engine.js';
import { instrumentsDsp } from './instruments.js';
import { wildlifeDsp } from './wildlife.js';
import { worldDsp } from './world.js';
import { musicDsp } from './music.js';
import { signalsDsp } from './signals.js';
import { hostDsp } from './host.js';
import { masterDsp } from './master.js';
import { jetDsp } from './jet.js';

const build = (common, engine, instruments, wildlife, world, music, signals, host, master, jet) => {
  const lib = common(), inst = instruments(lib);
  return { Host: host(lib, engine(lib), world(lib, inst, wildlife(lib)), music(lib, inst), signals(lib, inst), jet(lib)), Master: master(lib) };
};
const PARTS = [commonDsp, engineDsp, instrumentsDsp, wildlifeDsp, worldDsp, musicDsp, signalsDsp, hostDsp, masterDsp, jetDsp];

export const { Host, Master } = build(...PARTS);
/** Expression that evaluates to { Host, Master } in any JavaScript realm. */
export const coreSource = () => `(${build})(${PARTS.map(f => `(${f})`).join(',')})`;
