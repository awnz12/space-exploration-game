// main.js — boots Starward Drift and runs it: the loop, collisions, docking,
// skimming, mining, scanning, targeting, the mission clock and the ways a
// survey ends. Rendering lives in render.js, the interface in hud.js.

import { generateSector, siteCount, WORLD_SIZE } from './sector.js';
import { createShip, createInput, stepShip, damageShip, SHIP_RADIUS } from './ship.js';
import { createSurvey, findScanTarget, findMineTarget, skimState, completeSurvey, logEvent, SCAN_SECONDS } from './survey.js';
import { createRenderer, createParticles } from './render.js';
import { createHud, formatClock } from './hud.js';
import { createAudio } from './audio.js';
import { stageShot } from './shots.js';

const MISSION_SECONDS = 480;
const canvas = document.getElementById('view');
const renderer = createRenderer(canvas);
const hud = createHud();
const audio = createAudio();
const input = createInput();

const params = new URLSearchParams(location.search);
const shotName = params.get('shot');
let seed = Number(params.get('seed') || 20261204);

let mode = 'title';
let sector, ship, survey, particles, target, scan, clockSeconds, totalSites;
let camX = 0, camY = 0, shake = 0, time = 0;
let flags = {};
let endReason = '';

function clockText() { return formatClock(clockSeconds); }

function setup(newSeed) {
  sector = generateSector(newSeed);
  ship = createShip(sector.station.x + 130, sector.station.y + 40);
  survey = createSurvey();
  particles = createParticles();
  target = null;
  scan = null;
  clockSeconds = MISSION_SECONDS;
  totalSites = siteCount(sector);
  flags = {};
  camX = ship.x; camY = ship.y;
}

function nearestTarget(from) {
  const options = [
    ...sector.planets.filter((p) => !p.surveyed),
    ...sector.anomalies.filter((a) => a.revealed && !a.surveyed),
  ];
  options.sort((a, b) => Math.hypot(a.x - from.x, a.y - from.y) - Math.hypot(b.x - from.x, b.y - from.y));
  return options[0] || null;
}

function cycleTarget() {
  const options = [
    ...sector.planets.filter((p) => !p.surveyed),
    ...sector.anomalies.filter((a) => a.revealed && !a.surveyed),
  ].sort((a, b) => Math.hypot(a.x - ship.x, a.y - ship.y) - Math.hypot(b.x - ship.x, b.y - ship.y));
  if (options.length === 0) { target = null; return; }
  const idx = target ? options.indexOf(target) : -1;
  target = options[(idx + 1) % options.length];
}

function startSurvey() {
  if (mode !== 'title') return;
  audio.unlock();
  audio.uiClick();
  document.getElementById('title-screen').classList.add('hidden');
  hud.show();
  mode = 'playing';
  target = nearestTarget(ship);
  logEvent(survey, clockText(), 'Survey launched from Meridian Station.', 'info');
  logEvent(survey, clockText(), 'Orders: catalogue ' + totalSites + ' sites before the Veil closes. Mind the fuel — the giants give it back, if you fly close.', 'info');
}

function endSurvey(reason) {
  if (mode === 'ended') return;
  mode = 'ended';
  endReason = reason;
  audio.setThrust(false);
  const done = survey.surveyedCount;
  let grade, summary;
  if (reason === 'complete') {
    grade = 'MASTER CARTOGRAPHER';
    summary = 'Every site in the sector stands in your log. The Veil can close whenever it likes — you have already taken its measure.';
  } else if (reason === 'hull') {
    grade = 'THE BRIGHT WRECK';
    summary = 'The Kestrel came home as a story told by her beacon. The charts you sent back still stand, and they are good ones.';
  } else if (reason === 'stranded') {
    grade = 'THE PATIENT DRIFTER';
    summary = 'Out of fuel, riding the drift, you waited for the rescue tug with a log worth more than the tow. Next time, skim a giant.';
  } else if (survey.xenodata >= 420) {
    grade = 'PATHFINDER';
    summary = 'The Veil closed on a sector well and truly charted. The Survey Office is already arguing about which wonder to name after you.';
  } else if (survey.xenodata >= 260) {
    grade = 'STARFARER';
    summary = 'A strong survey: new charts, new wonders, and enough xenodata to fund the next three expeditions.';
  } else if (survey.xenodata >= 130) {
    grade = 'DRIFTER';
    summary = 'The sector gave up some of its secrets. The rest are still out there, patient as stars.';
  } else {
    grade = 'CADET OF THE VEIL';
    summary = 'A short first survey. The Veil keeps its wonders for pilots who burn a little braver — and brake a little later.';
  }
  if (reason === 'complete') logEvent(survey, clockText(), 'Sector fully catalogued. Turning for home.', 'discovery');
  hud.showEnd({
    grade,
    summary,
    statsHtml:
      'Sites surveyed <b>' + done + ' / ' + totalSites + '</b> · Xenodata <b>' + survey.xenodata + '</b><br>' +
      'Fuel remaining <b>' + Math.round(ship.fuel) + '</b> · Hull <b>' + Math.round(ship.hull) + '%</b> · Time left <b>' + formatClock(clockSeconds).slice(2) + '</b>',
  });
}

function restart() {
  seed += 1;
  setup(seed);
  document.getElementById('end-screen').classList.add('hidden');
  document.getElementById('title-screen').classList.add('hidden');
  hud.show();
  mode = 'playing';
  target = nearestTarget(ship);
  logEvent(survey, clockText(), 'New survey, new sector. The Veil provides.', 'info');
}

function handleClick(click) {
  const worldX = click.x + camX - canvas.width / 2;
  const worldY = click.y + camY - canvas.height / 2;
  const candidates = [...sector.planets, ...sector.giants, ...sector.anomalies.filter((a) => a.revealed)];
  for (const site of candidates) {
    if (Math.hypot(site.x - worldX, site.y - worldY) < (site.radius || 34) + 48) {
      target = site;
      audio.uiClick();
      return;
    }
  }
}

function collideWith(body, label) {
  const dx = ship.x - body.x, dy = ship.y - body.y;
  const dist = Math.hypot(dx, dy);
  const min = body.radius + SHIP_RADIUS;
  if (dist >= min || dist === 0) return;
  const nx = dx / dist, ny = dy / dist;
  ship.x = body.x + nx * min;
  ship.y = body.y + ny * min;
  const into = ship.vx * nx + ship.vy * ny;
  if (into < 0) {
    ship.vx -= (1.5) * into * nx;
    ship.vy -= (1.5) * into * ny;
    const impact = -into;
    if (impact > 130 && time - (flags.lastHit || -9) > 0.8) {
      flags.lastHit = time;
      const dmg = Math.min(26, (impact - 120) / 11);
      shake = Math.min(14, dmg * 0.7);
      audio.clunk();
      logEvent(survey, clockText(), 'Hull scraped on ' + label + ' (-' + Math.round(dmg) + ' hull). Ease off the drift.', 'warn');
      if (damageShip(ship, dmg)) endSurvey('hull');
    }
  }
}

function playStep(dt) {
  stepShip(ship, input, dt);
  audio.setThrust(ship.thrusting);

  // world edge: a soft turn-around
  const half = WORLD_SIZE / 2 - 90;
  ship.x = Math.max(-half, Math.min(half, ship.x));
  ship.y = Math.max(-half, Math.min(half, ship.y));

  for (const planet of sector.planets) collideWith(planet, planet.name);
  for (const giant of sector.giants) collideWith(giant, giant.name);

  // exhaust and drift motes
  if (ship.thrusting) {
    particles.spawn(
      ship.x - Math.cos(ship.angle) * 22, ship.y - Math.sin(ship.angle) * 22,
      -ship.vx * 0.12 + (Math.random() - 0.5) * 26, -ship.vy * 0.12 + (Math.random() - 0.5) * 26,
      0.5 + Math.random() * 0.3, 3.2, '#ffb37a',
    );
  }

  // docking: slow and close at the station refuels
  const st = sector.station;
  const dockDist = Math.hypot(st.x - ship.x, st.y - ship.y);
  const speed = Math.hypot(ship.vx, ship.vy);
  if (dockDist < st.radius + 46 && speed < 78) {
    if (ship.fuel < 100) {
      ship.fuel = Math.min(100, ship.fuel + 26 * dt);
      if (!flags.dockLogged) {
        flags.dockLogged = true;
        logEvent(survey, clockText(), 'Docked at Meridian Station — tanks filling.', 'info');
      }
      particles.spawn(ship.x, ship.y - 14, 0, -26, 0.7, 2.6, '#8df0bd');
    }
  } else if (dockDist > st.radius + 90) flags.dockLogged = false;

  // gas-giant skim and turbulence
  const skim = skimState(sector, ship);
  survey.skimming = !!skim;
  if (skim && skim.mode === 'skim') {
    ship.fuel = Math.min(100, ship.fuel + 10.5 * dt);
    if (!flags.skimLogged) {
      flags.skimLogged = true;
      logEvent(survey, clockText(), 'Skimming ' + skim.giant.name + ': scooping fuel from the upper atmosphere.', 'info');
    }
    particles.spawn(
      skim.giant.x + (ship.x - skim.giant.x) * 0.82, skim.giant.y + (ship.y - skim.giant.y) * 0.82,
      (ship.x - skim.giant.x) * 0.3, (ship.y - skim.giant.y) * 0.3,
      0.8, 3.4, '#ffd9a0',
    );
  } else flags.skimLogged = false;
  if (skim && skim.mode === 'turbulence') {
    shake = Math.max(shake, 5);
    ship.hull = Math.max(0, ship.hull - 6.5 * dt);
    if (!flags.turbLogged) {
      flags.turbLogged = true;
      logEvent(survey, clockText(), 'Turbulence! Too deep in the giant\'s air — hull is taking it.', 'warn');
    }
    if (ship.hull <= 0) endSurvey('hull');
  } else flags.turbLogged = false;

  // anomalies whisper when you pass close
  for (const anomaly of sector.anomalies) {
    if (!anomaly.revealed && Math.hypot(anomaly.x - ship.x, anomaly.y - ship.y) < 300) {
      anomaly.revealed = true;
      audio.scanPing(1);
      logEvent(survey, clockText(), 'Sensor contact: something uncharted, close. It is marked on the chart.', 'info');
    }
  }

  // scanning and mining share the E key
  const holding = input.down('e', ' ');
  let active = null;
  if (holding) {
    const found = findScanTarget(sector, ship);
    if (found) active = { site: found.site, kind: 'scan' };
    else {
      const rock = findMineTarget(sector, ship);
      if (rock) active = { site: rock, kind: 'mine' };
    }
  }
  if (active) {
    if (!scan || scan.site !== active.site) scan = { site: active.site, type: active.kind, progress: 0 };
    scan.progress += dt / (active.kind === 'scan' ? SCAN_SECONDS : 1.5);
    if (active.kind === 'scan') audio.scanPing(scan.progress);
    if (scan.progress >= 1) {
      if (active.kind === 'scan') {
        const discovery = completeSurvey(sector, survey, { site: active.site, type: active.site.isGiant ? 'giant' : (sector.anomalies.includes(active.site) ? 'anomaly' : 'planet') }, clockText(), sector.rng);
        if (active.site.fuelValue) ship.fuel = Math.min(100, ship.fuel + active.site.fuelValue);
        hud.showToast(discovery);
        audio.discoveryChime();
        for (let i = 0; i < 22; i++) {
          const a = (i / 22) * Math.PI * 2;
          particles.spawn(active.site.x, active.site.y, Math.cos(a) * 130, Math.sin(a) * 130, 0.9, 3.4, '#7df0d4');
        }
        if (target === active.site) target = nearestTarget(ship);
        if (survey.surveyedCount >= totalSites) endSurvey('complete');
      } else {
        const rock = active.site;
        rock.mined = true;
        ship.fuel = Math.min(100, ship.fuel + rock.fuel);
        audio.mineClink();
        logEvent(survey, clockText(), 'Belt rock mined: +' + rock.fuel + ' fuel condensed from the ice and ore.', 'info');
        for (let i = 0; i < 10; i++) {
          particles.spawn(rock.x, rock.y, (Math.random() - 0.5) * 120, (Math.random() - 0.5) * 120, 0.6, 2.8, '#ffd9a0');
        }
      }
      scan = null;
    }
  } else if (scan) {
    scan.progress -= dt * 1.6;
    if (scan.progress <= 0) scan = null;
  }

  // the clock and the ways a survey runs out
  clockSeconds -= dt;
  if (clockSeconds <= 0) { clockSeconds = 0; endSurvey('time'); }
  if (ship.stranded) {
    flags.strandTime = (flags.strandTime || 0) + dt;
    if (flags.strandTime > 2.5) endSurvey('stranded');
  } else flags.strandTime = 0;
}

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.033, (now - last) / 1000 || 0.016);
  last = now;
  time += dt;

  if (mode === 'playing') playStep(dt);
  particles.step(dt);

  const click = input.takeClick();
  if (click && mode === 'playing') handleClick(click);

  const lead = mode === 'title' ? 0 : 0.32;
  const goalX = ship.x + ship.vx * lead;
  const goalY = ship.y + ship.vy * lead;
  if (mode === 'title') {
    // The title card floats over deep space: a slow nebula drift, no ship in frame.
    camX = -2400 + Math.sin(time * 0.05) * 130;
    camY = -1600 + Math.cos(time * 0.04) * 95;
  } else {
    camX += (goalX - camX) * Math.min(1, dt * 5);
    camY += (goalY - camY) * Math.min(1, dt * 5);
  }
  shake = Math.max(0, shake - dt * 26);
  const shX = (Math.random() - 0.5) * shake;
  const shY = (Math.random() - 0.5) * shake;

  renderer.draw({
    sector, ship, survey, particles, target,
    scan: scan ? { site: scan.site, progress: scan.progress, type: scan.type } : null,
    camX: camX + shX, camY: camY + shY, time,
  });
  if (mode === 'playing' || mode === 'ended' || mode === 'shot') {
    hud.update({ ship, survey, sector, clockSeconds, target, totalSites });
  }
  requestAnimationFrame(frame);
}

// --- wiring -----------------------------------------------------------------

setup(seed);
// A handle for the maker's own playtests: the live state, nothing a player needs.
window.starward = {
  get mode() { return mode; },
  get ship() { return ship; },
  get survey() { return survey; },
  get sector() { return sector; },
  get clockSeconds() { return clockSeconds; },
  start: startSurvey,
};
input.attach(canvas, (key) => {
  if (key === 'enter' && mode === 'title') startSurvey();
  if (key === 'q' && mode === 'playing') cycleTarget();
  if (key === 'r' && mode === 'ended') restart();
});
document.getElementById('launch-btn').addEventListener('click', startSurvey);
document.getElementById('again-btn').addEventListener('click', restart);

if (shotName) {
  const staged = stageShot(shotName, { sector, ship, survey, particles });
  clockSeconds = staged.clockSeconds;
  target = staged.target;
  scan = staged.scan;
  mode = 'shot';
  document.getElementById('title-screen').classList.add('hidden');
  hud.show();
  hud.hideHint();
  camX = ship.x; camY = ship.y;
  if (staged.endInfo) hud.showEnd(staged.endInfo);
}

requestAnimationFrame(frame);
