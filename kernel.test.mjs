import { test } from 'node:test';
import assert from 'node:assert/strict';
import { classifyCouple, meshVerdict } from './kernel.mjs';

// a sovereign baseline: strength in the band, identity kept, both exit, mutual flow, regenerating
const OK = { share: 0.65, identity: true, exitA: true, exitB: true, flow: 0.0, regen: true };

test('classifyCouple: the sovereign case is ALIVE', () => {
  const r = classifyCouple(OK);
  assert.equal(r.ok, true);
  assert.equal(r.verdict, 'SOVEREIGN_COUPLED');
  assert.equal(r.alive, true);
});

test('classifyCouple: identity lost is MERGED', () => {
  const r = classifyCouple({ ...OK, identity: false });
  assert.equal(r.verdict, 'MERGED');
  assert.equal(r.alive, false);
});

test('classifyCouple: strength over the ceiling is MERGED (fused)', () => {
  assert.equal(classifyCouple({ ...OK, share: 0.688 }).verdict, 'MERGED');   // just over 0.687
  assert.equal(classifyCouple({ ...OK, share: 0.687 }).verdict, 'SOVEREIGN_COUPLED'); // exactly the ceiling holds
});

test('classifyCouple: neither side can leave is MERGED (captured)', () => {
  assert.equal(classifyCouple({ ...OK, exitA: false, exitB: false }).verdict, 'MERGED');
});

test('classifyCouple: one-way value is EXTRACTIVE', () => {
  assert.equal(classifyCouple({ ...OK, flow: 0.5 }).verdict, 'EXTRACTIVE');   // A drains B
  assert.equal(classifyCouple({ ...OK, flow: -0.5 }).verdict, 'EXTRACTIVE');  // B drains A
});

test('classifyCouple: flow tolerance boundary (kills > vs >=)', () => {
  assert.equal(classifyCouple({ ...OK, flow: 0.382 }).verdict, 'SOVEREIGN_COUPLED'); // exactly the tol is mutual
  assert.equal(classifyCouple({ ...OK, flow: 0.383 }).verdict, 'EXTRACTIVE');        // one past is a drain
  assert.equal(classifyCouple({ ...OK, flow: -0.382 }).verdict, 'SOVEREIGN_COUPLED');
  assert.equal(classifyCouple({ ...OK, flow: -0.383 }).verdict, 'EXTRACTIVE');
});

test('classifyCouple: only one side can leave is EXTRACTIVE (asymmetric capture)', () => {
  assert.equal(classifyCouple({ ...OK, exitA: true, exitB: false }).verdict, 'EXTRACTIVE');
  assert.equal(classifyCouple({ ...OK, exitA: false, exitB: true }).verdict, 'EXTRACTIVE');
});

test('classifyCouple: strength under the floor is STARVED', () => {
  assert.equal(classifyCouple({ ...OK, share: 0.617 }).verdict, 'STARVED');            // just under 0.618
  assert.equal(classifyCouple({ ...OK, share: 0.618 }).verdict, 'SOVEREIGN_COUPLED');  // exactly the floor holds
});

test('classifyCouple: coupled and sovereign but static is FROZEN', () => {
  assert.equal(classifyCouple({ ...OK, regen: false }).verdict, 'FROZEN');
});

test('classifyCouple: precedence — MERGED beats EXTRACTIVE beats STARVED beats FROZEN', () => {
  // merged (identity gone) AND extractive (drain) AND starved (loose) AND frozen (static) -> MERGED wins
  assert.equal(classifyCouple({ share: 0.1, identity: false, exitA: true, exitB: false, flow: 0.9, regen: false }).verdict, 'MERGED');
  // extractive AND starved AND frozen (identity kept, not over ceiling, both-or-one exit) -> EXTRACTIVE wins
  assert.equal(classifyCouple({ share: 0.1, identity: true, exitA: true, exitB: true, flow: 0.9, regen: false }).verdict, 'EXTRACTIVE');
  // starved AND frozen (mutual flow, both exit) -> STARVED wins
  assert.equal(classifyCouple({ share: 0.1, identity: true, exitA: true, exitB: true, flow: 0.0, regen: false }).verdict, 'STARVED');
});

test('classifyCouple: range endpoints are valid (kills the boundary > / < on the guards)', () => {
  assert.equal(classifyCouple({ ...OK, share: 1 }).ok, true);   // share exactly 1 is valid (and MERGED)
  assert.equal(classifyCouple({ ...OK, share: 1 }).verdict, 'MERGED');
  assert.equal(classifyCouple({ ...OK, share: 0 }).ok, true);   // share exactly 0 is valid (STARVED)
  assert.equal(classifyCouple({ ...OK, flow: 1 }).ok, true);    // flow exactly +1 is valid (EXTRACTIVE)
  assert.equal(classifyCouple({ ...OK, flow: 1 }).verdict, 'EXTRACTIVE');
  assert.equal(classifyCouple({ ...OK, flow: -1 }).ok, true);   // flow exactly -1 is valid (EXTRACTIVE)
});

test('classifyCouple: number-but-not-finite is rejected (kills && -> || on isNum)', () => {
  assert.equal(classifyCouple({ ...OK, share: Infinity }).ok, false);
  assert.equal(classifyCouple({ ...OK, share: NaN }).ok, false);
  assert.equal(classifyCouple({ ...OK, flow: Infinity }).ok, false);
  assert.equal(classifyCouple({ ...OK, flow: NaN }).ok, false);
});

test('classifyCouple: total on garbage, ranges enforced', () => {
  assert.equal(classifyCouple(null).ok, false);
  assert.equal(classifyCouple({ ...OK, share: 1.5 }).ok, false);
  assert.equal(classifyCouple({ ...OK, share: -0.1 }).ok, false);
  assert.equal(classifyCouple({ ...OK, share: 'x' }).ok, false);
  assert.equal(classifyCouple({ ...OK, flow: 2 }).ok, false);
  assert.equal(classifyCouple({ ...OK, flow: -2 }).ok, false);
  assert.equal(classifyCouple({ ...OK, identity: 'yes' }).ok, false);
  assert.equal(classifyCouple({ ...OK, exitA: 1 }).ok, false);
  assert.equal(classifyCouple({ ...OK, regen: null }).ok, false);
  assert.equal(classifyCouple({ share: 0, identity: true, exitA: true, exitB: true, flow: 0, regen: true }).ok, true); // zeros valid
});

// ── the mesh aggregate
test('meshVerdict: all sovereign coheres', () => {
  const r = meshVerdict([OK, OK, OK]);
  assert.equal(r.ok, true);
  assert.equal(r.alive, true);
  assert.equal(r.verdict, 'MESH_COHERES');
  assert.equal(r.counts.SOVEREIGN_COUPLED, 3);
  assert.equal(r.sovereignFraction, 1);
  assert.equal(r.reasons.length, 0);   // no faults -> no reasons (kills merges >= 0)
});

test('meshVerdict: one MERGED collapses the mesh even at high sovereign fraction', () => {
  const merged = { ...OK, identity: false };
  const r = meshVerdict([OK, OK, OK, OK, OK, OK, OK, OK, OK, merged]); // 9/10 sovereign, but one merge
  assert.equal(r.alive, false);
  assert.equal(r.verdict, 'MESH_AT_RISK');
  assert.ok(r.reasons.some((x) => x.includes('merged')));
});

test('meshVerdict: sovereign fraction under the floor is at risk', () => {
  const frozen = { ...OK, regen: false };
  // 1 sovereign of 2 = 0.5, under the floor, no merge
  const r = meshVerdict([OK, frozen]);
  assert.equal(r.alive, false);
  assert.ok(r.reasons.some((x) => x.includes('sovereign fraction')));
});

test('meshVerdict: fraction floor boundary (kills >= vs >)', () => {
  // exactly the floor fraction must COHERE. 618 sovereign of 1000 = 0.618 exactly.
  const many = [];
  for (let i = 0; i < 1000; i += 1) many.push(i < 618 ? OK : { ...OK, regen: false });
  const r = meshVerdict(many);
  assert.equal(r.sovereignFraction, 0.618);
  assert.equal(r.alive, true);   // 0.618 >= floor holds
  assert.equal(r.reasons.length, 0);   // exactly the floor, zero merges -> no reasons (kills < -> <= and > -> >=)
  // one fewer sovereign -> under the floor -> at risk
  const many2 = [];
  for (let i = 0; i < 1000; i += 1) many2.push(i < 617 ? OK : { ...OK, regen: false });
  assert.equal(meshVerdict(many2).alive, false);
});

test('meshVerdict: total on garbage', () => {
  assert.equal(meshVerdict('x').ok, false);
  assert.equal(meshVerdict([]).ok, false);
  assert.equal(meshVerdict([OK, null]).ok, false);
  assert.equal(meshVerdict([OK, { ...OK, share: 5 }]).ok, false);
});
