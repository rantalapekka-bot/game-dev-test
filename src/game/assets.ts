import type { AssetManifest } from '../engine/assets';

/**
 * Every file the game loads. `ninja-adventure/` holds untouched originals from the Ninja Adventure pack (CC0,
 * Pixel-boy and AAA), copied by tools/art/import-ninja.py. `generated/` holds art made in this repo by
 * tools/art/generate.py. See ASSETS.md.
 */
const N = 'assets/ninja-adventure/';
const G = 'assets/generated/';

export const IMAGES = {
  floor: `${N}Backgrounds/Tilesets/TilesetFloor.png`,
  nature: `${N}Backgrounds/Tilesets/TilesetNature.png`,
  house: `${N}Backgrounds/Tilesets/TilesetHouse.png`,
  camp: `${N}Backgrounds/Tilesets/tileset_camp.png`,
  elderHut: `${G}elder-hut.png`,
  singingStone: `${G}singing-stone.png`,
  boardGen: `${G}board-gen.png`,
  apprentice: `${N}Actor/Character/Eskimo/SpriteSheet.png`,
  apprenticeFace: `${N}Actor/Character/Eskimo/Faceset.png`,
  hiillos: `${N}Actor/Character/Boy/SpriteSheet.png`,
  hiillosFace: `${N}Actor/Character/Boy/Faceset.png`,
  vainamoinenFace: `${N}Actor/Character/OldMan3/Faceset.png`,
  elderFace: `${N}Actor/Character/OldWoman/Faceset.png`,
  elder: `${N}Actor/Character/OldWoman/SpriteSheet.png`,
  // Väinölä's villagers: three to talk to (data/talk.ts), and more who walk about as the village grows.
  child: `${N}Actor/Character/Child/SpriteSheet.png`,
  childFace: `${N}Actor/Character/Child/Faceset.png`,
  caveman: `${N}Actor/Character/Caveman/SpriteSheet.png`,
  cavemanFace: `${N}Actor/Character/Caveman/Faceset.png`,
  oldMan: `${N}Actor/Character/OldMan/SpriteSheet.png`,
  oldManFace: `${N}Actor/Character/OldMan/Faceset.png`,
  villager: `${N}Actor/Character/Villager/SpriteSheet.png`,
  woman: `${N}Actor/Character/Woman/SpriteSheet.png`,
  villager3: `${N}Actor/Character/Villager3/SpriteSheet.png`,
  wolves: `${N}Actor/Animal/Hyena/SpriteSheet.png`,
  wolvesFace: `${N}Actor/Animal/Hyena/Faceset.png`,
  pakkanen: `${N}Actor/Boss/GiantSpirit/Idle.png`,
  pakkanenFace: `${N}Actor/Boss/GiantSpirit/Faceset.png`,
  elk: `${G}elk.png`,
  elkFace: `${G}elk-face.png`,
  // Act I's other three and Act II's six (see FOE_SPRITES in art.ts).
  // Our own pike (tools/art/generate.py): the pack's fish looked nothing like one (the eighth playtest).
  pike: `${G}pike.png`,
  pikeFace: `${G}pike-face.png`,
  serpent: `${N}Actor/Monster/Snake4/Snake4.png`,
  serpentFace: `${N}Actor/Monster/Snake4/Faceset.png`,
  hounds: `${N}Actor/Animal/DogBlack/SpriteSheet.png`,
  houndsFace: `${N}Actor/Animal/DogBlack/Faceset.png`,
  joukahainen: `${N}Actor/Character/Hunter/SpriteSheet.png`,
  joukahainenFace: `${N}Actor/Character/Hunter/Faceset.png`,
  fevers: `${N}Actor/Monster/Spirit2/SpriteSheet.png`,
  feversFace: `${N}Actor/Monster/Spirit2/Faceset.png`,
  turso: `${N}Actor/Boss/SquidGreen/Idle.png`,
  tursoFace: `${N}Actor/Boss/SquidGreen/Faceset.png`,
  kalma: `${N}Actor/Character/Skeleton/SpriteSheet.png`,
  kalmaFace: `${N}Actor/Character/Skeleton/Faceset.png`,
  swan: `${G}swan.png`,
  swanFace: `${G}swan-face.png`,
  tytti: `${N}Actor/Character/Princess/SpriteSheet.png`,
  tyttiFace: `${N}Actor/Character/Princess/Faceset.png`,
  // Resource and HUD icons.
  wood: `${N}Items/Resource/Log.png`,
  iron: `${N}Items/Resource/BarIron.png`,
  food: `${N}Items/Food/Fish.png`,
  honey: `${N}Items/Food/Honey.png`,
  moon: `${N}Items/Other/Moon.png`,
  // Hiillos's gear (data/gear.ts; art.ts maps each piece to its icon).
  gearAxe: `${N}Items/Equipment/Tool/Axe.png`,
  gearCoat: `${N}Items/Equipment/Cloth/CapeDamaged.png`,
  gearTooth: `${N}Items/Equipment/Jewelry/PendantKunai.png`,
  gearRuneStaff: `${N}Items/WeaponCharacter/MagicWand/Sprite.png`,
  gearBelt: `${N}Items/Equipment/Belt/BeltLeather.png`,
  gearShard: `${N}Items/Equipment/Jewelry/PendantWater.png`,
  gearRowan: `${N}Items/WeaponCharacter/Stick/Sprite.png`,
  gearCloak: `${N}Items/Equipment/Cloth/CapePatched.png`,
  gearBee: `${N}Items/Equipment/Jewelry/PendantJewelCopper.png`,
  // Card art.
  cut: `${N}Ui/Skill Icon/Spell/Cut.png`,
  guard: `${N}Ui/Skill Icon/Items & Weapon/Guard.png`,
  armor: `${N}Ui/Skill Icon/Items & Weapon/Armor.png`,
  weapon: `${N}Ui/Skill Icon/Spell/MagicWeapon.png`,
  fireball: `${N}Ui/Skill Icon/Spell/Fireball.png`,
  heal: `${N}Ui/Skill Icon/Spell/Heal.png`,
  dish: `${N}Ui/Skill Icon/Job & Action/Dish.png`,
  vision: `${N}Ui/Skill Icon/Spell/Vision.png`,
  bookFire: `${N}Ui/Skill Icon/Spell/BookFire.png`,
  bookIce: `${N}Ui/Skill Icon/Spell/BookIce.png`,
  bookRock: `${N}Ui/Skill Icon/Spell/BookRock.png`,
  bookPlant: `${N}Ui/Skill Icon/Spell/BookPlant.png`,
  bookWind: `${N}Ui/Skill Icon/Spell/BookWind.png`,
  sun: `${N}Ui/Skill Icon/Meteo/Sun.png`,
} as const;
export type ImageKey = keyof typeof IMAGES;

const S = `${N}Audio/Sounds/`;
export const SOUNDS = {
  musicBoard: `${N}Audio/Musics/13 - Mystical.ogg`,
  musicDuel: `${N}Audio/Musics/17 - Fight.ogg`,
  accept: `${S}Menu/Accept.wav`,
  cancel: `${S}Menu/Cancel.wav`,
  coin: `${S}Bonus/Coin.wav`,
  hit: `${S}Hit & Impact/Hit1.wav`,
  block: `${S}Hit & Impact/Hit5.wav`,
  impact: `${S}Hit & Impact/Impact.wav`,
  heal: `${S}Magic & Skill/Heal.wav`,
  magic: `${S}Magic & Skill/Magic1.wav`,
  spirit: `${S}Magic & Skill/Spirit.wav`,
  fire: `${S}Elemental/Fire.wav`,
  slash: `${S}Whoosh & Slash/Slash.wav`,
  success: `${N}Audio/Jingles/Success1.wav`,
  gameOver: `${N}Audio/Jingles/GameOver.wav`,
  secret: `${N}Audio/Jingles/Secret1.wav`,
} as const;
export type SoundKey = keyof typeof SOUNDS;

export const MANIFEST: AssetManifest = { images: { ...IMAGES }, audio: { ...SOUNDS } };
