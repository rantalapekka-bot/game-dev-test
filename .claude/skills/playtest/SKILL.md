---
name: playtest
description: Use after implementing or changing gameplay, engine, rendering or asset code, to actually run the game and verify the change works, including smoke tests, screenshots, console error checks and preparing things for the human to playtest.
---

# Playtest and verification

Passing tests aren't the same as a working game. Verify changes in the **running game**.

## Automated checks (the AI does these)
1. Run the unit tests and the type check or lint (see the commands in `CLAUDE.md` → Tech stack).
2. Start the dev server or game.
3. If it's browser-based, use a headless browser (for example a Playwright script in `tools/`) to:
   - load the game and wait for the loading screen to finish
   - fail on **any console error** or failed network request (missing assets)
   - send key inputs for a few seconds (move, jump, act)
   - save screenshots to `screenshots/tmp/` and look at them
4. Check the frame time in the debug overlay. Aim for a steady 60 FPS.

## Human playtest requests
When something needs a human's judgement (feel, difficulty, fun, visuals), hand over a build for a playtest.
- Tell them what changed and how to run it (one command), but **not what you hope they'll notice**. Naming a mechanic
  or a worry beforehand steers what they look at and what they say.
- Don't explain rules they will meet in the game. If they need an explanation, that's a finding about the game.

## After a human playtest: the interview
The human is one tester who reports in chat, so every question costs their time. Use a short, **semi-structured** interview:
a planned set of questions, with follow-ups on what they actually say. Sources and reasoning are in
`docs/design/polish-ideas.md` and the devlog of 2026-12-06 (fourth playtest).

1. **Read first, ask second.**
   - Their free report comes first. Don't interrupt it with your own questions.
   - Then read the play log (`npm run playlog`) before asking anything.
   - Note 2–3 moments where the log shows something surprising, such as a long hesitation, a strange route, an action
     repeated or undone, an early collapse, or a card never played.
2. **Cue their memory with the log (cued recall).** Quote the moment, not your theory of it:
   - "On day 4 a wolf chased you near (21,23) and you walked to the sauna. What were you thinking at that point?"
   - Not: "Did the wolf feel too weak?"
   - Cued recall gives more, and more reliable, answers than asking what they remember in general.
3. **Ask for specific incidents, one good and one bad (critical incidents):**
   - "Which moment of this session do you remember best, and why?"
   - "Which moment was the most annoying or confusing?"
   - Follow each with what they were trying to do, what led up to it, and what happened next.
4. **Ask about decisions and expectations, not features:**
   - "What were you weighing when you chose to …?"
   - "What did you expect would happen when …?"
   - "What would you do differently next time?"
   The gap between expectation and outcome is where the design or the teaching is off.
5. **Wording rules:**
   - Open questions, not yes/no.
   - Neutral scales: "how easy or hard", never "how hard".
   - Don't introduce a term or mechanic they haven't used themselves.
   - Ask about one thing per question.
   - Keep "how did X feel?" separate from "do you want Y?". Design decisions go in their own question round,
     **after** the interview.
6. **Keep it short:** at most about 6 interview questions per playtest, including the ratings.
7. **Take the same ratings every build** (AskUserQuestion, a 4-point scale with no middle option).
   - Use the exact same wording every time, so builds can be compared in `docs/playtest-ratings.md`:
     - **Exploring:** "How much did you enjoy exploring the land this time?"
     - **Village:** "How much did you enjoy building up Väinölä and Hiillos this time?"
     - **Duel:** "How much did you enjoy the duels this time?"
     - **Overall:** "At the end, how much did you want to keep playing?"
   - The options are always "Not at all", "A little", "Quite a lot" and "Very much".
   - Add an item only when a new part of the game arrives, then keep it.
8. **Analyse honestly.**
   - Players are good at finding problems and less reliable at prescribing fixes: treat their proposed fix as one option.
     The human is also the creative lead, so their design calls stand, but still check the problem behind them.
   - Separate what the log shows from what they said.
   - Write both into the devlog, with the interview questions asked, so the method can be judged later.

## Reporting## Reporting
State plainly what you verified and how. If something couldn't be verified, such as audio in a headless
browser, say so rather than implying it works.
