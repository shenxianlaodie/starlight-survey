// The canvas painter: a parallax star map with nebulae, planets that read as places, the
// survey ship with a visible thrust flame, and a big high-contrast HUD — fuel, hull, credits,
// discoveries, the discovery log, a minimap and a navigation readout — so every screenshot
// shows the whole loop at a glance even when shrunk.

import { FONT, MISSION, PALETTE, SCAN, SHIP, STATION, VIEW, WORLD } from './config.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';
export const SCREEN_COMPLETE = 'complete';

/** Deterministic 0..1 hash from two numbers, for craters, rocks and stars. */
function hash(a, b) {
  const s = Math.sin(a * 127.1 + b * 311.7) * 43758.5453;
  return s - Math.floor(s);
}

const STARS = [];
for (let i = 0; i < 320; i += 1) {
  STARS.push({
    x: hash(i, 1) * WORLD.width,
    y: hash(i, 2) * WORLD.height,
    r: 0.6 + hash(i, 3) * 1.6,
    a: 0.35 + hash(i, 4) * 0.65,
  });
}
const DUST = [];
for (let i = 0; i < 140; i += 1) {
  DUST.push({ x: hash(i, 11) * VIEW.width, y: hash(i, 12) * VIEW.height, r: 0.5 + hash(i, 13) * 1.2 });
}
const NEBULAE = [
  { x: 700, y: 600, r: 520, color: PALETTE.nebulaA },
  { x: 2500, y: 1900, r: 620, color: PALETTE.nebulaB },
  { x: 1600, y: 1200, r: 460, color: '#1c1440' },
];

function panel(ctx, x, y, w, h) {
  ctx.fillStyle = PALETTE.panel;
  ctx.strokeStyle = PALETTE.panelEdge;
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 10);
  ctx.fill();
  ctx.stroke();
}

function bar(ctx, x, y, w, h, frac, color, bg) {
  ctx.fillStyle = bg;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 5);
  ctx.fill();
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.roundRect(x, y, Math.max(4, w * Math.max(0, Math.min(1, frac))), h, 5);
  ctx.fill();
}

function label(ctx, text, x, y, size, color, align = 'left') {
  ctx.font = `700 ${size}px ${FONT}`;
  ctx.fillStyle = color;
  ctx.textAlign = align;
  ctx.textBaseline = 'alphabetic';
  ctx.fillText(text, x, y);
}

function planetSeed(body) {
  let s = 0;
  for (const c of body.id) s = (s * 31 + c.charCodeAt(0)) >>> 0;
  return s;
}

function drawPlanet(ctx, body, time, cam) {
  const g = ctx.createRadialGradient(
    body.x - body.radius * 0.35, body.y - body.radius * 0.35, body.radius * 0.1,
    body.x, body.y, body.radius,
  );
  g.addColorStop(0, body.light);
  g.addColorStop(0.55, body.body);
  g.addColorStop(1, body.dark);
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(body.x, body.y, body.radius, 0, Math.PI * 2);
  ctx.fill();
  // Atmosphere glow.
  ctx.strokeStyle = body.glow;
  ctx.globalAlpha = 0.55;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(body.x, body.y, body.radius + 2, 0, Math.PI * 2);
  ctx.stroke();
  ctx.globalAlpha = 1;
  // Surface marks: craters on rock worlds, bands on the gas giant.
  const seed = planetSeed(body);
  ctx.save();
  ctx.beginPath();
  ctx.arc(body.x, body.y, body.radius, 0, Math.PI * 2);
  ctx.clip();
  if (body.rings) {
    ctx.fillStyle = 'rgba(244, 212, 136, 0.35)';
    for (let i = -2; i <= 2; i += 1) {
      ctx.fillRect(body.x - body.radius, body.y + i * 9 - 2, body.radius * 2, 4);
    }
  } else {
    ctx.fillStyle = 'rgba(0, 0, 0, 0.25)';
    for (let i = 0; i < 6; i += 1) {
      const a = hash(seed, i) * Math.PI * 2;
      const d = hash(seed, i + 20) * body.radius * 0.6;
      const r = 5 + hash(seed, i + 40) * 11;
      ctx.beginPath();
      ctx.arc(body.x + Math.cos(a) * d, body.y + Math.sin(a) * d, r, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.restore();
  if (body.rings) {
    ctx.save();
    ctx.translate(body.x, body.y);
    ctx.rotate(-0.35);
    ctx.strokeStyle = 'rgba(244, 212, 136, 0.75)';
    ctx.lineWidth = 7;
    ctx.beginPath();
    ctx.ellipse(0, 0, body.radius * 1.7, body.radius * 0.42, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(244, 212, 136, 0.35)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.ellipse(0, 0, body.radius * 1.95, body.radius * 0.5, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }
  // Name tag under the body, only while it is still unscanned (a goal) or just found —
  // and only when the body sits well inside the view, so the tag never collides with a HUD panel.
  const sx = body.x - cam.x;
  const sy = body.y - cam.y;
  if (sx > 110 && sx < VIEW.width - 110 && sy > 150 && sy < VIEW.height - 60) {
    ctx.font = `700 17px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.fillStyle = body.scanned ? 'rgba(238, 243, 255, 0.75)' : body.glow;
    ctx.fillText(body.scanned ? `✓ ${body.name}` : body.name, body.x, body.y + body.radius + 24);
    if (!body.scanned) {
      ctx.font = `600 13px ${FONT}`;
      ctx.fillStyle = PALETTE.muted;
      ctx.fillText(body.sub, body.x, body.y + body.radius + 42);
    }
  }
  void time;
}

function drawAnomaly(ctx, body, time, cam) {
  if (body.id === 'wreck') {
    ctx.save();
    ctx.translate(body.x, body.y);
    ctx.rotate(0.5);
    ctx.fillStyle = body.body;
    ctx.fillRect(-26, -8, 52, 16);
    ctx.fillStyle = body.dark;
    ctx.fillRect(8, -14, 18, 8);
    ctx.fillStyle = body.light;
    ctx.fillRect(-26, -8, 10, 16);
    ctx.restore();
  } else if (body.id === 'comet') {
    const tail = 70 + Math.sin(time * 2) * 8;
    const grad = ctx.createLinearGradient(body.x, body.y, body.x - tail, body.y - tail * 0.4);
    grad.addColorStop(0, 'rgba(143, 232, 216, 0.8)');
    grad.addColorStop(1, 'rgba(143, 232, 216, 0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(body.x, body.y);
    ctx.lineTo(body.x - tail, body.y - tail * 0.4 - 12);
    ctx.lineTo(body.x - tail, body.y - tail * 0.4 + 12);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = body.light;
    ctx.beginPath();
    ctx.arc(body.x, body.y, 12, 0, Math.PI * 2);
    ctx.fill();
  } else {
    const pulse = 1 + Math.sin(time * 3) * 0.15;
    ctx.save();
    ctx.translate(body.x, body.y);
    ctx.rotate(Math.PI / 4);
    ctx.strokeStyle = body.glow;
    ctx.lineWidth = 3;
    ctx.strokeRect(-14 * pulse, -14 * pulse, 28 * pulse, 28 * pulse);
    ctx.fillStyle = body.light;
    ctx.fillRect(-5, -5, 10, 10);
    ctx.restore();
  }
  const sx = body.x - cam.x;
  const sy = body.y - cam.y;
  if (sx > 110 && sx < VIEW.width - 110 && sy > 150 && sy < VIEW.height - 60) {
    ctx.font = `700 17px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.fillStyle = body.scanned ? 'rgba(238, 243, 255, 0.75)' : body.glow;
    ctx.fillText(body.scanned ? `✓ ${body.name}` : body.name, body.x, body.y + body.radius + 24);
  }
}

function drawStation(ctx, time, cam) {
  const x = STATION.x;
  const y = STATION.y;
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(time * 0.15);
  ctx.strokeStyle = '#c7d2e8';
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.arc(0, 0, STATION.radius - 12, 0, Math.PI * 2);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(199, 210, 232, 0.6)';
  ctx.lineWidth = 3;
  for (let i = 0; i < 4; i += 1) {
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(Math.cos((i * Math.PI) / 2) * (STATION.radius - 12), Math.sin((i * Math.PI) / 2) * (STATION.radius - 12));
    ctx.stroke();
  }
  ctx.restore();
  ctx.fillStyle = '#e8eefc';
  ctx.beginPath();
  ctx.arc(x, y, 16, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#5a6b8c';
  ctx.beginPath();
  ctx.arc(x, y, 8, 0, Math.PI * 2);
  ctx.fill();
  const sx = x - cam.x;
  const sy = y - cam.y;
  if (sx > 110 && sx < VIEW.width - 110 && sy > 150 && sy < VIEW.height - 60) {
    ctx.font = `700 17px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.fillStyle = '#c7d2e8';
    ctx.fillText(STATION.name, x, y + STATION.radius + 24);
    ctx.font = `600 13px ${FONT}`;
    ctx.fillStyle = PALETTE.muted;
    ctx.fillText('Refuel · Repair', x, y + STATION.radius + 42);
  }
}

function drawRock(ctx, rock) {
  ctx.save();
  ctx.translate(rock.x, rock.y);
  ctx.rotate(rock.angle);
  ctx.fillStyle = '#6b6258';
  ctx.strokeStyle = '#4a443c';
  ctx.lineWidth = 2;
  ctx.beginPath();
  for (let i = 0; i < 7; i += 1) {
    const a = (i / 7) * Math.PI * 2;
    const r = rock.radius * (0.72 + 0.28 * hash(rock.seed, i));
    if (i === 0) ctx.moveTo(Math.cos(a) * r, Math.sin(a) * r);
    else ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
  }
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.restore();
}

function drawShip(ctx, ship, thrusting, time) {
  ctx.save();
  ctx.translate(ship.x, ship.y);
  ctx.rotate(ship.angle);
  if (thrusting) {
    const flick = 26 + Math.sin(time * 40) * 6;
    const flame = ctx.createLinearGradient(-SHIP.radius, 0, -SHIP.radius - flick, 0);
    flame.addColorStop(0, '#ffd75e');
    flame.addColorStop(0.5, '#ff8c42');
    flame.addColorStop(1, 'rgba(255, 92, 32, 0)');
    ctx.fillStyle = flame;
    ctx.beginPath();
    ctx.moveTo(-SHIP.radius + 4, -7);
    ctx.lineTo(-SHIP.radius - flick, 0);
    ctx.lineTo(-SHIP.radius + 4, 7);
    ctx.closePath();
    ctx.fill();
  }
  if (ship.invulnerable > 0 && Math.floor(time * 10) % 2 === 0) ctx.globalAlpha = 0.45;
  ctx.fillStyle = PALETTE.ship;
  ctx.strokeStyle = PALETTE.shipAccent;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(SHIP.radius + 8, 0);
  ctx.lineTo(-SHIP.radius, -11);
  ctx.lineTo(-SHIP.radius + 6, 0);
  ctx.lineTo(-SHIP.radius, 11);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = PALETTE.scan;
  ctx.beginPath();
  ctx.arc(4, 0, 4, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawHud(ctx, state) {
  const ship = state.ship;
  const sol = Math.floor(state.time / MISSION.secondsPerSol) + 1;
  const clock = `${String(Math.floor(state.time / 60)).padStart(2, '0')}:${String(Math.floor(state.time % 60)).padStart(2, '0')}`;
  const lowFuel = ship.fuel < 25;

  // Top-left: fuel and hull.
  panel(ctx, 16, 14, 300, 96);
  label(ctx, 'FUEL', 30, 40, 15, PALETTE.muted);
  bar(ctx, 30, 48, 200, 18, ship.fuel / 100, lowFuel ? PALETTE.danger : PALETTE.fuel, 'rgba(255,255,255,0.12)');
  label(ctx, `${Math.round(ship.fuel)}`, 240, 66, 24, lowFuel ? PALETTE.danger : PALETTE.text);
  label(ctx, 'HULL', 30, 92, 15, PALETTE.muted);
  bar(ctx, 30, 98, 200, 10, ship.hull / 100, PALETTE.hull, 'rgba(255,255,255,0.12)');
  if (lowFuel) label(ctx, 'LOW FUEL', 240, 108, 15, PALETTE.danger);

  // Top-centre: mission clock and navigation.
  panel(ctx, 440, 14, 400, 96);
  label(ctx, `SOL ${sol}  ·  ${clock}`, 640, 44, 22, PALETTE.text, 'center');
  const nav = state.nav ? state.bodies.find((b) => b.id === state.nav) : null;
  if (nav) {
    const dist = Math.round(Math.hypot(nav.x - ship.x, nav.y - ship.y) / 10);
    label(ctx, `NAV ▸ ${nav.name} — ${dist}u`, 640, 76, 18, nav.glow, 'center');
    label(ctx, `est. fuel ${Math.max(1, Math.round(dist / 60))}`, 640, 98, 14, PALETTE.muted, 'center');
  } else {
    label(ctx, 'Click a planet to navigate', 640, 76, 18, PALETTE.muted, 'center');
  }

  // Top-right: credits and discoveries.
  panel(ctx, 964, 14, 300, 96);
  label(ctx, 'CREDITS', 980, 40, 15, PALETTE.muted);
  label(ctx, `${state.credits}`, 980, 68, 30, PALETTE.credits);
  label(ctx, `DISCOVERIES  ${state.discoveries}/9`, 1248, 40, 15, PALETTE.muted, 'right');
  for (let i = 0; i < 9; i += 1) {
    ctx.fillStyle = i < state.discoveries ? PALETTE.scan : 'rgba(255,255,255,0.18)';
    ctx.beginPath();
    ctx.arc(1012 + i * 26, 88, 8, 0, Math.PI * 2);
    ctx.fill();
  }

  // Right: the discovery log, clipped to its panel so no entry can run past the edge.
  panel(ctx, 964, 122, 300, 158);
  label(ctx, 'DISCOVERY LOG', 980, 148, 15, PALETTE.muted);
  ctx.save();
  ctx.beginPath();
  ctx.rect(968, 152, 292, 124);
  ctx.clip();
  ctx.font = `600 15px ${FONT}`;
  state.log.slice(-4).forEach((entry, i) => {
    ctx.fillStyle = entry.color;
    ctx.beginPath();
    ctx.arc(988, 164 + i * 28, 5, 0, Math.PI * 2);
    ctx.fill();
    // Trim a long entry to the panel instead of letting it run past the edge.
    let text = entry.text;
    while (ctx.measureText(text).width > 252 && text.length > 4) {
      text = `${text.slice(0, -2)}…`;
    }
    ctx.fillStyle = PALETTE.text;
    ctx.textAlign = 'left';
    ctx.fillText(text, 1000, 170 + i * 28);
  });
  ctx.restore();

  // Bottom-left: the minimap.
  const mapW = 220;
  const mapH = 150;
  const mapX = 16;
  const mapY = VIEW.height - mapH - 16;
  panel(ctx, mapX, mapY, mapW, mapH);
  const sx = mapW / WORLD.width;
  const sy = mapH / WORLD.height;
  ctx.fillStyle = 'rgba(4, 6, 15, 0.6)';
  ctx.fillRect(mapX + 4, mapY + 4, mapW - 8, mapH - 8);
  for (const body of state.bodies) {
    ctx.fillStyle = body.scanned ? 'rgba(238,243,255,0.5)' : body.glow;
    ctx.beginPath();
    ctx.arc(mapX + body.x * sx, mapY + body.y * sy, body.kind === 'planet' ? 5 : 3.5, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(mapX + STATION.x * sx - 3, mapY + STATION.y * sy - 3, 6, 6);
  ctx.strokeStyle = 'rgba(238, 243, 255, 0.5)';
  ctx.lineWidth = 1;
  const viewX = Math.max(mapX + 4, Math.min(mapX + mapW - 4 - 1280 * sx, mapX + (ship.x - 640) * sx));
  const viewY = Math.max(mapY + 4, Math.min(mapY + mapH - 4 - 720 * sy, mapY + (ship.y - 360) * sy));
  ctx.strokeRect(viewX, viewY, 1280 * sx, 720 * sy);
  ctx.fillStyle = '#ffffff';
  ctx.save();
  ctx.translate(mapX + ship.x * sx, mapY + ship.y * sy);
  ctx.rotate(ship.angle);
  ctx.beginPath();
  ctx.moveTo(7, 0);
  ctx.lineTo(-5, -4);
  ctx.lineTo(-5, 4);
  ctx.closePath();
  ctx.fill();
  ctx.restore();

  // Bottom-centre: controls.
  ctx.font = `600 15px ${FONT}`;
  ctx.fillStyle = 'rgba(238, 243, 255, 0.65)';
  ctx.textAlign = 'center';
  ctx.fillText('WASD / arrows — thrust    E — scan    Click a planet — navigate    P — pause', VIEW.width / 2, VIEW.height - 20);

  if (state.docked) {
    label(ctx, 'DOCKED — REFUELLING', VIEW.width / 2, 150, 24, PALETTE.hull, 'center');
  }
  if (state.scan.active && state.scan.target) {
    label(ctx, `SCANNING ${state.scan.target.name.toUpperCase()}…`, VIEW.width / 2, 132, 26, PALETTE.scan, 'center');
  }
}

function drawScanFx(ctx, state) {
  const scan = state.scan;
  if (!scan.active || !scan.target) return;
  const t = scan.target;
  const p = scan.t / SCAN.channel;
  ctx.strokeStyle = PALETTE.scan;
  ctx.globalAlpha = 0.9;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(t.x, t.y, t.radius + 20 + p * 130, 0, Math.PI * 2);
  ctx.stroke();
  ctx.globalAlpha = 0.35 + p * 0.4;
  ctx.beginPath();
  ctx.arc(t.x, t.y, t.radius + 6, -Math.PI / 2, -Math.PI / 2 + p * Math.PI * 2);
  ctx.stroke();
  ctx.globalAlpha = 1;
  ctx.beginPath();
  ctx.moveTo(state.ship.x, state.ship.y);
  ctx.lineTo(t.x, t.y);
  ctx.strokeStyle = 'rgba(127, 212, 255, 0.5)';
  ctx.lineWidth = 2;
  ctx.stroke();
}

function overlay(ctx, title, lines, accent) {
  ctx.fillStyle = 'rgba(3, 5, 12, 0.72)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  label(ctx, title, VIEW.width / 2, 300, 56, accent, 'center');
  lines.forEach((line, i) => {
    label(ctx, line, VIEW.width / 2, 350 + i * 34, 22, PALETTE.text, 'center');
  });
}

/** Convert a screen-space point (in logical 1280x720 pixels) to world coordinates. */
export function screenToWorld(state, sx, sy) {
  const ship = state.ship;
  const camX = Math.max(0, Math.min(WORLD.width - VIEW.width, ship.x - VIEW.width / 2));
  const camY = Math.max(0, Math.min(WORLD.height - VIEW.height, ship.y - VIEW.height / 2));
  return { x: sx + camX, y: sy + camY };
}

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  const scale = { x: 1, y: 1 };

  function resize() {
    const rect = canvas.getBoundingClientRect();
    const w = Math.max(1, Math.floor(rect.width));
    const h = Math.max(1, Math.floor(rect.height));
    if (canvas.width !== w || canvas.height !== h) {
      canvas.width = w;
      canvas.height = h;
    }
    scale.x = canvas.width / VIEW.width;
    scale.y = canvas.height / VIEW.height;
  }

  function draw(state, screen, best, fx) {
    resize();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = PALETTE.space;
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.scale(scale.x, scale.y);

    const ship = state.ship;
    const cam = {
      x: Math.max(0, Math.min(WORLD.width - VIEW.width, ship.x - VIEW.width / 2)),
      y: Math.max(0, Math.min(WORLD.height - VIEW.height, ship.y - VIEW.height / 2)),
    };
    // Parallax dust.
    ctx.fillStyle = '#ffffff';
    for (const d of DUST) {
      const x = (((d.x - cam.x * 0.3) % VIEW.width) + VIEW.width) % VIEW.width;
      const y = (((d.y - cam.y * 0.3) % VIEW.height) + VIEW.height) % VIEW.height;
      ctx.globalAlpha = 0.5;
      ctx.beginPath();
      ctx.arc(x, y, d.r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;

    ctx.save();
    ctx.translate(-cam.x, -cam.y);
    for (const neb of NEBULAE) {
      const g = ctx.createRadialGradient(neb.x, neb.y, 0, neb.x, neb.y, neb.r);
      g.addColorStop(0, neb.color);
      g.addColorStop(1, 'rgba(4, 6, 15, 0)');
      ctx.globalAlpha = 0.55;
      ctx.fillStyle = g;
      ctx.fillRect(neb.x - neb.r, neb.y - neb.r, neb.r * 2, neb.r * 2);
    }
    ctx.globalAlpha = 1;
    for (const s of STARS) {
      ctx.globalAlpha = s.a;
      ctx.fillStyle = '#dfe8ff';
      ctx.beginPath();
      ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;

    drawStation(ctx, state.time, cam);
    for (const body of state.bodies) {
      if (body.kind === 'planet') drawPlanet(ctx, body, state.time, cam);
      else drawAnomaly(ctx, body, state.time, cam);
    }
    for (const pod of state.pods) {
      if (pod.taken) continue;
      const bob = Math.sin(pod.bob) * 4;
      ctx.fillStyle = '#57e389';
      ctx.beginPath();
      ctx.arc(pod.x, pod.y + bob, 11, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#0c2b18';
      ctx.font = `700 13px ${FONT}`;
      ctx.textAlign = 'center';
      ctx.fillText('F', pod.x, pod.y + bob + 5);
    }
    for (const rock of state.rocks) drawRock(ctx, rock);
    for (const p of state.particles) {
      ctx.globalAlpha = Math.max(0, p.life / p.maxLife) * 0.8;
      ctx.fillStyle = '#ffb37a';
      ctx.beginPath();
      ctx.arc(p.x, p.y, 3, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
    drawShip(ctx, ship, fx.thrusting, state.time);
    drawScanFx(ctx, state);
    ctx.restore();

    // Navigation arrow when the target is off-screen.
    const nav = state.nav ? state.bodies.find((b) => b.id === state.nav) : null;
    if (nav && screen === SCREEN_PLAY) {
      const sx = nav.x - cam.x;
      const sy = nav.y - cam.y;
      if (sx < 60 || sx > VIEW.width - 60 || sy < 130 || sy > VIEW.height - 60) {
        const cx = VIEW.width / 2;
        const cy = VIEW.height / 2;
        const a = Math.atan2(sy - cy, sx - cx);
        const ex = cx + Math.cos(a) * 420;
        const ey = cy + Math.sin(a) * 240;
        ctx.save();
        ctx.translate(ex, ey);
        ctx.rotate(a);
        ctx.fillStyle = nav.glow;
        ctx.beginPath();
        ctx.moveTo(18, 0);
        ctx.lineTo(-10, -12);
        ctx.lineTo(-10, 12);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      }
    }

    if (screen === SCREEN_PLAY || screen === SCREEN_PAUSED) drawHud(ctx, state);

    if (screen === SCREEN_TITLE) {
      overlay(ctx, 'STARLIGHT SURVEY', [
        'Chart nine worlds. Mind your fuel.',
        `Best score: ${best}`,
        'PRESS SPACE OR CLICK TO LAUNCH',
      ], PALETTE.scan);
    } else if (screen === SCREEN_PAUSED) {
      overlay(ctx, 'PAUSED', ['Press P to keep flying'], PALETTE.text);
    } else if (screen === SCREEN_OVER) {
      const stranded = state.over === 'stranded';
      overlay(ctx, stranded ? 'OUT OF FUEL' : 'HULL BREACHED', [
        stranded ? 'Stranded in the dark — the survey ends here.' : 'The ship came apart on the rocks.',
        `Discoveries ${state.discoveries}/9 · Credits ${state.credits}`,
        'PRESS SPACE TO FLY AGAIN',
      ], PALETTE.danger);
    } else if (screen === SCREEN_COMPLETE) {
      const score = state.credits + Math.round(ship.fuel) * MISSION.fuelBonus;
      overlay(ctx, 'SURVEY COMPLETE ★', [
        `All nine targets charted in ${Math.floor(state.time / 60)}:${String(Math.floor(state.time % 60)).padStart(2, '0')}`,
        `Credits ${state.credits} · Fuel bonus ${Math.round(ship.fuel) * MISSION.fuelBonus} · Score ${score}`,
        'PRESS SPACE TO FLY AGAIN',
      ], PALETTE.credits);
    }
  }

  return { draw };
}
