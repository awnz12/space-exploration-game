// survey.js — scanning, mining, fuel skims and the discoveries they produce.
// A discovery is data plus a story: it pays xenodata, enters the captain's log,
// and sometimes changes the next move (a revealed anomaly, a fuel cache, a warning).

export const SCAN_RADIUS = 250;
export const SCAN_SECONDS = 2.4;
export const MINE_RADIUS = 92;
export const SKIM_INNER = 1.0;   // times the giant's radius: inside this, turbulence
export const SKIM_OUTER = 1.55;   // the band where the scoop drinks

export function createSurvey() {
  return {
    xenodata: 0,
    surveyedCount: 0,
    scanTarget: null,
    scanProgress: 0,
    mineTarget: null,
    mineProgress: 0,
    skimming: false,
    log: [],
  };
}

export function logEvent(survey, clockText, text, kind = 'info') {
  survey.log.unshift({ time: clockText, text, kind });
  if (survey.log.length > 40) survey.log.pop();
}

function nearestWithin(x, y, items, radius, filter) {
  let best = null, bestDist = Infinity;
  for (const item of items) {
    if (filter && !filter(item)) continue;
    const d = Math.hypot(item.x - x, item.y - y) - (item.radius || 0);
    if (d < bestDist) { bestDist = d; best = item; }
  }
  return bestDist <= radius ? best : null;
}

export function findScanTarget(sector, ship) {
  const planet = nearestWithin(ship.x, ship.y, sector.planets, SCAN_RADIUS, (p) => !p.surveyed);
  if (planet) return { site: planet, type: 'planet' };
  const anomaly = nearestWithin(ship.x, ship.y, sector.anomalies, SCAN_RADIUS, (a) => a.revealed && !a.surveyed);
  if (anomaly) return { site: anomaly, type: 'anomaly' };
  return null;
}

export function findMineTarget(sector, ship) {
  for (const belt of sector.belts) {
    const rock = nearestWithin(ship.x, ship.y, belt.rocks, MINE_RADIUS, (r) => !r.mined);
    if (rock) return rock;
  }
  return null;
}

export function skimState(sector, ship) {
  for (const giant of sector.giants) {
    const d = Math.hypot(giant.x - ship.x, giant.y - ship.y);
    if (d < giant.radius * SKIM_INNER) return { giant, mode: 'turbulence' };
    if (d < giant.radius * SKIM_OUTER) return { giant, mode: 'skim' };
  }
  return null;
}

export function completeSurvey(sector, survey, target, clockText, rng) {
  const site = target.site;
  site.surveyed = true;
  survey.surveyedCount++;

  if (target.type === 'planet') {
    survey.xenodata += site.dataValue;
    const discovery = {
      kind: 'PLANET SURVEYED',
      name: site.name + ' — ' + site.label,
      text: 'The survey finds ' + site.find + '. Charts updated; the Veil feels a little smaller.',
      value: '+' + site.dataValue + ' xenodata',
    };
    logEvent(survey, clockText, '<b>' + site.name + '</b>: ' + site.find + ' (+' + site.dataValue + ' data)', 'discovery');
    // Some worlds point at something stranger: reveal a hidden anomaly.
    const hidden = sector.anomalies.find((a) => !a.revealed);
    if (hidden && rng() < 0.55) {
      hidden.revealed = true;
      discovery.text += ' A faint signal answers from the dark: something uncharted is marked on your chart.';
      logEvent(survey, clockText, 'Signal traced — an uncharted contact is marked on the chart.', 'info');
    }
    return discovery;
  }

  survey.xenodata += site.dataValue;
  const discovery = {
    kind: 'DISCOVERY',
    name: site.label,
    text: site.text,
    value: '+' + site.dataValue + ' xenodata',
  };
  if (site.fuelValue) discovery.value += ' · +' + site.fuelValue + ' fuel recovered';
  logEvent(survey, clockText, '<b>' + site.label + '</b> catalogued (+' + site.dataValue + ' data)', 'discovery');
  return discovery;
}
