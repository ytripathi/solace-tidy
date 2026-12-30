/**
 * Room 5: The Misty Window & Tea Nook
 * Grounded in:
 * - Roger S. Ulrich (1984, Science): "View Through a Window May Influence Recovery" —
 *   gazing out at serene natural scenery accelerates stress recovery.
 * - Saxbe & Repetti (2010, PSPB): Restorative, tidy home corners support calmer mood & cortisol.
 *
 * Effortless, zero-friction interactions (no rules, no puzzles):
 * 1. Glide your cursor/finger across the misty window glass to wipe away condensation
 *    and reveal a warm golden-hour meadow & sky outside.
 * 2. Tap each softly tilted item on the wooden windowsill to straighten it upright.
 */

import { audio } from './audio.js';

const W = 880;
const H = 540;

// Window glass bounds
const WIN = { x: 86, y: 34, w: 708, h: 356 };

// Grid resolution to accurately track how much mist has been wiped
const GRID_C = 28;
const GRID_R = 14;

function createSillItems() {
  return [
    { id: 'tea', label: 'Warm Teacup', kind: 'tea', x: 175, y: 448, tilt: -0.26, fixed: false },
    { id: 'candle', label: 'Beeswax Candle', kind: 'candle', x: 355, y: 442, tilt: 0.28, fixed: false },
    { id: 'frame', label: 'Botanical Frame', kind: 'frame', x: 535, y: 442, tilt: -0.24, fixed: false },
    { id: 'vase', label: 'Lavender Bud Vase', kind: 'vase', x: 705, y: 440, tilt: 0.25, fixed: false },
  ];
}

export class WindowRoom {
  constructor(mountEl, { onProgress, onComplete }) {
    this.mountEl = mountEl;
    this.onProgress = onProgress;
    this.onComplete = onComplete;
    this.destroyed = false;
    this.rafId = null;

    this._init();
  }

  _init() {
    this.mountEl.innerHTML = `
      <div class="room-stage-inner">
        <canvas class="room-canvas" width="${W}" height="${H}"></canvas>
        <div class="stage-floating-tip" id="window-tip">
          Glide across the foggy glass to reveal the golden view · Tap tilted items on the sill to straighten them
        </div>
      </div>
    `;
    this.canvas = this.mountEl.querySelector('canvas');
    this.ctx = this.canvas.getContext('2d');
    this.tipEl = this.mountEl.querySelector('#window-tip');

    // Offscreen condensation / mist layer that erases smoothly with destination-out
    this.mistCanvas = document.createElement('canvas');
    this.mistCanvas.width = W;
    this.mistCanvas.height = H;
    this.mistCtx = this.mistCanvas.getContext('2d');

    this.reset();
    this._bindEvents();
    this._loop();
  }

  reset() {
    this.completed = false;
    this.wiping = false;
    this.lastPt = null;
    this.sparkles = [];
    this.sillItems = createSillItems();
    this.clearedCells = new Set();
    this.clouds = [
      { x: 180, y: 112, s: 1.0, speed: 0.09 },
      { x: 470, y: 88, s: 1.25, speed: 0.06 },
      { x: 690, y: 132, s: 0.85, speed: 0.11 },
    ];
    this.motes = Array.from({ length: 18 }, (_, i) => ({
      x: WIN.x + ((i * 53) % WIN.w),
      y: WIN.y + 80 + ((i * 37) % 240),
      r: 1.8 + (i % 3) * 0.9,
      phase: i * 0.7,
    }));

    this._initMistLayer();
    this._emitProgress();
  }

  _initMistLayer() {
    const m = this.mistCtx;
    m.globalCompositeOperation = 'source-over';
    m.clearRect(0, 0, W, H);

    // Soft cool frosted condensation across the window panes
    const grad = m.createLinearGradient(WIN.x, WIN.y, WIN.x, WIN.y + WIN.h);
    grad.addColorStop(0, 'rgba(218, 229, 232, 0.93)');
    grad.addColorStop(0.6, 'rgba(226, 234, 232, 0.91)');
    grad.addColorStop(1, 'rgba(212, 224, 226, 0.94)');
    m.fillStyle = grad;
    m.fillRect(WIN.x, WIN.y, WIN.w, WIN.h);

    // Subtle soft mist mottling & tiny condensation droplets
    for (let i = 0; i < 65; i++) {
      const rx = WIN.x + Math.random() * WIN.w;
      const ry = WIN.y + Math.random() * WIN.h;
      const rr = 3 + Math.random() * 7;
      m.fillStyle = 'rgba(255, 255, 255, 0.35)';
      m.beginPath();
      m.arc(rx, ry, rr, 0, Math.PI * 2);
      m.fill();
    }
  }

  _canvasPoint(e) {
    const rect = this.canvas.getBoundingClientRect();
    return {
      x: ((e.clientX - rect.left) / rect.width) * W,
      y: ((e.clientY - rect.top) / rect.height) * H,
    };
  }

  _hitSillItem(pt) {
    for (const it of this.sillItems) {
      if (it.fixed) continue;
      if (Math.hypot(pt.x - it.x, pt.y - it.y) < 52) return it;
    }
    return null;
  }

  _bindEvents() {
    const onDown = (e) => {
      e.preventDefault();
      this.canvas.setPointerCapture(e.pointerId);
      const pt = this._canvasPoint(e);

      // 1-tap effortless straightening for any tilted windowsill item
      const item = this._hitSillItem(pt);
      if (item) {
        item.fixed = true;
        item.targetTilt = 0;
        const doneCount = this.sillItems.filter((x) => x.fixed).length;
        audio.playSnap(doneCount + 1);
        this._spawnSparkles(item.x, item.y - 16, 12, '#e8c474');
        this._emitProgress();
        return;
      }

      this.wiping = true;
      this.lastPt = pt;
      this._wipeMist(pt, pt);
    };

    const onMove = (e) => {
      const pt = this._canvasPoint(e);
      if (this.wiping) {
        this._wipeMist(this.lastPt || pt, pt);
        this.lastPt = pt;
      } else {
        const overSill = this._hitSillItem(pt);
        const overGlass = pt.x >= WIN.x && pt.x <= WIN.x + WIN.w && pt.y >= WIN.y && pt.y <= WIN.y + WIN.h;
        this.canvas.style.cursor = overSill ? 'pointer' : overGlass ? 'grab' : 'default';
      }
    };

    const onUp = () => {
      this.wiping = false;
      this.lastPt = null;
    };

    this.canvas.addEventListener('pointerdown', onDown);
    this.canvas.addEventListener('pointermove', onMove);
    this.canvas.addEventListener('pointerup', onUp);
    this.canvas.addEventListener('pointercancel', onUp);
  }

  _wipeMist(p1, p2) {
    // Only wipe inside window glass area
    if (
      p2.x < WIN.x - 25 || p2.x > WIN.x + WIN.w + 25 ||
      p2.y < WIN.y - 25 || p2.y > WIN.y + WIN.h + 25
    ) {
      return;
    }

    const m = this.mistCtx;
    m.save();
    m.globalCompositeOperation = 'destination-out';
    m.lineCap = 'round';
    m.lineJoin = 'round';
    m.lineWidth = 76; // Generous soft cloth width so wiping feels effortless!
    m.strokeStyle = 'rgba(0, 0, 0, 1)';
    m.beginPath();
    m.moveTo(p1.x, p1.y);
    m.lineTo(p2.x, p2.y);
    m.stroke();

    // Soft feathered glow edge
    m.beginPath();
    m.arc(p2.x, p2.y, 40, 0, Math.PI * 2);
    m.fill();
    m.restore();

    // Mark cleared cells along the stroke
    const steps = Math.max(1, Math.ceil(Math.hypot(p2.x - p1.x, p2.y - p1.y) / 14));
    let newlyCleared = false;
    for (let s = 0; s <= steps; s++) {
      const ix = p1.x + ((p2.x - p1.x) * s) / steps;
      const iy = p1.y + ((p2.y - p1.y) * s) / steps;
      const gc = Math.floor(((ix - WIN.x) / WIN.w) * GRID_C);
      const gr = Math.floor(((iy - WIN.y) / WIN.h) * GRID_R);
      for (let dc = -1; dc <= 1; dc++) {
        for (let dr = -1; dr <= 1; dr++) {
          const nc = gc + dc;
          const nr = gr + dr;
          if (nc >= 0 && nc < GRID_C && nr >= 0 && nr < GRID_R) {
            const key = nr * GRID_C + nc;
            if (!this.clearedCells.has(key)) {
              this.clearedCells.add(key);
              newlyCleared = true;
            }
          }
        }
      }
    }

    audio.playTexture('scrub');
    if (newlyCleared) {
      if (Math.random() < 0.35) this._spawnSparkles(p2.x, p2.y, 2, '#fff7dc');
      this._emitProgress();
    }
  }

  _spawnSparkles(x, y, count = 8, color = '#fff5d6') {
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      this.sparkles.push({
        x, y,
        vx: Math.cos(a) * (0.6 + Math.random() * 1.6),
        vy: Math.sin(a) * (0.6 + Math.random() * 1.6) - 0.4,
        r: 2 + Math.random() * 2.5,
        life: 1,
        color,
      });
    }
  }

  _emitProgress() {
    const totalCells = GRID_C * GRID_R;
    // Reaching 78% of window area counts as fully clear so players never hunt tiny corners!
    const mistFrac = Math.min(1, this.clearedCells.size / (totalCells * 0.78));
    const fixedCount = this.sillItems.filter((i) => i.fixed).length;
    const sillFrac = fixedCount / this.sillItems.length;
    const pct = Math.min(100, Math.round((mistFrac * 0.72 + sillFrac * 0.28) * 100));

    if (mistFrac >= 1) {
      // Gently clear any remaining corner mist automatically for a crystal-clear reward
      this.mistCtx.clearRect(0, 0, W, H);
    }

    const leftSill = this.sillItems.length - fixedCount;
    if (this.tipEl) {
      if (pct >= 100) {
        this.tipEl.textContent = '✨ Crystal-clear golden view and peaceful windowsill — pause and soak in the warm light.';
      } else if (mistFrac < 1 && leftSill > 0) {
        this.tipEl.textContent = `Wipe the foggy glass to reveal the view · ${leftSill} cozy item${leftSill > 1 ? 's' : ''} on the sill to tap upright`;
      } else if (leftSill > 0) {
        this.tipEl.textContent = `Glass sparkling clear! Tap the remaining ${leftSill} tilted item${leftSill > 1 ? 's' : ''} on the sill.`;
      } else {
        this.tipEl.textContent = 'Windowsill tidy! Keep gliding smoothly across the mist to open up the golden view.';
      }
    }

    if (this.onProgress) this.onProgress(pct);
    if (pct >= 100 && !this.completed) {
      this.completed = true;
      audio.playRoomComplete();
      if (this.onComplete) this.onComplete();
    }
  }

  _drawNatureVista(ctx, t) {
    ctx.save();
    ctx.beginPath();
    ctx.rect(WIN.x, WIN.y, WIN.w, WIN.h);
    ctx.clip();

    // Warm golden-hour sky gradient
    const sky = ctx.createLinearGradient(0, WIN.y, 0, WIN.y + WIN.h);
    sky.addColorStop(0, '#9fc4d1');
    sky.addColorStop(0.45, '#e8d4b3');
    sky.addColorStop(0.8, '#f6cca0');
    sky.addColorStop(1, '#d8b68c');
    ctx.fillStyle = sky;
    ctx.fillRect(WIN.x, WIN.y, WIN.w, WIN.h);

    // Warm glowing setting sun
    const sunGrad = ctx.createRadialGradient(590, 178, 12, 590, 178, 130);
    sunGrad.addColorStop(0, 'rgba(255, 250, 224, 0.96)');
    sunGrad.addColorStop(0.35, 'rgba(255, 228, 168, 0.52)');
    sunGrad.addColorStop(1, 'rgba(255, 214, 148, 0)');
    ctx.fillStyle = sunGrad;
    ctx.beginPath();
    ctx.arc(590, 178, 130, 0, Math.PI * 2);
    ctx.fill();

    // Gently drifting soft clouds
    ctx.fillStyle = 'rgba(255, 250, 240, 0.72)';
    for (const c of this.clouds) {
      c.x += c.speed;
      if (c.x > WIN.x + WIN.w + 90) c.x = WIN.x - 90;
      ctx.beginPath();
      ctx.ellipse(c.x, c.y, 44 * c.s, 14 * c.s, 0, 0, Math.PI * 2);
      ctx.ellipse(c.x + 26 * c.s, c.y - 6 * c.s, 30 * c.s, 13 * c.s, 0, 0, Math.PI * 2);
      ctx.ellipse(c.x - 24 * c.s, c.y + 2 * c.s, 26 * c.s, 11 * c.s, 0, 0, Math.PI * 2);
      ctx.fill();
    }

    // Distant hazy blue-sage mountains
    ctx.fillStyle = '#8fa69d';
    ctx.beginPath();
    ctx.moveTo(WIN.x, WIN.y + WIN.h);
    ctx.lineTo(WIN.x, 268);
    ctx.quadraticCurveTo(220, 198, 360, 252);
    ctx.quadraticCurveTo(510, 192, 660, 248);
    ctx.quadraticCurveTo(740, 220, WIN.x + WIN.w, 255);
    ctx.lineTo(WIN.x + WIN.w, WIN.y + WIN.h);
    ctx.closePath();
    ctx.fill();

    // Midground soft rolling hills
    ctx.fillStyle = '#6f8f77';
    ctx.beginPath();
    ctx.moveTo(WIN.x, WIN.y + WIN.h);
    ctx.lineTo(WIN.x, 315);
    ctx.quadraticCurveTo(260, 262, 460, 308);
    ctx.quadraticCurveTo(640, 274, WIN.x + WIN.w, 312);
    ctx.lineTo(WIN.x + WIN.w, WIN.y + WIN.h);
    ctx.closePath();
    ctx.fill();

    // Foreground sunlit meadow & gentle cypress trees
    ctx.fillStyle = '#56785f';
    ctx.beginPath();
    ctx.moveTo(WIN.x, WIN.y + WIN.h);
    ctx.lineTo(WIN.x, 355);
    ctx.quadraticCurveTo(320, 322, 580, 348);
    ctx.quadraticCurveTo(710, 336, WIN.x + WIN.w, 350);
    ctx.lineTo(WIN.x + WIN.w, WIN.y + WIN.h);
    ctx.closePath();
    ctx.fill();

    // Soft swaying silhouettes of trees
    const sway = Math.sin(t * 0.0014) * 3;
    const trees = [
      { x: 165, y: 348, h: 62, w: 18 },
      { x: 205, y: 356, h: 48, w: 15 },
      { x: 700, y: 348, h: 68, w: 20 },
      { x: 735, y: 354, h: 50, w: 15 },
    ];
    ctx.fillStyle = '#42604b';
    for (const tr of trees) {
      ctx.beginPath();
      ctx.moveTo(tr.x + sway, tr.y - tr.h);
      ctx.quadraticCurveTo(tr.x + tr.w, tr.y - tr.h * 0.35, tr.x + tr.w * 0.65, tr.y);
      ctx.lineTo(tr.x - tr.w * 0.65, tr.y);
      ctx.quadraticCurveTo(tr.x - tr.w, tr.y - tr.h * 0.35, tr.x + sway, tr.y - tr.h);
      ctx.fill();
    }

    // Floating warm golden sunlight motes
    for (const mt of this.motes) {
      const mx = mt.x + Math.sin(t * 0.0009 + mt.phase) * 14;
      const my = mt.y + Math.cos(t * 0.0011 + mt.phase) * 9;
      const alpha = 0.35 + Math.sin(t * 0.002 + mt.phase) * 0.25;
      ctx.fillStyle = `rgba(255, 248, 212, ${alpha})`;
      ctx.beginPath();
      ctx.arc(mx, my, mt.r, 0, Math.PI * 2);
      ctx.fill();
    }

    // Overlay the offscreen erasable condensation/mist layer
    ctx.drawImage(this.mistCanvas, 0, 0);

    // Subtle glass reflection diagonal
    ctx.fillStyle = 'rgba(255, 255, 255, 0.09)';
    ctx.beginPath();
    ctx.moveTo(WIN.x + 40, WIN.y);
    ctx.lineTo(WIN.x + 150, WIN.y);
    ctx.lineTo(WIN.x + 40, WIN.y + WIN.h);
    ctx.lineTo(WIN.x - 40, WIN.y + WIN.h);
    ctx.closePath();
    ctx.fill();

    ctx.restore();
  }

  _drawWindowFrameAndSill(ctx) {
    // Cozy warm plaster cottage wall surrounding window
    ctx.fillStyle = '#e7dfd0';
    ctx.fillRect(0, 0, W, WIN.y);
    ctx.fillRect(0, 0, WIN.x, H);
    ctx.fillRect(WIN.x + WIN.w, 0, W - (WIN.x + WIN.w), H);
    ctx.fillRect(0, WIN.y + WIN.h, W, H - (WIN.y + WIN.h));

    // Cedar wooden outer window frame
    ctx.strokeStyle = '#9a714b';
    ctx.lineWidth = 18;
    ctx.strokeRect(WIN.x - 4, WIN.y - 4, WIN.w + 8, WIN.h + 8);

    // Wooden window muntins (panes)
    ctx.fillStyle = '#a87d55';
    ctx.fillRect(WIN.x + WIN.w / 2 - 6, WIN.y, 12, WIN.h);
    ctx.fillRect(WIN.x, WIN.y + WIN.h * 0.52 - 5, WIN.w, 10);

    // Wide warm oak windowsill
    const sillGrad = ctx.createLinearGradient(0, 392, 0, 495);
    sillGrad.addColorStop(0, '#c99f72');
    sillGrad.addColorStop(0.55, '#b6895c');
    sillGrad.addColorStop(1, '#8f6742');
    ctx.fillStyle = sillGrad;
    ctx.fillRect(42, 392, W - 84, 102);

    // Sill edge highlight & shadow beneath
    ctx.fillStyle = 'rgba(255, 246, 226, 0.35)';
    ctx.fillRect(42, 392, W - 84, 5);
    ctx.fillStyle = 'rgba(65, 45, 25, 0.16)';
    ctx.fillRect(52, 494, W - 104, 12);
  }

  _drawSillItems(ctx, t) {
    for (const it of this.sillItems) {
      if (it.fixed && Math.abs(it.tilt) > 0.004) {
        it.tilt *= 0.78;
      } else if (it.fixed) {
        it.tilt = 0;
      }

      ctx.save();
      ctx.translate(it.x, it.y);
      ctx.rotate(it.tilt);

      // Soft pulsing ring underneath tilted items to gently invite a tap
      if (!it.fixed) {
        const pulse = 0.25 + Math.sin(t * 0.0045) * 0.14;
        ctx.strokeStyle = `rgba(255, 249, 224, ${pulse + 0.3})`;
        ctx.lineWidth = 2;
        ctx.setLineDash([4, 4]);
        ctx.beginPath();
        ctx.ellipse(0, 20, 36, 10, 0, 0, Math.PI * 2);
        ctx.stroke();
        ctx.setLineDash([]);
      }

      ctx.shadowColor = 'rgba(42, 28, 16, 0.25)';
      ctx.shadowBlur = 10;
      ctx.shadowOffsetY = 5;

      if (it.kind === 'tea') {
        // Cozy ceramic teacup + soft steam
        ctx.fillStyle = '#f5eee2';
        ctx.beginPath();
        ctx.roundRect(-24, -18, 48, 38, [4, 4, 16, 16]);
        ctx.fill();
        ctx.strokeStyle = '#f5eee2';
        ctx.lineWidth = 5;
        ctx.beginPath();
        ctx.arc(24, 0, 9, -Math.PI / 2, Math.PI / 2);
        ctx.stroke();
        ctx.shadowColor = 'transparent';
        ctx.fillStyle = '#6d9474';
        ctx.fillRect(-20, -14, 40, 6);
        // Gentle rising tea steam
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.6)';
        ctx.lineWidth = 2;
        const sw = Math.sin(t * 0.003) * 4;
        ctx.beginPath();
        ctx.moveTo(-6, -24); ctx.quadraticCurveTo(-10 + sw, -38, -4, -50);
        ctx.moveTo(8, -26); ctx.quadraticCurveTo(12 - sw, -40, 6, -52);
        ctx.stroke();
      } else if (it.kind === 'candle') {
        // Brass holder + warm beeswax candle + soft flame
        ctx.fillStyle = '#c89e4f';
        ctx.beginPath();
        ctx.ellipse(0, 18, 22, 6, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#f4dfb0';
        ctx.beginPath();
        ctx.roundRect(-12, -26, 24, 44, 5);
        ctx.fill();
        ctx.shadowColor = 'transparent';
        // Soft flickering warm flame
        const fl = Math.sin(t * 0.012) * 1.5;
        ctx.fillStyle = '#f7be54';
        ctx.beginPath();
        ctx.ellipse(fl * 0.4, -36, 5.5, 10, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#fff9df';
        ctx.beginPath();
        ctx.ellipse(fl * 0.3, -34, 2.6, 5, 0, 0, Math.PI * 2);
        ctx.fill();
      } else if (it.kind === 'frame') {
        // Small wooden botanical print frame
        ctx.fillStyle = '#8b6240';
        ctx.beginPath();
        ctx.roundRect(-28, -42, 56, 64, 5);
        ctx.fill();
        ctx.shadowColor = 'transparent';
        ctx.fillStyle = '#f7f3ea';
        ctx.fillRect(-21, -35, 42, 50);
        // Simple leaf print inside frame
        ctx.fillStyle = '#6c9274';
        ctx.beginPath();
        ctx.ellipse(0, -10, 9, 17, 0.2, 0, Math.PI * 2);
        ctx.fill();
      } else if (it.kind === 'vase') {
        // Ceramic bud vase + lavender sprigs
        ctx.shadowColor = 'transparent';
        ctx.strokeStyle = '#608265';
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.moveTo(0, -14); ctx.lineTo(-10, -48);
        ctx.moveTo(0, -14); ctx.lineTo(9, -52);
        ctx.moveTo(0, -14); ctx.lineTo(0, -56);
        ctx.stroke();
        ctx.fillStyle = '#9279ad';
        for (const [lx, ly] of [[-10, -48], [-8, -42], [9, -52], [7, -45], [0, -56], [0, -49]]) {
          ctx.beginPath();
          ctx.arc(lx, ly, 3.8, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.shadowColor = 'rgba(42, 28, 16, 0.25)';
        ctx.fillStyle = '#dce4de';
        ctx.beginPath();
        ctx.ellipse(0, 6, 18, 22, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillRect(-7, -22, 14, 14);
      }

      ctx.restore();
    }
  }

  _loop = (t = 0) => {
    if (this.destroyed) return;
    const ctx = this.ctx;
    ctx.clearRect(0, 0, W, H);

    this._drawNatureVista(ctx, t);
    this._drawWindowFrameAndSill(ctx);
    this._drawSillItems(ctx, t);

    for (const s of this.sparkles) {
      s.x += s.vx;
      s.y += s.vy;
      s.life -= 0.025;
      if (s.life > 0) {
        ctx.save();
        ctx.globalAlpha = s.life;
        ctx.fillStyle = s.color;
        ctx.beginPath();
        ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
    }
    this.sparkles = this.sparkles.filter((s) => s.life > 0);

    this.rafId = requestAnimationFrame(this._loop);
  };

  destroy() {
    this.destroyed = true;
    if (this.rafId) cancelAnimationFrame(this.rafId);
  }
}
