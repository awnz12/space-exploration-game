// render.js — everything the canvas draws: parallax starfield, nebula, planets with
// their own weather, the station, belts, anomalies, and the Kestrel with its plume.
// The look is flat shapes, gradients and glow: places you can read in one frame.

import { SHIP_RADIUS } from './ship.js';
import { SCAN_RADIUS, SKIM_OUTER } from './survey.js';

export function createParticles() {
  const pool = [];
  return {
    list: pool,
    spawn(x, y, vx, vy, life, size, color) {
      if (pool.length > 420) pool.shift();
      pool.push({ x, y, vx, vy, life, maxLife: life, size, color });
    },
    step(dt) {
      for (let i = pool.length - 1; i >= 0; i--) {
        const p = pool[i];
        p.life -= dt;
        if (p.life <= 0) { pool.splice(i, 1); continue; }
        p.x += p.vx * dt;
        p.y += p.vy * dt;
      }
    },
  };
}

function makeStars(seed, count, size) {
  const stars = [];
  let s = seed >>> 0 || 7;
  const rnd = () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
  for (let i = 0; i < count; i++) {
    stars.push({ x: rnd() * 9200 - 4600, y: rnd() * 9200 - 4600, r: rnd() * size + 0.4, tw: rnd() * Math.PI * 2 });
  }
  return stars;
}

const NEBULAE = [
  { x: -2600, y: -1800, r: 1500, color: 'rgba(64, 60, 160, 0.20)' },
  { x: 2400, y: 1200, r: 1700, color: 'rgba(20, 110, 120, 0.16)' },
  { x: 400, y: 3100, r: 1300, color: 'rgba(130, 60, 110, 0.14)' },
  { x: -800, y: -3400, r: 1200, color: 'rgba(40, 80, 150, 0.15)' },
];

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  const farStars = makeStars(1234, 380, 1.1);
  const nearStars = makeStars(987, 220, 1.9);

  function drawStars(stars, camX, camY, depth, time, w, h) {
    ctx.fillStyle = '#ffffff';
    for (const star of stars) {
      const sx = star.x - camX * depth + 4600 * (1 - depth);
      const sy = star.y - camY * depth + 4600 * (1 - depth);
      const wrappedX = ((sx % (w + 80)) + w + 80) % (w + 80) - 40;
      const wrappedY = ((sy % (h + 80)) + h + 80) % (h + 80) - 40;
      const alpha = 0.35 + 0.3 * Math.sin(time * 1.4 + star.tw);
      ctx.globalAlpha = Math.max(0.08, alpha);
      ctx.fillRect(wrappedX, wrappedY, star.r, star.r);
    }
    ctx.globalAlpha = 1;
  }

  function planetBody(p, sx, sy) {
    const grad = ctx.createRadialGradient(sx - p.radius * 0.35, sy - p.radius * 0.4, p.radius * 0.15, sx, sy, p.radius);
    grad.addColorStop(0, p.glow);
    grad.addColorStop(0.55, p.base);
    grad.addColorStop(1, 'rgba(4, 8, 18, 0.9)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(sx, sy, p.radius, 0, Math.PI * 2);
    ctx.fill();

    ctx.save();
    ctx.beginPath();
    ctx.arc(sx, sy, p.radius, 0, Math.PI * 2);
    ctx.clip();
    if (p.kind === 'ocean' || p.kind === 'verdant' || p.kind === 'jungle') {
      ctx.fillStyle = 'rgba(255,255,255,0.10)';
      for (let i = 0; i < 5; i++) {
        const bx = sx + Math.sin(i * 2.4 + p.x) * p.radius * 0.5;
        const by = sy + Math.cos(i * 1.9 + p.y) * p.radius * 0.45;
        ctx.beginPath();
        ctx.ellipse(bx, by, p.radius * 0.36, p.radius * 0.09, i, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.fillStyle = 'rgba(10, 30, 60, 0.14)';
      for (let i = 0; i < 3; i++) {
        const bx = sx + Math.cos(i * 3.3 + p.y) * p.radius * 0.45;
        const by = sy + Math.sin(i * 2.1 + p.x) * p.radius * 0.5;
        ctx.beginPath();
        ctx.ellipse(bx, by, p.radius * 0.3, p.radius * 0.12, i * 2, 0, Math.PI * 2);
        ctx.fill();
      }
    } else if (p.kind === 'ember') {
      ctx.strokeStyle = 'rgba(255, 120, 50, 0.65)';
      ctx.lineWidth = 2.4;
      for (let i = 0; i < 4; i++) {
        ctx.beginPath();
        ctx.arc(sx + Math.sin(i * 1.7 + p.x) * p.radius * 0.4, sy + Math.cos(i * 2.2) * p.radius * 0.4, p.radius * (0.2 + i * 0.07), i, i + 2.1);
        ctx.stroke();
      }
    } else if (p.kind === 'ice') {
      ctx.fillStyle = 'rgba(255,255,255,0.55)';
      ctx.beginPath();
      ctx.ellipse(sx, sy - p.radius * 0.78, p.radius * 0.52, p.radius * 0.24, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.ellipse(sx + p.radius * 0.2, sy + p.radius * 0.8, p.radius * 0.4, p.radius * 0.18, 0, 0, Math.PI * 2);
      ctx.fill();
    } else if (p.kind === 'desert') {
      ctx.fillStyle = 'rgba(120, 74, 20, 0.25)';
      for (let i = 0; i < 4; i++) {
        ctx.fillRect(sx - p.radius, sy - p.radius * 0.6 + i * p.radius * 0.36, p.radius * 2, p.radius * 0.13);
      }
    } else if (p.kind === 'crystal') {
      ctx.strokeStyle = 'rgba(240, 230, 255, 0.5)';
      ctx.lineWidth = 1.6;
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2 + p.x;
        ctx.beginPath();
        ctx.moveTo(sx, sy);
        ctx.lineTo(sx + Math.cos(a) * p.radius, sy + Math.sin(a) * p.radius);
        ctx.stroke();
      }
    } else if (p.kind === 'ashen') {
      ctx.fillStyle = 'rgba(30, 36, 44, 0.35)';
      for (let i = 0; i < 5; i++) {
        ctx.beginPath();
        ctx.arc(sx + Math.sin(i * 3.1 + p.y) * p.radius * 0.55, sy + Math.cos(i * 2.6 + p.x) * p.radius * 0.5, p.radius * 0.14, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    // night side shade
    const shade = ctx.createLinearGradient(sx - p.radius, sy, sx + p.radius, sy);
    shade.addColorStop(0.55, 'rgba(0,0,0,0)');
    shade.addColorStop(1, 'rgba(2, 4, 10, 0.5)');
    ctx.fillStyle = shade;
    ctx.fillRect(sx - p.radius, sy - p.radius, p.radius * 2, p.radius * 2);
    ctx.restore();

    if (p.ringed) {
      ctx.strokeStyle = 'rgba(220, 230, 255, 0.5)';
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.ellipse(sx, sy, p.radius * 1.5, p.radius * 0.42, -0.32, 0, Math.PI * 2);
      ctx.stroke();
      ctx.strokeStyle = 'rgba(220, 230, 255, 0.25)';
      ctx.lineWidth = 10;
      ctx.beginPath();
      ctx.ellipse(sx, sy, p.radius * 1.68, p.radius * 0.48, -0.32, 0, Math.PI * 2);
      ctx.stroke();
    }
    if (p.surveyed) {
      ctx.strokeStyle = 'rgba(125, 240, 212, 0.85)';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(sx, sy, p.radius + 9, 0, Math.PI * 2);
      ctx.stroke();
    }
  }

  function giantBody(g, sx, sy) {
    const bands = ['rgba(255,255,255,0.13)', 'rgba(0,0,0,0.13)'];
    const grad = ctx.createRadialGradient(sx - g.radius * 0.3, sy - g.radius * 0.35, g.radius * 0.2, sx, sy, g.radius);
    grad.addColorStop(0, g.glow);
    grad.addColorStop(0.4, g.base);
    grad.addColorStop(1, 'rgba(4, 8, 18, 0.92)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(sx, sy, g.radius, 0, Math.PI * 2);
    ctx.fill();
    ctx.save();
    ctx.beginPath();
    ctx.arc(sx, sy, g.radius, 0, Math.PI * 2);
    ctx.clip();
    for (let i = 0; i < 7; i++) {
      ctx.fillStyle = bands[i % 2];
      ctx.fillRect(sx - g.radius, sy - g.radius + i * (g.radius * 2 / 7), g.radius * 2, g.radius * 2 / 7);
    }
    ctx.fillStyle = 'rgba(255, 210, 160, 0.35)';
    ctx.beginPath();
    ctx.ellipse(sx + g.radius * 0.3, sy + g.radius * 0.18, g.radius * 0.22, g.radius * 0.1, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  function stationBody(st, sx, sy, time) {
    ctx.save();
    ctx.translate(sx, sy);
    ctx.strokeStyle = 'rgba(190, 210, 240, 0.9)';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.arc(0, 0, st.radius, time * 0.12, time * 0.12 + Math.PI * 1.5);
    ctx.stroke();
    ctx.fillStyle = '#aebfd9';
    ctx.beginPath();
    ctx.arc(0, 0, 17, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffd9a0';
    for (let i = 0; i < 4; i++) {
      const a = time * 0.12 + i * (Math.PI / 2);
      ctx.beginPath();
      ctx.arc(Math.cos(a) * st.radius, Math.sin(a) * st.radius, 4, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  function anomalyBody(a, sx, sy, time) {
    const pulse = 0.6 + 0.4 * Math.sin(time * 2.4);
    ctx.save();
    ctx.translate(sx, sy);
    if (a.kind === 'derelict') {
      ctx.rotate(0.6);
      ctx.fillStyle = '#5d6a7d';
      ctx.beginPath();
      ctx.moveTo(-46, 0); ctx.lineTo(-10, -13); ctx.lineTo(38, -7); ctx.lineTo(50, 0); ctx.lineTo(38, 9); ctx.lineTo(-12, 14);
      ctx.closePath(); ctx.fill();
      ctx.fillStyle = 'rgba(125, 240, 212, ' + (0.5 * pulse) + ')';
      ctx.fillRect(8, -3, 5, 5);
    } else if (a.kind === 'monolith') {
      ctx.fillStyle = '#0a0d14';
      ctx.fillRect(-11, -30, 22, 60);
      ctx.strokeStyle = 'rgba(190, 160, 255, ' + (0.4 + 0.4 * pulse) + ')';
      ctx.lineWidth = 2;
      ctx.strokeRect(-11, -30, 22, 60);
    } else if (a.kind === 'garden') {
      for (let i = 0; i < 9; i++) {
        const ang = i * 2.4, rr = 8 + (i % 4) * 7;
        ctx.fillStyle = 'rgba(160, 240, 255, ' + (0.35 + 0.4 * pulse) + ')';
        ctx.beginPath();
        ctx.arc(Math.cos(ang) * rr, Math.sin(ang) * rr, 3.4, 0, Math.PI * 2);
        ctx.fill();
      }
    } else {
      ctx.fillStyle = '#8a6f3c';
      ctx.fillRect(-15, -11, 30, 22);
      ctx.fillStyle = 'rgba(255, 217, 160, ' + (0.4 + 0.5 * pulse) + ')';
      ctx.beginPath();
      ctx.arc(0, -18, 4.5, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  function shipBody(ship, sx, sy, time) {
    ctx.save();
    ctx.translate(sx, sy);
    ctx.rotate(ship.angle);
    if (ship.plume > 0.03) {
      const flicker = 0.85 + 0.3 * Math.sin(time * 41);
      const len = (26 + 15 * flicker) * ship.plume;
      const plumeGrad = ctx.createLinearGradient(-SHIP_RADIUS, 0, -SHIP_RADIUS - len, 0);
      plumeGrad.addColorStop(0, 'rgba(255, 230, 170, 0.95)');
      plumeGrad.addColorStop(0.4, 'rgba(255, 140, 60, 0.75)');
      plumeGrad.addColorStop(1, 'rgba(255, 80, 40, 0)');
      ctx.fillStyle = plumeGrad;
      ctx.beginPath();
      ctx.moveTo(-SHIP_RADIUS + 2, -6);
      ctx.lineTo(-SHIP_RADIUS - len, 0);
      ctx.lineTo(-SHIP_RADIUS + 2, 6);
      ctx.closePath();
      ctx.fill();
    }
    // swept wings
    ctx.fillStyle = '#2b4a67';
    ctx.beginPath();
    ctx.moveTo(-4, 0); ctx.lineTo(-17, -16); ctx.lineTo(-11, -4); ctx.lineTo(-17, 16);
    ctx.closePath(); ctx.fill();
    // hull: a sleek teal dart with an orange spine stripe
    const hullGrad = ctx.createLinearGradient(0, -9, 0, 9);
    hullGrad.addColorStop(0, '#7fd4d9');
    hullGrad.addColorStop(0.5, '#3d8fa8');
    hullGrad.addColorStop(1, '#1f5d75');
    ctx.fillStyle = hullGrad;
    ctx.beginPath();
    ctx.moveTo(21, 0); ctx.lineTo(4, -8); ctx.lineTo(-14, -6); ctx.lineTo(-17, 0); ctx.lineTo(-14, 6); ctx.lineTo(4, 8);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#ff9d3c';
    ctx.fillRect(-10, -1.6, 17, 3.2);
    ctx.fillStyle = '#eaffff';
    ctx.beginPath();
    ctx.arc(9, 0, 3.4, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  function label(text, sx, sy, color) {
    ctx.font = '600 13px "Segoe UI", Arial, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = 'rgba(3, 6, 14, 0.55)';
    const w = ctx.measureText(text).width;
    ctx.fillRect(sx - w / 2 - 6, sy - 11, w + 12, 17);
    ctx.fillStyle = color;
    ctx.fillText(text, sx, sy + 2);
  }

  function draw(state) {
    const { sector, ship, survey, camX, camY, time, particles, target, scan } = state;
    const w = canvas.width, h = canvas.height;
    ctx.fillStyle = '#050914';
    ctx.fillRect(0, 0, w, h);

    for (const neb of NEBULAE) {
      const sx = neb.x - camX, sy = neb.y - camY;
      const g = ctx.createRadialGradient(sx, sy, 0, sx, sy, neb.r);
      g.addColorStop(0, neb.color);
      g.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = g;
      ctx.fillRect(sx - neb.r, sy - neb.r, neb.r * 2, neb.r * 2);
    }
    drawStars(farStars, camX, camY, 0.35, time, w, h);
    drawStars(nearStars, camX, camY, 0.65, time, w, h);

    const toScreenX = (x) => x - camX + w / 2;
    const toScreenY = (y) => y - camY + h / 2;
    const onScreen = (x, y, r) => {
      const sx = toScreenX(x), sy = toScreenY(y);
      return sx > -r * 2 && sx < w + r * 2 && sy > -r * 2 && sy < h + r * 2;
    };

    // asteroid belts
    for (const belt of sector.belts) {
      for (const rock of belt.rocks) {
        if (!onScreen(rock.x, rock.y, 60)) continue;
        const sx = toScreenX(rock.x), sy = toScreenY(rock.y);
        ctx.save();
        ctx.translate(sx, sy);
        ctx.rotate(rock.spin);
        ctx.fillStyle = rock.mined ? 'rgba(90, 98, 112, 0.35)' : '#79828f';
        ctx.beginPath();
        for (let i = 0; i < 7; i++) {
          const a = (i / 7) * Math.PI * 2;
          const rr = rock.radius * (0.75 + ((i * 37) % 10) / 22);
          if (i === 0) ctx.moveTo(Math.cos(a) * rr, Math.sin(a) * rr);
          else ctx.lineTo(Math.cos(a) * rr, Math.sin(a) * rr);
        }
        ctx.closePath();
        ctx.fill();
        if (!rock.mined) {
          ctx.fillStyle = 'rgba(255, 190, 90, 0.5)';
          ctx.fillRect(-2, -2, 4, 4);
        }
        ctx.restore();
      }
    }

    // gas giants with their skim bands
    for (const giant of sector.giants) {
      if (!onScreen(giant.x, giant.y, giant.radius * 2)) continue;
      const sx = toScreenX(giant.x), sy = toScreenY(giant.y);
      const nearShip = Math.hypot(giant.x - ship.x, giant.y - ship.y) < giant.radius * 2.6;
      if (nearShip) {
        ctx.strokeStyle = 'rgba(255, 217, 160, 0.4)';
        ctx.setLineDash([10, 12]);
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(sx, sy, giant.radius * SKIM_OUTER, 0, Math.PI * 2);
        ctx.stroke();
        ctx.setLineDash([]);
      }
      giantBody(giant, sx, sy);
      label(giant.name + ' · GAS GIANT — SKIM TO REFUEL', sx, sy + giant.radius + 24, '#ffd9a0');
    }

    // planets
    for (const planet of sector.planets) {
      if (!onScreen(planet.x, planet.y, planet.radius * 2)) continue;
      const sx = toScreenX(planet.x), sy = toScreenY(planet.y);
      planetBody(planet, sx, sy);
      const near = Math.hypot(planet.x - ship.x, planet.y - ship.y) < 780;
      const labelLift = scan && scan.site === planet ? 52 : 22;
      if (near) label(planet.name + (planet.surveyed ? ' ✓' : ''), sx, sy + planet.radius + labelLift, planet.surveyed ? '#7df0d4' : '#dfe9ff');
    }

    // anomalies (only once revealed, or ghosted when very close)
    for (const anomaly of sector.anomalies) {
      if (anomaly.surveyed) continue;
      const dist = Math.hypot(anomaly.x - ship.x, anomaly.y - ship.y);
      if (!anomaly.revealed && dist > 300) continue;
      if (!onScreen(anomaly.x, anomaly.y, 90)) continue;
      const sx = toScreenX(anomaly.x), sy = toScreenY(anomaly.y);
      anomalyBody(anomaly, sx, sy, time);
      if (anomaly.revealed) label('? UNCHARTED CONTACT', sx, sy + 52, '#d9b8ff');
    }

    // station
    {
      const st = sector.station;
      if (onScreen(st.x, st.y, 120)) {
        stationBody(st, toScreenX(st.x), toScreenY(st.y), time);
        label('MERIDIAN STATION — DOCK TO REFUEL', toScreenX(st.x), toScreenY(st.y) + 92, '#dfe9ff');
      }
    }

    // scan beam and ring
    if (scan && scan.site) {
      const sx = toScreenX(scan.site.x), sy = toScreenY(scan.site.y);
      const hx = toScreenX(ship.x), hy = toScreenY(ship.y);
      ctx.strokeStyle = 'rgba(125, 240, 212, 0.35)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(hx, hy);
      ctx.lineTo(sx, sy);
      ctx.stroke();
      ctx.strokeStyle = 'rgba(125, 240, 212, 0.25)';
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.arc(sx, sy, (scan.site.radius || 34) + 20, 0, Math.PI * 2);
      ctx.stroke();
      ctx.strokeStyle = '#7df0d4';
      ctx.beginPath();
      ctx.arc(sx, sy, (scan.site.radius || 34) + 20, -Math.PI / 2, -Math.PI / 2 + scan.progress * Math.PI * 2);
      ctx.stroke();
      label(scan.type === 'mine' ? 'MINING…' : 'SCANNING ' + Math.round(scan.progress * 100) + '%', sx, sy - (scan.site.radius || 34) - 30, '#7df0d4');
    }

    // particles
    for (const p of particles.list) {
      const sx = toScreenX(p.x), sy = toScreenY(p.y);
      ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
      ctx.fillStyle = p.color;
      ctx.fillRect(sx - p.size / 2, sy - p.size / 2, p.size, p.size);
    }
    ctx.globalAlpha = 1;

    // the ship
    shipBody(ship, toScreenX(ship.x), toScreenY(ship.y), time);

    // scan-range hint ring around the ship when a target is near
    if (scan && scan.inRange === false) {
      ctx.strokeStyle = 'rgba(125, 240, 212, 0.14)';
      ctx.setLineDash([4, 9]);
      ctx.beginPath();
      ctx.arc(toScreenX(ship.x), toScreenY(ship.y), SCAN_RADIUS, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
    }

    // target marker and edge arrow
    if (target) {
      const sx = toScreenX(target.x), sy = toScreenY(target.y);
      const off = sx < 0 || sx > w || sy < 0 || sy > h;
      if (!off) {
        ctx.strokeStyle = 'rgba(255, 217, 160, 0.85)';
        ctx.lineWidth = 2;
        const r = (target.radius || 34) + 26 + Math.sin(time * 3) * 3;
        for (const [cx, cy, dx, dy] of [[-1, -1, 1, 1], [1, -1, -1, 1], [-1, 1, 1, -1], [1, 1, -1, -1]]) {
          ctx.beginPath();
          ctx.moveTo(sx + cx * r, sy + cy * r - dy * 14);
          ctx.lineTo(sx + cx * r, sy + cy * r);
          ctx.lineTo(sx + cx * r - dx * 14, sy + cy * r);
          ctx.stroke();
        }
      } else {
        const cx = w / 2, cy = h / 2;
        const ang = Math.atan2(sy - cy, sx - cx);
        const ex = cx + Math.cos(ang) * (Math.min(w, h) / 2 - 46);
        const ey = cy + Math.sin(ang) * (Math.min(w, h) / 2 - 46);
        ctx.save();
        ctx.translate(ex, ey);
        ctx.rotate(ang);
        ctx.fillStyle = '#ffd9a0';
        ctx.beginPath();
        ctx.moveTo(14, 0); ctx.lineTo(-8, -8); ctx.lineTo(-8, 8);
        ctx.closePath(); ctx.fill();
        ctx.restore();
      }
    }
  }

  return { draw };
}
