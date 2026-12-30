/**
 * Room 5: The Cozy Cedar Drawer (Precision Bento Packing)
 * Grounded in Saxbe & Repetti (2010, Personality and Social Psychology Bulletin):
 * Restorative, tidy home spaces support healthier cortisol slopes and calmer mood.
 *
 * Fit all 7 cozy tea & kitchen items neatly into the 6x4 cedar compartment grid
 * (exact 24/24 tile harmony — click a piece to select, press R or Rotate to turn it).
 */

import { audio } from './audio.js';

const COLS = 6;
const ROWS = 4;

const INITIAL_PIECES = [
  { id: 'matcha', name: 'Matcha Tin', w: 2, h: 2, color: '#6b9473', icon: '🍵' },
  { id: 'honey', name: 'Honey Tray', w: 2, h: 2, color: '#d6a452', icon: '🍯' },
  { id: 'chamomile', name: 'Chamomile', w: 2, h: 2, color: '#c48668', icon: '🌼' },
  { id: 'saucers', name: 'Saucers', w: 2, h: 2, color: '#7d92a6', icon: '🍽️' },
  { id: 'napkins', name: 'Linen Roll', w: 3, h: 1, color: '#cbbba2', icon: '🧻' },
  { id: 'spoons', name: 'Cedar Spoons', w: 3, h: 1, color: '#a87d56', icon: '🥄' },
  { id: 'cinnamon', name: 'Spice Jar', w: 2, h: 1, color: '#9c5b4b', icon: '🫙' },
];

export class DrawerRoom {
  constructor(mountEl, { onProgress, onComplete }) {
    this.mountEl = mountEl;
    this.onProgress = onProgress;
    this.onComplete = onComplete;
    this._onKeyDown = (e) => {
      if (e.key === 'r' || e.key === 'R') this.rotateSelected();
    };
    window.addEventListener('keydown', this._onKeyDown);

    this._init();
  }

  _init() {
    this.mountEl.innerHTML = `
      <div class="drawer-room">
        <div class="drawer-grid-wrap">
          <div class="drawer-header-bar">
            <span>Cedar Bento Drawer (6 × 4)</span>
            <button class="btn-soft" id="drawer-rotate-btn">↻ Rotate Selected (R)</button>
          </div>
          <div class="cedar-grid" id="cedar-grid"></div>
        </div>
        <div class="drawer-tray-wrap">
          <div class="drawer-tray-title">Unpacked Items — Select one, then click any slot</div>
          <div class="drawer-tray" id="drawer-tray"></div>
          <div class="drawer-hint-note" id="drawer-tip">
            Tip: Click any placed item on the grid to lift it back out. Every piece fits cleanly with zero gaps!
          </div>
        </div>
      </div>
    `;
    this.gridEl = this.mountEl.querySelector('#cedar-grid');
    this.trayEl = this.mountEl.querySelector('#drawer-tray');
    this.tipEl = this.mountEl.querySelector('#drawer-tip');
    this.mountEl.querySelector('#drawer-rotate-btn').addEventListener('click', () => this.rotateSelected());

    this.reset();
  }

  reset() {
    this.pieces = INITIAL_PIECES.map((p) => ({ ...p, placed: false, r: -1, c: -1 }));
    this.grid = Array.from({ length: ROWS }, () => Array(COLS).fill(null));
    this.selectedId = this.pieces[0].id;
    this.hoverCell = null;
    this.completed = false;
    this.render();
    this._emitProgress();
  }

  getSelected() {
    return this.pieces.find((p) => p.id === this.selectedId && !p.placed) || null;
  }

  rotateSelected() {
    const p = this.getSelected();
    if (!p) return;
    [p.w, p.h] = [p.h, p.w];
    audio.playPickup();
    this.render();
  }

  _canPlace(piece, r, c) {
    if (r < 0 || c < 0 || r + piece.h > ROWS || c + piece.w > COLS) return false;
    for (let rr = r; rr < r + piece.h; rr++) {
      for (let cc = c; cc < c + piece.w; cc++) {
        if (this.grid[rr][cc]) return false;
      }
    }
    return true;
  }

  _placePiece(piece, r, c) {
    if (!this._canPlace(piece, r, c)) return false;
    for (let rr = r; rr < r + piece.h; rr++) {
      for (let cc = c; cc < c + piece.w; cc++) {
        this.grid[rr][cc] = piece.id;
      }
    }
    piece.placed = true;
    piece.r = r;
    piece.c = c;
    const placedCount = this.pieces.filter((x) => x.placed).length;
    audio.playSnap(placedCount);

    // Auto-select next unplaced item for effortless flow
    const next = this.pieces.find((x) => !x.placed);
    this.selectedId = next ? next.id : null;
    this.render();
    this._emitProgress();
    return true;
  }

  _liftPiece(pieceId) {
    const piece = this.pieces.find((p) => p.id === pieceId);
    if (!piece || !piece.placed) return;
    for (let r = 0; r < ROWS; r++) {
      for (let c = 0; c < COLS; c++) {
        if (this.grid[r][c] === pieceId) this.grid[r][c] = null;
      }
    }
    piece.placed = false;
    piece.r = -1;
    piece.c = -1;
    this.selectedId = piece.id;
    audio.playPickup();
    this.render();
    this._emitProgress();
  }

  _emitProgress() {
    let filled = 0;
    for (let r = 0; r < ROWS; r++) {
      for (let c = 0; c < COLS; c++) {
        if (this.grid[r][c]) filled++;
      }
    }
    const pct = Math.round((filled / (ROWS * COLS)) * 100);
    if (this.tipEl) {
      if (pct === 100) {
        this.tipEl.textContent = '✨ Perfect cedar harmony — every single item tucked neatly into place!';
      } else {
        const sel = this.getSelected();
        this.tipEl.textContent = sel
          ? `Selected: ${sel.name} (${sel.w}×${sel.h}). Click a drawer slot to place, or press R to rotate.`
          : 'Click any placed item to adjust, or pick an item from the tray.';
      }
    }
    if (this.onProgress) this.onProgress(pct);
    if (pct === 100 && !this.completed) {
      this.completed = true;
      audio.playRoomComplete();
      if (this.onComplete) this.onComplete();
    }
  }

  render() {
    const sel = this.getSelected();

    // Render 6x4 cedar grid cells
    this.gridEl.innerHTML = '';
    for (let r = 0; r < ROWS; r++) {
      for (let c = 0; c < COLS; c++) {
        const cell = document.createElement('div');
        cell.className = 'cedar-cell';
        cell.style.gridRow = String(r + 1);
        cell.style.gridColumn = String(c + 1);
        cell.dataset.r = r;
        cell.dataset.c = c;

        // Preview highlight if hovering with a selected piece
        if (sel && this.hoverCell) {
          const hr = this.hoverCell.r;
          const hc = this.hoverCell.c;
          if (r >= hr && r < hr + sel.h && c >= hc && c < hc + sel.w) {
            cell.classList.add(this._canPlace(sel, hr, hc) ? 'preview-ok' : 'preview-blocked');
          }
        }

        cell.addEventListener('mouseenter', () => {
          this.hoverCell = { r, c };
          this._updatePreviewClasses();
        });
        cell.addEventListener('click', () => {
          const occupant = this.grid[r][c];
          if (occupant) {
            this._liftPiece(occupant);
          } else if (sel) {
            this._placePiece(sel, r, c);
          }
        });
        this.gridEl.appendChild(cell);
      }
    }

    // Overlay placed pieces smoothly over grid
    for (const p of this.pieces) {
      if (!p.placed) continue;
      const box = document.createElement('button');
      box.className = 'placed-bento-piece';
      box.style.gridColumn = `${p.c + 1} / span ${p.w}`;
      box.style.gridRow = `${p.r + 1} / span ${p.h}`;
      box.style.background = p.color;
      box.title = `Click to lift ${p.name}`;
      box.innerHTML = `<span class="bento-icon">${p.icon}</span><span class="bento-name">${p.name}</span>`;
      box.addEventListener('click', (e) => {
        e.stopPropagation();
        this._liftPiece(p.id);
      });
      this.gridEl.appendChild(box);
    }

    // Render side tray
    this.trayEl.innerHTML = '';
    const unplaced = this.pieces.filter((p) => !p.placed);
    if (unplaced.length === 0) {
      this.trayEl.innerHTML = '<div class="tray-empty-zen">All 7 items organized ✦</div>';
    } else {
      unplaced.forEach((p) => {
        const card = document.createElement('button');
        card.className = `tray-piece-card ${this.selectedId === p.id ? 'selected' : ''}`;
        card.innerHTML = `
          <div class="tray-piece-swatch" style="background:${p.color}">${p.icon}</div>
          <div class="tray-piece-meta">
            <strong>${p.name}</strong>
            <span>${p.w} × ${p.h} slots</span>
          </div>
        `;
        card.addEventListener('click', () => {
          this.selectedId = p.id;
          audio.playPickup();
          this.render();
          this._emitProgress();
        });
        this.trayEl.appendChild(card);
      });
    }
  }

  _updatePreviewClasses() {
    const sel = this.getSelected();
    const cells = this.gridEl.querySelectorAll('.cedar-cell');
    cells.forEach((cell) => {
      cell.classList.remove('preview-ok', 'preview-blocked');
      if (!sel || !this.hoverCell) return;
      const r = parseInt(cell.dataset.r, 10);
      const c = parseInt(cell.dataset.c, 10);
      const hr = this.hoverCell.r;
      const hc = this.hoverCell.c;
      if (r >= hr && r < hr + sel.h && c >= hc && c < hc + sel.w) {
        cell.classList.add(this._canPlace(sel, hr, hc) ? 'preview-ok' : 'preview-blocked');
      }
    });
  }

  destroy() {
    window.removeEventListener('keydown', this._onKeyDown);
  }
}
