// The survey itself: ship physics with visible drift, fuel that makes every route a decision,
// scanning that reveals planets and anomalies, a discovery log, asteroid hazards, fuel pods and
// the station that refuels a ship that makes it home.

import { BELTS, BODIES, MISSION, POD_COUNT, POD_FUEL, ROCK, SCAN, SHIP, STATION, WORLD } from './config.js';

export const EVENT_DISCOVERY = 1;
export const EVENT_PICKUP = 2;
export const EVENT_HIT = 4;
export const EVENT_COMPLETE = 8;
export const EVENT_OVER = 16;

function distance(ax, ay, bx, by) {
  return Math.hypot(ax - bx, ay - by);
}

export function createWorld(random) {
  const state = {
    ship: { x: 0, y: 0, vx: 0, vy: 0, angle: -Math.PI / 2, fuel: 0, hull: 0, invulnerable: 0 },
    bodies: [],
    rocks: [],
    pods: [],
    particles: [],
    scan: { active: false, target: null, t: 0, cooldown: 0 },
    log: [],
    credits: 0,
    discoveries: 0,
    time: 0,
    nav: null,
    docked: false,
    over: null,
    complete: false,
    overTimer: 0,
  };

  function seedField() {
    state.rocks = [];
    for (const belt of BELTS) {
      for (let i = 0; i < belt.count; i += 1) {
        const a = random.next() * Math.PI * 2;
        const d = random.range(0, belt.spread);
        state.rocks.push({
          x: belt.x + Math.cos(a) * d,
          y: belt.y + Math.sin(a) * d,
          radius: random.range(ROCK.minRadius, ROCK.maxRadius),
          angle: random.next() * Math.PI * 2,
          spin: random.range(-0.3, 0.3),
          vx: random.range(-6, 6),
          vy: random.range(-6, 6),
          seed: random.next(),
        });
      }
    }
    state.pods = [];
    for (let i = 0; i < POD_COUNT; i += 1) {
      state.pods.push({
        x: random.range(700, WORLD.width - 700),
        y: random.range(500, WORLD.height - 500),
        taken: false,
        bob: random.next() * Math.PI * 2,
      });
    }
  }

  function addLog(text, color) {
    state.log.push({ text, color });
    if (state.log.length > 5) state.log.shift();
  }

  function reset() {
    state.ship.x = STATION.x + STATION.radius + 70;
    state.ship.y = STATION.y;
    state.ship.vx = 0;
    state.ship.vy = 0;
    state.ship.angle = 0;
    state.ship.fuel = SHIP.fuelMax;
    state.ship.hull = SHIP.hullMax;
    state.ship.invulnerable = 0;
    state.bodies = BODIES.map((def) => ({ ...def, scanned: false }));
    state.particles = [];
    state.scan = { active: false, target: null, t: 0, cooldown: 0 };
    state.log = [];
    state.credits = 0;
    state.discoveries = 0;
    state.time = 0;
    state.nav = null;
    state.docked = false;
    state.over = null;
    state.complete = false;
    state.overTimer = 0;
    seedField();
    addLog('Launched — chart 9 targets.', '#9aa8c7');
  }

  /** The nearest unscanned body inside scan range of the ship, or null. */
  function scanTarget() {
    let best = null;
    let bestDist = SCAN.range;
    for (const body of state.bodies) {
      if (body.scanned) continue;
      const d = distance(state.ship.x, state.ship.y, body.x, body.y) - body.radius;
      if (d < bestDist) {
        bestDist = d;
        best = body;
      }
    }
    return best;
  }

  function finishScan() {
    const body = state.scan.target;
    state.scan.active = false;
    state.scan.target = null;
    state.scan.cooldown = SCAN.cooldown;
    body.scanned = true;
    state.discoveries += 1;
    state.credits += body.value;
    addLog(`✦ ${body.name} — ${body.find} +${body.value}`, body.glow);
    if (state.discoveries >= MISSION.totalTargets) {
      state.complete = true;
      return EVENT_DISCOVERY | EVENT_COMPLETE;
    }
    return EVENT_DISCOVERY;
  }

  /**
   * Advance the world one fixed step. `thrust` is {x, y, on} from input; `wantScan` starts a
   * scan. Returns a bitmask of events that happened this step.
   */
  function step(dt, thrust, wantScan) {
    if (state.over || state.complete) return 0;
    let events = 0;
    const ship = state.ship;
    state.time += dt;
    if (ship.invulnerable > 0) ship.invulnerable -= dt;

    // Thrust burns fuel and leaves a visible trail; without fuel the ship only drifts.
    if (thrust.on && ship.fuel > 0) {
      ship.vx += thrust.x * SHIP.thrust * dt;
      ship.vy += thrust.y * SHIP.thrust * dt;
      ship.fuel = Math.max(0, ship.fuel - SHIP.thrustBurn * dt);
      const backX = ship.x - Math.cos(ship.angle) * SHIP.radius;
      const backY = ship.y - Math.sin(ship.angle) * SHIP.radius;
      for (let i = 0; i < 2; i += 1) {
        state.particles.push({
          x: backX + (random.next() - 0.5) * 8,
          y: backY + (random.next() - 0.5) * 8,
          vx: -Math.cos(ship.angle) * 90 + (random.next() - 0.5) * 40,
          vy: -Math.sin(ship.angle) * 90 + (random.next() - 0.5) * 40,
          life: 0.5,
          maxLife: 0.5,
        });
      }
    }
    const drag = Math.exp(-SHIP.drag * dt);
    ship.vx *= drag;
    ship.vy *= drag;
    const speed = Math.hypot(ship.vx, ship.vy);
    if (speed > SHIP.maxSpeed) {
      ship.vx = (ship.vx / speed) * SHIP.maxSpeed;
      ship.vy = (ship.vy / speed) * SHIP.maxSpeed;
    }
    ship.x += ship.vx * dt;
    ship.y += ship.vy * dt;
    if (ship.x < 40) { ship.x = 40; ship.vx = Math.abs(ship.vx) * 0.5; }
    if (ship.x > WORLD.width - 40) { ship.x = WORLD.width - 40; ship.vx = -Math.abs(ship.vx) * 0.5; }
    if (ship.y < 40) { ship.y = 40; ship.vy = Math.abs(ship.vy) * 0.5; }
    if (ship.y > WORLD.height - 40) { ship.y = WORLD.height - 40; ship.vy = -Math.abs(ship.vy) * 0.5; }
    if (speed > 24) {
      const want = Math.atan2(ship.vy, ship.vx);
      let diff = want - ship.angle;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      ship.angle += diff * Math.min(1, dt * 8);
    }

    // The scanner: hold the channel on a target in range, then the discovery lands.
    if (state.scan.cooldown > 0) state.scan.cooldown -= dt;
    if (state.scan.active) {
      state.scan.t += dt;
      const target = state.scan.target;
      if (distance(ship.x, ship.y, target.x, target.y) - target.radius > SCAN.range + 40) {
        state.scan.active = false;
        state.scan.target = null;
      } else if (state.scan.t >= SCAN.channel) {
        events |= finishScan();
      }
    } else if (wantScan && state.scan.cooldown <= 0) {
      const target = scanTarget();
      if (target) {
        state.scan.active = true;
        state.scan.target = target;
        state.scan.t = 0;
        ship.fuel = Math.max(0, ship.fuel - SCAN.fuelCost);
      }
    }

    // Docking at the station refuels and repairs; anywhere else, fuel is the whole game.
    const stationDist = distance(ship.x, ship.y, STATION.x, STATION.y);
    state.docked = stationDist < STATION.dockRadius && speed < 90;
    if (state.docked) {
      ship.fuel = Math.min(SHIP.fuelMax, ship.fuel + SHIP.dockRefuel * dt);
      ship.hull = Math.min(SHIP.hullMax, ship.hull + SHIP.dockRepair * dt);
    }

    // Fuel pods drift in the dark: pick one up for a second wind.
    for (const pod of state.pods) {
      if (pod.taken) continue;
      pod.bob += dt;
      if (distance(ship.x, ship.y, pod.x, pod.y) < 34) {
        pod.taken = true;
        ship.fuel = Math.min(SHIP.fuelMax, ship.fuel + POD_FUEL);
        addLog(`Fuel pod +${POD_FUEL} fuel`, '#57e389');
        events |= EVENT_PICKUP;
      }
    }

    // Asteroids tumble on; a hit costs hull and knocks the ship clear.
    for (const rock of state.rocks) {
      rock.x += rock.vx * dt;
      rock.y += rock.vy * dt;
      rock.angle += rock.spin * dt;
      const d = distance(ship.x, ship.y, rock.x, rock.y);
      if (d < rock.radius + SHIP.radius && ship.invulnerable <= 0) {
        ship.hull -= ROCK.hitDamage;
        ship.invulnerable = SHIP.invulnerable;
        const push = Math.max(1, d);
        ship.vx += ((ship.x - rock.x) / push) * 160;
        ship.vy += ((ship.y - rock.y) / push) * 160;
        addLog('Hull strike — asteroid impact', '#ff5d5d');
        events |= EVENT_HIT;
        if (ship.hull <= 0) {
          ship.hull = 0;
          state.over = 'wrecked';
          return events | EVENT_OVER;
        }
      }
    }

    // Planets are solid: the ship slides around them instead of flying through.
    for (const body of state.bodies) {
      const d = distance(ship.x, ship.y, body.x, body.y);
      const min = body.radius + SHIP.radius;
      if (d < min && d > 0.001) {
        const nx = (ship.x - body.x) / d;
        const ny = (ship.y - body.y) / d;
        ship.x = body.x + nx * min;
        ship.y = body.y + ny * min;
        const into = ship.vx * nx + ship.vy * ny;
        if (into < 0) {
          ship.vx -= into * nx * 1.4;
          ship.vy -= into * ny * 1.4;
        }
      }
    }

    // Out of fuel and barely moving: stranded, unless the station is in reach.
    if (ship.fuel <= 0 && !state.docked) {
      if (speed < 30) {
        state.overTimer += dt;
        if (state.overTimer > 3) {
          state.over = 'stranded';
          return events | EVENT_OVER;
        }
      } else {
        state.overTimer = 0;
      }
    } else {
      state.overTimer = 0;
    }

    // Trail particles fade.
    for (let i = state.particles.length - 1; i >= 0; i -= 1) {
      const p = state.particles[i];
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.life -= dt;
      if (p.life <= 0) state.particles.splice(i, 1);
    }
    if (state.particles.length > 240) state.particles.splice(0, state.particles.length - 240);

    return events;
  }

  reset();

  return { state, reset, step, scanTarget };
}
