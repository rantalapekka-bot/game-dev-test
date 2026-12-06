import { Engine } from './engine/engine';
import type { Scene } from './engine/scene';
import { CHALLENGERS, HIILLOS_BASE, VERSES, challengerById } from './game/data/contest';
import { GAME_THEME, PAL } from './game/palette';
import { BoardScene } from './game/scenes/BoardScene';
import { ContestScene } from './game/scenes/ContestScene';
import { TitleScene } from './game/scenes/TitleScene';
import { randomSeed } from './game/seed';
import { autoPickVerses } from './game/systems/battle';

/**
 * Entry point. URL parameters (handy for debugging and the automated playtest):
 *   ?seed=abc        fixed seed
 *   ?scene=board     start on the board (also: title, contest)
 *   ?challenger=id   challenger for ?scene=contest
 *   ?debug           show the debug overlay
 */
const params = new URLSearchParams(location.search);
const seed = params.get('seed') ?? randomSeed();

const engine = new Engine({ parent: document.getElementById('game')!, background: PAL.void });
engine.ui.theme = GAME_THEME;
const { input } = engine;
input.bind('confirm', 'Enter', 'Space');
input.bind('cancel', 'Escape');
input.bind('endDay', 'KeyE');
input.bind('center', 'KeyC');
input.bind('left', 'ArrowLeft', 'KeyA');
input.bind('right', 'ArrowRight', 'KeyD');
input.bind('up', 'ArrowUp', 'KeyW');
input.bind('down', 'ArrowDown', 'KeyS');
engine.debug.visible = params.has('debug');

function firstScene(): Scene {
  switch (params.get('scene')) {
    case 'board':
      return new BoardScene(seed);
    case 'contest': {
      const challenger = params.get('challenger') ? challengerById(params.get('challenger')!) : CHALLENGERS[0]!;
      return new ContestScene(
        { loadout: { champion: HIILLOS_BASE, verses: autoPickVerses(VERSES, challenger, 4) }, challenger, originFragments: Number(params.get('origin') ?? 0) },
        seed,
        () => engine.scenes.reset(new TitleScene(seed)),
      );
    }
    default:
      return new TitleScene(seed);
  }
}

engine.start(firstScene());

// Hook for automated playtests (tools/playtest.ts).
declare global {
  interface Window {
    __game?: { ready: boolean; seed: string; engine: Engine; scenes: () => string[] };
  }
}
window.__game = { ready: true, seed, engine, scenes: () => engine.scenes.names };
