/**
 * Room 1: The Sunlit Study Desk
 * Grounded in McMains & Kastner (2011, Journal of Neuroscience):
 * Reducing visual clutter frees neural bandwidth in the visual cortex.
 *
 * Interactions:
 * - Drag any scattered object toward its softly outlined home to snap & align it.
 * - Drag across coffee rings / dust spots to wipe them clean with a soft linen cloth.
 */

import { audio } from './audio.js';

const W = 880;
const H = 540;

function createDeskItems() {
  return [
    {
      id: 'succulent', label: 'Succulent Plant', kind: 'plant',
      x: 340, y: 120, rot: 0.35, w: 68, h: 68,
      tx: 112, ty: 108, placed: false,
    },
    {
      id: 'notebook', label: 'Sage Notebook', kind: 'notebook',
      x: 560, y: 310, rot: -0.42, w: 108, h: 138,
      tx: 136, ty: 298, placed: false,
    },
    {
      id: 'sketchbook', label: 'Cream Journal', kind: 'journal',
      x: 420, y: 385, rot: 0.55, w: 92, h: 118,
      tx: 146, ty: 310, placed: false,
    },
    {
      id: 'mug', label: 'Matcha Mug', kind: 'mug',
      x: 270, y: 240, rot: -0.22, w: 62, h: 62,
      tx: 748, ty: 132, placed: false,
    },
    {
      id: 'glasses', label: 'Reading Glasses', kind: 'glasses',
      x: 645, y: 395, rot: 0.68, w: 98, h: 42,
      tx: 440, ty: 282, placed: false,
    },
    {
      id: 'ruler', label: 'Brass Ruler', kind: 'ruler',
      x: 220, y: 420, rot: -0.35, w: 168, h: 24,
      tx: 440, ty: 174, placed: false,
    },
    {
      id: 'pen', label: 'Fountain Pen', kind: 'pen',
      x: 520, y: 145, rot: 0.9, w: 18, h: 98,
      tx: 642, ty: 138, placed: false,
    },
    {
      id: 'pencil', label: 'Cedar Pencil', kind: 'pencil',
      x: 365, y: 295, rot: -1.1, w: 16, h: 94,
      tx: 666, ty: 134, placed: false,
    },
    {
      id: 'watch', label: 'Brass Pocket Watch', kind: 'watch',
      x: 710, y: 275, rot: 0.4, w: 50, h: 50,
      tx: 748, ty: 378, placed: false,
    },
  ];
}

function createStains() {
  return [
    { id: 'coffee1', x: 430, y: 265, r: 34, kind: 'ring', clean: 0 },
    { id: 'dust1', x: 255, y: 175, r: 32, kind: 'dust', clean: 0 },
    { id: 'dust2', x: 585, y: 240, r: 30, kind: 'dust', clean: 0 },
    { id: 'drop1', x: 640, y: 435, r: 28, kind: 'ring', clean: 0 },
  ];
}

export class DeskRoom {
  constructor(mountEl, { onProgress, onComplete }) {
    this.mountEl = mountEl;
    this.onProgress = onProgress;
    this.onComplete = onComplete;
    this.completed = false;
    this.particles = [];
    this.wiping = false;
    this.wipeTrail = [];
    this.dragging = null;
    this.dragOffset = { x: 0, y: 0 };
    this.snapCount = 0;
    this.rafId = null;
    this.destroyed = false;

    this._init();
  }

  _init() {
    this.mountEl.innerHTML = `
      <div class="room-stage-inner">
        <canvas class="room-canvas" width="${W}" height="${H}"></canvas>
        <div class="stage-floating-tip" id="desk-tip">
          Drag items into their soft silhouettes · Rub over coffee rings &amp; dust to wipe clean
        </div>
      </div>
    `;
    this.canvas = this.mountEl.querySelector('canvas');
    this.ctx = this.canvas.getContext('2d');
    this.tipEl = this.mountEl.querySelector('#desk-tip');

    this.reset();
    this._bindEvents();
    this._loop();
  }

  reset() {
    this.items = createDeskItems();
    this.stains = createStains();
    this.completed = false;
    this.snapCount = 0;
    this.particles = [];
    this.wipeTrail = [];
    this.dragging = null;
    this.wiping = false;
    this._emitProgress();
  }

  _canvasPoint(e) {
    const rect = this.canvas.getBoundingClientRect();
    return {
      x: ((e.clientX - rect.left) / rect.width) * W,
      y: ((e.clientY - rect.top) / rect.height) * H,
    };
  }

  _hitItem(pt) {
    for (let i = this.items.length - 1; i >= 0; i--) {
      const it = this.items[i];
      if (it.placed) continue;
      const dx = pt.x - it.x;
      const dy = pt.y - it.y;
      const rad = Math.max(it.w, it.h) * 0.56;
      if (dx * dx + dy * dy <= rad * rad) return it;
    }
    return null;
  }

  _bindEvents() {
    const onDown = (e) => {
      e.preventDefault();
      this.canvas.setPointerCapture(e.pointerId);
      const pt = this._canvasPoint(e);
      const hit = this._hitItem(pt);
      if (hit) {
        this.dragging = hit;
        this.dragOffset = { x: hit.x - pt.x, y: hit.y - pt.y };
        // Bring to front
        this.items = this.items.filter((i) => i !== hit);
        this.items.push(hit);
        audio.playPickup();
      } else {
        this.wiping = true;
        this._wipeAt(pt);
      }
    };

    const onMove = (e) => {
      const pt = this._canvasPoint(e);
      if (this.dragging) {
        this.dragging.x = Math.max(40, Math.min(W - 40, pt.x + this.dragOffset.x));
        this.dragging.y = Math.max(40, Math.min(H - 40, pt.y + this.dragOffset.y));
        this.dragging.rot *= 0.84;
      } else if (this.wiping) {
        this._wipeAt(pt);
      } else {
        const hover = this._hitItem(pt);
        this.canvas.style.cursor = hover ? 'grab' : 'crosshair';
      }
    };

    const onUp = () => {
      if (this.dragging) {
        const it = this.dragging;
        const dist = Math.hypot(it.x - it.tx, it.y - it.ty);
        if (dist < 78) {
          it.x = it.tx;
          it.y = it.ty;
          it.rot = 0;
          it.placed = true;
          // Keep notebook under sketchbook nicely
          if (it.id === 'notebook') {
            this.items = [it, ...this.items.filter((x) => x !== it)];
          }
          audio.playSnap(this.snapCount++);
          this._spawnSparkles(it.tx, it.ty, 14, '#e6be72');
          this._emitProgress();
        }
        this.dragging = null;
      }
      this.wiping = false;
    };

    this.canvas.addEventListener('pointerdown', onDown);
    this.canvas.addEventListener('pointermove', onMove);
    this.canvas.addEventListener('pointerup', onUp);
    this.canvas.addEventListener('pointercancel', onUp);
  }

  _wipeAt(pt) {
    this.wipeTrail.push({ x: pt.x, y: pt.y, life: 1 });
    if (this.wipeTrail.length > 26) this.wipeTrail.shift();

    let touched = false;
    for (const s of this.stains) {
      if (s.clean >= 1) continue;
      const d = Math.hypot(pt.x - s.x, pt.y - s.y);
      if (d < s.r + 28) {
        s.clean = Math.min(1, s.clean + 0.14);
        touched = true;
        if (s.clean >= 1) {
          audio.playGlass(this.snapCount++);
          this._spawnSparkles(s.x, s.y, 12, '#9ec9b0');
          this._emitProgress();
        }
      }
    }
    if (touched) {
      audio.playTexture('scrub');
      this._emitProgress();
    }
  }

  _spawnSparkles(x, y, count = 10, color = '#e6be72') {
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const sp = 0.8 + Math.random() * 2.2;
      this.particles.push({
        x, y,
        vx: Math.cos(a) * sp,
        vy: Math.sin(a) * sp - 0.5,
        r: 2 + Math.random() * 3,
        life: 1,
        color,
      });
    }
  }

  _emitProgress() {
    const placedCount = this.items.filter((i) => i.placed).length;
    const stainAvg = this.stains.reduce((acc, s) => acc + s.clean, 0) / this.stains.length;
    const pct = Math.round(((placedCount / this.items.length) * 0.75 + stainAvg * 0.25) * 100);
    const stainsLeft = this.stains.filter((s) => s.clean < 1).length;
    const itemsLeft = this.items.length - placedCount;

    if (this.tipEl) {
      if (pct >= 100) {
        this.tipEl.textContent = '✨ Desk completely calm and clear — notice how restful the visual field feels.';
      } else if (itemsLeft > 0 && stainsLeft > 0) {
        this.tipEl.textContent = `${itemsLeft} item${itemsLeft > 1 ? 's' : ''} to place · ${stainsLeft} smudge${stainsLeft > 1 ? 's' : ''} to wipe clean`;
      } else if (stainsLeft > 0) {
        this.tipEl.textContent = `Almost there — gently rub over the remaining ${stainsLeft} desk smudge${stainsLeft > 1 ? 's' : ''}.`;
      } else {
        this.tipEl.textContent = `Desk spotless! Place the last ${itemsLeft} item${itemsLeft > 1 ? 's' : ''} into place.`;
      }
    }

    if (this.onProgress) this.onProgress(pct);
    if (pct >= 100 && !this.completed) {
      this.completed = true;
      audio.playRoomComplete();
      if (this.onComplete) this.onComplete();
    }
  }

  _drawDeskSurface(ctx, t) {
    // Warm birchwood gradient
    const bg = ctx.createLinearGradient(0, 0, W, H);
    bg.addColorStop(0, '#e8d7be');
    bg.addColorStop(0.5, '#dfc8a8');
    bg.addColorStop(1, '#d2b793');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, W, H);

    // Subtle wood grain lines
    ctx.strokeStyle = 'rgba(135, 98, 62, 0.08)';
    ctx.lineWidth = 1.5;
    for (let y = 18; y < H; y += 26) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.bezierCurveTo(W * 0.3, y + Math.sin(y) * 4, W * 0.7, y - Math.cos(y) * 4, W, y);
      ctx.stroke();
    }

    // Soft window sunbeam drifting gently
    const shift = Math.sin(t * 0.0005) * 14;
    ctx.save();
    ctx.fillStyle = 'rgba(255, 250, 234, 0.22)';
    ctx.beginPath();
    ctx.moveTo(40 + shift, 0);
    ctx.lineTo(320 + shift, 0);
    ctx.lineTo(520 + shift, H);
    ctx.lineTo(220 + shift, H);
    ctx.closePath();
    ctx.fill();
    ctx.restore();

    // Desk accessories / Home zones
    // 1. Center soft sage leather desk mat
    ctx.fillStyle = '#6f8776';
    this._roundRect(ctx, 290, 140, 300, 260, 18);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.22)';
    ctx.lineWidth = 2;
    this._roundRect(ctx, 298, 148, 284, 244, 14);
    ctx.stroke();

    // 2. Left wooden paper tray
    ctx.fillStyle = '#b9936a';
    this._roundRect(ctx, 64, 212, 152, 188, 14);
    ctx.fill();
    ctx.fillStyle = '#cbb08d';
    this._roundRect(ctx, 74, 222, 132, 168, 10);
    ctx.fill();

    // 3. Cork coaster (top right)
    ctx.fillStyle = '#b58458';
    ctx.beginPath();
    ctx.arc(748, 132, 42, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(84, 54, 29, 0.25)';
    ctx.lineWidth = 2;
    ctx.stroke();

    // 4. Ceramic pen cup holder (top right-mid)
    ctx.fillStyle = '#e7dfd3';
    ctx.beginPath();
    ctx.arc(654, 136, 36, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#8b7a69';
    ctx.beginPath();
    ctx.arc(654, 136, 26, 0, Math.PI * 2);
    ctx.fill();

    // 5. Wooden catch-all dish (bottom right)
    ctx.fillStyle = '#a87d54';
    ctx.beginPath();
    ctx.arc(748, 378, 40, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#c1966d';
    ctx.beginPath();
    ctx.arc(748, 378, 31, 0, Math.PI * 2);
    ctx.fill();

    // 6. Sunlit plant mat (top left)
    ctx.fillStyle = 'rgba(135, 163, 136, 0.35)';
    ctx.beginPath();
    ctx.arc(112, 108, 44, 0, Math.PI * 2);
    ctx.fill();
  }

  _drawTargets(ctx) {
    for (const it of this.items) {
      if (it.placed) continue;
      const active = this.dragging === it;
      ctx.save();
      ctx.translate(it.tx, it.ty);
      ctx.setLineDash([5, 5]);
      ctx.strokeStyle = active ? 'rgba(255, 248, 220, 0.9)' : 'rgba(90, 72, 54, 0.32)';
      ctx.lineWidth = active ? 2.6 : 1.6;
      if (it.kind === 'plant' || it.kind === 'mug' || it.kind === 'watch') {
        ctx.beginPath();
        ctx.arc(0, 0, it.w * 0.52, 0, Math.PI * 2);
        ctx.stroke();
      } else {
        this._roundRect(ctx, -it.w / 2, -it.h / 2, it.w, it.h, 8);
        ctx.stroke();
      }
      ctx.restore();
    }
  }

  _drawStains(ctx) {
    for (const s of this.stains) {
      if (s.clean >= 1) continue;
      const alpha = (1 - s.clean) * 0.65;
      ctx.save();
      ctx.globalAlpha = alpha;
      if (s.kind === 'ring') {
        ctx.strokeStyle = '#754c29';
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.arc(s.x, s.y, s.r * 0.8, 0, Math.PI * 2);
        ctx.stroke();
        ctx.fillStyle = 'rgba(117, 76, 41, 0.25)';
        ctx.beginPath();
        ctx.arc(s.x + 6, s.y - 4, s.r * 0.55, 0, Math.PI * 2);
        ctx.fill();
      } else {
        ctx.fillStyle = '#8b7b6b';
        for (let i = 0; i < 9; i++) {
          const ang = i * 0.72;
          const dist = (i % 3) * 9 + 4;
          ctx.beginPath();
          ctx.arc(s.x + Math.cos(ang) * dist, s.y + Math.sin(ang) * dist, 4.5, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      ctx.restore();
    }
  }

  _drawItem(ctx, it) {
    const lifted = this.dragging === it;
    ctx.save();
    ctx.translate(it.x, it.y);
    ctx.rotate(it.rot);
    if (lifted) ctx.scale(1.06, 1.06);

    ctx.shadowColor = lifted ? 'rgba(42, 31, 20, 0.34)' : 'rgba(42, 31, 20, 0.2)';
    ctx.shadowBlur = lifted ? 18 : 7;
    ctx.shadowOffsetY = lifted ? 10 : 4;

    if (it.kind === 'notebook' || it.kind === 'journal') {
      ctx.fillStyle = it.kind === 'notebook' ? '#567564' : '#f4ece0';
      this._roundRect(ctx, -it.w / 2, -it.h / 2, it.w, it.h, 8);
      ctx.fill();
      ctx.shadowColor = 'transparent';
      // Spine & elastic band
      ctx.fillStyle = it.kind === 'notebook' ? '#435d4f' : '#e0d3be';
      ctx.fillRect(-it.w / 2, -it.h / 2, 12, it.h);
      ctx.fillStyle = it.kind === 'notebook' ? '#d9a74a' : '#c06d53';
      ctx.fillRect(it.w / 2 - 18, -it.h / 2, 5, it.h);
      // Label
      ctx.fillStyle = it.kind === 'notebook' ? '#f4ece0' : '#7b6c5c';
      this._roundRect(ctx, -20, -24, 42, 22, 4);
      ctx.fill();
    } else if (it.kind === 'plant') {
      ctx.fillStyle = '#c47252';
      ctx.beginPath();
      ctx.arc(0, 0, 32, 0, Math.PI * 2);
      ctx.fill();
      ctx.shadowColor = 'transparent';
      ctx.fillStyle = '#5c4636';
      ctx.beginPath();
      ctx.arc(0, 0, 25, 0, Math.PI * 2);
      ctx.fill();
      // Succulent rosette leaves
      for (let i = 0; i < 8; i++) {
        ctx.save();
        ctx.rotate((i * Math.PI) / 4);
        ctx.fillStyle = i % 2 === 0 ? '#6ea17f' : '#89ba99';
        ctx.beginPath();
        ctx.ellipse(12, 0, 12, 6, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
      ctx.fillStyle = '#a8d1b5';
      ctx.beginPath();
      ctx.arc(0, 0, 7, 0, Math.PI * 2);
      ctx.fill();
    } else if (it.kind === 'mug') {
      ctx.fillStyle = '#f2eae0';
      ctx.beginPath();
      ctx.arc(0, 0, 29, 0, Math.PI * 2);
      ctx.fill();
      // Handle
      ctx.strokeStyle = '#f2eae0';
      ctx.lineWidth = 7;
      ctx.beginPath();
      ctx.arc(28, 0, 10, -Math.PI / 2, Math.PI / 2);
      ctx.stroke();
      ctx.shadowColor = 'transparent';
      ctx.fillStyle = '#7ba372'; // Matcha latte
      ctx.beginPath();
      ctx.arc(0, 0, 22, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.45)';
      ctx.beginPath();
      ctx.arc(-5, -5, 6, 0, Math.PI * 2);
      ctx.fill();
    } else if (it.kind === 'glasses') {
      ctx.strokeStyle = '#4a3222';
      ctx.lineWidth = 4.5;
      ctx.fillStyle = 'rgba(235, 246, 250, 0.45)';
      ctx.beginPath();
      ctx.arc(-24, 0, 17, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(24, 0, 17, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(-7, -2);
      ctx.quadraticCurveTo(0, -8, 7, -2);
      ctx.stroke();
    } else if (it.kind === 'ruler') {
      ctx.fillStyle = '#d4aa5a';
      this._roundRect(ctx, -it.w / 2, -it.h / 2, it.w, it.h, 4);
      ctx.fill();
      ctx.shadowColor = 'transparent';
      ctx.strokeStyle = '#6c4f1d';
      ctx.lineWidth = 1.2;
      for (let x = -it.w / 2 + 12; x < it.w / 2 - 8; x += 12) {
        ctx.beginPath();
        ctx.moveTo(x, -it.h / 2);
        ctx.lineTo(x, -it.h / 2 + (x % 24 === 0 ? 10 : 6));
        ctx.stroke();
      }
    } else if (it.kind === 'pen' || it.kind === 'pencil') {
      ctx.fillStyle = it.kind === 'pen' ? '#2c3d4f' : '#d69756';
      this._roundRect(ctx, -6, -42, 12, 76, 5);
      ctx.fill();
      ctx.shadowColor = 'transparent';
      ctx.fillStyle = it.kind === 'pen' ? '#d9a74a' : '#e8c49a';
      ctx.beginPath();
      ctx.moveTo(-6, 34);
      ctx.lineTo(6, 34);
      ctx.lineTo(0, 48);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#d9a74a';
      ctx.fillRect(-6, -12, 12, 4);
    } else if (it.kind === 'watch') {
      ctx.fillStyle = '#d4a652';
      ctx.beginPath();
      ctx.arc(0, 0, 23, 0, Math.PI * 2);
      ctx.fill();
      ctx.shadowColor = 'transparent';
      ctx.fillStyle = '#faf5eb';
      ctx.beginPath();
      ctx.arc(0, 0, 18, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#332a21';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(0, 0); ctx.lineTo(0, -10);
      ctx.moveTo(0, 0); ctx.lineTo(7, 4);
      ctx.stroke();
    }

    ctx.restore();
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
    const ctx = this.ctx;
    ctx.clearRect(0, 0, W, H);
    this._drawDeskSurface(ctx, t);
    this._drawTargets(ctx);
    this._drawStains(ctx);

    for (const it of this.items) {
      this._drawItem(ctx, it);
    }

    // Soft cloth wipe trail
    if (this.wipeTrail.length > 1) {
      for (let i = 0; i < this.wipeTrail.length; i++) {
        const p = this.wipeTrail[i];
        p.life -= 0.045;
        if (p.life > 0) {
          ctx.fillStyle = `rgba(255, 252, 244, ${p.life * 0.45})`;
          ctx.beginPath();
          ctx.arc(p.x, p.y, 18 * p.life, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      this.wipeTrail = this.wipeTrail.filter((p) => p.life > 0);
    }

    // Sparkles
    for (const p of this.particles) {
      p.x += p.vx;
      p.y += p.vy;
      p.life -= 0.025;
      if (p.life > 0) {
        ctx.fillStyle = p.color;
        ctx.globalAlpha = p.life;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
        ctx.fill();
        ctx.globalAlpha = 1;
      }
    }
    this.particles = this.particles.filter((p) => p.life > 0);

    this.rafId = requestAnimationFrame(this._loop);
  };

  destroy() {
    this.destroyed = true;
    if (this.rafId) cancelAnimationFrame(this.rafId);
  }
}
