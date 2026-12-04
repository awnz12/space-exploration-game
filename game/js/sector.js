// sector.js — seeded generation of the Meridian Sector: one station, twelve charted
// planets, three gas giants, asteroid belts and hidden anomalies. Same seed, same
// sector, so a screenshot or a rematch is always the same place.

export const WORLD_SIZE = 9200;

const PLANET_KINDS = [
  { kind: 'ember', label: 'Ember World', base: '#e2703a', glow: '#ffb37a', finds: ['obsidian orchards', 'a glass desert that rings like a bell', 'rivers of slow black lava'] },
  { kind: 'ocean', label: 'Ocean World', base: '#2e7fd9', glow: '#8fd0ff', finds: ['a reef of singing coral', 'rain that falls upward at dawn', 'a second moon reflected in the sea'] },
  { kind: 'crystal', label: 'Crystal World', base: '#9a6fe0', glow: '#d3b8ff', finds: ['a forest of tuning-fork crystals', 'caves that hum in harmony', 'frost flowers a metre wide'] },
  { kind: 'jungle', label: 'Jungle World', base: '#3fae6a', glow: '#a5e8bf', finds: ['trees taller than the station mast', 'fireflies spelling slow spirals', 'a river warm as bathwater'] },
  { kind: 'ice', label: 'Ice World', base: '#bcd9ea', glow: '#ffffff', finds: ['a frozen waterfall mid-fall', 'auroras trapped under the ice', 'a lake that has never thawed'] },
  { kind: 'desert', label: 'Desert World', base: '#d9a84e', glow: '#ffe1a0', finds: ['dunes carved into perfect waves', 'a mirage that repeats every hour', 'buried bells under the sand'] },
  { kind: 'verdant', label: 'Verdant World', base: '#57b06e', glow: '#c2f2cd', finds: ['meadows of silver grass', 'clouds that rain seeds', 'hills that breathe, slowly'] },
  { kind: 'ashen', label: 'Ashen World', base: '#8d97a5', glow: '#cfd8e3', finds: ['a forest turned to stone in a day', 'ash falling like grey snow', 'a crater still warm at the rim'] },
];

const NAME_HEAD = ['Vel', 'Ora', 'Kes', 'Mir', 'Tal', 'Nor', 'Aza', 'Ith', 'Cor', 'Sel', 'Dra', 'Lun'];
const NAME_TAIL = ['andra', 'ephis', 'oria', 'unes', 'aris', 'otto', 'imea', 'askar', 'ione', 'ethis'];

export function makeRng(seed) {
  let state = seed >>> 0 || 1;
  return function next() {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function planetName(rng, used) {
  for (let tries = 0; tries < 40; tries++) {
    const name = NAME_HEAD[Math.floor(rng() * NAME_HEAD.length)] + NAME_TAIL[Math.floor(rng() * NAME_TAIL.length)];
    if (!used.has(name)) { used.add(name); return name; }
  }
  return 'Veil-' + Math.floor(rng() * 900 + 100);
}

function farFromAll(x, y, placed, minDist) {
  for (const p of placed) {
    const dx = p.x - x, dy = p.y - y;
    if (dx * dx + dy * dy < minDist * minDist) return false;
  }
  return true;
}

export function generateSector(seed) {
  const rng = makeRng(seed);
  const half = WORLD_SIZE / 2;
  const station = { id: 'station', name: 'Meridian Station', x: 0, y: 0, radius: 64, kind: 'station' };
  const placed = [station];
  const usedNames = new Set();
  const planets = [];

  for (let i = 0; i < 12; i++) {
    const def = PLANET_KINDS[i % PLANET_KINDS.length];
    let x = 0, y = 0, tries = 0;
    do {
      const angle = rng() * Math.PI * 2;
      const dist = 950 + rng() * (half - 1250);
      x = Math.cos(angle) * dist;
      y = Math.sin(angle) * dist;
      tries++;
    } while (!farFromAll(x, y, placed, 1050) && tries < 90);
    const radius = 78 + rng() * 66;
    const distFromHome = Math.hypot(x, y);
    const planet = {
      id: 'planet-' + i,
      name: planetName(rng, usedNames),
      kind: def.kind, label: def.label, base: def.base, glow: def.glow,
      x, y, radius,
      ringed: def.kind === 'crystal' || rng() < 0.22,
      find: def.finds[Math.floor(rng() * def.finds.length)],
      dataValue: Math.round(26 + distFromHome / 95 + rng() * 14),
      surveyed: false,
    };
    planets.push(planet);
    placed.push(planet);
  }

  const giants = [];
  for (let i = 0; i < 3; i++) {
    let x = 0, y = 0, tries = 0;
    do {
      const angle = rng() * Math.PI * 2;
      const dist = 1500 + rng() * (half - 1900);
      x = Math.cos(angle) * dist;
      y = Math.sin(angle) * dist;
      tries++;
    } while (!farFromAll(x, y, placed, 1250) && tries < 90);
    const giant = {
      id: 'giant-' + i,
      name: planetName(rng, usedNames) + ' Major',
      kind: 'giant', label: 'Gas Giant',
      x, y, radius: 190 + rng() * 60,
      base: ['#c98a4b', '#7fa8c9', '#b06a8a'][i],
      glow: '#ffe9c9',
      surveyed: false, isGiant: true,
    };
    giants.push(giant);
    placed.push(giant);
  }

  const belts = [];
  for (let b = 0; b < 5; b++) {
    const angle = rng() * Math.PI * 2;
    const dist = 800 + rng() * (half - 1200);
    const cx = Math.cos(angle) * dist, cy = Math.sin(angle) * dist;
    const rocks = [];
    const count = 9 + Math.floor(rng() * 6);
    for (let r = 0; r < count; r++) {
      rocks.push({
        x: cx + (rng() - 0.5) * 620,
        y: cy + (rng() - 0.5) * 620,
        radius: 15 + rng() * 22,
        spin: rng() * Math.PI * 2,
        fuel: 5 + Math.floor(rng() * 5),
        mined: false,
      });
    }
    belts.push({ id: 'belt-' + b, rocks });
  }

  const anomalies = [];
  const anomalyKinds = [
    { kind: 'derelict', label: 'Derelict Ark', text: 'A colony ark, dark for a century. Its log core is intact — and grateful to be read.', dataValue: 70 },
    { kind: 'monolith', label: 'Listening Monolith', text: 'A black slab that repeats your scan back, one note higher. It is learning the scale.', dataValue: 62 },
    { kind: 'garden', label: 'Comet Garden', text: 'Ice flowers blooming in a comet tail, drinking sunlight. Impossible, and unbothered.', dataValue: 58 },
    { kind: 'cache', label: 'Ancient Cache', text: 'A prospector\'s cache, sealed before you were born: full fuel cells and a note that says "pass it on".', dataValue: 40, fuelValue: 34 },
  ];
  for (let i = 0; i < anomalyKinds.length; i++) {
    let x = 0, y = 0, tries = 0;
    do {
      const angle = rng() * Math.PI * 2;
      const dist = 1300 + rng() * (half - 1700);
      x = Math.cos(angle) * dist;
      y = Math.sin(angle) * dist;
      tries++;
    } while (!farFromAll(x, y, placed, 800) && tries < 90);
    const a = { id: 'anomaly-' + i, x, y, radius: 34, revealed: false, surveyed: false, ...anomalyKinds[i] };
    anomalies.push(a);
    placed.push(a);
  }

  return { station, planets, giants, belts, anomalies, rng };
}

export function siteCount(sector) {
  return sector.planets.length + sector.anomalies.length;
}
