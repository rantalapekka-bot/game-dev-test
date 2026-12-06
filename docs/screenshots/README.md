# Screenshots by version

A visual record of how the game changes over time. Each version gets a folder named `vX.Y-short-name/` with its
screenshots and a README listing the commit, the date and what each image shows. Older folders are never
updated: they are the record.

The screenshots come from the automated playtest (`npm run playtest`, which writes to `screenshots/tmp/`). They're
captured with a fixed seed (`playtest`) so versions are as comparable as the game allows. Take a new set before each
big visual or mechanical change, and whenever a build goes to the human for a playtest.

| Version | Commit | Date | Summary |
|---------|--------|------|---------|
| [v0.1 engine test](v0.1-engine-test/) | bdd66fc | 2026-12-06 | First playable build: 320×180, placeholder art drawn in code, autobattle contest |
| [v0.2 Phase 2b](v0.2-phase-2b/) | 90fe4bd | 2026-12-06 | 640×360 with Ninja Adventure art, stamina-pool day, workshop and card duel, music |
| [v0.3 Phase 2c](v0.3-phase-2c/) | baeceb9 | 2026-12-06 | Darker night, burned-out Torch; the last turn-based board before real-time exploring |
| [v0.4 real-time](v0.4-real-time/) | ebdce9d | 2026-12-06 | Real-time exploring with warmth, wolves and wisps; the bonfire prologue |
| [v0.5 Phase 2e](v0.5-phase-2e/) | 8c1009d | 2026-12-06 | Story boxes, unload by resting, torch vs wolves, harsher cold |
| [v0.6 Phase 2f](v0.6-phase-2f/) | 97ec41d | 2026-12-06 | Scarce resource nodes, the village scene (buildings, feast, talents), moon 2 |
| [v0.7 Act I](v0.7-act-1/) | 5ec5c56 | 2026-12-06 | All of Act I: three moons and Väinämöinen, finds and ember verses, plans, gear slots, autosave, tuned cold |
| [v0.8 Acts I and II](v0.8-acts-i-ii/) | (see its README) | 2026-12-06 | Act II, the walkable village with villagers to talk to, gear, challengers who speak, a lost duel ends the run, credits |
