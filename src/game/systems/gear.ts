import { GEAR, gearById, type GearDef, type GearId, type GearSlot } from '../data/gear';

/** Gear found in a campaign (data/gear.ts), with its level: 1 when found, upgraded at the smithy. */
export type OwnedGear = Partial<Record<GearId, number>>;
/** What Hiillos wears: one piece of each kind, or none. */
export type WornGear = Record<GearSlot, GearId | null>;

/** Gear not found yet. */
export const unfoundGear = (gear: OwnedGear): GearDef[] => GEAR.filter((g) => !gear[g.id]);

/**
 * Take a found piece of gear: level 1, and worn at once if nothing of its kind is. Returns false if it was already
 * found. Used by the journey (finds on the map); the rest of the gear rules are in campaign.ts.
 */
export function takeGear(gear: OwnedGear, worn: WornGear, id: GearId): boolean {
  if (gear[id]) return false;
  gear[id] = 1;
  const slot = gearById(id).slot;
  if (!worn[slot]) worn[slot] = id;
  return true;
}
