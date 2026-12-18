'use strict';

const canvas = document.getElementById('canvas');
const ctx = canvas.getContext('2d');
const W = 800;
const H = 600;

// ── Input ─────────────────────────────────────────────────────────────────────
const keys = {};
const justPressed = {};

window.addEventListener('keydown', e => {
  justPressed[e.code] = !keys[e.code];
  keys[e.code] = true;
  if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code))
    e.preventDefault();
});
window.addEventListener('keyup', e => { keys[e.code] = false; });

function pressed(code) {
  const val = justPressed[code];
  justPressed[code] = false;
  return val;
}

// ── Utils ─────────────────────────────────────────────────────────────────────
const wrap  = (v, max) => ((v % max) + max) % max;
const dist  = (a, b)   => Math.hypot(a.x - b.x, a.y - b.y);
const rand  = (min, max) => min + Math.random() * (max - min);
const randInt = (min, max) => Math.floor(rand(min, max + 1));

// ── Skins ──────────────────────────────────────────────────────────────────
// Skin = silueta (polígono orientado a +x), color, llama del propulsor
// y cola (x del plano trasero, origen de la llama).
// Opcional: size (escala visual y de colisión, 1 por defecto) y
// scoreMult (multiplicador de puntos, 1 por defecto).
const SKINS = [
  {
    name:  'CLASICA',
    pts:   [[20, 0], [-12, -9], [-7, 0], [-12, 9]],
    color: '#fff',
    flame: 'rgba(255, 130, 0, 0.85)',
    tail:  -8,
  },
  {
    name:  'COMETA',
    pts:   [[20, 0], [-14, -7], [-8, 0], [-14, 7]],
    color: '#7ef9ff',
    flame: 'rgba(126, 249, 255, 0.85)',
    tail:  -14,
  },
  {
    name:  'MURCIELAGO',
    pts:   [[18, 0], [2, -4], [-6, -12], [-14, -6], [-8, 0], [-14, 6], [-6, 12], [2, 4]],
    color: '#b28bff',
    flame: 'rgba(178, 139, 255, 0.85)',
    tail:  -8,
  },
  {
    name:  'CARGUERO',
    pts:   [[16, 0], [-5, -12], [-15, -12], [-15, 12], [-5, 12]],
    color: '#ffd642',
    flame: 'rgba(255, 214, 0, 0.85)',
    tail:  -15,
  },
  {
    name:  'TITAN',
    // Silueta clásica ×2 (la escala se aplica en el dibujo)
    pts:   [[20, 0], [-12, -9], [-7, 0], [-12, 9]],
    color: '#b18cff',
    flame: 'rgba(177, 140, 255, 0.85)',
    tail:  -8,
    size:  2,      // el doble de grande: también colisiona con el doble de radio
    scoreMult: 2,  // compensación: todos los puntos se cuentan al doble
  },
];

let skinIndex = 0;
let skinToast = 0;   // segundos restantes para mostrar el nombre en pantalla

const skinSize      = () => SKINS[skinIndex].size || 1;
const skinScoreMult = () => SKINS[skinIndex].scoreMult || 1;

try {
  const saved = Number(localStorage.getItem('asteroids_skin'));
  if (Number.isInteger(saved) && saved >= 0 && saved < SKINS.length) skinIndex = saved;
} catch { /* sin localStorage, se queda la por defecto */ }

function cycleSkin() {
  skinIndex = (skinIndex + 1) % SKINS.length;
  skinToast = 2.2;
  try { localStorage.setItem('asteroids_skin', String(skinIndex)); } catch { /* ignorar */ }
}

// ── Bullet ────────────────────────────────────────────────────────────────────
class Bullet {
  constructor(x, y, angle) {
    this.x = x;
    this.y = y;
    const SPEED = 520;
    this.vx = Math.cos(angle) * SPEED;
    this.vy = Math.sin(angle) * SPEED;
    this.ttl  = 1.1;
    this.radius = 2;
    this.dead = false;
  }

  update(dt) {
    this.x = wrap(this.x + this.vx * dt, W);
    this.y = wrap(this.y + this.vy * dt, H);
    this.ttl -= dt;
    if (this.ttl <= 0) this.dead = true;
  }

  draw() {
    ctx.fillStyle = '#fff';
    ctx.beginPath();
    ctx.arc(this.x, this.y, this.radius, 0, Math.PI * 2);
    ctx.fill();
  }
}

// ── Asteroid ──────────────────────────────────────────────────────────────────
const RADII  = [0, 16, 30, 50];   // por tamaño 1, 2, 3
const SPEEDS = [0, 85, 55, 32];   // velocidad base por tamaño
const POINTS = [0, 100, 50, 20];  // puntos por tamaño

class Asteroid {
  constructor(x, y, size = 3) {
    this.x    = x;
    this.y    = y;
    this.size = size;
    this.radius = RADII[size];
    this.dead = false;

    const angle = rand(0, Math.PI * 2);
    const speed = SPEEDS[size] + rand(-15, 15);
    this.vx = Math.cos(angle) * speed;
    this.vy = Math.sin(angle) * speed;
    this.rotSpeed = rand(-1.2, 1.2);
    this.rot = rand(0, Math.PI * 2);

    // Polígono irregular
    const n = randInt(8, 13);
    this.verts = [];
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2;
      const r = this.radius * rand(0.6, 1.0);
      this.verts.push([Math.cos(a) * r, Math.sin(a) * r]);
    }
  }

  update(dt) {
    this.x   = wrap(this.x + this.vx * dt, W);
    this.y   = wrap(this.y + this.vy * dt, H);
    this.rot += this.rotSpeed * dt;
  }

  split() {
    if (this.size <= 1) return [];
    return [
      new Asteroid(this.x, this.y, this.size - 1),
      new Asteroid(this.x, this.y, this.size - 1),
    ];
  }

  // Puntos al destruirlo (Estrella Fugaz ×3, y la skin TITAN multiplica aparte)
  getPoints() {
    return POINTS[this.size];
  }

  draw() {
    ctx.save();
    ctx.translate(this.x, this.y);
    ctx.rotate(this.rot);
    ctx.strokeStyle = '#fff';
    ctx.lineWidth   = 1.5;
    ctx.lineJoin    = 'round';
    ctx.beginPath();
    ctx.moveTo(this.verts[0][0], this.verts[0][1]);
    for (let i = 1; i < this.verts.length; i++)
      ctx.lineTo(this.verts[i][0], this.verts[i][1]);
    ctx.closePath();
    ctx.stroke();
    ctx.restore();
  }
}

// ── Ship ──────────────────────────────────────────────────────────────────────
class Ship {
  constructor() { this.reset(); }

  reset() {
    this.x      = W / 2;
    this.y      = H / 2;
    this.angle  = -Math.PI / 2;
    this.vx     = 0;
    this.vy     = 0;
    this.radius = 12 * skinSize();
    this.thrusting     = false;
    this.invincible    = 3;
    this.shootCooldown = 0;
    this.speedBoost    = 0;
    this.tripleShot    = 0;
    this.shieldActive  = 0;
    this.dead          = false;
  }

  update(dt) {
    if (this.dead) return;
    if (this.invincible    > 0) this.invincible    -= dt;
    if (this.shootCooldown > 0) this.shootCooldown -= dt;
    if (this.speedBoost    > 0) this.speedBoost    -= dt;
    if (this.tripleShot    > 0) this.tripleShot    -= dt;
    if (this.shieldActive  > 0) this.shieldActive  -= dt;

    // El radio de colisión sigue a la skin activa (cambiar de skin en pleno vuelo cuenta)
    this.radius = 12 * skinSize();

    const ROT        = 3.5;      // rad/s
    const BASE_THRUST = 260;     // px/s²
    const THRUST     = this.speedBoost > 0 ? BASE_THRUST * SPEED_BOOST_MULT : BASE_THRUST;
    const DRAG       = 0.987;

    if (keys['ArrowLeft'])  this.angle -= ROT * dt;
    if (keys['ArrowRight']) this.angle += ROT * dt;

    this.thrusting = !!keys['ArrowUp'];
    if (this.thrusting) {
      this.vx += Math.cos(this.angle) * THRUST * dt;
      this.vy += Math.sin(this.angle) * THRUST * dt;
    }

    this.vx *= DRAG;
    this.vy *= DRAG;
    this.x = wrap(this.x + this.vx * dt, W);
    this.y = wrap(this.y + this.vy * dt, H);
  }

  tryShoot() {
    if (this.shootCooldown > 0 || this.dead) return [];
    this.shootCooldown = 0.2;
    // El morro escala con la skin: las balas salen de la punta, no de adentro
    const NOSE = 21 * skinSize();
    const ox = this.x + Math.cos(this.angle) * NOSE;
    const oy = this.y + Math.sin(this.angle) * NOSE;
    // Ráfaga triple: 3 balas en abanico (centro ±12°)
    if (this.tripleShot > 0) {
      const SPREAD = 0.2;
      return [-SPREAD, 0, SPREAD].map(
        da => new Bullet(ox, oy, this.angle + da));
    }
    return [new Bullet(ox, oy, this.angle)];
  }

  draw() {
    if (this.dead) return;
    // Parpadeo durante invencibilidad de reaparición
    if (this.invincible > 0 && Math.floor(this.invincible * 8) % 2 === 0) return;

    const skin = SKINS[skinIndex];

    ctx.save();
    ctx.translate(this.x, this.y);
    ctx.rotate(this.angle);
    // La skin TITAN se dibuja al doble: mismos puntos, escala en la matriz
    ctx.scale(skinSize(), skinSize());
    ctx.strokeStyle = skin.color;
    ctx.lineWidth   = 1.5;
    ctx.lineJoin    = 'round';

    // Silueta según la skin activa
    ctx.beginPath();
    ctx.moveTo(skin.pts[0][0], skin.pts[0][1]);
    for (let i = 1; i < skin.pts.length; i++)
      ctx.lineTo(skin.pts[i][0], skin.pts[i][1]);
    ctx.closePath();
    ctx.stroke();

    // Llama del propulsor (más larga y azulada con el power-up activo)
    if (this.thrusting && Math.random() > 0.35) {
      const boosted = this.speedBoost > 0;
      ctx.beginPath();
      ctx.moveTo(skin.tail, -4);
      ctx.lineTo(skin.tail - rand(6, 14) * (boosted ? 1.6 : 1), 0);
      ctx.lineTo(skin.tail,  4);
      ctx.strokeStyle = boosted ? 'rgba(120, 200, 255, 0.95)' : skin.flame;
      ctx.stroke();
    }

    ctx.restore();

    // Escudo activo: anillo cian pulsante alrededor de la nave (escala con ella)
    if (this.shieldActive > 0) {
      ctx.strokeStyle = `rgba(${SHIELD_COLOR},0.85)`;
      ctx.lineWidth   = 2;
      ctx.beginPath();
      ctx.arc(this.x, this.y, SHIELD_RADIUS * skinSize() + rand(-1, 1), 0, Math.PI * 2);
      ctx.stroke();
    }
  }
}

// ── Partículas (explosión) ────────────────────────────────────────────────────
class Particle {
  constructor(x, y, color = '255,255,255') {
    this.x  = x;
    this.y  = y;
    this.color = color;
    const angle = rand(0, Math.PI * 2);
    const speed = rand(30, 130);
    this.vx   = Math.cos(angle) * speed;
    this.vy   = Math.sin(angle) * speed;
    this.life = rand(0.4, 1.1);
    this.ttl  = this.life;
    this.dead = false;
  }

  update(dt) {
    this.x  += this.vx * dt;
    this.y  += this.vy * dt;
    this.ttl -= dt;
    if (this.ttl <= 0) this.dead = true;
  }

  draw() {
    const alpha = this.ttl / this.life;
    ctx.strokeStyle = `rgba(${this.color},${alpha.toFixed(2)})`;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(this.x, this.y);
    ctx.lineTo(this.x - this.vx * 0.05, this.y - this.vy * 0.05);
    ctx.stroke();
  }
}

// ── Power-Ups ────────────────────────────────────────────────────────────────
const SPEED_BOOST_TIME = 5;    // s de duración del efecto
const SPEED_BOOST_MULT = 1.8;  // multiplicador del empuje
const TRIPLE_SHOT_TIME = 5;    // s de duración del efecto

const POWERUP_SPEED  = 'SPEED';
const POWERUP_TRIPLE = 'TRIPLE';
const POWERUP_SHIELD = 'SHIELD';
const POWERUP_KINDS  = [POWERUP_SPEED, POWERUP_TRIPLE, POWERUP_SHIELD];

class PowerUp {
  constructor(x, y, kind = POWERUP_SPEED) {
    this.kind = kind;
    this.x      = x;
    this.y      = y;
    this.radius = 14;
    const angle = rand(0, Math.PI * 2);
    const speed = rand(15, 35);
    this.vx   = Math.cos(angle) * speed;
    this.vy   = Math.sin(angle) * speed;
    this.t    = 0;      // tiempo para la animación de pulso
    this.dead = false;
  }

  update(dt) {
    this.x = wrap(this.x + this.vx * dt, W);
    this.y = wrap(this.y + this.vy * dt, H);
    this.t += dt;
  }

  draw() {
    const pulse = 1 + Math.sin(this.t * 6) * 0.08;
    ctx.save();
    ctx.translate(this.x, this.y);
    ctx.lineWidth   = 2;
    ctx.lineJoin    = 'round';
    if (this.kind === POWERUP_SPEED) {
      // Triple chevron »», con pulso suave
      ctx.strokeStyle = '#ffd642';
      for (let i = -1; i <= 1; i++) {
        const dx = i * 7 * pulse;
        ctx.beginPath();
        ctx.moveTo(dx - 3, -5);
        ctx.lineTo(dx + 3,  0);
        ctx.lineTo(dx - 3,  5);
        ctx.stroke();
      }
    } else if (this.kind === POWERUP_TRIPLE) {
      // Tres balas en fila (una detrás de otra), con pulso suave
      ctx.strokeStyle = '#7fd4ff';
      for (let i = -1; i <= 1; i++) {
        const dx = i * 8 * pulse;
        ctx.beginPath();
        ctx.moveTo(dx, -6);
        ctx.lineTo(dx,  6);
        ctx.stroke();
      }
    } else {
      // Escudo: burbuja (anillo pulsante con núcleo), mismos tonos que la burbuja de la nave
      ctx.strokeStyle = `rgba(${SHIELD_COLOR},0.95)`;
      ctx.lineWidth   = 2;
      ctx.beginPath();
      ctx.arc(0, 0, 8 * pulse, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = `rgba(${SHIELD_COLOR},0.9)`;
      ctx.beginPath();
      ctx.arc(0, 0, 2.5, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }
}

// ── Escudo ────────────────────────────────────────────────────────────────────
const SHIELD_TIME     = 3;   // s de duración de la burbuja
const SHIELD_RADIUS   = 22;  // radio visual de la burbuja
const SHIELD_COLOR    = '80, 220, 255';   // trazo cian, igual que la estela de la Estrella Fugaz

// ── Asteroide especial: Estrella Fugaz ───────────────────────────────────────
const SHOOTING_STAR_SPEED_MULT = 2.5; // multiplicador de velocidad sobre su tamaño
const SHOOTING_STAR_TTL        = 8;   // segundos de vida
const SHOOTING_STAR_BLINK      = 2;   // segundos finales de parpadeo y desvanecimiento
const SHOOTING_STAR_SPAWN_MEAN = 12;  // segundos promedio entre apariciones
const SHOOTING_STAR_TRAIL_COLOR = '80, 220, 255';   // estela cian

class ShootingStar extends Asteroid {
  constructor(x, y, size) {
    super(x, y, size);
    this.vx *= SHOOTING_STAR_SPEED_MULT;
    this.vy *= SHOOTING_STAR_SPEED_MULT;
    this.ttl = SHOOTING_STAR_TTL;
  }

  getPoints() {
    return POINTS[this.size] * 3;
  }

  // Objeto efímero: nunca se divide en hijos
  split() {
    return [];
  }

  update(dt) {
    super.update(dt);
    this.ttl -= dt;
    if (this.ttl <= 0) this.dead = true;
  }

  draw() {
    // Últimos segundos: parpadea y se desvanece
    if (this.ttl < SHOOTING_STAR_BLINK) {
      if (Math.floor(this.ttl * 8) % 2 === 0) return;
      ctx.globalAlpha = this.ttl / SHOOTING_STAR_BLINK;
    }

    // Estrella de 5 puntas giratoria (silueta vectorial, como el resto del juego)
    ctx.save();
    ctx.translate(this.x, this.y);
    ctx.rotate(this.rot);
    ctx.strokeStyle = '#ffd642';
    ctx.lineWidth   = 1.5;
    ctx.lineJoin    = 'round';
    const R = this.radius;
    const r = R * 0.4;   // radio interior de la punta
    ctx.beginPath();
    for (let i = 0; i < 10; i++) {
      const ang = (i / 10) * Math.PI * 2 - Math.PI / 2;
      const rad = i % 2 === 0 ? R : r;
      const px  = Math.cos(ang) * rad;
      const py  = Math.sin(ang) * rad;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.stroke();
    ctx.restore();

    ctx.globalAlpha = 1;
  }
}

// ── Estado del juego ──────────────────────────────────────────────────────────
let ship, bullets, asteroids, particles, powerups;
let score, lives, level;
let state;      // 'playing' | 'dead' | 'gameover'
let deadTimer;

function spawnAsteroids(count) {
  const SAFE_DIST = 130;
  for (let i = 0; i < count; i++) {
    let x, y;
    do {
      x = rand(0, W);
      y = rand(0, H);
    } while (Math.hypot(x - W / 2, y - H / 2) < SAFE_DIST);
    asteroids.push(new Asteroid(x, y, 3));
  }
}

function initGame() {
  ship          = new Ship();
  bullets   = [];
  asteroids = [];
  particles = [];
  powerups  = [];
  score  = 0;
  lives  = 3;
  level  = 1;
  state  = 'playing';
  spawnAsteroids(4);
}

function spawnPowerUp(x, y) {
  const kind = POWERUP_KINDS[randInt(0, POWERUP_KINDS.length - 1)];
  powerups.push(new PowerUp(x, y, kind));
}

// Estrella fugaz lejos de la nave, con tamaño aleatorio 1–3
function spawnShootingStar() {
  const SAFE_DIST = 150;
  let x, y;
  do {
    x = rand(0, W);
    y = rand(0, H);
  } while (Math.hypot(x - ship.x, y - ship.y) < SAFE_DIST);
  asteroids.push(new ShootingStar(x, y, randInt(1, 3)));
}

function nextLevel() {
  level++;
  bullets   = [];
  particles = [];
  ship.reset();
  spawnAsteroids(3 + level);
}

function explode(x, y, count = 8, color = '255,255,255') {
  for (let i = 0; i < count; i++) particles.push(new Particle(x, y, color));
}

function killShip() {
  explode(ship.x, ship.y, 14);
  ship.dead = true;
  lives--;
  if (lives <= 0) {
    state = 'gameover';
  } else {
    state     = 'dead';
    deadTimer = 2;
  }
}

// ── Update ────────────────────────────────────────────────────────────────────
function update(dt) {
  // Cambiar skin (S) — disponible en cualquier estado
  if (pressed('KeyS')) cycleSkin();
  if (skinToast > 0) skinToast -= dt;

  if (state === 'gameover') {
    if (pressed('Space')) initGame();
    particles.forEach(p => p.update(dt));
    particles = particles.filter(p => !p.dead);
    return;
  }

  if (state === 'dead') {
    deadTimer -= dt;
    particles.forEach(p => p.update(dt));
    particles = particles.filter(p => !p.dead);
    asteroids.forEach(a => a.update(dt));
    if (deadTimer <= 0) { state = 'playing'; ship.reset(); }
    return;
  }

  // Disparar
  if (pressed('Space')) {
    bullets.push(...ship.tryShoot());
  }

  ship.update(dt);
  bullets.forEach(b => b.update(dt));
  asteroids.forEach(a => a.update(dt));
  particles.forEach(p => p.update(dt));
  powerups.forEach(pu => pu.update(dt));

  bullets   = bullets.filter(b => !b.dead);
  particles = particles.filter(p => !p.dead);
  powerups  = powerups.filter(pu => !pu.dead);

  // Estela cian de la estrella fugaz
  for (const a of asteroids)
    if (a instanceof ShootingStar && Math.random() < 0.5)
      particles.push(new Particle(a.x, a.y, SHOOTING_STAR_TRAIL_COLOR));

  // Estrella fugaz: aparición temporizada (media ~12 s, solo si no hay una activa)
  if (Math.random() < 1 - Math.exp(-dt / SHOOTING_STAR_SPAWN_MEAN)
      && !asteroids.some(a => a instanceof ShootingStar))
    spawnShootingStar();

  // Bala vs asteroide
  const newAsteroids = [];
  for (const b of bullets) {
    for (const a of asteroids) {
      if (!a.dead && !b.dead && dist(b, a) < a.radius) {
        b.dead = true;
        a.dead = true;
        // La skin TITAN paga al doble (y se apila con la Estrella Fugaz ×3)
        score += a.getPoints() * skinScoreMult();
        explode(a.x, a.y, a.size * 5);
        newAsteroids.push(...a.split());
        // El power-up aparece donde se destruyó el asteroide (máx. 1 activo)
        if (powerups.length === 0) spawnPowerUp(a.x, a.y);
      }
    }
  }
  asteroids = asteroids.filter(a => !a.dead).concat(newAsteroids);
  bullets   = bullets.filter(b => !b.dead);

  // Nave vs asteroide (y Estrella Fugaz)
  if (ship.invincible <= 0) {
    for (const a of asteroids) {
      if (dist(ship, a) < ship.radius + a.radius * 0.82) {
        if (ship.shieldActive > 0) {
          // El escudo neutraliza el asteroide: explota sin repartir hijos y sin puntos
          a.dead = true;
          explode(a.x, a.y, a.size * 5);
        } else {
          killShip();
        }
        break;
      }
    }
  }
  asteroids = asteroids.filter(a => !a.dead);

  // Nave vs power-up
  for (const pu of powerups) {
    if (dist(ship, pu) < ship.radius + pu.radius) {
      pu.dead = true;
      if (pu.kind === POWERUP_TRIPLE) {
        ship.tripleShot = TRIPLE_SHOT_TIME;
        explode(pu.x, pu.y, 12, '127, 212, 255');   // destello cian
      } else if (pu.kind === POWERUP_SHIELD) {
        ship.shieldActive = SHIELD_TIME;
        explode(pu.x, pu.y, 12, SHIELD_COLOR);   // destello cian
      } else {
        ship.speedBoost = SPEED_BOOST_TIME;
        explode(pu.x, pu.y, 12, '255, 214, 0');   // destello dorado
      }
    }
  }
  powerups = powerups.filter(pu => !pu.dead);

  // Nivel completado
  if (asteroids.length === 0) nextLevel();
}

// ── Draw ──────────────────────────────────────────────────────────────────────
function drawLifeIcon(x, y) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(-Math.PI / 2);
  // La miniatura de vida escala con la skin activa
  ctx.scale(skinSize(), skinSize());
  ctx.strokeStyle = SKINS[skinIndex].color;
  ctx.lineWidth   = 1.2;
  ctx.lineJoin    = 'round';
  ctx.beginPath();
  ctx.moveTo( 9,  0);
  ctx.lineTo(-6, -5);
  ctx.lineTo(-3,  0);
  ctx.lineTo(-6,  5);
  ctx.closePath();
  ctx.stroke();
  ctx.restore();
}

function drawHUD() {
  ctx.fillStyle = '#fff';
  ctx.font = '15px monospace';

  ctx.textAlign = 'left';
  ctx.fillText(`SCORE  ${score}`, 14, 26);

  ctx.textAlign = 'center';
  ctx.fillText(`NIVEL ${level}`, W / 2, 26);

  // El paso entre vidas escala con la skin para no superponerlas
  const lifeStep = 22 * skinSize();
  for (let i = 0; i < lives; i++)
    drawLifeIcon(W - 16 - i * lifeStep, 18);

  let y = 48;
  if (ship.speedBoost > 0) {
    ctx.fillStyle = '#ffd642';
    ctx.textAlign = 'center';
    ctx.fillText(`VELOCIDAD ${ship.speedBoost.toFixed(1)}s`, W / 2, y);
    y += 22;
  }
  if (ship.tripleShot > 0) {
    ctx.fillStyle = '#7fd4ff';
    ctx.textAlign = 'center';
    ctx.fillText(`TRIPLE ${ship.tripleShot.toFixed(1)}s`, W / 2, y);
    y += 22;
  }
  if (ship.shieldActive > 0) {
    ctx.fillStyle = `rgba(${SHIELD_COLOR},0.95)`;
    ctx.textAlign = 'center';
    ctx.fillText(`ESCUDO ${ship.shieldActive.toFixed(1)}s`, W / 2, y);
  }

  if (skinToast > 0) {
    ctx.fillStyle = SKINS[skinIndex].color;
    ctx.textAlign = 'center';
    ctx.fillText(`SKIN: ${SKINS[skinIndex].name}`, W / 2, H - 26);
  }
}

function drawOverlay(title, sub) {
  ctx.textAlign   = 'center';
  ctx.fillStyle   = '#fff';
  ctx.font        = 'bold 46px monospace';
  ctx.fillText(title, W / 2, H / 2 - 18);
  ctx.font        = '18px monospace';
  ctx.fillStyle   = 'rgba(255,255,255,0.65)';
  ctx.fillText(sub, W / 2, H / 2 + 22);
}

function draw() {
  ctx.fillStyle = '#000';
  ctx.fillRect(0, 0, W, H);

  particles.forEach(p => p.draw());
  asteroids.forEach(a => a.draw());
  bullets.forEach(b => b.draw());
  powerups.forEach(pu => pu.draw());
  ship.draw();

  drawHUD();

  if (state === 'gameover')
    drawOverlay('GAME OVER', `PUNTAJE: ${score}   —   ESPACIO PARA REINICIAR`);
}

// ── Loop principal ────────────────────────────────────────────────────────────
let lastTime = null;

function loop(ts) {
  const dt = lastTime === null ? 0 : Math.min((ts - lastTime) / 1000, 0.05);
  lastTime = ts;
  update(dt);
  draw();
  requestAnimationFrame(loop);
}

initGame();
requestAnimationFrame(loop);
