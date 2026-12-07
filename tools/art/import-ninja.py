"""Copy the Ninja Adventure files the game uses into public/assets/ninja-adventure/, untouched.

Usage:  python tools/art/import-ninja.py "<path to the extracted 'Ninja Adventure - Asset Pack' folder>"

The pack (CC0, by Pixel-boy and AAA) is downloaded by hand from https://pixel-boy.itch.io/ninja-adventure-asset-pack
because itch.io blocks scripted downloads. Only the files listed below are copied, keeping the pack's own folder
layout, so every file in public/assets/ninja-adventure/ is a byte-for-byte original. Edited or new art goes in
public/assets/generated/ instead (see tools/art/generate.py).
"""
import shutil
import sys
from pathlib import Path

REPO = Path(__file__).resolve().parents[2]
DEST = REPO / 'public' / 'assets' / 'ninja-adventure'

FILES = [
    # License and credits.
    'LICENSE.txt',
    'README.md',
    # Board tiles.
    'Backgrounds/Tilesets/TilesetFloor.png',
    'Backgrounds/Tilesets/TilesetNature.png',
    'Backgrounds/Tilesets/TilesetHouse.png',
    # The village sauna: the camp sheet's dark plank hut, like a Finnish kota.
    'Backgrounds/Tilesets/tileset_camp.png',
    # Characters: apprentice, Hiillos, challengers.
    'Actor/Character/Eskimo/SpriteSheet.png',
    'Actor/Character/Eskimo/Faceset.png',
    'Actor/Character/Boy/SpriteSheet.png',
    'Actor/Character/Boy/Faceset.png',
    # Story voices: Väinämöinen and the village elder.
    'Actor/Character/OldMan3/Faceset.png',
    'Actor/Character/OldWoman/Faceset.png',
    # Väinölä's villagers in the drawn village (Old Hilja is the OldWoman).
    'Actor/Character/OldWoman/SpriteSheet.png',
    'Actor/Character/Child/SpriteSheet.png',
    'Actor/Character/Child/Faceset.png',
    'Actor/Character/Caveman/SpriteSheet.png',
    'Actor/Character/Caveman/Faceset.png',
    'Actor/Character/OldMan/SpriteSheet.png',
    'Actor/Character/OldMan/Faceset.png',
    'Actor/Character/Villager/SpriteSheet.png',
    'Actor/Character/Woman/SpriteSheet.png',
    'Actor/Character/Villager3/SpriteSheet.png',
    'Actor/Animal/Hyena/SpriteSheet.png',
    'Actor/Animal/Hyena/Faceset.png',
    'Actor/Boss/GiantSpirit/Idle.png',
    'Actor/Boss/GiantSpirit/Faceset.png',
    # Act I's other three challengers and Act II's (Joukahainen is the Hunter).
    'Actor/Character/Hunter/SpriteSheet.png',
    'Actor/Character/Hunter/Faceset.png',
    'Actor/Monster/Snake4/Snake4.png',
    'Actor/Monster/Snake4/Faceset.png',
    'Actor/Animal/DogBlack/SpriteSheet.png',
    'Actor/Animal/DogBlack/Faceset.png',
    'Actor/Monster/Spirit2/SpriteSheet.png',
    'Actor/Monster/Spirit2/Faceset.png',
    'Actor/Boss/SquidGreen/Idle.png',
    'Actor/Boss/SquidGreen/Faceset.png',
    'Actor/Character/Skeleton/SpriteSheet.png',
    'Actor/Character/Skeleton/Faceset.png',
    'Actor/Character/Princess/SpriteSheet.png',
    'Actor/Character/Princess/Faceset.png',
    # Source for the generated elk (kept so the derivation can be re-run from the repo).
    'Actor/Animal/Horse/SpriteSheetBrownSide.png',
    'Actor/Animal/Horse/FacesetBrown.png',
    # v0.9 (the character-art block): sources for Act III's challengers, Louhi and Ilmarinen, which
    # tools/art/generate.py recolours and recombines into public/assets/generated/.
    'Actor/Character/Villager2/SpriteSheet.png',
    'Actor/Character/Villager2/Faceset.png',
    'Actor/Character/Samurai/SpriteSheet.png',
    'Actor/Character/Samurai/Faceset.png',
    'Actor/Character/Sultan/SpriteSheet.png',
    'Actor/Character/Sultan/Faceset.png',
    'Actor/Character/SorcererBlack/SpriteSheet.png',
    'Actor/Character/SorcererBlack/Faceset.png',
    'Actor/Character/Monk/Faceset.png',
    'Actor/Monster/Bear/Faceset.png',
    'Items/WeaponCharacter/Sword2/Sprite.png',
    'Items/WeaponCharacter/BigSword/Sprite.png',
    # v0.10 (the combat-art block): the apprentice's axe swing (Attack.png is used as it is), and the sources that
    # tools/art/generate.py turns into the axe in hand, the slash, the arrow, the bone archer and Pohjola's sorcerer.
    'Actor/Character/Eskimo/SeparateAnim/Attack.png',
    'Items/WeaponCharacter/AxeTool/SpriteInHand.png',
    'Items/WeaponCharacter/Bow/Sprite.png',
    'Actor/Character/NinjaMageBlack/SpriteSheet.png',
    'FX/Slash/SpriteSheetArc.png',
    'FX/Projectile/Arrow.png',
    # Resource and HUD icons.
    'Items/Resource/Log.png',
    'Items/Resource/BarIron.png',
    'Items/Resource/BarCopper.png',
    'Items/Food/Fish.png',
    'Items/Food/Honey.png',
    'Items/Other/Moon.png',
    # Hiillos's gear (data/gear.ts): a weapon, a garment and a charm for each of the three builds.
    'Items/Equipment/Tool/Axe.png',
    'Items/Equipment/Cloth/CapeDamaged.png',
    'Items/Equipment/Jewelry/PendantKunai.png',
    'Items/WeaponCharacter/MagicWand/Sprite.png',
    'Items/Equipment/Belt/BeltLeather.png',
    'Items/Equipment/Jewelry/PendantWater.png',
    'Items/WeaponCharacter/Stick/Sprite.png',
    'Items/Equipment/Cloth/CapePatched.png',
    'Items/Equipment/Jewelry/PendantJewelCopper.png',
    # Card art.
    'Ui/Skill Icon/Spell/Cut.png',
    'Ui/Skill Icon/Items & Weapon/Guard.png',
    'Ui/Skill Icon/Items & Weapon/Armor.png',
    'Ui/Skill Icon/Spell/MagicWeapon.png',
    'Ui/Skill Icon/Spell/Fireball.png',
    'Ui/Skill Icon/Spell/Heal.png',
    'Ui/Skill Icon/Job & Action/Dish.png',
    'Ui/Skill Icon/Spell/Vision.png',
    'Ui/Skill Icon/Spell/BookFire.png',
    'Ui/Skill Icon/Spell/BookIce.png',
    'Ui/Skill Icon/Spell/BookRock.png',
    'Ui/Skill Icon/Spell/BookPlant.png',
    'Ui/Skill Icon/Spell/BookWind.png',
    'Ui/Skill Icon/Meteo/Sun.png',
    'Ui/Skill Icon/Spell/OrbFire.png',
    'Ui/Skill Icon/Spell/Mist.png',
    'Ui/Skill Icon/Meteo/Snow.png',
    'Ui/Skill Icon/Spell/DefenseUpgrade.png',
    'Ui/Skill Icon/Items & Weapon/Shuriken.png',
    'Ui/Skill Icon/Spell/RockSpike.png',
    'Ui/Skill Icon/Spell/Explosion.png',
    'Ui/Skill Icon/Job & Action/Cook.png',
    'Ui/Skill Icon/Items & Weapon/Kunai.png',
    'Ui/Skill Icon/Spell/Camouflage.png',
    'Ui/Skill Icon/Job & Action/Sing.png',
    'Ui/Skill Icon/Spell/OrbLight.png',
    'Ui/Skill Icon/Items & Weapon/Amulet.png',
    'Ui/Skill Icon/Spell/Counter.png',
    'Ui/Skill Icon/Items & Weapon/Hook.png',
    'Ui/Skill Icon/Job & Action/Harvest.png',
    'Ui/Skill Icon/Spell/OrbWater.png',
    # v0.9 (the duel agent's block): card art for Act III's copper and storm cards, verses and the True Origin.
    'Ui/Skill Icon/Job & Action/Mine.png',
    'Ui/Skill Icon/Items & Weapon/Ring.png',
    'Ui/Skill Icon/Items & Weapon/Helmet.png',
    'Ui/Skill Icon/Spell/AttackUpgrade.png',
    'Ui/Skill Icon/Items & Weapon/Arrow.png',
    'Ui/Skill Icon/Spell/OrbPlant.png',
    'Ui/Skill Icon/Spell/BookDarkness.png',
    'Ui/Skill Icon/Spell/BookThunder.png',
    'Ui/Skill Icon/Meteo/Rain.png',
    'Ui/Skill Icon/Spell/BookLight.png',
    'Ui/Skill Icon/Spell/LuckUpgrade.png',
    'Ui/Skill Icon/Job & Action/Plant.png',
    'Ui/Skill Icon/Spell/WaterCanon.png',
    'Ui/Skill Icon/Meteo/Moon.png',
    # Music (the generated kantele music is in src/game/music.ts).
    'Audio/Musics/13 - Mystical.ogg',
    'Audio/Musics/17 - Fight.ogg',
    'Audio/Musics/37 - Dark Forest.ogg',
    'Audio/Musics/39 - Boat.ogg',
    'Audio/Musics/34  - Fight.ogg',
    'Audio/Musics/29 - Lament.ogg',
    # v0.9 (the lead's block): the fells, the travels, Louhi and the ending.
    'Audio/Musics/19 - Ascension.ogg',
    'Audio/Musics/30 - Ruins.ogg',
    'Audio/Musics/24 - Final Area.ogg',
    'Audio/Musics/10 - Dark Castle.ogg',
    'Audio/Musics/8 - End Theme.ogg',
    'Audio/Musics/23 - Road.ogg',
    # Sound effects.
    'Audio/Sounds/Menu/Accept.wav',
    'Audio/Sounds/Menu/Cancel.wav',
    'Audio/Sounds/Bonus/Coin.wav',
    'Audio/Sounds/Hit & Impact/Hit1.wav',
    'Audio/Sounds/Hit & Impact/Hit5.wav',
    'Audio/Sounds/Hit & Impact/Impact.wav',
    'Audio/Sounds/Magic & Skill/Heal.wav',
    'Audio/Sounds/Magic & Skill/Magic1.wav',
    'Audio/Sounds/Magic & Skill/Spirit.wav',
    'Audio/Sounds/Elemental/Fire.wav',
    'Audio/Sounds/Whoosh & Slash/Slash.wav',
    'Audio/Jingles/Success1.wav',
    'Audio/Jingles/GameOver.wav',
    'Audio/Jingles/Secret1.wav',
    'Audio/Jingles/LevelUp1.wav',
    'Audio/Sounds/Creature/Wings.wav',
    'Audio/Sounds/Elemental/Water2.wav',
    'Audio/Sounds/Magic & Skill/Strange.wav',
    # v0.10 (the combat-art block): the apprentice's axe swing, a hit on a foe, being hit, and the para's dart.
    'Audio/Sounds/Whoosh & Slash/Whoosh.wav',
    'Audio/Sounds/Whoosh & Slash/Whoosh2.wav',
    'Audio/Sounds/Hit & Impact/Hit9.wav',
    'Audio/Sounds/Hit & Impact/Impact3.wav',
    # The v0.9 Act I playtest ("the generic action sound is not good"): work sounds for the board's timed actions.
    'Audio/Sounds/Hit & Impact/Impact4.wav',
    'Audio/Sounds/Hit & Impact/Hit6.wav',
    'Audio/Sounds/Elemental/Grass.wav',
    'Audio/Sounds/Elemental/Grass2.wav',
    'Audio/Sounds/Elemental/Water1.wav',
    'Audio/Sounds/Elemental/Water5.wav',
    'Audio/Sounds/Elemental/Water10.wav',
]


def main() -> None:
    if len(sys.argv) != 2:
        sys.exit(__doc__)
    src = Path(sys.argv[1])
    missing = [f for f in FILES if not (src / f).is_file()]
    if missing:
        sys.exit('Missing from the pack:\n  ' + '\n  '.join(missing))
    if DEST.exists():
        shutil.rmtree(DEST)
    total = 0
    for f in FILES:
        out = DEST / f
        out.parent.mkdir(parents=True, exist_ok=True)
        shutil.copy2(src / f, out)
        total += out.stat().st_size
    print(f'Copied {len(FILES)} files ({total / 1024:.0f} KiB) to {DEST.relative_to(REPO)}')


if __name__ == '__main__':
    main()
