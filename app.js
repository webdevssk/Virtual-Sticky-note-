/* ==========================================================================
   Sticky Wall — Interactive Virtual Sticky Note Engine
   ========================================================================== */

const STORAGE_KEY = 'sticky_wall_state_v1';
const COLORS = ['yellow', 'peach', 'pink', 'mint', 'sky', 'lavender', 'cream'];
const INKS = {
  graphite: '#2b2723',
  blue: '#1a4b8c',
  red: '#b52b27',
  green: '#1e6b43',
};
const ATTACH_CYCLE = ['none', 'pin', 'tape'];
const MODE_CYCLE = ['text', 'checklist', 'doodle'];

const state = {
  wall: 'plaster',
  zoom: 1,
  panX: 0,
  panY: 0,
  notes: [],
  zCounter: 10,
  activeNoteId: null,
  searchQuery: '',
  colorFilter: 'all',
  history: [],
  future: [],
};

// DOM references
const wallViewport = document.getElementById('wall-viewport');
const wallCanvas = document.getElementById('wall-canvas');
const emptyHint = document.getElementById('empty-hint');
const noteCountEl = document.getElementById('note-count');
const searchInput = document.getElementById('search-input');
const colorFilterEl = document.getElementById('color-filter');
const btnUndo = document.getElementById('btn-undo');
const btnRedo = document.getElementById('btn-redo');
const btnTidy = document.getElementById('btn-tidy');
const btnExport = document.getElementById('btn-export');
const btnImport = document.getElementById('btn-import');
const importFileInput = document.getElementById('import-file');
const btnHelp = document.getElementById('btn-help');
const helpModal = document.getElementById('help-modal');
const btnCloseHelp = document.getElementById('btn-close-help');
const btnZoomIn = document.getElementById('btn-zoom-in');
const btnZoomOut = document.getElementById('btn-zoom-out');
const btnZoomReset = document.getElementById('btn-zoom-reset');
const toastContainer = document.getElementById('toast-container');

// ==========================================================================
// Utilities
// ==========================================================================

function uid() {
  return 'n_' + Date.now().toString(36) + '_' + Math.random().toString(36).slice(2, 7);
}

function clamp(val, min, max) {
  return Math.max(min, Math.min(max, val));
}

function randomTilt() {
  return Number(((Math.random() - 0.5) * 4.4).toFixed(2));
}

function formatTime(ts) {
  try {
    return new Date(ts).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  } catch {
    return '';
  }
}

function screenToWall(clientX, clientY) {
  return {
    x: (clientX - state.panX) / state.zoom,
    y: (clientY - state.panY) / state.zoom,
  };
}

function deepCloneNotes(notes) {
  return JSON.parse(JSON.stringify(notes));
}

// ==========================================================================
// Persistence & Undo / Redo History
// ==========================================================================

function saveState() {
  try {
    localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify({
        wall: state.wall,
        notes: state.notes,
        zCounter: state.zCounter,
      })
    );
  } catch (err) {
    console.warn('Could not persist state to localStorage:', err);
  }
}

function pushHistory() {
  state.history.push(deepCloneNotes(state.notes));
  if (state.history.length > 40) state.history.shift();
  state.future = [];
  updateHistoryButtons();
}

function updateHistoryButtons() {
  btnUndo.disabled = state.history.length === 0;
  btnRedo.disabled = state.future.length === 0;
}

function undo() {
  if (state.history.length === 0) return;
  state.future.push(deepCloneNotes(state.notes));
  state.notes = state.history.pop();
  updateHistoryButtons();
  saveState();
  renderAllNotes();
}

function redo() {
  if (state.future.length === 0) return;
  state.history.push(deepCloneNotes(state.notes));
  state.notes = state.future.pop();
  updateHistoryButtons();
  saveState();
  renderAllNotes();
}

function showToast(message, actionLabel, onAction) {
  toastContainer.innerHTML = '';
  const toast = document.createElement('div');
  toast.className = 'toast';
  const text = document.createElement('span');
  text.textContent = message;
  toast.appendChild(text);

  if (actionLabel && onAction) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'toast-action';
    btn.textContent = actionLabel;
    btn.addEventListener('click', () => {
      onAction();
      toast.remove();
    });
    toast.appendChild(btn);
  }

  toastContainer.appendChild(toast);
  setTimeout(() => {
    if (toast.isConnected) toast.remove();
  }, 4200);
}

// ==========================================================================
// Starter Notes (First-time wall experience)
// ==========================================================================

function createStarterNotes() {
  const vw = window.innerWidth || 1280;
  const startX = Math.max(48, Math.round((vw - 920) / 2));
  const now = Date.now();

  return [
    {
      id: uid(),
      x: startX,
      y: 108,
      w: 274,
      h: 268,
      rot: -2.1,
      z: 11,
      color: 'yellow',
      ink: 'graphite',
      font: 'hand',
      size: 'md',
      attach: 'none',
      mode: 'text',
      folded: false,
      text: 'Welcome to Sticky Wall!\n\n• Click/drag a pad below\n• Double-click wall to stick\n• Drag corners to resize/tilt',
      checklist: [],
      doodle: null,
      updatedAt: now,
    },
    {
      id: uid(),
      x: startX + 306,
      y: 98,
      w: 282,
      h: 268,
      rot: 1.6,
      z: 12,
      color: 'mint',
      ink: 'graphite',
      font: 'hand',
      size: 'md',
      attach: 'tape',
      mode: 'checklist',
      folded: false,
      text: '',
      checklist: [
        { id: uid(), text: 'Pick colorful sticky notes', done: true },
        { id: uid(), text: 'Try pushpin & washi tape', done: false },
        { id: uid(), text: 'Sketch a quick doodle', done: false },
        { id: uid(), text: 'Switch the wall surface!', done: false },
      ],
      doodle: null,
      updatedAt: now,
    },
    {
      id: uid(),
      x: startX + 618,
      y: 112,
      w: 262,
      h: 248,
      rot: -1.4,
      z: 13,
      color: 'pink',
      ink: 'blue',
      font: 'marker',
      size: 'md',
      attach: 'pin',
      mode: 'text',
      folded: false,
      text: 'Pinned Reminder!\n\nPushpinned notes stay locked on the wall so you never nudge them by accident.',
      checklist: [],
      doodle: null,
      updatedAt: now,
    },
    {
      id: uid(),
      x: startX + 148,
      y: 398,
      w: 286,
      h: 224,
      rot: 1.9,
      z: 14,
      color: 'sky',
      ink: 'graphite',
      font: 'clean',
      size: 'md',
      attach: 'none',
      mode: 'text',
      folded: false,
      text: 'සිංහලෙන් වුණත් ලියන්න පුළුවන්!\n\nඔයාගේ අදහස්, වැඩ ලැයිස්තු සහ මතක් කිරීම් පාට පාට notes වලින් wall එකේ අලවලා තියාගන්න.',
      checklist: [],
      doodle: null,
      updatedAt: now,
    },
  ];
}

function loadState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed && Array.isArray(parsed.notes)) {
        state.wall = parsed.wall || 'plaster';
        state.notes = parsed.notes;
        state.zCounter = parsed.zCounter || Math.max(10, state.notes.length + 10);
        return;
      }
    }
  } catch (err) {
    console.warn('Could not load saved state:', err);
  }
  state.notes = createStarterNotes();
  state.zCounter = 20;
  saveState();
}

// ==========================================================================
// Wall Surface, Zoom & Pan
// ==========================================================================

function applyWallSurface(wallName) {
  state.wall = wallName;
  document.body.setAttribute('data-wall', wallName);
  document.querySelectorAll('.wall-btn').forEach((btn) => {
    btn.classList.toggle('active', btn.dataset.wall === wallName);
  });
  saveState();
}

function applyCanvasTransform() {
  wallCanvas.style.transform = `translate(${state.panX}px, ${state.panY}px) scale(${state.zoom})`;
  btnZoomReset.textContent = `${Math.round(state.zoom * 100)}%`;
}

function setZoom(nextZoom, anchorX = window.innerWidth / 2, anchorY = window.innerHeight / 2) {
  const clamped = clamp(Number(nextZoom.toFixed(2)), 0.45, 1.85);
  const ratio = clamped / state.zoom;
  state.panX = anchorX - (anchorX - state.panX) * ratio;
  state.panY = anchorY - (anchorY - state.panY) * ratio;
  state.zoom = clamped;
  applyCanvasTransform();
}

// ==========================================================================
// Note CRUD & Helpers
// ==========================================================================

function createNote({ color = 'yellow', x, y, focus = true, cloneFrom = null } = {}) {
  pushHistory();
  state.zCounter += 1;

  const vw = window.innerWidth || 1280;
  const vh = window.innerHeight || 800;
  const defaultPos = screenToWall(
    vw / 2 - 115 + (Math.random() - 0.5) * 90,
    vh / 2 - 115 + (Math.random() - 0.5) * 70
  );

  const note = cloneFrom
    ? {
        ...deepCloneNotes([cloneFrom])[0],
        id: uid(),
        x: cloneFrom.x + 28,
        y: cloneFrom.y + 28,
        rot: randomTilt(),
        z: state.zCounter,
        attach: cloneFrom.attach === 'pin' ? 'none' : cloneFrom.attach,
        updatedAt: Date.now(),
      }
    : {
        id: uid(),
        x: x !== undefined ? x : Math.round(defaultPos.x),
        y: y !== undefined ? y : Math.round(defaultPos.y),
        w: 236,
        h: 236,
        rot: randomTilt(),
        z: state.zCounter,
        color,
        ink: 'graphite',
        font: 'hand',
        size: 'md',
        attach: 'none',
        mode: 'text',
        folded: false,
        text: '',
        checklist: [{ id: uid(), text: '', done: false }],
        doodle: null,
        updatedAt: Date.now(),
      };

  state.notes.push(note);
  state.activeNoteId = note.id;
  saveState();

  const el = buildNoteElement(note, true);
  wallCanvas.appendChild(el);
  updateMetaUI();
  applyFilters();

  if (focus && note.mode === 'text') {
    const ta = el.querySelector('.note-textarea');
    if (ta) ta.focus();
  }

  return { note, el };
}

function getNoteById(id) {
  return state.notes.find((n) => n.id === id);
}

function bringToFront(note, el) {
  state.zCounter += 1;
  note.z = state.zCounter;
  el.style.zIndex = String(note.z);
  state.activeNoteId = note.id;
  document.querySelectorAll('.sticky-note.is-active').forEach((n) => {
    if (n !== el) n.classList.remove('is-active');
  });
  el.classList.add('is-active');
}

function deleteNoteWithCrumple(noteId) {
  const idx = state.notes.findIndex((n) => n.id === noteId);
  if (idx === -1) return;

  pushHistory();
  const [removed] = state.notes.splice(idx, 1);
  if (state.activeNoteId === noteId) state.activeNoteId = null;
  saveState();

  const el = wallCanvas.querySelector(`.sticky-note[data-id="${noteId}"]`);
  if (el) {
    el.classList.add('is-crumpling');
    setTimeout(() => {
      el.remove();
      updateMetaUI();
    }, 280);
  } else {
    updateMetaUI();
  }

  showToast('Note crumpled & tossed', 'Undo', () => {
    if (!state.notes.some((n) => n.id === removed.id)) {
      undo();
    }
  });
}

function getFoldPreviewText(note) {
  if (note.mode === 'checklist') {
    const first = note.checklist.find((i) => i.text.trim());
    const doneCount = note.checklist.filter((i) => i.done).length;
    return first
      ? `${first.text} (${doneCount}/${note.checklist.length})`
      : `Checklist (${doneCount}/${note.checklist.length})`;
  }
  if (note.mode === 'doodle') {
    return 'Sketch note';
  }
  const firstLine = (note.text || '').split('\n').find((l) => l.trim());
  return firstLine || 'Empty sticky note';
}

function updateMetaUI() {
  const count = state.notes.length;
  noteCountEl.textContent = count === 1 ? '1 note' : `${count} notes`;
  emptyHint.hidden = count > 0;
}

function applyFilters() {
  const q = state.searchQuery.trim().toLowerCase();
  const color = state.colorFilter;

  wallCanvas.querySelectorAll('.sticky-note').forEach((el) => {
    const note = getNoteById(el.dataset.id);
    if (!note) return;

    const colorMatch = color === 'all' || note.color === color;
    let textMatch = true;
    if (q) {
      const hay = [
        note.text || '',
        ...(note.checklist || []).map((i) => i.text || ''),
      ]
        .join(' ')
        .toLowerCase();
      textMatch = hay.includes(q);
    }

    el.classList.toggle('is-dimmed', !(colorMatch && textMatch));
  });
}

// ==========================================================================
// SVG Icons for Note Actions
// ==========================================================================

const ICONS = {
  pin: `<svg viewBox="0 0 20 20" fill="none"><path d="M12.5 3.5L16.5 7.5L14 10L15 13L11.5 11.5L7.5 15.5L4.5 15.5L4.5 12.5L8.5 8.5L7 5L10 6L12.5 3.5Z" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round"/></svg>`,
  modeText: `<svg viewBox="0 0 20 20" fill="none"><path d="M4 5.5H16M4 10H16M4 14.5H11" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/></svg>`,
  modeCheck: `<svg viewBox="0 0 20 20" fill="none"><path d="M4 6.5L5.8 8.3L8.8 5M11 7H16M4 13.5L5.8 15.3L8.8 12M11 14H16" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/></svg>`,
  modeDoodle: `<svg viewBox="0 0 20 20" fill="none"><path d="M13.8 3.8L16.2 6.2L7 15.4L3.8 16.2L4.6 13L13.8 3.8Z" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round"/></svg>`,
  palette: `<svg viewBox="0 0 20 20" fill="none"><circle cx="10" cy="10" r="7" stroke="currentColor" stroke-width="1.5"/><circle cx="7.5" cy="8.5" r="1" fill="currentColor"/><circle cx="10.5" cy="6.8" r="1" fill="currentColor"/><circle cx="13" cy="9.2" r="1" fill="currentColor"/><circle cx="11.5" cy="12.5" r="1.2" fill="currentColor"/></svg>`,
  fold: `<svg viewBox="0 0 20 20" fill="none"><path d="M5 12L10 7L15 12" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"/></svg>`,
  unfold: `<svg viewBox="0 0 20 20" fill="none"><path d="M5 8L10 13L15 8" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"/></svg>`,
  copy: `<svg viewBox="0 0 20 20" fill="none"><rect x="7" y="7" width="9" height="9" rx="1.6" stroke="currentColor" stroke-width="1.5"/><path d="M13 7V5.6C13 4.7 12.3 4 11.4 4H5.6C4.7 4 4 4.7 4 5.6V11.4C4 12.3 4.7 13 5.6 13H7" stroke="currentColor" stroke-width="1.5"/></svg>`,
  trash: `<svg viewBox="0 0 20 20" fill="none"><path d="M4.5 6H15.5M8 6V4.5C8 4 8.4 3.5 9 3.5H11C11.6 3.5 12 4 12 4.5V6M6 6L6.8 15.5C6.9 16.3 7.5 16.8 8.3 16.8H11.7C12.5 16.8 13.1 16.3 13.2 15.5L14 6" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/></svg>`,
  rotate: `<svg viewBox="0 0 20 20" fill="none"><path d="M15.5 10A5.5 5.5 0 1 1 13.8 6M15.5 3.5V6.5H12.5" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/></svg>`,
};

// ==========================================================================
// Building Note DOM & Interactions
// ==========================================================================

function renderAllNotes() {
  wallCanvas.innerHTML = '';
  const sorted = [...state.notes].sort((a, b) => a.z - b.z);
  sorted.forEach((note) => {
    wallCanvas.appendChild(buildNoteElement(note, false));
  });
  updateMetaUI();
  applyFilters();
}

function buildNoteElement(note, animateIn = false) {
  const el = document.createElement('article');
  el.className = 'sticky-note' + (animateIn ? ' just-created' : '') + (note.folded ? ' is-folded' : '');
  el.dataset.id = note.id;
  el.dataset.color = note.color;
  el.dataset.ink = note.ink || 'graphite';
  el.dataset.font = note.font || 'hand';
  el.dataset.size = note.size || 'md';
  el.dataset.attach = note.attach || 'none';
  el.style.left = `${note.x}px`;
  el.style.top = `${note.y}px`;
  el.style.width = `${note.w}px`;
  el.style.height = `${note.h}px`;
  el.style.zIndex = String(note.z);
  el.style.setProperty('--note-rot', `${note.rot}deg`);
  el.style.transform = `rotate(${note.rot}deg)`;

  // Attachment visual (Pushpin or Washi Tape)
  const attachEl = document.createElement('div');
  attachEl.className = 'note-attachment';
  el.appendChild(attachEl);

  // Header strip
  const header = document.createElement('div');
  header.className = 'note-header';

  const foldedPreview = document.createElement('span');
  foldedPreview.className = 'note-folded-preview';
  foldedPreview.textContent = getFoldPreviewText(note);
  header.appendChild(foldedPreview);

  const actions = document.createElement('div');
  actions.className = 'note-actions';

  // Pin / Tape cycle button
  const btnAttach = document.createElement('button');
  btnAttach.type = 'button';
  btnAttach.className = 'note-btn' + (note.attach !== 'none' ? ' active' : '');
  btnAttach.innerHTML = ICONS.pin;
  btnAttach.title = getAttachTitle(note.attach);
  btnAttach.addEventListener('click', (e) => {
    e.stopPropagation();
    pushHistory();
    const nextIdx = (ATTACH_CYCLE.indexOf(note.attach || 'none') + 1) % ATTACH_CYCLE.length;
    note.attach = ATTACH_CYCLE[nextIdx];
    el.dataset.attach = note.attach;
    btnAttach.classList.toggle('active', note.attach !== 'none');
    btnAttach.title = getAttachTitle(note.attach);
    saveState();
    const label =
      note.attach === 'pin'
        ? 'Pinned in place (locked)'
        : note.attach === 'tape'
        ? 'Stuck with washi tape'
        : 'Back to regular adhesive';
    showToast(label);
  });

  // Mode cycle button (Text -> Checklist -> Doodle)
  const btnMode = document.createElement('button');
  btnMode.type = 'button';
  btnMode.className = 'note-btn';
  updateModeButton(btnMode, note.mode);
  btnMode.addEventListener('click', (e) => {
    e.stopPropagation();
    pushHistory();
    const prevMode = note.mode || 'text';
    const nextMode = MODE_CYCLE[(MODE_CYCLE.indexOf(prevMode) + 1) % MODE_CYCLE.length];

    // Smoothly convert text lines into checklist items if switching text -> checklist
    if (prevMode === 'text' && nextMode === 'checklist' && note.text.trim()) {
      const lines = note.text
        .split('\n')
        .map((l) => l.replace(/^[-•*]\s*/, '').trim())
        .filter(Boolean);
      if (lines.length > 0 && (!note.checklist || note.checklist.every((i) => !i.text.trim()))) {
        note.checklist = lines.map((line) => ({ id: uid(), text: line, done: false }));
      }
    }

    note.mode = nextMode;
    if (note.mode === 'checklist' && (!note.checklist || note.checklist.length === 0)) {
      note.checklist = [{ id: uid(), text: '', done: false }];
    }
    updateModeButton(btnMode, note.mode);
    renderNoteBody(note, body, foldedPreview);
    saveState();
  });

  // Style Popover button (Color, Font, Ink, Size)
  const btnStyle = document.createElement('button');
  btnStyle.type = 'button';
  btnStyle.className = 'note-btn';
  btnStyle.innerHTML = ICONS.palette;
  btnStyle.title = 'Paper color, pen ink & font';

  // Fold / Unfold button
  const btnFold = document.createElement('button');
  btnFold.type = 'button';
  btnFold.className = 'note-btn';
  btnFold.innerHTML = note.folded ? ICONS.unfold : ICONS.fold;
  btnFold.title = note.folded ? 'Unfold note' : 'Fold up note';
  btnFold.addEventListener('click', (e) => {
    e.stopPropagation();
    note.folded = !note.folded;
    foldedPreview.textContent = getFoldPreviewText(note);
    el.classList.toggle('is-folded', note.folded);
    btnFold.innerHTML = note.folded ? ICONS.unfold : ICONS.fold;
    btnFold.title = note.folded ? 'Unfold note' : 'Fold up note';
    saveState();
  });

  // Duplicate button
  const btnCopy = document.createElement('button');
  btnCopy.type = 'button';
  btnCopy.className = 'note-btn';
  btnCopy.innerHTML = ICONS.copy;
  btnCopy.title = 'Duplicate note';
  btnCopy.addEventListener('click', (e) => {
    e.stopPropagation();
    createNote({ cloneFrom: note, focus: false });
  });

  // Delete / Crumple button
  const btnDelete = document.createElement('button');
  btnDelete.type = 'button';
  btnDelete.className = 'note-btn danger';
  btnDelete.innerHTML = ICONS.trash;
  btnDelete.title = 'Crumple & throw away';
  btnDelete.addEventListener('click', (e) => {
    e.stopPropagation();
    deleteNoteWithCrumple(note.id);
  });

  actions.append(btnAttach, btnMode, btnStyle, btnFold, btnCopy, btnDelete);
  header.appendChild(actions);
  el.appendChild(header);

  // Style Popover
  const popover = buildStylePopover(note, el, () => {
    // Re-tint doodle brush color if in doodle mode
    const canvas = el.querySelector('.doodle-canvas');
    if (canvas && canvas._setInk) canvas._setInk(INKS[note.ink] || INKS.graphite);
  });
  el.appendChild(popover);

  btnStyle.addEventListener('click', (e) => {
    e.stopPropagation();
    const isHidden = popover.hidden;
    closeAllPopovers();
    popover.hidden = !isHidden;
    btnStyle.classList.toggle('active', !popover.hidden);
  });

  // Body
  const body = document.createElement('div');
  body.className = 'note-body';
  el.appendChild(body);
  renderNoteBody(note, body, foldedPreview);

  // Footer
  const footer = document.createElement('div');
  footer.className = 'note-footer';
  const timeEl = document.createElement('span');
  timeEl.textContent = formatTime(note.updatedAt);
  footer.appendChild(timeEl);
  el.appendChild(footer);

  // Resize Handle
  const resizeHandle = document.createElement('div');
  resizeHandle.className = 'resize-handle';
  resizeHandle.title = 'Drag to resize';
  el.appendChild(resizeHandle);

  // Rotate Handle
  const rotateHandle = document.createElement('button');
  rotateHandle.type = 'button';
  rotateHandle.className = 'rotate-handle';
  rotateHandle.innerHTML = ICONS.rotate;
  rotateHandle.title = 'Drag to tilt note (double-click to straighten)';
  el.appendChild(rotateHandle);

  // Activate note on pointerdown
  el.addEventListener('pointerdown', () => {
    bringToFront(note, el);
  });

  // Dragging the note via header (or folded card)
  setupNoteDrag(note, el, header);
  setupNoteResize(note, el, resizeHandle);
  setupNoteRotate(note, el, rotateHandle);

  return el;
}

function getAttachTitle(attach) {
  if (attach === 'pin') return 'Pushpinned (locked) — click for Washi Tape';
  if (attach === 'tape') return 'Washi Tape — click to remove';
  return 'Add Pushpin or Washi Tape';
}

function updateModeButton(btn, mode) {
  if (mode === 'checklist') {
    btn.innerHTML = ICONS.modeCheck;
    btn.title = 'Mode: Checklist — click to switch to Doodle';
  } else if (mode === 'doodle') {
    btn.innerHTML = ICONS.modeDoodle;
    btn.title = 'Mode: Doodle Sketch — click to switch to Text';
  } else {
    btn.innerHTML = ICONS.modeText;
    btn.title = 'Mode: Text — click to switch to Checklist';
  }
}

function closeAllPopovers() {
  document.querySelectorAll('.note-popover').forEach((p) => {
    p.hidden = true;
  });
  document.querySelectorAll('.note-btn.active').forEach((b) => {
    if (b.title.startsWith('Paper color')) b.classList.remove('active');
  });
}

function buildStylePopover(note, el, onInkChange) {
  const pop = document.createElement('div');
  pop.className = 'note-popover';
  pop.hidden = true;
  pop.addEventListener('pointerdown', (e) => e.stopPropagation());

  // 1. Paper Colors
  const secColor = document.createElement('div');
  secColor.className = 'pop-section';
  secColor.innerHTML = `<span class="pop-label">Paper Color</span>`;
  const swatchRow = document.createElement('div');
  swatchRow.className = 'pop-swatches';
  COLORS.forEach((c) => {
    const sw = document.createElement('button');
    sw.type = 'button';
    sw.className = 'pop-swatch' + (note.color === c ? ' active' : '');
    sw.dataset.color = c;
    sw.title = c;
    sw.addEventListener('click', () => {
      pushHistory();
      note.color = c;
      el.dataset.color = c;
      swatchRow.querySelectorAll('.pop-swatch').forEach((s) => s.classList.toggle('active', s === sw));
      saveState();
      applyFilters();
    });
    swatchRow.appendChild(sw);
  });
  secColor.appendChild(swatchRow);

  // 2. Pen Ink
  const secInk = document.createElement('div');
  secInk.className = 'pop-section';
  secInk.innerHTML = `<span class="pop-label">Pen Ink</span>`;
  const inkRow = document.createElement('div');
  inkRow.className = 'pop-row';
  inkRow.style.gap = '8px';
  Object.keys(INKS).forEach((inkKey) => {
    const sw = document.createElement('button');
    sw.type = 'button';
    sw.className = 'ink-swatch' + ((note.ink || 'graphite') === inkKey ? ' active' : '');
    sw.dataset.ink = inkKey;
    sw.title = inkKey;
    sw.addEventListener('click', () => {
      note.ink = inkKey;
      el.dataset.ink = inkKey;
      inkRow.querySelectorAll('.ink-swatch').forEach((s) => s.classList.toggle('active', s === sw));
      saveState();
      onInkChange?.();
    });
    inkRow.appendChild(sw);
  });
  secInk.appendChild(inkRow);

  // 3. Font Style
  const secFont = document.createElement('div');
  secFont.className = 'pop-section';
  secFont.innerHTML = `<span class="pop-label">Handwriting</span>`;
  const fontRow = document.createElement('div');
  fontRow.className = 'pop-row';
  [
    { id: 'hand', label: 'Script' },
    { id: 'marker', label: 'Marker' },
    { id: 'clean', label: 'Clean' },
  ].forEach((f) => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'pop-pill' + ((note.font || 'hand') === f.id ? ' active' : '');
    btn.textContent = f.label;
    btn.addEventListener('click', () => {
      note.font = f.id;
      el.dataset.font = f.id;
      fontRow.querySelectorAll('.pop-pill').forEach((b) => b.classList.toggle('active', b === btn));
      saveState();
    });
    fontRow.appendChild(btn);
  });
  secFont.appendChild(fontRow);

  // 4. Text Size
  const secSize = document.createElement('div');
  secSize.className = 'pop-section';
  secSize.innerHTML = `<span class="pop-label">Text Size</span>`;
  const sizeRow = document.createElement('div');
  sizeRow.className = 'pop-row';
  [
    { id: 'sm', label: 'S' },
    { id: 'md', label: 'M' },
    { id: 'lg', label: 'L' },
  ].forEach((sz) => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'pop-pill' + ((note.size || 'md') === sz.id ? ' active' : '');
    btn.textContent = sz.label;
    btn.addEventListener('click', () => {
      note.size = sz.id;
      el.dataset.size = sz.id;
      sizeRow.querySelectorAll('.pop-pill').forEach((b) => b.classList.toggle('active', b === btn));
      saveState();
    });
    sizeRow.appendChild(btn);
  });
  secSize.appendChild(sizeRow);

  pop.append(secColor, secInk, secFont, secSize);
  return pop;
}

// ==========================================================================
// Note Body Modes: Text, Checklist, Freehand Doodle
// ==========================================================================

function renderNoteBody(note, bodyEl, foldedPreview) {
  bodyEl.innerHTML = '';

  if (note.mode === 'checklist') {
    renderChecklistBody(note, bodyEl, foldedPreview);
  } else if (note.mode === 'doodle') {
    renderDoodleBody(note, bodyEl);
  } else {
    const textarea = document.createElement('textarea');
    textarea.className = 'note-textarea';
    textarea.placeholder = 'Write a note...';
    textarea.value = note.text || '';
    textarea.spellcheck = false;

    textarea.addEventListener('input', () => {
      note.text = textarea.value;
      note.updatedAt = Date.now();
      foldedPreview.textContent = getFoldPreviewText(note);
      saveState();
      if (state.searchQuery) applyFilters();
    });

    bodyEl.appendChild(textarea);
  }
}

function renderChecklistBody(note, bodyEl, foldedPreview) {
  const wrap = document.createElement('div');
  wrap.className = 'checklist-wrap';

  const drawItems = () => {
    wrap.innerHTML = '';
    (note.checklist || []).forEach((item, index) => {
      const row = document.createElement('div');
      row.className = 'checklist-item' + (item.done ? ' checked' : '');

      const cb = document.createElement('input');
      cb.type = 'checkbox';
      cb.className = 'checklist-box';
      cb.checked = !!item.done;
      cb.addEventListener('change', () => {
        item.done = cb.checked;
        row.classList.toggle('checked', item.done);
        note.updatedAt = Date.now();
        foldedPreview.textContent = getFoldPreviewText(note);
        saveState();
      });

      const input = document.createElement('input');
      input.type = 'text';
      input.className = 'checklist-text';
      input.value = item.text || '';
      input.placeholder = 'To-do item...';
      input.addEventListener('input', () => {
        item.text = input.value;
        note.updatedAt = Date.now();
        foldedPreview.textContent = getFoldPreviewText(note);
        saveState();
      });
      input.addEventListener('keydown', (e) => {
        if (e.key === 'Enter') {
          e.preventDefault();
          const newItem = { id: uid(), text: '', done: false };
          note.checklist.splice(index + 1, 0, newItem);
          saveState();
          drawItems();
          const inputs = wrap.querySelectorAll('.checklist-text');
          if (inputs[index + 1]) inputs[index + 1].focus();
        } else if (e.key === 'Backspace' && !input.value && note.checklist.length > 1) {
          e.preventDefault();
          note.checklist.splice(index, 1);
          saveState();
          drawItems();
          const inputs = wrap.querySelectorAll('.checklist-text');
          const prev = inputs[Math.max(0, index - 1)];
          if (prev) prev.focus();
        }
      });

      const del = document.createElement('button');
      del.type = 'button';
      del.className = 'checklist-del';
      del.innerHTML = '&times;';
      del.title = 'Remove item';
      del.addEventListener('click', () => {
        note.checklist.splice(index, 1);
        if (note.checklist.length === 0) {
          note.checklist.push({ id: uid(), text: '', done: false });
        }
        saveState();
        drawItems();
      });

      row.append(cb, input, del);
      wrap.appendChild(row);
    });

    const addBtn = document.createElement('button');
    addBtn.type = 'button';
    addBtn.className = 'checklist-add-btn';
    addBtn.textContent = '+ Add item';
    addBtn.addEventListener('click', () => {
      note.checklist.push({ id: uid(), text: '', done: false });
      saveState();
      drawItems();
      const inputs = wrap.querySelectorAll('.checklist-text');
      const last = inputs[inputs.length - 1];
      if (last) last.focus();
    });
    wrap.appendChild(addBtn);
  };

  drawItems();
  bodyEl.appendChild(wrap);
}

function renderDoodleBody(note, bodyEl) {
  const wrap = document.createElement('div');
  wrap.className = 'doodle-wrap';

  const canvas = document.createElement('canvas');
  canvas.className = 'doodle-canvas';
  const dpr = window.devicePixelRatio || 1;
  const width = Math.max(180, note.w - 28);
  const height = Math.max(120, note.h - 92);
  canvas.width = width * dpr;
  canvas.height = height * dpr;

  const ctx = canvas.getContext('2d');
  ctx.scale(dpr, dpr);
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  if (note.doodle) {
    const img = new Image();
    img.onload = () => {
      ctx.drawImage(img, 0, 0, width, height);
    };
    img.src = note.doodle;
  }

  let tool = 'pen'; // 'pen' | 'highlighter' | 'eraser'
  let currentInk = INKS[note.ink] || INKS.graphite;
  let drawing = false;
  let lastPt = null;

  canvas._setInk = (hex) => {
    currentInk = hex;
  };

  const getLocalPt = (e) => {
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((e.clientX - rect.left) / rect.width) * width,
      y: ((e.clientY - rect.top) / rect.height) * height,
    };
  };

  canvas.addEventListener('pointerdown', (e) => {
    e.stopPropagation();
    canvas.setPointerCapture(e.pointerId);
    drawing = true;
    lastPt = getLocalPt(e);
  });

  canvas.addEventListener('pointermove', (e) => {
    if (!drawing || !lastPt) return;
    const pt = getLocalPt(e);
    ctx.save();
    if (tool === 'eraser') {
      ctx.globalCompositeOperation = 'destination-out';
      ctx.lineWidth = 14;
      ctx.strokeStyle = 'rgba(0,0,0,1)';
    } else if (tool === 'highlighter') {
      ctx.globalCompositeOperation = 'multiply';
      ctx.globalAlpha = 0.25;
      ctx.lineWidth = 12;
      ctx.strokeStyle = '#ff9d2e';
    } else {
      ctx.globalCompositeOperation = 'source-over';
      ctx.lineWidth = 2.6;
      ctx.strokeStyle = currentInk;
    }
    ctx.beginPath();
    ctx.moveTo(lastPt.x, lastPt.y);
    ctx.lineTo(pt.x, pt.y);
    ctx.stroke();
    ctx.restore();
    lastPt = pt;
  });

  const endDraw = () => {
    if (!drawing) return;
    drawing = false;
    lastPt = null;
    note.doodle = canvas.toDataURL('image/png');
    note.updatedAt = Date.now();
    saveState();
  };

  canvas.addEventListener('pointerup', endDraw);
  canvas.addEventListener('pointercancel', endDraw);

  const toolsBar = document.createElement('div');
  toolsBar.className = 'doodle-tools';

  const group = document.createElement('div');
  group.className = 'doodle-tool-group';

  const makeToolBtn = (id, label) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'doodle-btn' + (tool === id ? ' active' : '');
    b.textContent = label;
    b.addEventListener('click', (e) => {
      e.stopPropagation();
      tool = id;
      group.querySelectorAll('.doodle-btn').forEach((btn) => btn.classList.toggle('active', btn === b));
    });
    return b;
  };

  group.append(makeToolBtn('pen', 'Pen'), makeToolBtn('highlighter', 'Mark'), makeToolBtn('eraser', 'Erase'));

  const clearBtn = document.createElement('button');
  clearBtn.type = 'button';
  clearBtn.className = 'doodle-btn';
  clearBtn.textContent = 'Clear';
  clearBtn.addEventListener('click', (e) => {
    e.stopPropagation();
    ctx.clearRect(0, 0, width, height);
    note.doodle = null;
    saveState();
  });

  toolsBar.append(group, clearBtn);
  wrap.append(canvas, toolsBar);
  bodyEl.appendChild(wrap);
}

// ==========================================================================
// Drag, Resize & Rotate Mechanics
// ==========================================================================

function setupNoteDrag(note, el, handle) {
  handle.addEventListener('pointerdown', (e) => {
    if (e.target.closest('button')) return;
    e.stopPropagation();
    bringToFront(note, el);

    if (note.attach === 'pin') {
      showToast('Unpin this note to move it');
      return;
    }

    const startX = e.clientX;
    const startY = e.clientY;
    const origX = note.x;
    const origY = note.y;
    let moved = false;

    handle.setPointerCapture(e.pointerId);

    const onMove = (ev) => {
      const dx = (ev.clientX - startX) / state.zoom;
      const dy = (ev.clientY - startY) / state.zoom;
      if (!moved && Math.hypot(dx, dy) > 3) {
        moved = true;
        pushHistory();
        el.classList.add('is-dragging');
        el.style.transform = `rotate(${note.rot + 1.2}deg) scale(1.03)`;
      }
      if (moved) {
        note.x = Math.round(origX + dx);
        note.y = Math.round(origY + dy);
        el.style.left = `${note.x}px`;
        el.style.top = `${note.y}px`;
      }
    };

    const onUp = () => {
      handle.removeEventListener('pointermove', onMove);
      handle.removeEventListener('pointerup', onUp);
      handle.removeEventListener('pointercancel', onUp);
      if (moved) {
        el.classList.remove('is-dragging');
        el.style.transform = `rotate(${note.rot}deg)`;
        saveState();
      }
    };

    handle.addEventListener('pointermove', onMove);
    handle.addEventListener('pointerup', onUp);
    handle.addEventListener('pointercancel', onUp);
  });
}

function setupNoteResize(note, el, handle) {
  handle.addEventListener('pointerdown', (e) => {
    e.stopPropagation();
    bringToFront(note, el);
    pushHistory();

    const startX = e.clientX;
    const startY = e.clientY;
    const origW = note.w;
    const origH = note.h;

    handle.setPointerCapture(e.pointerId);

    const onMove = (ev) => {
      const dx = (ev.clientX - startX) / state.zoom;
      const dy = (ev.clientY - startY) / state.zoom;
      note.w = clamp(Math.round(origW + dx), 185, 520);
      note.h = clamp(Math.round(origH + dy), 160, 560);
      el.style.width = `${note.w}px`;
      el.style.height = `${note.h}px`;
    };

    const onUp = () => {
      handle.removeEventListener('pointermove', onMove);
      handle.removeEventListener('pointerup', onUp);
      handle.removeEventListener('pointercancel', onUp);
      saveState();
    };

    handle.addEventListener('pointermove', onMove);
    handle.addEventListener('pointerup', onUp);
    handle.addEventListener('pointercancel', onUp);
  });
}

function setupNoteRotate(note, el, handle) {
  handle.addEventListener('dblclick', (e) => {
    e.stopPropagation();
    pushHistory();
    note.rot = 0;
    el.style.setProperty('--note-rot', '0deg');
    el.style.transform = 'rotate(0deg)';
    saveState();
  });

  handle.addEventListener('pointerdown', (e) => {
    e.stopPropagation();
    bringToFront(note, el);
    pushHistory();

    const rect = el.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    const startAngle = Math.atan2(e.clientY - cy, e.clientX - cx);
    const origRot = note.rot || 0;

    handle.setPointerCapture(e.pointerId);

    const onMove = (ev) => {
      const angle = Math.atan2(ev.clientY - cy, ev.clientX - cx);
      let deg = origRot + ((angle - startAngle) * 180) / Math.PI;
      deg = clamp(Number(deg.toFixed(1)), -25, 25);
      // Gentle snap near 0 deg
      if (Math.abs(deg) < 1.2) deg = 0;
      note.rot = deg;
      el.style.setProperty('--note-rot', `${deg}deg`);
      el.style.transform = `rotate(${deg}deg)`;
    };

    const onUp = () => {
      handle.removeEventListener('pointermove', onMove);
      handle.removeEventListener('pointerup', onUp);
      handle.removeEventListener('pointercancel', onUp);
      saveState();
    };

    handle.addEventListener('pointermove', onMove);
    handle.addEventListener('pointerup', onUp);
    handle.addEventListener('pointercancel', onUp);
  });
}

// ==========================================================================
// Peel & Stick Directly from Bottom Pad Dock
// ==========================================================================

function setupPadDock() {
  document.querySelectorAll('.sticky-pad').forEach((pad) => {
    pad.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      const color = pad.dataset.color;
      const startX = e.clientX;
      const startY = e.clientY;
      let draggedNote = null;
      let draggedEl = null;

      pad.setPointerCapture(e.pointerId);

      const onMove = (ev) => {
        if (!draggedNote && Math.hypot(ev.clientX - startX, ev.clientY - startY) > 10) {
          const pos = screenToWall(ev.clientX - 118 * state.zoom, ev.clientY - 30 * state.zoom);
          const created = createNote({ color, x: Math.round(pos.x), y: Math.round(pos.y), focus: false });
          draggedNote = created.note;
          draggedEl = created.el;
          draggedEl.classList.add('is-dragging');
        }
        if (draggedNote && draggedEl) {
          const pos = screenToWall(ev.clientX - 118 * state.zoom, ev.clientY - 30 * state.zoom);
          draggedNote.x = Math.round(pos.x);
          draggedNote.y = Math.round(pos.y);
          draggedEl.style.left = `${draggedNote.x}px`;
          draggedEl.style.top = `${draggedNote.y}px`;
        }
      };

      const onUp = () => {
        pad.removeEventListener('pointermove', onMove);
        pad.removeEventListener('pointerup', onUp);
        pad.removeEventListener('pointercancel', onUp);

        if (draggedEl) {
          draggedEl.classList.remove('is-dragging');
          saveState();
          const ta = draggedEl.querySelector('.note-textarea');
          if (ta) ta.focus();
        } else {
          // Simple click: peel onto center of wall
          createNote({ color, focus: true });
        }
      };

      pad.addEventListener('pointermove', onMove);
      pad.addEventListener('pointerup', onUp);
      pad.addEventListener('pointercancel', onUp);
    });
  });
}

// ==========================================================================
// Wall Panning, Double-click to Stick, Tidy, Export/Import
// ==========================================================================

function setupWallInteractions() {
  // Double-click empty wall to stick a fresh note right there
  wallViewport.addEventListener('dblclick', (e) => {
    if (e.target.closest('.sticky-note')) return;
    const pos = screenToWall(e.clientX, e.clientY);
    const color =
      state.colorFilter !== 'all'
        ? state.colorFilter
        : COLORS[state.notes.length % COLORS.length];
    createNote({
      color,
      x: Math.round(pos.x - 118),
      y: Math.round(pos.y - 36),
      focus: true,
    });
  });

  // Pan on empty wall drag + close popovers
  wallViewport.addEventListener('pointerdown', (e) => {
    closeAllPopovers();
    if (e.target.closest('.sticky-note')) return;

    document.querySelectorAll('.sticky-note.is-active').forEach((n) => n.classList.remove('is-active'));
    state.activeNoteId = null;

    const startX = e.clientX;
    const startY = e.clientY;
    const origPanX = state.panX;
    const origPanY = state.panY;

    wallViewport.classList.add('panning');
    wallViewport.setPointerCapture(e.pointerId);

    const onMove = (ev) => {
      state.panX = origPanX + (ev.clientX - startX);
      state.panY = origPanY + (ev.clientY - startY);
      applyCanvasTransform();
    };

    const onUp = () => {
      wallViewport.classList.remove('panning');
      wallViewport.removeEventListener('pointermove', onMove);
      wallViewport.removeEventListener('pointerup', onUp);
      wallViewport.removeEventListener('pointercancel', onUp);
    };

    wallViewport.addEventListener('pointermove', onMove);
    wallViewport.addEventListener('pointerup', onUp);
    wallViewport.addEventListener('pointercancel', onUp);
  });

  // Ctrl + Wheel zoom
  wallViewport.addEventListener(
    'wheel',
    (e) => {
      if (e.ctrlKey || e.metaKey) {
        e.preventDefault();
        const delta = e.deltaY < 0 ? 0.1 : -0.1;
        setZoom(state.zoom + delta, e.clientX, e.clientY);
      }
    },
    { passive: false }
  );
}

function tidyNotes() {
  const unpinned = state.notes.filter((n) => n.attach !== 'pin');
  if (unpinned.length === 0) {
    showToast('All notes are pushpinned in place!');
    return;
  }

  pushHistory();
  const vw = window.innerWidth || 1280;
  const colW = 264;
  const rowH = 268;
  const cols = Math.max(1, Math.min(5, Math.floor((vw - 120) / colW)));
  const startX = Math.max(50, Math.round((vw - cols * colW) / 2));
  const startY = 104;

  unpinned.forEach((note, i) => {
    const col = i % cols;
    const row = Math.floor(i / cols);
    note.x = startX + col * colW;
    note.y = startY + row * rowH;
    note.rot = Number(((i % 2 === 0 ? -1 : 1) * (0.6 + (i % 3) * 0.4)).toFixed(1));
  });

  state.panX = 0;
  state.panY = 0;
  state.zoom = 1;
  applyCanvasTransform();
  saveState();
  renderAllNotes();
  showToast('Wall tidied up!');
}

function exportWall() {
  const payload = {
    app: 'Sticky Wall',
    version: 1,
    exportedAt: new Date().toISOString(),
    wall: state.wall,
    notes: state.notes,
  };
  const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `sticky-wall-backup-${new Date().toISOString().slice(0, 10)}.json`;
  a.click();
  URL.revokeObjectURL(url);
  showToast('Wall backup exported');
}

function importWall(file) {
  const reader = new FileReader();
  reader.onload = () => {
    try {
      const data = JSON.parse(String(reader.result));
      if (!data || !Array.isArray(data.notes)) {
        showToast('Invalid sticky wall backup file');
        return;
      }
      pushHistory();
      state.notes = data.notes;
      if (data.wall) applyWallSurface(data.wall);
      state.zCounter = Math.max(10, ...state.notes.map((n) => n.z || 10)) + 1;
      saveState();
      renderAllNotes();
      showToast(`Imported ${state.notes.length} notes`);
    } catch {
      showToast('Could not read backup file');
    }
  };
  reader.readAsText(file);
}

// ==========================================================================
// Top Bar & Keyboard Shortcuts
// ==========================================================================

function setupToolbarAndShortcuts() {
  searchInput.addEventListener('input', () => {
    state.searchQuery = searchInput.value;
    applyFilters();
  });

  colorFilterEl.addEventListener('click', (e) => {
    const dot = e.target.closest('.filter-dot');
    if (!dot) return;
    state.colorFilter = dot.dataset.color;
    colorFilterEl.querySelectorAll('.filter-dot').forEach((d) => {
      d.classList.toggle('active', d === dot);
    });
    applyFilters();
  });

  document.querySelectorAll('.wall-btn').forEach((btn) => {
    btn.addEventListener('click', () => applyWallSurface(btn.dataset.wall));
  });

  btnUndo.addEventListener('click', undo);
  btnRedo.addEventListener('click', redo);
  btnTidy.addEventListener('click', tidyNotes);
  btnExport.addEventListener('click', exportWall);
  btnImport.addEventListener('click', () => importFileInput.click());
  importFileInput.addEventListener('change', () => {
    if (importFileInput.files?.[0]) {
      importWall(importFileInput.files[0]);
      importFileInput.value = '';
    }
  });

  btnZoomIn.addEventListener('click', () => setZoom(state.zoom + 0.15));
  btnZoomOut.addEventListener('click', () => setZoom(state.zoom - 0.15));
  btnZoomReset.addEventListener('click', () => {
    state.zoom = 1;
    state.panX = 0;
    state.panY = 0;
    applyCanvasTransform();
  });

  btnHelp.addEventListener('click', () => {
    helpModal.hidden = false;
  });
  btnCloseHelp.addEventListener('click', () => {
    helpModal.hidden = true;
  });
  helpModal.addEventListener('click', (e) => {
    if (e.target === helpModal) helpModal.hidden = true;
  });

  document.addEventListener('keydown', (e) => {
    const inInput =
      e.target.tagName === 'TEXTAREA' ||
      e.target.tagName === 'INPUT' ||
      e.target.isContentEditable;

    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z' && !inInput) {
      e.preventDefault();
      if (e.shiftKey) redo();
      else undo();
      return;
    }
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'y' && !inInput) {
      e.preventDefault();
      redo();
      return;
    }
    if (e.key === 'Escape') {
      closeAllPopovers();
      helpModal.hidden = true;
      document.querySelectorAll('.sticky-note.is-active').forEach((n) => n.classList.remove('is-active'));
      state.activeNoteId = null;
      return;
    }
    if (!inInput && e.key.toLowerCase() === 'n') {
      e.preventDefault();
      const nextColor = COLORS[state.notes.length % COLORS.length];
      createNote({ color: nextColor, focus: true });
    }
  });
}

// ==========================================================================
// Bootstrap
// ==========================================================================

loadState();
applyWallSurface(state.wall);
applyCanvasTransform();
renderAllNotes();
updateHistoryButtons();
setupPadDock();
setupWallInteractions();
setupToolbarAndShortcuts();
