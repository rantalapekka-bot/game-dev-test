# 2026-12-07: Difficulty, and the lore book as the roguelite's progress

After the first full run, the human said: "I've never lost a duel in this game so far tbh. So the game overall is
likely too easy." Asked how hard the game should be: "close fights, maybe some even impossible, without the help gained
from filling the lore book. As you fill the lore book, things should get easier." A lost duel keeps ending the
campaign.

**What the data said:**
- In all 26 duels across every play log, Hiillos ended Act I with about 70% of his vitality and Acts II and III with
  over 90%.
- The balance tool had said otherwise, for two reasons:
  - **The auto-player is weak.** It matches the human in Act I, but in Act II the human plays as if the foes were
    about 20% weaker, and more than that in Act III.
  - **The tool's "balanced" decks were far below what the human actually builds.** The human uses every crafting
    slot, reads every cairn and holds 9–13 verses.
- So the tool kept reporting 60–90% win rates while the human walked through.

**How it was done:** one agent, briefed with the human's words and the 26 results.
- It built `npm run replay`, which rebuilds each human duel from the logs and measures the gap between the human and
  the auto-player.
- It added "full haul" decks, like the human's, to the balance tool, and a lore book section with fresh, mid and full
  books.
- It tuned a few knobs: attacks ×1.5, +10% a moon, a stronger Louhi, and two Act I outliers trimmed.
- It rebuilt Old Hilja's Tally as six steps and checked that the top one can't be farmed without Act III.

**Where it landed (simulated):**
- With a fresh book, an average full haul wins Act I about 74% of the time, Acts II and III 62–65%, and Louhi 32%
  (66% with the True Origin). Thin hauls lose most duels.
- With a full book, the same decks win 85–100% and Louhi 66–84%.
- So a whole campaign on a fresh book is now rare, as the human asked: some fights impossible until the book fills.

**What wasn't met, and why:** a player as good as this human still ends Acts II and III with about 75% vitality even
on a fresh book. Bringing them to the edge would make average full hauls lose more than two duels in three. The agent
chose to keep fights winnable for average players. That's a call for the human after playing.

**A trap for the next playtest:** the human's own lore book is already nearly full (about 65 points: 15 challengers
beaten, 9 embers and the rest), which is the top step of the new ladder. The human would play the *easiest* version and
see no change. To play the fresh-book game, they need to turn remembrances off in the settings.

**Left over:** the auto-player and the human disagree most about verse-heavy decks, which the agent flagged as an
outlier (Verse Power stacks on top of the Rune Staff). That isn't tuned yet.
