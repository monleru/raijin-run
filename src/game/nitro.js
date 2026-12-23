// Nitro: a tank that fills through brave driving and empties through the tail pipes.
//   seconds      thrust in a full tank
//   level 0..1   what is left          power 0..1   smoothed thrust, drives physics, flames, camera and sound
const IDLE = 1 / 45, READY = 0.1; // seconds of plain driving for a full tank, least level to light it
export const GAIN = { gate: 0.14, lantern: 1, start: 0.5 };

export function createNitro() {
  const s = { level: GAIN.start, power: 0, active: false, denied: false, used: 0, seconds: 3.4 }; let held = false;
  return {
    state: s,
    reset(level = GAIN.start) { Object.assign(s, { level, power: 0, active: false, denied: false, used: 0 }); held = false; },
    add(v) { s.level = Math.min(1, s.level + v); },
    /** want: button is held. Returns 'on' when it lights, 'off' when it goes out, 'empty' for a press without fuel. */
    update(dt, want, st, drift) {
      const was = s.active, press = want && !held; held = want;
      if (press && s.level >= READY) s.active = true; // needs a fresh press, so an empty tank does not stutter
      if (!want || s.level <= 0) s.active = false;
      if (s.active) { s.level = Math.max(0, s.level - dt / s.seconds); s.used += dt; }
      else {
        const v = Math.abs(st.speed), slide = drift.active ? Math.min(1, drift.angle / 32) * Math.min(1, v / 18) : 0;
        s.level = Math.min(1, s.level + dt * ((v > 8 ? IDLE : 0) + slide * 0.2 + (st.airborne && st.airTime > 0.15 ? 0.35 : 0)));
      }
      s.power += ((s.active ? 1 : 0) - s.power) * (1 - Math.exp(-dt * (s.active ? 14 : 7))); if (s.power < 0.004) s.power = 0;
      return s.active && !was ? 'on' : was && !s.active ? 'off' : press && !s.active ? 'empty' : null;
    },
  };
}
