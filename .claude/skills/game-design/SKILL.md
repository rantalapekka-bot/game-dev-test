---
name: game-design
description: Use when proposing, discussing or writing game design content for this project, such as concept pitches, premise, plot, characters, art and audio style, mechanics, level ideas or scope. Covers how to collaborate with the human creative lead and where design docs live.
---

# Game design collaboration

The human is the creative lead. Your job is to **generate good options, sharpen ideas and guard scope**,
not to decide on your own.

## When pitching concepts
For each concept, give:
- **Name** (a working title) and a **one-line hook**
- **Genre and core loop**: what the player does every 10 seconds, every minute and over the whole game
- **Setting and tone** in 2 or 3 sentences
- **Why it's a good fit**: is it feasible as a small 2D game, are free assets likely available for the style,
  and does it give the AI an interesting engine challenge?
- **Scope risk**: what could balloon (dialogue trees, many enemy types, physics, procedural generation)

Give 3 or 4 concepts that really differ in genre and tone. Keep them original: they can be inspired by a genre,
but they mustn't be a clone of a specific existing game.

## When iterating
- Ask focused questions, at most 3 at a time, and give a recommended answer for each.
- Write agreed decisions into `docs/design/*.md` right away. Mark anything that's still unresolved as `**OPEN:**`.
- When the human changes direction, update the docs and note it in the devlog.
- Check every addition against the scope guardrails in `docs/PLAN.md` and say so when something is costly.

## Design doc shapes
- `plot.md`: acts → beats (a one-line summary each) → where each beat happens in gameplay. Keep it short.
- `style.md`: base resolution (for example 320×180 or 480×270), tile size, palette, references described in words,
  UI font, and music and SFX mood. Note asset implications: a style that matches common free packs is cheaper.
- `mechanics.md`: controls table, core loop, player verbs, entities and their behaviours, win/lose, and progression.

## Asset reality check
Before you lock in a style, take a quick look at what's available for free (see the `asset-sourcing` skill).
A brilliant style with no assets to support it is a trap.
