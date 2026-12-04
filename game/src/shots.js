// The screenshot scenes behind ?shot=cover|scan|route|planet. Each one plays the real rules
// forward from a fresh world for a fixed time, steered by a simple autopilot — fly at the
// nearest uncharted target, keep clear of rocks, scan when in range, head home when fuel runs
// low — so the frame is what a short game really looks like and the same seed always gives
// the same frame.

import { SCAN, STEP, STATION } from './config.js';
import { EVENT_DISCOVERY } from './world.js';
import { SCREEN_PLAY } from './render.js';

/** Steer toward (tx, ty), swerving around any rock dead ahead of the ship. */
function steer(state, tx, ty) {
  const ship = state.ship;
  const dx = tx - ship.x;
  const dy = ty - ship.y;
  const dist = Math.hypot(dx, dy) || 1;
  let ux = dx / dist;
  let uy = dy / dist;
  for (const rock of state.rocks) {
    const rx = rock.x - ship.x;
    const ry = rock.y - ship.y;
    const along = rx * ux + ry * uy;
    const across = Math.abs(rx * -uy + ry * ux);
    if (along > 0 && along < 170 && across < rock.radius + 46) {
      const side = rx * -uy + ry * ux > 0 ? -1 : 1;
      ux = ux * 0.4 + -uy * side * 0.9;
      uy = uy * 0.4 + ux * side * 0.9;
      const len = Math.hypot(ux, uy) || 1;
      ux /= len;
      uy /= len;
      break;
    }
  }
  return { x: ux, y: uy, on: dist > 60 };
}

/** Where the autopilot wants to go: the nearest uncharted target, or home when fuel is low. */
function pickTarget(state) {
  const ship = state.ship;
  if (ship.fuel < 40 && !state.docked) return { x: STATION.x, y: STATION.y };
  if (ship.fuel < 55) {
    let pod = null;
    let podDist = 700;
    for (const p of state.pods) {
      if (p.taken) continue;
      const d = Math.hypot(p.x - ship.x, p.y - ship.y);
      if (d < podDist) {
        podDist = d;
        pod = p;
      }
    }
    if (pod) return { x: pod.x, y: pod.y };
  }
  let best = null;
  let bestDist = Infinity;
  for (const body of state.bodies) {
    if (body.scanned) continue;
    const d = Math.hypot(body.x - ship.x, body.y - ship.y);
    if (d < bestDist) {
      bestDist = d;
      best = body;
    }
  }
  if (!best) return { x: STATION.x, y: STATION.y };
  return { x: best.x, y: best.y, id: best.id };
}

function autopilot(world, dt) {
  const state = world.state;
  const target = pickTarget(state);
  state.nav = target.id ?? null;
  const thrust = steer(state, target.x, target.y);
  const speed = Math.hypot(state.ship.vx, state.ship.vy);
  // Coast when already fast and on course: fuel is the whole game, so the pilot only
  // burns it to get moving or to turn.
  const toTarget = Math.atan2(target.y - state.ship.y, target.x - state.ship.x);
  let angleDiff = toTarget - state.ship.angle;
  while (angleDiff > Math.PI) angleDiff -= Math.PI * 2;
  while (angleDiff < -Math.PI) angleDiff += Math.PI * 2;
  const coast = speed > 250 && Math.abs(angleDiff) < 0.45;
  const nearStation = Math.hypot(state.ship.x - STATION.x, state.ship.y - STATION.y) < 200;
  const wantScan = !state.scan.active && state.scan.cooldown <= 0 && !nearStation;
  return world.step(dt, coast ? { x: 0, y: 0, on: false } : thrust, wantScan);
}

function runFor(world, seconds) {
  let events = 0;
  for (let i = 0; i < seconds / STEP; i += 1) {
    events |= autopilot(world, STEP);
    if (world.state.over || world.state.complete) break;
  }
  return events;
}

/**
 * Set `world` to the named scene and return the screen to draw over it and the best score
 * to show. Every scene is real gameplay: the cover shows the loop mid-flight, the scan
 * freezes a channel mid-pulse, the route catches the ship between worlds, and the planet
 * scene shows a second, far world with a fuller log.
 */
export function stageShot(name, world) {
  world.reset();
  if (name === 'scan') {
    // Fly until a scan is half-channelled, then freeze on the pulse.
    for (let i = 0; i < 240 / STEP; i += 1) {
      autopilot(world, STEP);
      const scan = world.state.scan;
      if (scan.active && scan.t > SCAN.channel * 0.45) break;
      if (world.state.over || world.state.complete) break;
    }
    return { screen: SCREEN_PLAY, best: 0 };
  }
  if (name === 'route') {
    runFor(world, 13);
    return { screen: SCREEN_PLAY, best: 0 };
  }
  if (name === 'planet') {
    runFor(world, 95);
    return { screen: SCREEN_PLAY, best: 0 };
  }
  // Cover: fly until a planet discovery lands with at least three in the log, then freeze
  // right there — the just-scanned world sits beside the ship, the log and credits show the loop.
  for (let i = 0; i < 90 / STEP; i += 1) {
    const planetsBefore = world.state.bodies.filter((b) => b.kind === 'planet' && b.scanned).length;
    const events = autopilot(world, STEP);
    if (world.state.over || world.state.complete) break;
    const planetsNow = world.state.bodies.filter((b) => b.kind === 'planet' && b.scanned).length;
    if (events & EVENT_DISCOVERY && world.state.discoveries >= 3 && planetsNow > planetsBefore) break;
  }
  return { screen: SCREEN_PLAY, best: 0 };
}
