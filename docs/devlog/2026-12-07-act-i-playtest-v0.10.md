# 2026-12-07: The Act I playtest of v0.10, and its fixes

The human played Act I of v0.10 (build a3da0a1) and gave a verdict on the new combat: "I like the combat approach.
It's simple enough." They listed eight problems and asked to "fix the things mentioned and push". Two more requests came
in while the fixes were being built:
- the sauna shouldn't fully heal Hiillos between moons;
- "exploring far is now a bit difficult": a wood offered at a campfire could give 20% less cold for the day.

**How it was done:** two agents in parallel, each owning its files:
- **board:** the prologue, searched sites, the camp box, the shield, sounds, saunas and the brand;
- **village and duel:** Beast, talking to villagers, wounds.

The lead passed on the brand request mid-run, fixed the playtest step that R now breaks, checked the screenshots, tuned
the wound numbers and wrote the docs.

**What the agents found that the human didn't report:**
- **The play log was flooded.** The log showed 2,397 "warming up" events in one session, which looked like slow
  warming by the campfire. The board agent showed it was the shield's per-frame events resetting a flag: the fire warms
  at full speed. That bug was in the lead's own combat wiring, and the log, not the game, was what broke.
- **The disliked sound** was most likely the menu "accept" chime, 2 seconds with a ringing tail, which played at the
  start of every action. It was picked by name and length; no one has listened to its replacements yet.

**The lead's own correction:** the village agent's first numbers for wounds (a night without a sauna heals 50%, with a
floor of 1/3) would have made moon 2 much harder. A quick simulator run showed the balanced deck dropping from 54–63%
to 24–41% against some challengers at two thirds of its vitality. The lead softened it to 70/80/90/100% healing with a
floor of half before anyone played it. Those numbers are drafts for the next playtest.

**Choices the human hasn't seen yet:**
- **The brand's key:** it's an action at the fire (E or its button), with a marker by the warmth bar.
- **The camp box pauses the world,** like the story boxes do.
- **The wolf element's id** was renamed to `beast` in the code, not just in the text.
- **A sauna built in the village** heals from the next night on, not at once.
