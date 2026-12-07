import { Engine } from './engine/engine';
import { LoadingScene } from './engine/loading';
import { PlayLog, sessionId } from './engine/playlog';
import type { Scene } from './engine/scene';
import { MANIFEST } from './game/assets';
import { challengerById, CHALLENGERS, HERO, STARTING_DECK } from './game/data/cards';
import { GAME_THEME, PAL } from './game/palette';
import { setPlayLog } from './game/playlog';
import { BoardScene } from './game/scenes/BoardScene';
import { newCampaign } from './game/systems/campaign';
import { DuelScene } from './game/scenes/DuelScene';
import { TitleScene } from './game/scenes/TitleScene';
import { randomSeed } from './game/seed';
import { applySettings, settings } from './game/settings';
import { muteOverlay } from './game/scenes/settingsPanel';

/**
 * Entry point. URL parameters (handy for debugging and the automated playtest):
 *   ?seed=abc          fixed seed
 *   ?scene=board       start on the board (also: prologue, title, duel)
 *   ?challenger=id     challenger for the board or duel (wolves, pakkanen, hiisi-elk)
 *   ?origin=2          origin fragments for ?scene=duel
 *   ?debug             show the debug overlay
 *   ?nolog             don't write a play log (dev server only; see `npm run playlog`)
 */
const params = new URLSearchParams(location.search);
const seed = params.get('seed') ?? randomSeed();
const challengerId = params.get('challenger') ?? undefined;

// Play log: under `npm run dev` every session is written to playtests/ for review. Automated browsers are tagged
// "auto" and kept apart in playtests/auto/.
const session = (navigator.webdriver ? 'auto_' : '') + sessionId(new Date(), seed);
const log = new PlayLog({ session, endpoint: import.meta.env.DEV && !params.has('nolog') ? '/__playlog' : null });
setPlayLog(log);
log.attach(window);
log.event('session', { build: __BUILD__, seed, params: Object.fromEntries(params), auto: navigator.webdriver === true });

const engine = new Engine({ parent: document.getElementById('game')!, background: PAL.void });
engine.ui.theme = GAME_THEME;
const { input } = engine;
input.bind('confirm', 'Enter', 'Space');
input.bind('next', 'Enter');
input.bind('cancel', 'Escape');
input.bind('offer', 'KeyQ');
input.bind('endDay', 'KeyE');
input.bind('interact', 'KeyE', 'Space');
input.bind('rest', 'KeyR');
input.bind('wave', 'KeyF');
// The apprentice's axe and shield (combat.md). Space is also 'interact': the board swings instead when both are pressed.
input.bind('attack', 'Space', 'KeyJ');
input.bind('shield', 'ShiftLeft', 'ShiftRight', 'KeyK');
input.bind('plans', 'KeyP');
input.bind('mute', 'KeyM');
input.bind('left', 'ArrowLeft', 'KeyA');
input.bind('right', 'ArrowRight', 'KeyD');
input.bind('up', 'ArrowUp', 'KeyW');
input.bind('down', 'ArrowDown', 'KeyS');
engine.debug.visible = params.has('debug');
applySettings(engine.audio, settings);
engine.overlay = muteOverlay(engine);

function firstScene(): Scene {
  switch (params.get('scene')) {
    case 'board': {
      const campaign = newCampaign(seed, challengerId);
      campaign.moon = Math.max(1, Number(params.get('moon') ?? 1));
      return new BoardScene(campaign);
    }
    case 'prologue':
      return new BoardScene(newCampaign(seed, challengerId), true);
    case 'duel':
    case 'contest': {
      const challenger = challengerId ? challengerById(challengerId) : CHALLENGERS[0]!;
      const deck = [...STARTING_DECK, 'iron-spear', 'pine-shield', 'torch', 'trail-bread', 'chain-of-embers', 'origin'];
      return new DuelScene({ challenger, deck, vitality: HERO.vitality, fragments: Number(params.get('origin') ?? 2) }, seed, () =>
        engine.scenes.reset(new TitleScene(seed)),
      );
    }
    default:
      return new TitleScene(seed);
  }
}

engine.start(new LoadingScene(MANIFEST, firstScene));

// Hook for automated playtests (tools/playtest.ts).
declare global {
  interface Window {
    __game?: { ready: boolean; seed: string; engine: Engine; scenes: () => string[]; log: PlayLog };
  }
}
window.__game = { ready: true, seed, engine, scenes: () => engine.scenes.names, log };
