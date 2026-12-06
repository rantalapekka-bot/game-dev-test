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
    # Music (the generated kantele music is in src/game/music.ts).
    'Audio/Musics/13 - Mystical.ogg',
    'Audio/Musics/17 - Fight.ogg',
    'Audio/Musics/37 - Dark Forest.ogg',
    'Audio/Musics/39 - Boat.ogg',
    'Audio/Musics/34  - Fight.ogg',
    'Audio/Musics/29 - Lament.ogg',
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
