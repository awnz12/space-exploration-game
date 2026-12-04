// ship.js — the survey ship Kestrel: Newtonian thrust and drift, fuel burn, and the
// keyboard and mouse state the rest of the game reads. No rendering lives here.

export const SHIP_RADIUS = 17;
const TURN_RATE = 3.1;          // radians per second
const THRUST_ACCEL = 265;       // px per second^2
const BRAKE_ACCEL = 190;
const MAX_SPEED = 560;
const FUEL_PER_THRUST_SECOND = 2.6;
const FUEL_PER_BRAKE_SECOND = 1.4;

export function createShip(x, y) {
  return {
    x, y, vx: 0, vy: 0, angle: -Math.PI / 2,
    fuel: 100, hull: 100, thrusting: false, braking: false,
    plume: 0, stranded: false,
  };
}

export function createInput() {
  const keys = new Set();
  const input = {
    keys,
    mouseX: 0, mouseY: 0, clicked: null,
    attach(canvas, onKey) {
      window.addEventListener('keydown', (e) => {
        if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', ' '].includes(e.key)) e.preventDefault();
        keys.add(e.key.toLowerCase());
        if (onKey) onKey(e.key.toLowerCase());
      });
      window.addEventListener('keyup', (e) => keys.delete(e.key.toLowerCase()));
      canvas.addEventListener('mousemove', (e) => {
        const rect = canvas.getBoundingClientRect();
        input.mouseX = (e.clientX - rect.left) * (canvas.width / rect.width);
        input.mouseY = (e.clientY - rect.top) * (canvas.height / rect.height);
      });
      canvas.addEventListener('mousedown', (e) => {
        const rect = canvas.getBoundingClientRect();
        input.clicked = {
          x: (e.clientX - rect.left) * (canvas.width / rect.width),
          y: (e.clientY - rect.top) * (canvas.height / rect.height),
        };
      });
    },
    down(...names) { return names.some((n) => keys.has(n)); },
    takeClick() { const c = input.clicked; input.clicked = null; return c; },
  };
  return input;
}

export function stepShip(ship, input, dt) {
  const left = input.down('a', 'arrowleft');
  const right = input.down('d', 'arrowright');
  const thrust = input.down('w', 'arrowup');
  const brake = input.down('s', 'arrowdown');

  if (left) ship.angle -= TURN_RATE * dt;
  if (right) ship.angle += TURN_RATE * dt;

  ship.thrusting = false;
  ship.braking = false;
  if (thrust && ship.fuel > 0) {
    ship.vx += Math.cos(ship.angle) * THRUST_ACCEL * dt;
    ship.vy += Math.sin(ship.angle) * THRUST_ACCEL * dt;
    ship.fuel = Math.max(0, ship.fuel - FUEL_PER_THRUST_SECOND * dt);
    ship.thrusting = true;
  }
  if (brake && ship.fuel > 0) {
    const speed = Math.hypot(ship.vx, ship.vy);
    if (speed > 1) {
      const cut = Math.min(speed, BRAKE_ACCEL * dt);
      ship.vx -= (ship.vx / speed) * cut;
      ship.vy -= (ship.vy / speed) * cut;
      ship.fuel = Math.max(0, ship.fuel - FUEL_PER_BRAKE_SECOND * dt);
      ship.braking = true;
    }
  }

  const speed = Math.hypot(ship.vx, ship.vy);
  if (speed > MAX_SPEED) {
    ship.vx = (ship.vx / speed) * MAX_SPEED;
    ship.vy = (ship.vy / speed) * MAX_SPEED;
  }
  ship.x += ship.vx * dt;
  ship.y += ship.vy * dt;
  ship.plume += ((ship.thrusting ? 1 : 0) - ship.plume) * Math.min(1, dt * 9);
  ship.stranded = ship.fuel <= 0 && Math.hypot(ship.vx, ship.vy) < 4;
  return ship;
}

export function damageShip(ship, amount) {
  ship.hull = Math.max(0, ship.hull - amount);
  return ship.hull <= 0;
}
