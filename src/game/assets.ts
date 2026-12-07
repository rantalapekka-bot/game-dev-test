import type { AssetManifest } from '../engine/assets';

/**
 * Every file the game loads. `ninja-adventure/` holds untouched originals from the Ninja Adventure pack (CC0,
 * Pixel-boy and AAA), copied by tools/art/import-ninja.py. `generated/` holds art made in this repo by
 * tools/art/generate.py. The other audio comes from Kenney (CC0), qubodup (CC0), TAD and Elyvilon (CC-BY 4.0),
 * brought in by tools/audio/import-audio.py. See ASSETS.md.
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
  // v0.9 (the character-art block): Act III's six, Louhi and her eagle form, and Ilmarinen's portrait. All made by
  // tools/art/generate.py, from pack characters or from scratch (see generated/PROVENANCE.md).
  kullervo: `${G}kullervo.png`,
  kullervoFace: `${G}kullervo-face.png`,
  otso: `${G}otso.png`,
  otsoFace: `${G}otso-face.png`,
  hornet: `${G}hornet.png`,
  hornetFace: `${G}hornet-face.png`,
  markahattu: `${G}markahattu.png`,
  markahattuFace: `${G}markahattu-face.png`,
  pohjolaMaster: `${G}pohjola-master.png`,
  pohjolaMasterFace: `${G}pohjola-master-face.png`,
  kivutar: `${G}kivutar.png`,
  kivutarFace: `${G}kivutar-face.png`,
  louhi: `${G}louhi.png`,
  louhiFace: `${G}louhi-face.png`,
  louhiEagle: `${G}louhi-eagle.png`,
  louhiEagleFace: `${G}louhi-eagle-face.png`,
  ilmarinenFace: `${G}ilmarinen-face.png`,
  // Resource and HUD icons.
  wood: `${N}Items/Resource/Log.png`,
  iron: `${N}Items/Resource/BarIron.png`,
  copper: `${N}Items/Resource/BarCopper.png`,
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
  // The workshop's element cards (the ninth playtest round: three or more for each element).
  orbFire: `${N}Ui/Skill Icon/Spell/OrbFire.png`,
  mist: `${N}Ui/Skill Icon/Spell/Mist.png`,
  snow: `${N}Ui/Skill Icon/Meteo/Snow.png`,
  defenseUp: `${N}Ui/Skill Icon/Spell/DefenseUpgrade.png`,
  shuriken: `${N}Ui/Skill Icon/Items & Weapon/Shuriken.png`,
  rockSpike: `${N}Ui/Skill Icon/Spell/RockSpike.png`,
  explosion: `${N}Ui/Skill Icon/Spell/Explosion.png`,
  cook: `${N}Ui/Skill Icon/Job & Action/Cook.png`,
  kunai: `${N}Ui/Skill Icon/Items & Weapon/Kunai.png`,
  camouflage: `${N}Ui/Skill Icon/Spell/Camouflage.png`,
  sing: `${N}Ui/Skill Icon/Job & Action/Sing.png`,
  orbLight: `${N}Ui/Skill Icon/Spell/OrbLight.png`,
  amulet: `${N}Ui/Skill Icon/Items & Weapon/Amulet.png`,
  counter: `${N}Ui/Skill Icon/Spell/Counter.png`,
  hook: `${N}Ui/Skill Icon/Items & Weapon/Hook.png`,
  harvest: `${N}Ui/Skill Icon/Job & Action/Harvest.png`,
  orbWater: `${N}Ui/Skill Icon/Spell/OrbWater.png`,
  // v0.9 (the duel agent's block): Act III's copper and storm cards, its verses, the legendary verses, the True Origin.
  mine: `${N}Ui/Skill Icon/Job & Action/Mine.png`,
  ring: `${N}Ui/Skill Icon/Items & Weapon/Ring.png`,
  helmet: `${N}Ui/Skill Icon/Items & Weapon/Helmet.png`,
  attackUpgrade: `${N}Ui/Skill Icon/Spell/AttackUpgrade.png`,
  arrow: `${N}Ui/Skill Icon/Items & Weapon/Arrow.png`,
  orbPlant: `${N}Ui/Skill Icon/Spell/OrbPlant.png`,
  bookDarkness: `${N}Ui/Skill Icon/Spell/BookDarkness.png`,
  bookThunder: `${N}Ui/Skill Icon/Spell/BookThunder.png`,
  rain: `${N}Ui/Skill Icon/Meteo/Rain.png`,
  bookLight: `${N}Ui/Skill Icon/Spell/BookLight.png`,
  luckUpgrade: `${N}Ui/Skill Icon/Spell/LuckUpgrade.png`,
  plant: `${N}Ui/Skill Icon/Job & Action/Plant.png`,
  waterCanon: `${N}Ui/Skill Icon/Spell/WaterCanon.png`,
  nightMoon: `${N}Ui/Skill Icon/Meteo/Moon.png`,
  // v0.9 (the map agent's block): the acts' own lands, made by tools/art/lands.py (src/game/landArt.ts draws them).
  lands: `${G}lands/lands.png`,
  landWater: `${G}lands/water.png`,
  kota: `${G}lands/kota.png`,
  // v0.10 (the combat-art block): the apprentice's fights (docs/design/combat.md). Attack.png is the pack's own; the
  // rest are made by tools/art/generate.py. COMBAT_SPRITES, APPRENTICE_ATTACK and AXE_IN_HAND in art.ts lay them out.
  // (The arrow is `arrowShot`: `arrow` above is the duel's card art.)
  apprenticeAttack: `${N}Actor/Character/Eskimo/SeparateAnim/Attack.png`,
  axeInHand: `${G}axe-in-hand.png`,
  slash: `${G}slash.png`,
  para: `${G}para.png`,
  boneArcher: `${G}bone-archer.png`,
  sorcerer: `${G}sorcerer.png`,
  arrowShot: `${G}arrow.png`,
  bindingOrb: `${G}binding-orb.png`,
  eyrie: `${G}eyrie.png`,
} as const;
export type ImageKey = keyof typeof IMAGES;

/**
 * Music, streamed: each track is loaded when first played, not up front (decoded, they would take some 300 MB).
 * Which plays where is in music.ts.
 */
export const MUSIC = {
  mystical: `${N}Audio/Musics/13 - Mystical.ogg`,
  darkForest: `${N}Audio/Musics/37 - Dark Forest.ogg`,
  boat: `${N}Audio/Musics/39 - Boat.ogg`,
  fight: `${N}Audio/Musics/17 - Fight.ogg`,
  fight2: `${N}Audio/Musics/34  - Fight.ogg`,
  lament: `${N}Audio/Musics/29 - Lament.ogg`,
  // v0.9: the fells (Act III), the travels between lands, Louhi's duel and the ending.
  ascension: `${N}Audio/Musics/19 - Ascension.ogg`,
  ruins: `${N}Audio/Musics/30 - Ruins.ogg`,
  finalArea: `${N}Audio/Musics/24 - Final Area.ogg`,
  darkCastle: `${N}Audio/Musics/10 - Dark Castle.ogg`,
  endTheme: `${N}Audio/Musics/8 - End Theme.ogg`,
  road: `${N}Audio/Musics/23 - Road.ogg`,
  icedVillage: 'assets/music/iced-village.ogg',
  candles: 'assets/music/candles-burned-low.ogg',
} as const;
export type MusicKey = keyof typeof MUSIC;

const S = `${N}Audio/Sounds/`;
const KC = 'assets/kenney-casino/';
const KR = 'assets/kenney-rpg/';
export const SOUNDS = {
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
  levelUp: `${N}Audio/Jingles/LevelUp1.wav`,
  wings: `${S}Creature/Wings.wav`,
  water: `${S}Elemental/Water2.wav`,
  strange: `${S}Magic & Skill/Strange.wav`,
  // v0.10 (the combat-art block): the apprentice's fights (sfx.ts swing, hitFoe, hurt and steal).
  axeSwing: `${S}Whoosh & Slash/Whoosh.wav`,
  dart: `${S}Whoosh & Slash/Whoosh2.wav`,
  chop: `${S}Hit & Impact/Hit9.wav`,
  thud: `${S}Hit & Impact/Impact3.wav`,
  // The v0.9 Act I playtest ("the generic action sound is not good"): work sounds for the board's timed actions (sfx.ts
  // work), chosen by name and shape, unheard: a chop for wood, rustles, a squelch in the bog, a pick on copper ore, the
  // splash of a catch, and water on the sauna's stones.
  woodChop: `${S}Hit & Impact/Impact4.wav`,
  pick: `${S}Hit & Impact/Hit6.wav`,
  rustle1: `${S}Elemental/Grass.wav`,
  rustle2: `${S}Elemental/Grass2.wav`,
  splash: `${S}Elemental/Water1.wav`,
  squelch: `${S}Elemental/Water5.wav`,
  pour: `${S}Elemental/Water10.wav`,
  cardPlace1: `${KC}card-place-1.ogg`,
  cardPlace2: `${KC}card-place-2.ogg`,
  cardPlace3: `${KC}card-place-3.ogg`,
  cardShuffle: `${KC}card-shuffle.ogg`,
  cardSlide: `${KC}card-slide-1.ogg`,
  bookOpen: `${KR}bookOpen.ogg`,
  bookClose: `${KR}bookClose.ogg`,
  bookFlip1: `${KR}bookFlip1.ogg`,
  bookFlip2: `${KR}bookFlip2.ogg`,
  bookFlip3: `${KR}bookFlip3.ogg`,
  door: `${KR}doorOpen_1.ogg`,
  snow1: 'assets/snow-steps/snow-step-1.ogg',
  snow2: 'assets/snow-steps/snow-step-2.ogg',
  snow3: 'assets/snow-steps/snow-step-3.ogg',
  snow4: 'assets/snow-steps/snow-step-4.ogg',
} as const;
export type SoundKey = keyof typeof SOUNDS;

export const MANIFEST: AssetManifest = { images: { ...IMAGES }, audio: { ...SOUNDS }, streams: { ...MUSIC } };
