/**
 * Solace Tidy — Main Sanctuary Controller
 * Coordinates all 5 mindful cleaning/organizing rooms, gentle mood check-in,
 * 4-6 slow breathing pacer, ambient soundscapes, and science library.
 */

import { ROOMS_META, RESEARCH_PAPERS } from './science.js';
import { audio } from './audio.js';
import { DeskRoom } from './room-desk.js';
import { SinkRoom } from './room-sink.js';
import { ShelfRoom } from './room-shelf.js';
import { GardenRoom } from './room-garden.js';
import { WindowRoom } from './room-window.js';

const STORAGE_KEY = 'solace_tidy_progress_v1';

const ROOM_CLASSES = {
  desk: DeskRoom,
  sink: SinkRoom,
  shelf: ShelfRoom,
  garden: GardenRoom,
  window: WindowRoom,
};

const state = {
  activeRoomId: 'desk',
  activeInstance: null,
  completedRooms: new Set(),
  initialMood: null,
  breathOn: false,
  breathTimer: null,
  scienceOpen: false,
};

try {
  const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || '{}');
  if (Array.isArray(saved.completedRooms)) {
    state.completedRooms = new Set(saved.completedRooms);
  }
} catch { /* ignore */ }

function saveProgress() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify({
      completedRooms: [...state.completedRooms],
    }));
  } catch { /* ignore */ }
}

// ==================== AMBIENCE & SOUND ====================
document.querySelectorAll('.amb-btn').forEach((btn) => {
  btn.addEventListener('click', () => {
    document.querySelectorAll('.amb-btn').forEach((b) => b.classList.toggle('active', b === btn));
    audio.setAmbience(btn.dataset.amb);
  });
});

const muteBtn = document.getElementById('mute-btn');
muteBtn.addEventListener('click', () => {
  audio.setMuted(!audio.muted);
  muteBtn.textContent = audio.muted ? '🔇' : '🔊';
});

// ==================== 4-6 SLOW BREATHING PACER ====================
const breathToggle = document.getElementById('breath-toggle-btn');
const breathOrb = document.getElementById('breath-orb');
const breathLabel = document.getElementById('breath-label');

function runBreathCycle() {
  if (!state.breathOn) return;
  breathOrb.classList.remove('exhale');
  breathOrb.classList.add('inhale');
  breathLabel.textContent = 'Inhale softly (4s)';

  state.breathTimer = setTimeout(() => {
    if (!state.breathOn) return;
    breathOrb.classList.remove('inhale');
    breathOrb.classList.add('exhale');
    breathLabel.textContent = 'Exhale slowly (6s)';

    state.breathTimer = setTimeout(() => {
      if (state.breathOn) runBreathCycle();
    }, 6000);
  }, 4000);
}

breathToggle.addEventListener('click', () => {
  state.breathOn = !state.breathOn;
  breathToggle.classList.toggle('active', state.breathOn);
  if (state.breathTimer) clearTimeout(state.breathTimer);
  if (state.breathOn) {
    runBreathCycle();
  } else {
    breathOrb.classList.remove('inhale', 'exhale');
    breathLabel.textContent = 'Breath Pacer';
  }
});

// ==================== MOOD CHECK-IN ====================
const MOOD_MESSAGES = {
  5: 'Thank you for checking in. Start slowly — let your hands clear just one small corner at a time.',
  4: 'Take a gentle exhale. Predictable, unhurried order helps quiet a restless mind.',
  3: 'Welcome in. Move through each space at whatever rhythm feels restful.',
  2: 'Lovely — enjoy the soft tactile flow and keep your shoulders relaxed.',
  1: 'Wonderful. Enjoy the sunlit quiet and mindful sensory rhythm.',
};

document.querySelectorAll('.mood-btn').forEach((btn) => {
  btn.addEventListener('click', () => {
    const val = parseInt(btn.dataset.mood, 10);
    document.querySelectorAll('.mood-btn').forEach((b) => b.classList.toggle('selected', b === btn));
    if (state.initialMood === null) {
      state.initialMood = val;
      document.getElementById('mood-note').textContent = MOOD_MESSAGES[val];
    } else if (val < state.initialMood) {
      document.getElementById('mood-note').textContent = '✨ Notice that shift — your tension eased after bringing order to your space.';
    } else {
      document.getElementById('mood-note').textContent = MOOD_MESSAGES[val];
    }
    audio.playGlass(5 - val);
  });
});

// ==================== ROOM NAVIGATION & MOUNTING ====================
const roomMount = document.getElementById('room-mount');
const completeBanner = document.getElementById('complete-banner');

function renderRoomNav() {
  const list = document.getElementById('room-nav-list');
  list.innerHTML = '';
  document.getElementById('rooms-completed-count').textContent =
    `${state.completedRooms.size} / ${ROOMS_META.length}`;

  ROOMS_META.forEach((rm) => {
    const done = state.completedRooms.has(rm.id);
    const btn = document.createElement('button');
    btn.className = `room-nav-item ${state.activeRoomId === rm.id ? 'active' : ''}`;
    btn.dataset.roomId = rm.id;
    btn.innerHTML = `
      <span class="room-nav-icon">${rm.icon}</span>
      <span class="room-nav-text">
        <strong>${rm.number}. ${rm.name}</strong>
        <small>${rm.shortDesc}</small>
      </span>
      <span class="room-nav-done">${done ? '✓' : ''}</span>
    `;
    btn.addEventListener('click', () => openRoom(rm.id));
    list.appendChild(btn);
  });
}

function updateProgressUI(pct) {
  document.getElementById('room-progress-pct').textContent = `${pct}%`;
  document.getElementById('room-progress-fill').style.width = `${pct}%`;
}

function openRoom(roomId) {
  if (state.activeInstance) {
    state.activeInstance.destroy();
    state.activeInstance = null;
  }
  state.activeRoomId = roomId;
  const meta = ROOMS_META.find((r) => r.id === roomId) || ROOMS_META[0];

  document.getElementById('room-theory-tag').textContent = meta.theoryTag;
  document.getElementById('room-title').textContent = meta.name;
  document.getElementById('room-mindful-cue').textContent = `“${meta.mindfulCue}”`;
  completeBanner.classList.add('hidden');
  updateProgressUI(0);

  const RoomClass = ROOM_CLASSES[roomId];
  state.activeInstance = new RoomClass(roomMount, {
    onProgress: (pct) => updateProgressUI(pct),
    onComplete: () => {
      state.completedRooms.add(roomId);
      saveProgress();
      renderRoomNav();
      completeBanner.classList.remove('hidden');
      document.getElementById('mood-question').textContent = 'How does your body feel now?';
    },
  });

  renderRoomNav();
}

document.getElementById('room-reset-btn').addEventListener('click', () => {
  completeBanner.classList.add('hidden');
  if (state.activeInstance) state.activeInstance.reset();
});

document.getElementById('next-room-btn').addEventListener('click', () => {
  const idx = ROOMS_META.findIndex((r) => r.id === state.activeRoomId);
  const next = ROOMS_META[(idx + 1) % ROOMS_META.length];
  openRoom(next.id);
});

// ==================== SCIENCE VIEW ====================
const sanctuaryView = document.getElementById('sanctuary-view');
const scienceView = document.getElementById('science-view');
const scienceToggleBtn = document.getElementById('science-toggle-btn');

function setScienceView(open) {
  state.scienceOpen = open;
  sanctuaryView.classList.toggle('hidden', open);
  scienceView.classList.toggle('hidden', !open);
  scienceToggleBtn.textContent = open ? '🌿 Back to Sanctuary' : '📚 The Science';
}

scienceToggleBtn.addEventListener('click', () => setScienceView(!state.scienceOpen));
document.getElementById('back-to-sanctuary-btn').addEventListener('click', () => setScienceView(false));

function renderScienceLibrary() {
  const grid = document.getElementById('science-grid');
  grid.innerHTML = '';

  RESEARCH_PAPERS.forEach((paper) => {
    const card = document.createElement('article');
    card.className = 'paper-card';
    card.innerHTML = `
      <div>
        <div class="paper-meta">
          <span class="theory-chip">${paper.roomName}</span>
          <span>${paper.journal}</span>
        </div>
        <h3>${paper.title}</h3>
        <div class="paper-authors">${paper.citation}</div>
      </div>
      <p class="paper-finding">${paper.finding}</p>
      <div class="paper-mechanic"><strong>How Solace Tidy Applies This:</strong> ${paper.gameMechanic}</div>
      ${paper.roomId ? `<div><button class="btn-soft btn-sage try-room-btn" data-room="${paper.roomId}">Experience ${paper.roomName} →</button></div>` : ''}
    `;
    const tryBtn = card.querySelector('.try-room-btn');
    if (tryBtn) {
      tryBtn.addEventListener('click', () => {
        setScienceView(false);
        openRoom(tryBtn.dataset.room);
      });
    }
    grid.appendChild(card);
  });
}

// ==================== BOOT ====================
renderScienceLibrary();
openRoom('desk');
