import { SaveSlot, type KeyValueStorage } from '../engine/save';
import { CHALLENGERS } from './data/cards';
import { TALENTS } from './data/progress';
import { drawChallengers, newCampaign, type Campaign } from './systems/campaign';

/**
 * The autosave: the campaign as it stood when the current moon began. Continuing replays that moon from its start
 * (the map and events come from the seed, so it's the same moon).
 */
const KEY = 'songs-of-origin:campaign';
const VERSION = 1;

function slot(storage?: KeyValueStorage | null): SaveSlot<Campaign> {
  return storage === undefined ? new SaveSlot<Campaign>(KEY, VERSION) : new SaveSlot<Campaign>(KEY, VERSION, storage);
}

export function saveCampaign(c: Campaign, storage?: KeyValueStorage | null): boolean {
  return slot(storage).save(c);
}

/** The saved campaign, or null. Fields added after it was saved get their starting values. */
export function loadCampaign(storage?: KeyValueStorage | null): Campaign | null {
  const data = slot(storage).load();
  if (!data || typeof data.seed !== 'string' || typeof data.moon !== 'number') return null;
  const fresh = newCampaign(data.seed);
  const c = {
    ...fresh,
    ...data,
    home: { ...fresh.home, ...data.home },
    hiillos: { ...fresh.hiillos, ...data.hiillos },
    buildings: { ...fresh.buildings, ...data.buildings },
    worn: { ...fresh.worn, ...data.worn },
  };
  // Talents this build doesn't know (or twice) are dropped. Never more than that: a save from before the longer XP curve
  // (v0.10) may know more talents than its level now gives, and keeps them all (campaign.ts talentPoints).
  const talents = Array.isArray(c.hiillos.talents) ? c.hiillos.talents : [];
  c.hiillos = { xp: Number.isFinite(c.hiillos.xp) ? c.hiillos.xp : 0, talents: talents.filter((t, i) => TALENTS.some((x) => x.id === t) && talents.indexOf(t) === i) };
  // Old Hilja's "An old lesson" (systems/remember.ts): a talent point beyond the levels', kept with the campaign.
  const gift = (data.hiillos as { gift?: unknown } | undefined)?.gift;
  if (typeof gift === 'number' && Number.isFinite(gift) && gift > 0) c.hiillos.gift = Math.floor(gift);
  // Saved before wounds carried over (the Act I playtest of v0.9): he starts whole.
  if (typeof c.wounds !== 'number' || !Number.isFinite(c.wounds) || c.wounds < 0) c.wounds = 0;
  // Saved before Act II existed (v0.7: only Act I's three), or naming a challenger this build doesn't know.
  const known = (id: string) => CHALLENGERS.some((x) => x.id === id);
  if (!Array.isArray(c.challengers) || !c.challengers.every(known)) c.challengers = fresh.challengers;
  // Saved before Act II or Act III existed: keep the acts drawn, draw the rest.
  if (c.challengers.length < fresh.challengers.length) {
    const acts = Math.floor(c.challengers.length / 3);
    c.challengers = [...c.challengers.slice(0, acts * 3), ...[1, 2, 3].slice(acts).flatMap((act) => drawChallengers(c.seed, act))];
  }
  return c;
}

export function clearSave(storage?: KeyValueStorage | null): void {
  slot(storage).clear();
}
