/**
 * Room 4: The Zen Moss & Stone Courtyard
 * Grounded in Kaplan (1995, Journal of Environmental Psychology — Attention Restoration Theory):
 * Soft Fascination through nature-inspired rhythmic actions restores depleted directed attention.
 *
 * Interactions:
 * 1. Sweep 10 fallen autumn maple leaves off the sand into the serene border.
 * 2. Rake smooth, embossed 4-prong zen sand ripples across the courtyard (endlessly meditative!).
 */

import { audio } from './audio.js';

const W = 880;
const H = 540;

const STONES = [
  { x: 245, y: 225, rx: 48, ry: 34, rot: -0.2 },
  { x: 630, y: 345, rx: 56, ry: 38, rot: 0.25 },
  { x: 615, y: 175, rx: 34, ry: 26, rot: 0.1 },
];

export class GardenRoom {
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
          <button class="btn-soft active-water" id="garden-broom-btn">🧹 Sweep Leaves</button>
          <button class="btn-soft" id="garden-rake-btn">🪵 Zen Rake</button>
          <button class="btn-soft" id="garden-smooth-btn">〰 Smooth Sand</button>
        </div>
        <div class="stage-floating-tip" id="garden-tip">
          Gently sweep the fallen maple leaves off the sand, then switch to Zen Rake to draw ripples
        </div>
      </div>
    `;
    this.canvas = this.mountEl.querySelector('canvas');
    this.ctx = this.canvas.getContext('2d');
    this.broomBtn = this.mountEl.querySelector('#garden-broom-btn');
    this.rakeBtn = this.mountEl.querySelector('#garden-rake-btn');
    this.smoothBtn = this.mountEl.querySelector('#garden-smooth-btn');
    this.tipEl = this.mountEl.querySelector('#garden-tip');

    // Offscreen sand canvas for persistent embossed zen rake grooves
    this.sandCanvas = document.createElement('canvas');
    this.sandCanvas.width = W;
    this.sandCanvas.height = H;
    this.sandCtx = this.sandCanvas.getContext('2d');

    this.broomBtn.addEventListener('click', () => this._setTool('broom'));
    this.rakeBtn.addEventListener('click', () => this._setTool('rake'));
    this.smoothBtn.addEventListener('click', () => {
      this._initSandSurface();
      this.rakeDistance = Math.min(this.rakeDistance, 600);
      audio.playTexture('sand');
    });

    this.reset();
    this._bindEvents();
    this._loop();
  }

  _setTool(tool) {
    this.tool = tool;
    this.broomBtn.classList.toggle('active-water', tool === 'broom');
    this.rakeBtn.classList.toggle('active-water', tool === 'rake');
    this._updateTip();
  }

  reset() {
    this.tool = 'broom';
    this.completed = false;
    this.dragging = false;
    this.lastPt = null;
    this.rakeDistance = 0;
    this.leaves = [
      { x: 180, y: 150, rot: 0.4, color: '#c45b42', swept: false, alpha: 1 },
      { x: 350, y: 185, rot: -0.6, color: '#d48544', swept: false, alpha: 1 },
      { x: 470, y: 135, rot: 1.1, color: '#b94b3b', swept: false, alpha: 1 },
      { x: 520, y: 265, rot: -0.3, color: '#d9984a', swept: false, alpha: 1 },
      { x: 380, y: 315, rot: 0.8, color: '#c45b42', swept: false, alpha: 1 },
      { x: 215, y: 360, rot: -1.1, color: '#d48544', swept: false, alpha: 1 },
      { x: 485, y: 405, rot: 0.2, color: '#b94b3b', swept: false, alpha: 1 },
      { x: 715, y: 245, rot: -0.7, color: '#d9984a', swept: false, alpha: 1 },
      { x: 325, y: 420, rot: 1.4, color: '#c45b42', swept: false, alpha: 1 },
      { x: 735, y: 410, rot: -0.4, color: '#b94b3b', swept: false, alpha: 1 },
    ];
    this._initSandSurface();
    this._setTool('broom');
    this._emitProgress();
  }

  _initSandSurface() {
    const s = this.sandCtx;
    s.fillStyle = '#e7dfd0';
    s.fillRect(0, 0, W, H);
    // Subtle mineral sand speckles
    for (let i = 0; i < 2200; i++) {
      const x = Math.random() * W;
      const y = Math.random() * H;
      s.fillStyle = i % 2 === 0 ? 'rgba(130, 118, 100, 0.14)' : 'rgba(255, 252, 245, 0.35)';
      s.fillRect(x, y, 2, 2);
    }
  }

  _canvasPoint(e) {
    const rect = this.canvas.getBoundingClientRect();
    return {
      x: ((e.clientX - rect.left) / rect.width) * W,
      y: ((e.clientY - rect.top) / rect.height) * H,
    };
  }

  _nearStone(pt) {
    return STONES.some((st) => Math.hypot(pt.x - st.x, pt.y - st.y) < st.rx + 8);
  }

  _bindEvents() {
    const onDown = (e) => {
      e.preventDefault();
      this.canvas.setPointerCapture(e.pointerId);
      this.dragging = true;
      const pt = this._canvasPoint(e);
      this.lastPt = pt;
      if (this.tool === 'broom') this._sweepAt(pt);
    };

    const onMove = (e) => {
      if (!this.dragging) return;
      const pt = this._canvasPoint(e);
      if (this.tool === 'broom') {
        this._sweepAt(pt);
      } else {
        this._rakeTo(pt);
      }
      this.lastPt = pt;
    };

    const onUp = () => {
      this.dragging = false;
      this.lastPt = null;
    };

    this.canvas.addEventListener('pointerdown', onDown);
    this.canvas.addEventListener('pointermove', onMove);
    this.canvas.addEventListener('pointerup', onUp);
    this.canvas.addEventListener('pointercancel', onUp);
  }

  _sweepAt(pt) {
    let anyHit = false;
    for (const lf of this.leaves) {
      if (lf.swept) continue;
      if (Math.hypot(pt.x - lf.x, pt.y - lf.y) < 48) {
        lf.swept = true;
        anyHit = true;
        audio.playSnap(this.leaves.filter((l) => l.swept).length);
      }
    }
    if (anyHit) {
      const remaining = this.leaves.filter((l) => !l.swept).length;
      if (remaining === 0) {
        // Automatically transition to zen rake for effortless flow!
        this._setTool('rake');
      }
      this._emitProgress();
    }
  }

  _rakeTo(pt) {
    if (!this.lastPt || this._nearStone(pt)) return;
    const dx = pt.x - this.lastPt.x;
    const dy = pt.y - this.lastPt.y;
    const dist = Math.hypot(dx, dy);
    if (dist < 3) return;

    // Perpendicular vector for 4-prong wooden zen rake
    const nx = -dy / dist;
    const ny = dx / dist;
    const offsets = [-18, -6, 6, 18];
    const s = this.sandCtx;

    s.lineCap = 'round';
    for (const off of offsets) {
      const x1 = this.lastPt.x + nx * off;
      const y1 = this.lastPt.y + ny * off;
      const x2 = pt.x + nx * off;
      const y2 = pt.y + ny * off;

      // Shadow groove
      s.strokeStyle = 'rgba(138, 124, 102, 0.45)';
      s.lineWidth = 4.2;
      s.beginPath();
      s.moveTo(x1, y1 + 1.5);
      s.lineTo(x2, y2 + 1.5);
      s.stroke();

      // Sunlit ridge highlight
      s.strokeStyle = 'rgba(255, 252, 244, 0.65)';
      s.lineWidth = 2.4;
      s.beginPath();
      s.moveTo(x1, y1 - 1.5);
      s.lineTo(x2, y2 - 1.5);
      s.stroke();
    }

    this.rakeDistance += dist;
    audio.playTexture('sand');
    this._emitProgress();
  }

  _updateTip() {
    const left = this.leaves.filter((l) => !l.swept).length;
    if (this.completed) {
      this.tipEl.textContent = '✨ Courtyard serene — keep raking gentle patterns as long as you like.';
    } else if (left > 0 && this.tool === 'broom') {
      this.tipEl.textContent = `Sweep away the remaining ${left} fallen autumn ${left === 1 ? 'leaf' : 'leaves'}.`;
    } else if (left > 0 && this.tool === 'rake') {
      this.tipEl.textContent = `Raking sand · ${left} autumn ${left === 1 ? 'leaf' : 'leaves'} still resting in the garden.`;
    } else {
      this.tipEl.textContent = 'Leaves cleared! Draw slow, flowing ripples across the sand with the Zen Rake.';
    }
  }

  _emitProgress() {
    const sweptCount = this.leaves.filter((l) => l.swept).length;
    const leafFrac = sweptCount / this.leaves.length;
    const rakeFrac = Math.min(1, this.rakeDistance / 900);
    const pct = Math.round((leafFrac * 0.55 + rakeFrac * 0.45) * 100);
    this._updateTip();

    if (this.onProgress) this.onProgress(pct);
    if (pct >= 100 && !this.completed) {
      this.completed = true;
      audio.playRoomComplete();
      this._updateTip();
      if (this.onComplete) this.onComplete();
    }
  }

  _drawLeaf(ctx, lf) {
    ctx.save();
    ctx.translate(lf.x, lf.y);
    ctx.rotate(lf.rot);
    ctx.globalAlpha = lf.alpha;
    ctx.fillStyle = lf.color;
    ctx.beginPath();
    ctx.moveTo(0, -14);
    ctx.quadraticCurveTo(10, -4, 14, 0);
    ctx.quadraticCurveTo(5, 4, 8, 12);
    ctx.quadraticCurveTo(0, 7, -8, 12);
    ctx.quadraticCurveTo(-5, 4, -14, 0);
    ctx.quadraticCurveTo(-10, -4, 0, -14);
    ctx.fill();
    ctx.restore();
  }

  _loop = () => {
    if (this.destroyed) return;
    const ctx = this.ctx;

    // Cedar wooden courtyard frame
    ctx.fillStyle = '#8e6f52';
    ctx.fillRect(0, 0, W, H);

    // Draw persistent raked sand inside border
    ctx.save();
    ctx.beginPath();
    ctx.rect(24, 24, W - 48, H - 48);
    ctx.clip();
    ctx.drawImage(this.sandCanvas, 0, 0);

    // Draw mossy zen river stones
    for (const st of STONES) {
      ctx.save();
      ctx.translate(st.x, st.y);
      ctx.rotate(st.rot);

      // Soft moss halo around stone base
      ctx.fillStyle = 'rgba(116, 148, 102, 0.55)';
      ctx.beginPath();
      ctx.ellipse(2, 4, st.rx + 10, st.ry + 8, 0, 0, Math.PI * 2);
      ctx.fill();

      // Smooth river stone body
      const sg = ctx.createRadialGradient(-10, -10, 6, 0, 0, st.rx);
      sg.addColorStop(0, '#8d928f');
      sg.addColorStop(1, '#585d5b');
      ctx.fillStyle = sg;
      ctx.beginPath();
      ctx.ellipse(0, 0, st.rx, st.ry, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // Draw autumn leaves (fade smoothly when swept)
    for (const lf of this.leaves) {
      if (lf.swept && lf.alpha > 0) {
        lf.alpha = Math.max(0, lf.alpha - 0.08);
        lf.y -= 1.8;
        lf.rot += 0.08;
      }
      if (lf.alpha > 0) this._drawLeaf(ctx, lf);
    }

    ctx.restore();
    this.rafId = requestAnimationFrame(this._loop);
  };

  destroy() {
    this.destroyed = true;
    if (this.rafId) cancelAnimationFrame(this.rafId);
  }
}
