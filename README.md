# game-dev-test

An experiment in **how well AI handles basic game development today**.

A human and an AI coding agent (Claude Code) build a small, complete 2D game together. The human leads
the creative direction: premise, plot and style. The AI proposes and builds the technology: the tech stack, a small
custom engine and the game code. Both of them find and integrate free-to-use assets. We document how
it goes along the way, including what worked, what didn't and where the AI needed help.

> Status: **prototype v0.8, Acts I and II.** Six moons: explore a random map in real time, build up the village of
> Väinölä, craft cards in the workshop, and duel each moon's challenger. A lost duel ends the run; what you learned stays
> in the lore book. Act III, the last, comes later. 640×360, with art and sound from the Ninja Adventure pack (CC0),
> music by TAD and Elyvilon (CC-BY 4.0), sounds by Kenney and qubodup (CC0), plus our own generated pieces. See [docs/PLAN.md](docs/PLAN.md) and [the screenshots by version](docs/screenshots/).

**The game:** *Songs of Origin*. Louhi has stolen the sun and moon. As a nameless apprentice you explore a dark,
randomly generated land in the world of the Kalevala, gathering materials and lost words. When each moon ends, your
champion Hiillos duels Pohjola's challenger with cards made from what you found. See [docs/design/](docs/design/).

## How the project works

| Who | Owns |
|-----|------|
| Human (creative lead) | Premise, plot, tone, art direction, final say on design |
| AI (technical lead) | Tech stack proposal, engine, gameplay code, tooling, tests |
| Together | Iterating on the game's premise, choosing assets, playtesting |

The phases are in [docs/PLAN.md](docs/PLAN.md):

0. Setup: repo, plan, conventions
1. Premise: the AI proposes concepts and we iterate together
2. Tech and engine: choose the stack, then build a minimal engine
3. Assets: source free assets and track their licenses
4. Vertical slice: one playable level, start to finish
5. Content and polish: the full (small) game
6. Retrospective: what AI did well and badly

## Repository layout

```
docs/
  PLAN.md            project plan and phase checklist
  TECH.md            tech stack and architecture
  design/            premise, plot, style and mechanics (written together)
  devlog/            dated notes on the experiment, kept honestly
.claude/skills/      project-specific skills for the AI agent
CLAUDE.md            instructions and conventions for the AI agent
ASSETS.md            every third-party asset, with its source and license
src/engine/          the custom engine (TypeScript, Canvas 2D)
src/game/            the game: scenes, rules, data
tests/               unit tests (Vitest)
tools/               headless playtest, balance simulator
```

## Playing the game (first time)

The game runs in your web browser, but you start it from your own computer. That takes about five minutes the
first time. You don't need to know how to program.

1. **Install Node.js.** Download the "LTS" installer from [nodejs.org](https://nodejs.org/) (version 22 or newer) and
   run it with the default choices. Node.js is what builds and serves the game.
2. **Get the game.** On [the GitHub page](https://github.com/rantalapekka-bot/game-dev-test), click the green **Code**
   button, then **Download ZIP**, and unzip it somewhere you'll find it again. (If you use git:
   `git clone https://github.com/rantalapekka-bot/game-dev-test.git`.)
3. **Open a terminal in the game's folder.**
   - **Windows:** open the unzipped folder (the one with `package.json` in it) in File Explorer, click the address bar,
     type `cmd` and press Enter.
   - **macOS:** open Terminal, type `cd ` (with a space), drag the game's folder into the window, and press Enter.
4. **Install what the game needs** (once). This downloads about 130 MB of tools and takes a minute or two:

   ```bash
   npm install
   ```

5. **Start the game:**

   ```bash
   npm run dev
   ```

   Then open **http://localhost:5173** in Chrome, Edge or Firefox.

To stop it, press **Ctrl+C** in the terminal. Next time, only steps 3 and 5 are needed. To get a newer version later,
download the ZIP again (or `git pull`) and run `npm install` once before `npm run dev`.

Your campaign saves itself in the browser as each moon begins: **Continue** on the title screen picks it up. Each
time you play, a log of the session is also written to the game's `playtests/` folder. If you're testing the game for
us, please send us the newest file in that folder along with your thoughts.

**If something goes wrong:**
- *"npm is not recognized"* or *"command not found"*: close the terminal and open a new one after installing Node.js.
  If that doesn't help, restart the computer.
- *Windows PowerShell says running scripts is disabled*: use the `cmd` window from step 3 instead of PowerShell.
- *The page won't load*: check the terminal. If port 5173 was taken, it prints a different address to open.
- *No sound*: click once inside the game. Browsers keep pages quiet until you do.

### Controls

- **The map:** walk with **WASD** or the **arrow keys**, or **click** where to go. **E** or **Space** does what can be
  done where you stand, **F** waves your torch at wolves and wisps, **R** sleeps (ends the day), **P** shows the plans,
  and **Esc** pauses.
- **The village:** walk the same way, or click a building or a person. **E** goes in or talks. **Enter** goes on to
  the workshop.
- **A duel:** **click** cards to play them. **E** ends the round.
- **Anywhere:** **M** mutes the sound, and **F3** shows the debug overlay.

## For developers

You need Node.js 22 or newer. For the headless playtest, also run `npx playwright install chromium` once.

| Command | Purpose |
|---------|---------|
| `npm run check` | Typecheck, lint and unit tests |
| `npm run playtest` | Drives the game in headless Chromium and saves screenshots to `screenshots/tmp/` |
| `npm run balance` | Simulates thousands of duels and prints win rates |
| `npm run playlog` | Summarises your last play session (logged to `playtests/` while `npm run dev` runs) |
| `npm run build` | Static production build in `dist/` |

## Credits

Also in the game, under **Credits** on the title screen ([src/game/data/credits.ts](src/game/data/credits.ts)).

- **Made by** Pekka Rantala (the idea, story, art direction and playtesting) and Claude by Anthropic, working in
  Claude Code (the engine, code, tools and first drafts of the texts).
- **The story** is drawn from the *Kalevala*, the Finnish national epic that Elias Lönnrot compiled from folk poetry
  (1835, 1849).
- **Art, music and sound effects:** [Ninja Adventure Asset Pack](https://pixel-boy.itch.io/ninja-adventure-asset-pack)
  by Pixel-boy and AAA (CC0).
- **Music:** ["Iced Village"](https://opengameart.org/content/iced-village) by TAD (CC-BY 4.0), and
  ["And the Candles Burned Low Deep into the Night"](https://opengameart.org/content/frosty-winter-holiday-comfy-storybook-theme-music-full-moon-over-yuletide-eve)
  by Elyvilon, from *Full Moon Over Yuletide Eve* (CC-BY 4.0). Both re-encoded to Ogg Vorbis, otherwise unchanged.
  License: [CC-BY 4.0](https://creativecommons.org/licenses/by/4.0/).
- **Sound effects:** [Casino Audio](https://kenney.nl/assets/casino-audio) and [RPG Audio](https://kenney.nl/assets/rpg-audio)
  by Kenney (CC0), and ["4 dry snow steps"](https://opengameart.org/content/4-dry-snow-steps) by Iwan "qubodup"
  Gabovitch (CC0), made louder.
- **Made for this game:** Hiisi's elk (from the pack's horse), Old Hilja's hut (from the pack's house), the Swan of
  Tuonela, the Pike's Mother, the singing stone and the map pieces are drawn in code. The kantele music, wind, chimes and the wolf's howl
  are synthesised in the browser. The pixel font was made by hand.
- **Built with** TypeScript, Vite, Vitest and Playwright.

## Assets and licenses

All third-party assets are listed in [ASSETS.md](ASSETS.md) with their source URL, author and license.
Only assets whose license allows use in this repository are included.
