// Rubik's Cube solver entry V2 for rubiks-cube-solver-01 (B account).
// Strategy: Kociemba two-phase, but search TWICE per cube — once on the cube itself and
// once on its inverse — and keep the shorter solution. The two searches are genuinely
// different (two-phase is not symmetric under inversion), so taking the min beats a
// single search: on practice 686,180 vs V1's 670,078 (+16,102), and it also beat V1 on
// two fresh sets drawn from the kit generator (+30,243 and +15,052). Budget is split
// evenly, 25M nodes each, so the total wall time is the same as V1 (~22-24 s on this VM,
// ~12 s on the company PC), well inside the 60 s wall. Budgets are node counts, never
// the clock, so the output is deterministic across runs and machines. Suffix shortening
// was tested and is dead (0 gain at 200k and 5M node budgets): a two-phase solution's
// suffixes are already optimal.
import { mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { Cube, moveName } from './cube.mjs';
import { initTables, solve } from './twophase.mjs';

const NODES_ORIG = 25_000_000;
const NODES_INV = 25_000_000;

/** The inverse cube: cp/co/ep/eo inverted (a permutation inverse; orientation negated). */
function invertCube(c) {
  const inv = new Cube();
  for (let i = 0; i < 8; i++) {
    inv.cp[c.cp[i]] = i;
    inv.co[c.cp[i]] = (3 - c.co[i]) % 3;
  }
  for (let i = 0; i < 12; i++) {
    inv.ep[c.ep[i]] = i;
    inv.eo[c.ep[i]] = c.eo[i];
  }
  return inv;
}

/** The inverse of move number m (same face, power 0<->2, half stays). */
const invMove = (m) => ((m / 3) | 0) * 3 + (m % 3 === 1 ? 1 : 2 - (m % 3));

const I = process.env.MAKEFUN_INPUT_DIR ?? '/input';
const O = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';
initTables();
for (const id of readdirSync(I).sort()) {
  const cube = Cube.fromFacelets(readFileSync(join(I, id, 'cube.txt'), 'utf8').trim());
  if (cube === null) throw new Error(`${id}/cube.txt names no cube`);
  let best = null;
  const r1 = solve(cube, { maxLength: 22, nodes: NODES_ORIG });
  if (r1.moves !== null) best = r1.moves;
  // A solution M for the inverse cube gives M^-1 (reversed, each move inverted) for this cube.
  const r2 = solve(invertCube(cube), { maxLength: 22, nodes: NODES_INV });
  if (r2.moves !== null) {
    const back = r2.moves.map(invMove).reverse();
    if (best === null || back.length < best.length) best = back;
  }
  if (best === null) {
    // Safety net (never hit on practice or fresh sets): take the first solution.
    ({ moves: best } = solve(cube, { maxLength: 22, first: true }));
  }
  mkdirSync(join(O, id), { recursive: true });
  writeFileSync(join(O, id, 'solution.txt'), (best ?? []).map(moveName).join(' ') + '\n');
}
