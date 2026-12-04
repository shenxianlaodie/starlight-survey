// Boot and the one loop: input is read every frame, the world advances in fixed 1/60 s
// steps (several in a slow frame, none in a fast one), and the renderer paints what is there.
// The game moves between five screens: title, play, paused, survey complete and game over.
//
// ?seed=N fixes the star map. ?shot=cover|scan|route|planet (with &seed=N) stages that scene
// instead of running the loop, paints it twice and sets window.__shotReady for a screenshot.
import { BEST_KEY, MISSION, STEP } from './config.js';
import { createRandom } from './random.js';
import { createWorld, EVENT_COMPLETE, EVENT_DISCOVERY, EVENT_HIT, EVENT_OVER, EVENT_PICKUP } from './world.js';
import { ACTION_CONFIRM, ACTION_PAUSE, ACTION_SCAN, createInput } from './input.js';
import { createAudio } from './audio.js';
import { createRenderer, SCREEN_COMPLETE, SCREEN_OVER, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE, screenToWorld } from './render.js';
import { stageShot } from './shots.js';

/** The longest frame the loop catches up on; a longer stall (a hidden tab) is dropped, not replayed. */
const MAX_FRAME = 0.25;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const world = createWorld(createRandom(seed));
const renderer = createRenderer(canvas);
const audio = createAudio();

function readBest() {
  try {
    return Number.parseInt(window.localStorage.getItem(BEST_KEY) ?? '0', 10) || 0;
  } catch {
    return 0;
  }
}

function saveBest(value) {
  try {
    window.localStorage.setItem(BEST_KEY, String(value));
  } catch {
    // Storage can be off (private windows): the best score then lasts this visit only.
  }
}

function runShot(name) {
  const scene = stageShot(name, world);
  let painted = 0;
  function paint() {
    renderer.draw(world.state, scene.screen, scene.best, { thrusting: false });
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  const input = createInput(canvas);
  let screen = SCREEN_TITLE;
  let best = readBest();
  let accumulator = 0;
  let last = performance.now();

  // Screen readers (and anyone watching the page's text) hear the screen changes and each event.
  function announce(message) {
    status.textContent = message;
  }

  function score() {
    return world.state.credits + Math.round(world.state.ship.fuel) * MISSION.fuelBonus;
  }

  function startGame() {
    world.reset();
    accumulator = 0;
    screen = SCREEN_PLAY;
    announce('Survey started. Chart nine targets, mind your fuel.');
  }

  function endGame() {
    screen = SCREEN_OVER;
    announce(`Survey over. ${world.state.discoveries} discoveries, ${world.state.credits} credits.`);
  }

  function completeGame() {
    screen = SCREEN_COMPLETE;
    if (score() > best) {
      best = score();
      saveBest(best);
    }
    announce(`Survey complete. Score ${score()}.`);
  }

  function handleEvents(events) {
    if (events & EVENT_DISCOVERY) audio.discovery();
    if (events & EVENT_PICKUP) audio.pickup();
    if (events & EVENT_HIT) {
      audio.thud();
      announce(`Hull strike. ${Math.round(world.state.ship.hull)} hull left.`);
    }
    if (events & EVENT_COMPLETE) {
      audio.complete();
      completeGame();
    } else if (events & EVENT_OVER) {
      endGame();
    }
  }

  function handleActions(actions) {
    if (actions & ACTION_CONFIRM && (screen === SCREEN_TITLE || screen === SCREEN_OVER || screen === SCREEN_COMPLETE)) {
      audio.unlock();
      startGame();
    } else if (actions & ACTION_PAUSE && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
    } else if (actions & (ACTION_PAUSE | ACTION_CONFIRM) && screen === SCREEN_PAUSED) {
      screen = SCREEN_PLAY;
      announce('Flying.');
    }
    if (actions & ACTION_SCAN && screen === SCREEN_TITLE) {
      audio.unlock();
      startGame();
    }
  }

  function handleNavClick() {
    const click = input.takeNavClick();
    if (!click || screen !== SCREEN_PLAY) return;
    audio.unlock();
    const worldPoint = screenToWorld(world.state, click.x, click.y);
    let bestBody = null;
    let bestDist = 70;
    for (const body of world.state.bodies) {
      const d = Math.hypot(body.x - worldPoint.x, body.y - worldPoint.y);
      if (d < bestDist) {
        bestDist = d;
        bestBody = body;
      }
    }
    if (bestBody) {
      world.state.nav = bestBody.id;
      announce(`Navigating to ${bestBody.name}.`);
    }
  }

  function step(wantScan) {
    if (screen === SCREEN_TITLE) return;
    const thrust = input.thrust();
    const events = world.step(STEP, thrust, wantScan);
    handleEvents(events);
  }

  function frame(now) {
    requestAnimationFrame(frame);
    accumulator += Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    const actions = input.takeActions();
    handleActions(actions);
    handleNavClick();
    if (screen === SCREEN_PLAY) {
      const wantScan = Boolean(actions & ACTION_SCAN) || input.scanning();
      let first = true;
      while (accumulator >= STEP && screen === SCREEN_PLAY) {
        step(first ? wantScan : input.scanning());
        first = false;
        accumulator -= STEP;
      }
    } else {
      accumulator = 0;
    }
    renderer.draw(world.state, screen, best, { thrusting: screen === SCREEN_PLAY && input.thrust().on });
  }

  // Leaving the tab pauses a running game rather than letting the ship drift unseen.
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
    }
  });

  announce('Starlight Survey. Press Space or click to launch.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
