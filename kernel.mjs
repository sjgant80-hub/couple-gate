// couple-gate — the gate on a CONNECTION. Given how two systems A and B are wired
// together, classify the coupling as SOVEREIGN (alive) or one of four dead shapes:
// MERGED / EXTRACTIVE / STARVED / FROZEN. The offset from dream-gate: dream-gate held a
// memory to a single threshold; a connection is held to a BAND — a floor and a ceiling.
//
// The healthy band is narrow. Too loose and the two are barely connected (starved). Too
// tight and they dissolve into one (merged, no independence left). Between the floor and
// the ceiling is the only zone where both stay themselves AND are genuinely coupled: held,
// not fused; connected, not drained; regenerating, not frozen. It is the middle path past
// the two failures of connection — total merge and total isolation — as a deterministic check.
//
// Pure and total: never throws on garbage; returns { ok: false, why }. Guards one-per-line.

const FLOOR = 0.618;    // below this the coupling is too loose to be real — starved
const CEIL = 0.687;     // above this the two dissolve into one — merged
const FLOW_TOL = 0.382; // value balance wider than this one way is a drain — extractive

const isObj = (v) => typeof v === 'object' && v !== null && !Array.isArray(v);
const isNum = (v) => typeof v === 'number' && Number.isFinite(v);
const isBool = (v) => typeof v === 'boolean';

/**
 * classifyCouple({ share, identity, exitA, exitB, flow, regen }) — the verdict on one connection.
 *   share    0..1  how much state / sync A and B hold in common (the coupling strength).
 *   identity bool  are A and B still distinguishable after coupling?
 *   exitA    bool  can A unilaterally decouple?
 *   exitB    bool  can B unilaterally decouple?
 *   flow    -1..1  value / influence balance: -1 all A to B, +1 all B to A, 0 mutual.
 *   regen    bool  does the coupled structure keep adapting / regenerating (vs static)?
 *
 * Precedence when faults co-occur (most-severe first — a merge cannot also be merely
 * extracted from, because it is no longer two things):
 *   MERGED      sovereignty destroyed: identity gone, or strength over the ceiling, or
 *               neither side can leave (captured by fusion).
 *   EXTRACTIVE  value runs one way past the tolerance, or only one side can leave
 *               (asymmetric capture — the trapped side is drained by the free one).
 *   STARVED     strength below the floor: too loose to be a real coupling.
 *   FROZEN      coupled and sovereign, but static — nothing regenerates.
 *   SOVEREIGN_COUPLED  none of the above: strength in the band, identity kept, both can
 *               leave, flow mutual, regenerating.
 */
export function classifyCouple(m) {
  if (!isObj(m)) return { ok: false, why: 'reads { share, identity, exitA, exitB, flow, regen }' };
  if (!isNum(m.share)) return { ok: false, why: 'share must be a number' };
  if (m.share < 0 || m.share > 1) return { ok: false, why: 'share must be within zero to one' };
  if (!isNum(m.flow)) return { ok: false, why: 'flow must be a number' };
  if (m.flow < -1 || m.flow > 1) return { ok: false, why: 'flow must be within minus one to one' };
  if (!isBool(m.identity)) return { ok: false, why: 'identity must be a boolean' };
  if (!isBool(m.exitA)) return { ok: false, why: 'exitA must be a boolean' };
  if (!isBool(m.exitB)) return { ok: false, why: 'exitB must be a boolean' };
  if (!isBool(m.regen)) return { ok: false, why: 'regen must be a boolean' };

  const overCeil = m.share > CEIL;
  const neitherExits = !m.exitA && !m.exitB;
  const oneExits = m.exitA !== m.exitB;
  const drains = Math.abs(m.flow) > FLOW_TOL;
  const belowFloor = m.share < FLOOR;

  let verdict, reason;
  if (!m.identity || overCeil || neitherExits) {
    verdict = 'MERGED';
    if (!m.identity) reason = 'the two are no longer distinguishable — identity dissolved';
    else if (overCeil) reason = 'coupling strength is over the ceiling — the two fused into one';
    else reason = 'neither side can leave — captured, held as one';
  } else if (drains || oneExits) {
    verdict = 'EXTRACTIVE';
    if (drains) reason = 'value runs one way past the tolerance — one side drains the other';
    else reason = 'only one side can leave — the trapped side is captured by the free one';
  } else if (belowFloor) {
    verdict = 'STARVED';
    reason = 'coupling strength is under the floor — too loose to be a real connection';
  } else if (!m.regen) {
    verdict = 'FROZEN';
    reason = 'coupled and sovereign, but nothing regenerates — a static, dead-held connection';
  } else {
    verdict = 'SOVEREIGN_COUPLED';
    reason = 'strength in the band, identity kept, both can leave, flow mutual, regenerating';
  }

  return {
    ok: true,
    verdict,
    alive: verdict === 'SOVEREIGN_COUPLED',
    reason,
    share: m.share, flow: m.flow,
    floor: FLOOR, ceiling: CEIL, flowTol: FLOW_TOL,
  };
}

/**
 * meshVerdict(couples) — the aggregate over many pairwise connections. A mesh is ALIVE
 * when a sovereign fraction of at least the floor holds AND not one coupling has MERGED
 * (a single merge is the seed of the shatter — one fusion collapses the whole). Reports
 * the counts by class and the fraction, so the weakest connections are named, not hidden.
 */
export function meshVerdict(couples) {
  if (!Array.isArray(couples)) return { ok: false, why: 'couples must be an array of connections' };
  if (couples.length === 0) return { ok: false, why: 'a mesh with no connections proves nothing' };
  const counts = { SOVEREIGN_COUPLED: 0, MERGED: 0, EXTRACTIVE: 0, STARVED: 0, FROZEN: 0 };
  for (const c of couples) {
    const r = classifyCouple(c);
    if (!r.ok) return { ok: false, why: 'a connection is malformed: ' + r.why };
    counts[r.verdict] += 1;
  }
  const total = couples.length;
  const sovereignFraction = counts.SOVEREIGN_COUPLED / total;
  const merges = counts.MERGED;
  const alive = sovereignFraction >= FLOOR && merges === 0;
  const reasons = [];
  if (sovereignFraction < FLOOR) reasons.push('the sovereign fraction is under the floor');
  if (merges > 0) reasons.push('at least one connection has merged — the seed of the shatter');
  return {
    ok: true,
    alive,
    verdict: alive ? 'MESH_COHERES' : 'MESH_AT_RISK',
    counts,
    total,
    sovereignFraction,
    floor: FLOOR,
    reasons,
  };
}
