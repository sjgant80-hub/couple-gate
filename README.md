# couple-gate

**▶ Live: https://sjgant80-hub.github.io/couple-gate/**

The gate on a **connection**. Given how two systems A and B are wired together, what kind of
coupling is it? A healthy coupling is a **narrow band** — too loose and the two are barely
connected; too tight and they dissolve into one. This gate classifies a connection as
**sovereign-coupled** (alive: both stay themselves *and* are genuinely joined) or one of four
dead shapes:

- **MERGED** — the two are no longer distinguishable, or fused past the ceiling, or neither can leave (captured).
- **EXTRACTIVE** — value runs one way past the tolerance, or only one side can leave (asymmetric capture).
- **STARVED** — coupling strength under the floor: too loose to be a real connection.
- **FROZEN** — coupled and sovereign, but static — nothing regenerates.

It is the middle path past the two failures of connection — total merge and total isolation —
made into a deterministic check.

## The inputs

| input | type | meaning |
|---|---|---|
| `share` | 0..1 | coupling strength — how much state / sync A and B hold in common |
| `identity` | bool | are A and B still distinguishable after coupling? |
| `exitA`, `exitB` | bool | can each side unilaterally decouple? |
| `flow` | −1..1 | value / influence balance: −1 all one way, 0 mutual, +1 the other way |
| `regen` | bool | does the coupled structure keep adapting, or is it static? |

`classifyCouple(m)` returns `{ ok, verdict, alive, reason, … }`. **Precedence** when faults
co-occur (a merge cannot merely be extracted from — it is no longer two things):
`MERGED > EXTRACTIVE > STARVED > FROZEN`.

`meshVerdict(couples)` aggregates many pairwise connections: a mesh **coheres** only when a
sovereign fraction of them holds **and not one has merged** — a single fusion is the seed of the
shatter, so it collapses the whole.

Pure and total: the kernel never throws on garbage; it returns `{ ok: false, why }`.

## Proof of play

- **Mutation-gated CLEAN 28/28** — `node tools/witness.mjs mutate kernel.mjs --timeout 30000 --cap 300 --test node --test kernel.test.mjs`
- **The live page IS the gated kernel** — `make-page.mjs` injects `kernel.mjs` verbatim between markers in `index.html`; CI regenerates and `git diff --exit-code`s, so the page can never drift from the code the gate proved.
- Run the tests: `node --test kernel.test.mjs`

## Where it's useful

Any connection where you want both sides to stay themselves: federation and data-sharing
agreements, API integrations, service coupling, team and org structure. It answers, deterministically,
whether a proposed link keeps both parties sovereign — or quietly merges, drains, starves, or freezes them.

Pairs with [dream-gate](https://github.com/sjgant80-hub/dream-gate) (the gate on how a memory grows)
and [didy-wire](https://github.com/sjgant80-hub/didy-wire) (the sovereign exchange between agents).

MIT.
