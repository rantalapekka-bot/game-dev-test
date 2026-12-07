# 2026-12-07: Act III and the finale (v0.9), built with four agents

The human asked for Act III so they could play a full run next, and allowed splitting the work between agents ("To speed
up delivery you can split work to multiple agents"). v0.9 is the first build where a campaign has an end: nine moons,
the Last Night, Louhi, and the endings of steel and of song.

**How it was split:**
- The lead (the main session) committed a shared skeleton first: names for words, lands, quest steps and every story
  text, as stubs. Then four agents worked in parallel, each owning its files:
  - **lands and threats:** mapgen, explore, journey, BoardScene;
  - **duel:** cards, duel and DuelScene, with Louhi;
  - **art:** eight challenger sprites and Ilmarinen's face;
  - **texts:** saga, story and talk.
- A shared file only got additions in the agent's own commented block. The agents didn't commit or run the browser
  playtest. The lead wired the pieces together (the act flow, the Last Night, Old Hilja's Tally, the lore book) and
  ran the checks.
- A fifth agent researched threat counters (the human: wolves and wisps "both use the F key"). Its proposal went to the
  human as four questions, and the answers went to the lands agent to build (docs/design/threats.md).

**What worked:**
- **No file conflicts.** The skeleton and file ownership meant the four agents never edited the same lines. The texts
  agent filled every stub without renaming one.
- **The agents' reports named the wiring the lead had to do,** and that list was accurate. The lead did all of it:
  `actWins`, `legendsFound`, the Q key, the `sung` flag.
- **Messages mid-run worked:** the lead asked the duel agent for three DuelScene changes while it worked, and they arrived.

**What went wrong:**
- **The rate limit stopped everything mid-build.** The human's 5-hour limit hit while three agents were mid-edit.
  The tree didn't typecheck overnight, so nothing could be committed. The lead's memory note let the next session
  resume each agent where it stopped. No work was lost, but the build waited a night.
- **A v0.8 bug no one saw:** the plans panel had already overflowed in v0.8, with the recipes running off the bottom and
  the verses hidden. The screenshot existed (23e) and was looked at, but not closely enough. It surfaced now, when Act
  III added more recipes. Fixed with tabs.
- **The lore book stopped fitting** (31 chapters in a 328-pixel panel), and the playtest's pixel clicks on its chapter
  rows would have broken silently. It now uses tabs, and the playtest drives it through scene methods.
- **A race in the playtest helper:** it pressed Enter and looked at the game before the game had read the key. The
  extra press skipped the ending of steel, and the run went back to the title. The screenshot showed the title where
  the ending should be. Only looking at the screenshots caught it, since the timing made the check pass or fail by luck.
- **Layout:**
  - with five resources, the labels ran into each other;
  - the act's closing note sat under the button on the long confession.
  All were found in the screenshots and fixed.

**Not done:**
- Tuonela's mist, the aarnivalkea and the wolf pack (from the threats proposal, left for later).
- A balance pass over a whole run. The duel agent's simulator puts Louhi at 38–55% for a "balanced" deck and 85–96%
  for a strong one; the acts at 56–93%.

**Questions for the human** (collected from the agents, in the hand-over message): Hiillos's real name, the price
offered on the ice, the shards, ember bonuses, the fell sides' cold, finds for the fells, the True Origin's cost, and
how strong the legendary upgrades are.
