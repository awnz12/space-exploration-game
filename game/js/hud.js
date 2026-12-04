// hud.js — the DOM half of the interface: meters, clock, xenodata counter, the
// captain's log panel, the discovery toast, the end-of-survey card, and the minimap.

import { WORLD_SIZE } from './sector.js';

const $ = (id) => document.getElementById(id);

export function formatClock(totalSeconds) {
  const s = Math.max(0, Math.ceil(totalSeconds));
  const mm = String(Math.floor(s / 60)).padStart(2, '0');
  const ss = String(s % 60).padStart(2, '0');
  return 'T-' + mm + ':' + ss;
}

export function createHud() {
  const els = {
    hud: $('hud'), fuelBar: $('fuel-bar'), fuelNum: $('fuel-num'),
    hullBar: $('hull-bar'), hullNum: $('hull-num'),
    clock: $('clock'), objective: $('objective'), dataNum: $('data-num'),
    targetName: $('target-name'), targetDist: $('target-dist'),
    logEntries: $('log-entries'), toast: $('toast'), hint: $('hint'),
    minimap: $('minimap').getContext('2d'),
  };
  let toastTimer = null;
  let lastLogLength = -1;

  function showToast(discovery) {
    els.toast.innerHTML =
      '<div class="toast-kind">' + discovery.kind + '</div>' +
      '<div class="toast-name">' + discovery.name + '</div>' +
      '<div class="toast-text">' + discovery.text + '</div>' +
      '<div class="toast-value">' + discovery.value + '</div>';
    els.toast.classList.remove('hidden');
    if (toastTimer) clearTimeout(toastTimer);
    toastTimer = setTimeout(() => els.toast.classList.add('hidden'), 4600);
  }

  function drawMinimap(sector, ship, target) {
    const g = els.minimap;
    const S = 184, half = WORLD_SIZE / 2;
    const px = (x) => (x + half) / WORLD_SIZE * S;
    const py = (y) => (y + half) / WORLD_SIZE * S;
    g.fillStyle = 'rgba(6, 12, 26, 0.9)';
    g.fillRect(0, 0, S, S);
    g.strokeStyle = 'rgba(140, 175, 235, 0.18)';
    g.strokeRect(0.5, 0.5, S - 1, S - 1);
    g.fillStyle = '#ffd9a0';
    g.fillRect(px(sector.station.x) - 2, py(sector.station.y) - 2, 4, 4);
    for (const giant of sector.giants) {
      g.fillStyle = '#c98a4b';
      g.beginPath(); g.arc(px(giant.x), py(giant.y), 4.5, 0, Math.PI * 2); g.fill();
    }
    for (const planet of sector.planets) {
      g.fillStyle = planet.surveyed ? '#7df0d4' : 'rgba(200, 218, 245, 0.75)';
      g.beginPath(); g.arc(px(planet.x), py(planet.y), 3, 0, Math.PI * 2); g.fill();
    }
    for (const anomaly of sector.anomalies) {
      if (!anomaly.revealed || anomaly.surveyed) continue;
      g.fillStyle = '#d9b8ff';
      g.fillRect(px(anomaly.x) - 2.5, py(anomaly.y) - 2.5, 5, 5);
    }
    if (target) {
      g.strokeStyle = '#ffd9a0';
      g.beginPath(); g.arc(px(target.x), py(target.y), 7, 0, Math.PI * 2); g.stroke();
    }
    g.fillStyle = '#ffffff';
    g.beginPath(); g.arc(px(ship.x), py(ship.y), 3.2, 0, Math.PI * 2); g.fill();
  }

  function update(state) {
    const { ship, survey, sector, clockSeconds, target, totalSites } = state;
    els.fuelBar.style.width = ship.fuel.toFixed(1) + '%';
    els.fuelNum.textContent = String(Math.round(ship.fuel));
    els.fuelBar.style.filter = ship.fuel < 22 ? 'hue-rotate(-28deg) brightness(1.25)' : '';
    els.hullBar.style.width = ship.hull.toFixed(1) + '%';
    els.hullNum.textContent = String(Math.round(ship.hull));
    els.clock.textContent = formatClock(clockSeconds);
    els.clock.style.color = clockSeconds < 60 ? '#ff9d7a' : '';
    els.objective.textContent = 'Catalogue the sector: ' + survey.surveyedCount + ' / ' + totalSites + ' sites surveyed';
    els.dataNum.textContent = String(survey.xenodata);
    if (target) {
      els.targetName.textContent = target.name || target.label;
      els.targetDist.textContent = '· ' + Math.round(Math.hypot(target.x - ship.x, target.y - ship.y)) + ' km';
    } else {
      els.targetName.textContent = '—';
      els.targetDist.textContent = '';
    }
    if (survey.log.length !== lastLogLength) {
      lastLogLength = survey.log.length;
      els.logEntries.innerHTML = survey.log.slice(0, 7).map((entry) =>
        '<div class="log-entry ' + entry.kind + '"><span class="log-time">' + entry.time + '</span>' + entry.text + '</div>'
      ).join('');
    }
    drawMinimap(sector, ship, target);
  }

  function showEnd({ grade, summary, statsHtml }) {
    $('end-grade').textContent = grade;
    $('end-summary').textContent = summary;
    $('end-stats').innerHTML = statsHtml;
    $('end-screen').classList.remove('hidden');
  }

  return {
    show() { els.hud.classList.remove('hidden'); },
    hideHint() { els.hint.style.display = 'none'; },
    update, showToast, showEnd,
  };
}
