# 2026-12-06: First human playtest of the engine build

**The human's feedback, verbatim in substance:**
1. **The graphics aren't good enough.** Consider doubling the pixel resolution, and look at real assets now.
2. **There's no music and the sound effects are weak.** Create or source background music and better SFX.
3. **Exploring was confusing.**
   - It wasn't clear what uses turns or how many.
   - It wasn't clear how many turns it takes to reach a tile.
   - It wasn't clear which resources are where, or where to go at all.
   - It was far too easy to spend days doing nothing. Gathering the same tile three times cost three days, which left
     extremely little exploration.
4. **The fight scene was very boring.** It needs some interaction.

**AI notes (an honest read of why this happened):**
- Points 3 and 4 are **design failures, not engine failures.** The prototype took the draft rules (one move and one action per day)
  literally and never checked the *experience*: the costs were invisible, there were no goals on the map, and the actions were too small to feel worth a day.
  The automated playtest only checked for errors and layout, and it can't tell whether something is clear or fun.
- Point 1 was expected (placeholder art drawn in code), but it hurt the experience more than the AI anticipated.
- The AI's contest design deliberately started with "v1: no input". The human's reaction settles that: **interaction is needed now, not later.**

**Next:** the proposals and decisions are in `docs/PLAN.md` under "Phase 2b: playtest fixes".

**Stability:** the human hit **no bugs**. They called the engine test successful as a first engine test. The work left is
in mechanics, presentation and audio, not in the engine's foundations.

## The human's decisions and the art comparison
- **Decisions:** move to 640×360 and compare art packs side by side. Use both generated and sourced music, with every source
  verified DRM-free and free to use. Days use a stamina pool. The contest becomes a round-based card duel whose cards come from
  what is crafted and gathered. A rhythm-game contest is parked as a possible future prototype.
- **Licenses checked on the source pages** before downloading: Ninja Adventure (pixel-boy and AAA) is CC0, and so is the
  Wintery Pixel Art Pack (Raptorspank). The Ninja Adventure zip also includes its own CC0 LICENSE.txt.
- **Human intervention:** the AI couldn't script itch.io's download flow (the file endpoint kept answering "invalid key").
  After 4 attempts it stopped and asked the human to download the 90 MB zip in a browser. The smaller pack came straight from OpenGameArt.
- The AI built the comparison offline with Python and Pillow (cropping tiles, recolouring the Game Boy pack into our palette,
  and imitating the game's stepped night lighting), so nothing entered the repo before the human chose.
  The first render had two bugs (an unmapped transparency key colour, and overlapping ice blobs) that the AI spotted in the image and fixed.
