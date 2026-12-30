/**
 * Room 2: The Mindful Dish Sink
 * Grounded in Hanley, Warner, Dehili, Canto, & Garland (2015, Mindfulness):
 * "Washing Dishes to Wash the Dishes" — mindful sensory dishwashing reduced
 * nervousness by 27% and increased positive inspiration by 25%.
 *
 * Three unhurried sensory phases per dish:
 * 1. Scrub away smudges into soft pearlescent soap suds.
 * 2. Turn on warm water faucet to rinse the suds cleanly away.
 * 3. Place the gleaming porcelain dish neatly onto the cedar drying rack.
 */

import { audio } from './audio.js';

const W = 880;
const H = 540;

const DISH_DEFS = [
  { id: 'mug', name: 'Speckled Tea Mug', base: '#f3eadc', rim: '#c48f65', stainColor: '#8d5b34', r: 88, shape: 'mug' },
  { id: 'bowl', name: 'Ramen Ceramic Bowl', base: '#dfe8e2', rim: '#5f7f6d', stainColor: '#b56e3b', r: 108, shape: 'bowl' },
  { id: 'plate', name: 'Warm Dinner Plate', base: '#f7f2ea', rim: '#d2a263', stainColor: '#b55644', r: 120, shape: 'plate' },
  { id: 'dessert', name: 'Sage Dessert Plate', base: '#d9e3d8', rim: '#7b9981', stainColor: '#8a4f6d', r: 98, shape: 'plate' },
];

export class SinkRoom {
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
        <div class="sink-controls">
          <button class="btn-soft" id="sink-water-btn">💧 Turn On Warm Water</button>
          <button class="btn-soft btn-sage hidden" id="sink-stack-btn">✨ Place on Cedar Rack</button>
        </div>
        <div class="stage-floating-tip" id="sink-tip">
          Gently scrub across the dish to lather warm soap suds
        </div>
      </div>
    `;
    this.canvas = this.mountEl.querySelector('canvas');
    this.ctx = this.canvas.getContext('2d');
    this.waterBtn = this.mountEl.querySelector('#sink-water-btn');
    this.stackBtn = this.mountEl.querySelector('#sink-stack-btn');
    this.tipEl = this.mountEl.querySelector('#sink-tip');

    this.waterBtn.addEventListener('click', () => {
      this.waterOn = !this.waterOn;
      this.waterBtn.textContent = this.waterOn ? '💧 Turn Off Water' : '💧 Turn On Warm Water';
      this.waterBtn.classList.toggle('active-water', this.waterOn);
      if (this.waterOn) audio.playTexture('water');
    });

    this.stackBtn.addEventListener('click', () => this._stackCurrentDish());

    this.reset();
    this._bindEvents();
    this._loop();
  }

  reset() {
    this.dishIdx = 0;
    this.stackedCount = 0;
    this.waterOn = false;
    this.completed = false;
    this.scrubbing = false;
    this.bubbles = [];
    this.sparkles = [];
    this.waterDrops = [];
    this.waterBtn.textContent = '💧 Turn On Warm Water';
    this.waterBtn.classList.remove('active-water');
    this.stackBtn.classList.add('hidden');
    this._loadDish(0);
    this._emitProgress();
  }

  _loadDish(idx) {
    this.dishIdx = idx;
    this.phase = 'scrub'; // scrub -> rinse -> ready
    this.bubbles = [];
    this.spots = [];
    const dish = DISH_DEFS[idx];
    if (!dish) return;
    // Generate 10 organic smudge spots within dish radius
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * Math.PI * 2 + (i % 3) * 0.25;
      const dist = (0.18 + (i % 3) * 0.22) * dish.r;
      this.spots.push({
        x: 340 + Math.cos(a) * dist,
        y: 300 + Math.sin(a) * dist,
        r: 16 + (i % 4) * 5,
        scrubbed: 0, // 0..1
      });
    }
    this.stackBtn.classList.add('hidden');
    this._updateTip();
  }

  _canvasPoint(e) {
    const rect = this.canvas.getBoundingClientRect();
    return {
      x: ((e.clientX - rect.left) / rect.width) * W,
      y: ((e.clientY - rect.top) / rect.height) * H,
    };
  }

  _bindEvents() {
    const onDown = (e) => {
      e.preventDefault();
      this.canvas.setPointerCapture(e.pointerId);
      const pt = this._canvasPoint(e);

      // Clicking the brass faucet toggles warm water directly
      if (pt.x >= 295 && pt.x <= 385 && pt.y >= 30 && pt.y <= 125) {
        this.waterBtn.click();
        return;
      }

      // Clicking the dish when ready stacks it
      if (this.phase === 'ready' && Math.hypot(pt.x - 340, pt.y - 300) <= 135) {
        this._stackCurrentDish();
        return;
      }

      this.scrubbing = true;
      this._scrubAt(pt);
    };

    const onMove = (e) => {
      if (!this.scrubbing) return;
      this._scrubAt(this._canvasPoint(e));
    };

    const onUp = () => { this.scrubbing = false; };

    this.canvas.addEventListener('pointerdown', onDown);
    this.canvas.addEventListener('pointermove', onMove);
    this.canvas.addEventListener('pointerup', onUp);
    this.canvas.addEventListener('pointercancel', onUp);
  }

  _scrubAt(pt) {
    const dish = DISH_DEFS[this.dishIdx];
    if (!dish) return;
    if (Math.hypot(pt.x - 340, pt.y - 300) > dish.r + 18) return;

    if (this.phase === 'scrub') {
      let progressMade = false;
      for (const sp of this.spots) {
        if (sp.scrubbed >= 1) continue;
        if (Math.hypot(pt.x - sp.x, pt.y - sp.y) < sp.r + 32) {
          sp.scrubbed = Math.min(1, sp.scrubbed + 0.16);
          progressMade = true;
        }
      }

      if (this.bubbles.length < 42) {
        this.bubbles.push({
          x: pt.x + (Math.random() - 0.5) * 26,
          y: pt.y + (Math.random() - 0.5) * 26,
          r: 7 + Math.random() * 14,
          alpha: 0.85,
        });
      }
      audio.playTexture('scrub');

      if (progressMade) {
        const allClean = this.spots.every((s) => s.scrubbed >= 1);
        if (allClean) {
          this.phase = 'rinse';
          audio.playGlass(this.dishIdx);
          this._updateTip();
        }
        this._emitProgress();
      }
    } else if (this.phase === 'rinse' && this.waterOn) {
      // Extra gentle hand rinse accelerates bubble clearing
      for (const b of this.bubbles) {
        if (Math.hypot(pt.x - b.x, pt.y - b.y) < 55) b.alpha -= 0.16;
      }
    }
  }

  _stackCurrentDish() {
    if (this.phase !== 'ready') return;
    this.stackedCount++;
    audio.playSnap(this.stackedCount);
    this._spawnSparkles(700, 260, 14);
    this.waterOn = false;
    this.waterBtn.textContent = '💧 Turn On Warm Water';
    this.waterBtn.classList.remove('active-water');
    this.stackBtn.classList.add('hidden');

    if (this.stackedCount < DISH_DEFS.length) {
      this._loadDish(this.stackedCount);
    } else {
      this.phase = 'done';
      this.completed = true;
      audio.playRoomComplete();
      this._updateTip();
      if (this.onComplete) this.onComplete();
    }
    this._emitProgress();
  }

  _spawnSparkles(x, y, count = 12) {
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      this.sparkles.push({
        x, y,
        vx: Math.cos(a) * (1 + Math.random() * 2),
        vy: Math.sin(a) * (1 + Math.random() * 2),
        life: 1,
      });
    }
  }

  _updateTip() {
    const dish = DISH_DEFS[this.dishIdx];
    if (this.phase === 'done') {
      this.tipEl.textContent = '✨ Every ceramic piece gleams on the cedar rack. Breathe in the calm.';
    } else if (this.phase === 'scrub') {
      this.tipEl.textContent = `Dish ${this.dishIdx + 1}/${DISH_DEFS.length} (${dish.name}): Scrub softly over all spots to build warm suds.`;
    } else if (this.phase === 'rinse') {
      this.tipEl.textContent = `Spotless! Tap the brass faucet or "Turn On Warm Water" to rinse away the suds.`;
    } else if (this.phase === 'ready') {
      this.tipEl.textContent = `Sparkling clean! Click the dish or "Place on Cedar Rack" to nest it gently.`;
    }
  }

  _emitProgress() {
    const total = DISH_DEFS.length;
    let curFrac = 0;
    if (this.stackedCount < total) {
      const scrubFrac = this.spots.reduce((a, s) => a + s.scrubbed, 0) / this.spots.length;
      if (this.phase === 'scrub') curFrac = scrubFrac * 0.6;
      else if (this.phase === 'rinse') curFrac = 0.65 + (1 - Math.min(1, this.bubbles.length / 30)) * 0.25;
      else if (this.phase === 'ready') curFrac = 0.92;
    }
    const pct = Math.min(100, Math.round(((this.stackedCount + curFrac) / total) * 100));
    if (this.onProgress) this.onProgress(pct);
  }

  _drawScene(ctx, t) {
    // Cozy warm stone countertop
    ctx.fillStyle = '#e4ddd1';
    ctx.fillRect(0, 0, W, H);

    // Subtle tile backsplash at top
    ctx.fillStyle = '#efeae1';
    ctx.fillRect(0, 0, W, 92);
    ctx.strokeStyle = 'rgba(130, 120, 108, 0.14)';
    ctx.lineWidth = 1;
    for (let x = 0; x < W; x += 64) {
      ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, 92); ctx.stroke();
    }
    ctx.beginPath(); ctx.moveTo(0, 46); ctx.lineTo(W, 46); ctx.stroke();

    // Porcelain Farmhouse Sink Basin (left-center)
    ctx.fillStyle = '#f8f5ef';
    this._roundRect(ctx, 88, 118, 496, 368, 36);
    ctx.fill();
    ctx.strokeStyle = '#d3c9b9';
    ctx.lineWidth = 6;
    ctx.stroke();

    // Soft warm water pool inside sink
    ctx.fillStyle = '#dceae8';
    this._roundRect(ctx, 110, 140, 452, 324, 26);
    ctx.fill();

    // Gentle ripples in basin
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.45)';
    ctx.lineWidth = 2;
    const rip = (t * 0.03) % 45;
    ctx.beginPath();
    ctx.ellipse(340, 300, 130 + rip, 115 + rip * 0.8, 0, 0, Math.PI * 2);
    ctx.stroke();

    // Cedar Drying Rack (right)
    ctx.fillStyle = '#c59c72';
    this._roundRect(ctx, 622, 138, 210, 330, 16);
    ctx.fill();
    ctx.fillStyle = '#d6b28b';
    this._roundRect(ctx, 636, 152, 182, 302, 10);
    ctx.fill();
    // Wooden rack slats
    ctx.strokeStyle = '#9c734b';
    ctx.lineWidth = 4;
    for (let y = 195; y <= 415; y += 55) {
      ctx.beginPath(); ctx.moveTo(646, y); ctx.lineTo(808, y); ctx.stroke();
    }

    // Stacked clean dishes on cedar rack
    for (let i = 0; i < this.stackedCount; i++) {
      const d = DISH_DEFS[i];
      const ry = 186 + i * 62;
      ctx.fillStyle = d.base;
      ctx.strokeStyle = d.rim;
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.ellipse(727, ry, 58, 16, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }

    // Brushed brass faucet at top center of sink
    ctx.fillStyle = '#b99352';
    ctx.beginPath();
    ctx.arc(340, 74, 24, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#cfa963';
    this._roundRect(ctx, 328, 72, 24, 58, 10);
    ctx.fill();

    // Current dish in sink
    const dish = DISH_DEFS[this.dishIdx];
    if (dish && this.phase !== 'done') {
      ctx.save();
      ctx.shadowColor = 'rgba(40, 56, 54, 0.22)';
      ctx.shadowBlur = 18;
      ctx.shadowOffsetY = 8;

      ctx.fillStyle = dish.base;
      ctx.beginPath();
      ctx.arc(340, 300, dish.r, 0, Math.PI * 2);
      ctx.fill();

      if (dish.shape === 'mug') {
        ctx.strokeStyle = dish.base;
        ctx.lineWidth = 14;
        ctx.beginPath();
        ctx.arc(340 + dish.r - 4, 300, 26, -Math.PI / 2, Math.PI / 2);
        ctx.stroke();
      }
      ctx.shadowColor = 'transparent';

      ctx.strokeStyle = dish.rim;
      ctx.lineWidth = 6;
      ctx.beginPath();
      ctx.arc(340, 300, dish.r - 5, 0, Math.PI * 2);
      ctx.stroke();

      // Inner well shading
      ctx.strokeStyle = 'rgba(0,0,0,0.06)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(340, 300, dish.r * 0.66, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();

      // Unscrubbed smudges
      for (const sp of this.spots) {
        if (sp.scrubbed >= 1) continue;
        ctx.save();
        ctx.globalAlpha = (1 - sp.scrubbed) * 0.72;
        ctx.fillStyle = dish.stainColor;
        ctx.beginPath();
        ctx.arc(sp.x, sp.y, sp.r, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      // Soap bubbles
      for (const b of this.bubbles) {
        if (this.waterOn && this.phase === 'rinse') {
          b.alpha -= 0.018;
          b.y += 1.4;
        }
        if (b.alpha > 0) {
          ctx.save();
          ctx.globalAlpha = b.alpha;
          ctx.fillStyle = 'rgba(255, 255, 255, 0.72)';
          ctx.strokeStyle = 'rgba(180, 224, 232, 0.9)';
          ctx.lineWidth = 1.5;
          ctx.beginPath();
          ctx.arc(b.x, b.y, b.r, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
          ctx.fillStyle = '#ffffff';
          ctx.beginPath();
          ctx.arc(b.x - b.r * 0.3, b.y - b.r * 0.3, b.r * 0.25, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        }
      }
      this.bubbles = this.bubbles.filter((b) => b.alpha > 0.05);

      if (this.phase === 'rinse' && this.waterOn) {
        audio.playTexture('water');
        if (this.bubbles.length === 0) {
          this.phase = 'ready';
          audio.playGlass(this.dishIdx + 3);
          this._spawnSparkles(340, 300, 18);
          this.stackBtn.classList.remove('hidden');
          this._updateTip();
          this._emitProgress();
        }
      }

      // Clean porcelain gleam when ready
      if (this.phase === 'ready') {
        const pulse = 0.55 + Math.sin(t * 0.006) * 0.35;
        ctx.save();
        ctx.globalAlpha = pulse;
        ctx.fillStyle = '#ffffff';
        this._drawStar(ctx, 305, 255, 14);
        this._drawStar(ctx, 385, 330, 10);
        ctx.restore();
      }
    }

    // Animated warm water stream when faucet is open
    if (this.waterOn) {
      const grad = ctx.createLinearGradient(340, 128, 340, 320);
      grad.addColorStop(0, 'rgba(182, 226, 236, 0.85)');
      grad.addColorStop(1, 'rgba(220, 244, 248, 0.25)');
      ctx.fillStyle = grad;
      const wobble = Math.sin(t * 0.02) * 2.5;
      ctx.beginPath();
      ctx.moveTo(332, 128);
      ctx.lineTo(348, 128);
      ctx.lineTo(356 + wobble, 310);
      ctx.lineTo(324 + wobble, 310);
      ctx.closePath();
      ctx.fill();
    }

    // Sparkles
    for (const s of this.sparkles) {
      s.x += s.vx;
      s.y += s.vy;
      s.life -= 0.024;
      if (s.life > 0) {
        ctx.save();
        ctx.globalAlpha = s.life;
        ctx.fillStyle = '#f2cc7e';
        this._drawStar(ctx, s.x, s.y, 7 * s.life);
        ctx.restore();
      }
    }
    this.sparkles = this.sparkles.filter((s) => s.life > 0);
  }

  _drawStar(ctx, x, y, r) {
    ctx.beginPath();
    ctx.moveTo(x, y - r);
    ctx.quadraticCurveTo(x, y, x + r, y);
    ctx.quadraticCurveTo(x, y, x, y + r);
    ctx.quadraticCurveTo(x, y, x - r, y);
    ctx.quadraticCurveTo(x, y, x, y - r);
    ctx.fill();
  }

  _roundRect(ctx, x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.lineTo(x + w - r, y);
    ctx.quadraticCurveTo(x + w, y, x + w, y + r);
    ctx.lineTo(x + w, y + h - r);
    ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
    ctx.lineTo(x + r, y + h);
    ctx.quadraticCurveTo(x, y + h, x, y + h - r);
    ctx.lineTo(x, y + r);
    ctx.quadraticCurveTo(x, y, x + r, y);
    ctx.closePath();
  }

  _loop = (t = 0) => {
    if (this.destroyed) return;
    this._drawScene(this.ctx, t);
    this.rafId = requestAnimationFrame(this._loop);
  };

  destroy() {
    this.destroyed = true;
    if (this.rafId) cancelAnimationFrame(this.rafId);
  }
}
