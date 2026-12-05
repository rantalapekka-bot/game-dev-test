---
name: devlog
description: Use at the end of a phase or work session, or after a notable event in the experiment (a major bug, a redesign, an AI mistake, a human correction, a surprising success), to write an honest entry in docs/devlog/ recording how well the AI handled the game development task.
---

# Devlog: recording the experiment

The point of this project is to learn how well AI handles game development. The devlog is the evidence,
so it has to be **honest and specific**.

## When to write
- At the end of each phase in `docs/PLAN.md`
- When the human had to correct or redirect the AI on something non-trivial
- When the AI got stuck, looped, broke something or needed several attempts
- When something worked surprisingly well on the first try

## File
`docs/devlog/YYYY-MM-DD-short-topic.md`. One file per session or topic. Append to today's file if one exists.

## Template
```markdown
# YYYY-MM-DD: Topic (Phase N)

**What happened:** 2 to 4 sentences.

**AI notes:**
- What went well (be specific: "collision worked first try with tests")
- What went badly ("camera jitter took 3 attempts; first two fixes were wrong because…")

**Human interventions:** what the human had to decide, fix or redirect, and why.

**Next:** what comes next.
```

## Rules
- Don't inflate successes or hide failures. Neutral, factual wording.
- Quantify where you can: attempts, time, lines changed, bugs found.
- Keep entries short. Bullet points beat prose.
