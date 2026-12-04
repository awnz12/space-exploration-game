// shots.js — staged scenes for the maker's screenshots (opened as ?shot=<name>).
// Each scene arranges a real game state — ship, survey, log, target — the way a
// player would meet it mid-flight, then the normal renderer draws it.

import { logEvent } from './survey.js';

function markSurveyed(sector, survey, planet, clockText) {
  planet.surveyed = true;
  survey.surveyedCount++;
  survey.xenodata += planet.dataValue;
  logEvent(survey, clockText, '<b>' + planet.name + '</b>: ' + planet.find + ' (+' + planet.dataValue + ' data)', 'discovery');
}

export function stageShot(name, game) {
  const { sector, ship, survey, particles } = game;
  const staged = { clockSeconds: 337, target: null, scan: null, endInfo: null };
  const [p0, p1, p2] = sector.planets;

  if (name === 'scan') {
    markSurveyed(sector, survey, p0, 'T-07:41');
    markSurveyed(sector, survey, p1, 'T-06:58');
    survey.xenodata = 210;
    ship.fuel = 58;
    ship.x = p2.x - p2.radius - 130;
    ship.y = p2.y + 90;
    ship.angle = -0.5;
    staged.target = p2;
    staged.scan = { site: p2, progress: 0.62, type: 'scan' };
    staged.clockSeconds = 264;
    logEvent(survey, 'T-05:12', 'Skimmed the giant ' + sector.giants[0].name + ' — tanks topped to 74.', 'info');
    logEvent(survey, 'T-04:36', 'Holding position: surveying ' + p2.name + '…', 'info');
  } else if (name === 'chart') {
    markSurveyed(sector, survey, p0, 'T-07:41');
    markSurveyed(sector, survey, p1, 'T-06:58');
    markSurveyed(sector, survey, p2, 'T-05:47');
    survey.xenodata = 320;
    ship.fuel = 41;
    const giant = sector.giants[0];
    ship.x = giant.x + Math.cos(2.75) * giant.radius * 1.3;
    ship.y = giant.y + Math.sin(2.75) * giant.radius * 1.3;
    ship.angle = -0.85;
    ship.vx = 120; ship.vy = 30;
    const anomaly = sector.anomalies[0];
    anomaly.revealed = true;
    staged.target = anomaly;
    staged.clockSeconds = 188;
    logEvent(survey, 'T-03:44', 'Signal traced — an uncharted contact is marked on the chart.', 'info');
    logEvent(survey, 'T-03:12', 'Skimming ' + giant.name + ': scooping fuel from the upper atmosphere.', 'info');
    for (let i = 0; i < 26; i++) {
      particles.spawn(
        giant.x + (Math.random() - 0.5) * giant.radius * 1.2,
        giant.y + giant.radius * (0.7 + Math.random() * 0.4),
        (ship.x - giant.x) * 0.14, -60 - Math.random() * 60,
        1.4 + Math.random(), 3.4, '#ffd9a0',
      );
    }
  } else if (name === 'finale') {
    for (const p of [p0, p1, p2, sector.planets[3], sector.planets[4]]) markSurveyed(sector, survey, p, 'T-06:00');
    const ark = sector.anomalies[0];
    ark.revealed = true; ark.surveyed = true;
    survey.surveyedCount++;
    survey.xenodata = 486;
    ship.fuel = 23;
    ship.hull = 86;
    ship.x = sector.station.x + 260;
    ship.y = sector.station.y + 150;
    ship.angle = -2.2;
    staged.clockSeconds = 41;
    logEvent(survey, 'T-01:05', '<b>Derelict Ark</b> catalogued (+70 data)', 'discovery');
    logEvent(survey, 'T-00:41', 'Veil closing. Turning for home with a full log.', 'info');
    staged.endInfo = {
      grade: 'PATHFINDER',
      summary: 'The Veil closed on a sector half-charted and wholly worth it: six sites surveyed, an ark\'s last log brought home, and fuel to spare for the story.',
      statsHtml: 'Sites surveyed <b>6 / 16</b> · Xenodata <b>486</b><br>Fuel remaining <b>23</b> · Hull <b>86%</b> · Discoveries of note <b>Derelict Ark</b>',
    };
  } else {
    // cover (default): outbound, engines lit, first wonder ahead.
    markSurveyed(sector, survey, p0, 'T-07:41');
    survey.xenodata = 145;
    ship.fuel = 72;
    ship.x = p1.x - p1.radius - 235;
    ship.y = p1.y + 118;
    ship.angle = -0.62;
    ship.plume = 1;
    ship.vx = 150; ship.vy = -60;
    staged.target = p1;
    logEvent(survey, 'T-06:20', 'Belt mined: +8 fuel from the Meridian rocks.', 'info');
    logEvent(survey, 'T-05:37', 'Outbound for ' + p1.name + '. Drift is true, tanks are kind.', 'info');
    for (let i = 0; i < 14; i++) {
      particles.spawn(ship.x - 30 - i * 9, ship.y + 14 + i * 3.4, -40, 12, 1.1, 3, '#ffb37a');
    }
  }
  return staged;
}
