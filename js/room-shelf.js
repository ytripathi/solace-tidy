/**
 * Room 3: The Apothecary & Book Shelf
 * Grounded in Lang, Krátký et al. (2015, Current Biology):
 * Structured, predictable ordering rituals counteract anxiety and restore perceived control.
 *
 * Top shelf: Arrange 7 glass apothecary bottles into a seamless color gradient (either direction).
 * Bottom shelf: Align 7 linen-bound books by height (ascending or descending).
 */

import { audio } from './audio.js';

const BOTTLES = [
  { id: 0, name: 'Terracotta', color: '#c96f53', cap: '#8a4630', shape: 'round' },
  { id: 1, name: 'Amber', color: '#d89448', cap: '#8c5a22', shape: 'tall' },
  { id: 2, name: 'Honey', color: '#dfc166', cap: '#9a7e2e', shape: 'round' },
  { id: 3, name: 'Sage', color: '#8eb18a', cap: '#4f6d4c', shape: 'square' },
  { id: 4, name: 'Eucalyptus', color: '#619996', cap: '#386361', shape: 'tall' },
  { id: 5, name: 'Slate', color: '#5c7fa3', cap: '#37516b', shape: 'round' },
  { id: 6, name: 'Plum', color: '#7d638e', cap: '#4f3a5c', shape: 'square' },
];

const BOOKS = [
  { id: 0, title: 'Haiku', height: 82, color: '#d4a373', band: '#f5ebe0' },
  { id: 1, title: 'Botany', height: 96, color: '#8aa385', band: '#e9f0e7' },
  { id: 2, title: 'Tea', height: 110, color: '#c87f64', band: '#f7e5dc' },
  { id: 3, title: 'Calm', height: 124, color: '#6b8c9a', band: '#e4eef2' },
  { id: 4, title: 'Craft', height: 138, color: '#b8945e', band: '#f6ebd8' },
  { id: 5, title: 'Light', height: 152, color: '#5d7a67', band: '#e3ece6' },
  { id: 6, title: 'Solace', height: 166, color: '#7b6888', band: '#ece6f0' },
];

function deterministicShuffle(arr) {
  const order = [4, 1, 6, 0, 5, 2, 3];
  return order.map((idx) => ({ ...arr[idx] }));
}

function isSortedEitherWay(arr) {
  let asc = true, desc = true;
  for (let i = 1; i < arr.length; i++) {
    if (arr[i].id < arr[i - 1].id) asc = false;
    if (arr[i].id > arr[i - 1].id) desc = false;
  }
  return asc || desc;
}

function orderProgress(arr) {
  // Measure alignment score against best of ascending or descending order
  let ascMatch = 0, descMatch = 0;
  const n = arr.length;
  for (let i = 0; i < n; i++) {
    if (arr[i].id === i) ascMatch++;
    if (arr[i].id === n - 1 - i) descMatch++;
  }
  return Math.max(ascMatch, descMatch) / n;
}

export class ShelfRoom {
  constructor(mountEl, { onProgress, onComplete }) {
    this.mountEl = mountEl;
    this.onProgress = onProgress;
    this.onComplete = onComplete;
    this.completed = false;
    this.selected = null; // { shelf: 'bottles' | 'books', idx }

    this._init();
  }

  _init() {
    this.mountEl.innerHTML = `
      <div class="shelf-room">
        <div class="shelf-section">
          <div class="shelf-label-row">
            <span>Top Shelf — Arrange Glass Bottles by Color Gradient</span>
            <span class="shelf-status" id="bottles-status">Click two bottles to swap</span>
          </div>
          <div class="shelf-items bottles-row" id="bottles-row"></div>
          <div class="oak-plank"></div>
        </div>

        <div class="shelf-section">
          <div class="shelf-label-row">
            <span>Bottom Shelf — Align Linen Books by Height</span>
            <span class="shelf-status" id="books-status">Click two books to swap</span>
          </div>
          <div class="shelf-items books-row" id="books-row"></div>
          <div class="oak-plank"></div>
        </div>
      </div>
    `;
    this.bottlesRow = this.mountEl.querySelector('#bottles-row');
    this.booksRow = this.mountEl.querySelector('#books-row');
    this.bottlesStatus = this.mountEl.querySelector('#bottles-status');
    this.booksStatus = this.mountEl.querySelector('#books-status');

    this.reset();
  }

  reset() {
    this.bottles = deterministicShuffle(BOTTLES);
    this.books = [3, 6, 1, 5, 0, 4, 2].map((i) => ({ ...BOOKS[i] }));
    this.selected = null;
    this.completed = false;
    this.render();
    this._emitProgress();
  }

  _handleSelect(shelf, idx) {
    if (!this.selected) {
      this.selected = { shelf, idx };
      audio.playPickup();
      this.render();
      return;
    }

    if (this.selected.shelf === shelf && this.selected.idx === idx) {
      this.selected = null;
      this.render();
      return;
    }

    if (this.selected.shelf !== shelf) {
      this.selected = { shelf, idx };
      audio.playPickup();
      this.render();
      return;
    }

    // Swap smoothly
    const list = shelf === 'bottles' ? this.bottles : this.books;
    const i = this.selected.idx;
    [list[i], list[idx]] = [list[idx], list[i]];
    this.selected = null;

    if (shelf === 'bottles') audio.playGlass(idx);
    else audio.playSnap(idx);

    this.render();
    this._emitProgress();
  }

  _emitProgress() {
    const bSorted = isSortedEitherWay(this.bottles);
    const kSorted = isSortedEitherWay(this.books);

    this.bottlesStatus.textContent = bSorted ? '✓ Gradient in Harmony' : 'Click any two bottles to swap';
    this.bottlesStatus.classList.toggle('done', bSorted);
    this.booksStatus.textContent = kSorted ? '✓ Heights Aligned' : 'Click any two books to swap';
    this.booksStatus.classList.toggle('done', kSorted);

    const bScore = bSorted ? 1 : orderProgress(this.bottles) * 0.85;
    const kScore = kSorted ? 1 : orderProgress(this.books) * 0.85;
    const pct = Math.round(((bScore + kScore) / 2) * 100);

    if (this.onProgress) this.onProgress(pct);
    if (bSorted && kSorted && !this.completed) {
      this.completed = true;
      audio.playRoomComplete();
      if (this.onComplete) this.onComplete();
    }
  }

  render() {
    const bSorted = isSortedEitherWay(this.bottles);
    const kSorted = isSortedEitherWay(this.books);

    this.bottlesRow.innerHTML = '';
    this.bottles.forEach((b, idx) => {
      const isSel = this.selected?.shelf === 'bottles' && this.selected.idx === idx;
      const btn = document.createElement('button');
      btn.className = `bottle-slot ${isSel ? 'selected' : ''} ${bSorted ? 'harmonized' : ''}`;
      btn.title = `${b.name} Bottle`;
      btn.innerHTML = `
        <div class="bottle-cork" style="background:${b.cap}"></div>
        <div class="bottle-neck" style="background:${b.color}"></div>
        <div class="bottle-body shape-${b.shape}" style="background:${b.color}">
          <div class="bottle-label">${b.name}</div>
          <div class="bottle-glint"></div>
        </div>
      `;
      btn.addEventListener('click', () => this._handleSelect('bottles', idx));
      this.bottlesRow.appendChild(btn);
    });

    this.booksRow.innerHTML = '';
    this.books.forEach((bk, idx) => {
      const isSel = this.selected?.shelf === 'books' && this.selected.idx === idx;
      const btn = document.createElement('button');
      btn.className = `book-slot ${isSel ? 'selected' : ''} ${kSorted ? 'harmonized' : ''}`;
      btn.style.height = `${bk.height}px`;
      btn.style.background = bk.color;
      btn.title = `${bk.title} (${bk.height}mm)`;
      btn.innerHTML = `
        <span class="book-band" style="background:${bk.band}"></span>
        <span class="book-spine-title">${bk.title}</span>
        <span class="book-band" style="background:${bk.band}"></span>
      `;
      btn.addEventListener('click', () => this._handleSelect('books', idx));
      this.booksRow.appendChild(btn);
    });
  }

  destroy() { /* stateless DOM cleanup handled by parent */ }
}
