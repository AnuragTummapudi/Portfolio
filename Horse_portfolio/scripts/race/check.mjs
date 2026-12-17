// Node 24. Exercise the same simulation and camera used by the browser.
import assert from "node:assert/strict";
import { Vector3 } from "three";
import {
  coastingLine,
  gates,
  hurdles,
  approach,
  jump,
  topSpeed,
  rank,
  startField,
  step,
} from "../../src/game/course.ts";
import { lens } from "../../src/game/lens.ts";

const dt = 1 / 120;
let seed = 73;
const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const noop = () => {};
for (const mode of ["clean", "miss", "straight", "weave", "stop", "wide"]) {
  let wins = 0,
    clean = 0,
    closest = Infinity,
    peakSideSpeed = 0;
  for (let run = 0; run < 100; run++) {
    const field = startField(random);
    const player = field[2];
    let steer = 0;
    for (let k = 0; k < 4800 && !field.every((r) => r.finish); k++) {
      const t = k * dt;
      // Sample ordinary left, neutral and right inputs at 20 Hz.
      if (k % 6 === 0) {
        const gate = gates[player.next];
        const delta = gate
          ? gate.x - coastingLine(player, gate.s - player.s)
          : 0;
        steer = Math.abs(delta) > 0.28 ? Math.sign(delta) : 0;
        if (mode === "straight" || (mode === "miss" && player.next === 1))
          steer = 0;
        if (mode === "weave") steer = Math.round(Math.sin(t * 1.5 + run));
        if (mode === "wide" && player.next < 4) steer = Number(player.x < 3.35);
      }
      const brake = mode === "stop" && t > 6 && t < 8.7;
      const prior = field.map((r) => r.x);
      step(field, { drive: !brake, brake, steer }, t, dt, noop);
      for (const [i, runner] of field.entries()) {
        peakSideSpeed = Math.max(
          peakSideSpeed,
          Math.abs(runner.x - prior[i]) / dt,
        );
        for (let j = 0; j < i; j++) {
          if (Math.abs(field[j].s - runner.s) < 3)
            closest = Math.min(closest, Math.abs(field[j].x - runner.x));
        }
      }
    }
    assert(field.every((r) => r.finish > 0 && r.marks.length === gates.length));
    if (mode === "miss") assert.equal(player.marks[1], "miss");
    if (rank(field) === 1) wins++;
    if (player.marks.every((m) => m === "clear")) clean++;
  }
  console.log(mode, { wins, clean, closest, peakSideSpeed });
  assert(peakSideSpeed < 5, "Sudden sideways displacement");
  assert(closest >= 1.68 - 1e-6, "Insufficient room alongside");
  if (mode === "straight") assert.equal(wins, 0);
  if (mode === "clean") assert(clean === 100 && wins > 0);
}

// Drive the same line with every combination of assisted and timed jumps.
// A held key or repeated tap must never turn one jump into two.
function railRun(mask) {
  const field = startField(() => 0.5);
  const p = field[2];
  const cuts = [];
  let peak = 0,
    flights = 0,
    steer = 0;
  for (let k = 0; k < 4800 && !p.finish; k++) {
    const g = gates[p.next];
    if (k % 6 === 0) {
      const dx = g ? g.x - coastingLine(p, g.s - p.s) : 0;
      steer = Math.abs(dx) > 0.28 ? Math.sign(dx) : 0;
    }
    const left = hurdles[p.rail] - p.s;
    if (left > 0 && left <= approach && mask & (1 << p.rail)) {
      jump(p);
      jump(p);
    }
    const wasFlying = p.air >= 0;
    const at = p.rail;
    step(field, { drive: true, brake: false, steer }, k * dt, dt, noop);
    if (!wasFlying && p.air >= 0) {
      flights++;
      if (p.featured) cuts.push(at);
    }
    if (at !== p.rail)
      assert(Math.abs(p.air - 0.5) < 0.06, "Rail crossing missed the apex");
    peak = Math.max(peak, p.speed);
  }
  assert.equal(peak, topSpeed);
  assert.equal(flights, hurdles.length);
  assert.equal(p.rail, hurdles.length);
  const timed = hurdles.map((_, i) => i).filter((i) => mask & (1 << i));
  assert.equal(p.timed, timed.length);
  assert.deepEqual(cuts, timed.slice(0, 1));
  assert(
    p.finish &&
      p.marks.length === gates.length &&
      p.marks.every((m) => m === "clear"),
  );
  return p.finish;
}
const results = Array.from({ length: 1 << hurdles.length }, (_, mask) =>
  railRun(mask),
);
assert(results[0] > results.at(-1));
console.log("Rail combinations", results.length, {
  assisted: results[0],
  manual: results.at(-1),
});
const practice = startField(() => 0.5);
jump(practice[2]);
assert.equal(practice[2].air, -1);
practice[2].speed = topSpeed;
jump(practice[2]);
assert.equal(practice[2].air, 0);
for (let k = 0; k < 100; k++)
  step(practice, { drive: true, brake: false, steer: 0 }, k * dt, dt, noop);
assert.equal(practice[2].air, -1);
assert.equal(practice[2].timed, 0);
assert.equal(practice[2].featured, false);

// Follow two points on the helmet through both legs of the crane move.
for (const [width, height] of [
  [1440, 900],
  [1280, 720],
  [390, 844],
  [844, 390],
]) {
  globalThis.innerWidth = width;
  globalThis.innerHeight = height;
  let top = 1,
    bottom = 0;
  for (const yaw of [-0.24, 0, 0.24])
    for (const x of [-2, 0, 2]) {
      const rig = lens();
      const rider = { ...startField(random)[2], x, yaw, s: 253, speed: 14 };
      for (let i = 0; i < 3; i++) rig.cycle();
      for (let i = 0; i < 150; i++) {
        if (i === 2 || i === 75) rig.cycle();
        rig.update(rider, 1 / 60, -1, -1, false);
        for (const z of [-0.42, -0.24]) {
          const point = new Vector3(x - yaw * z, 2.26, z - rider.s).project(
            rig.camera,
          );
          const y = (1 - point.y) / 2;
          top = Math.min(top, y);
          bottom = Math.max(bottom, y);
          assert(Math.abs(point.x) < 1 && y < 0.83 && y > 0.25);
        }
      }
    }
  console.log(width, height, { top, bottom });
}
