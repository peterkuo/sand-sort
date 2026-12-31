'use strict';

(() => {
  const el = id => document.getElementById(id);
  const engine = SandSortEngine;
  const LANG_KEY = 'sand-sort.language';
  const STATE_KEY = 'sand-sort.state';
  const SCHEMA_VERSION = 1;
  const CANONICAL_URL = 'https://peterkuo.github.io/sand-sort/';

  const SAND_HEX = ['#b87c68', '#6d8c7b', '#6b8199', '#c7aa74', '#8d7487', '#5c615f'];
  const SAND_SHADE = ['#9b6554', '#567162', '#55687d', '#ab905c', '#735c6e', '#464a48'];
  const SAND_HIGHLIGHT = ['#caa091', '#8ca798', '#899db3', '#dbc497', '#a993a3', '#787d7b'];
  const SYMBOL_NAMES = ['clay', 'sage', 'mist', 'ochre', 'plum', 'pebble'];

  const language = el('language');
  const dialog = document.querySelector('dialog');
  const board = el('board');
  const stage = el('stage');
  const pourLayer = el('pourLayer');
  const toastEl = el('toast');
  const statusBanner = el('statusBanner');
  const statusText = el('statusText');
  const solvedActions = el('solvedActions');
  const errorEscape = el('errorEscape');

  const SVG_NS = 'http://www.w3.org/2000/svg';

  let choice = matchLanguage(new URLSearchParams(location.search).get('lang'));
  try { choice ||= matchLanguage(localStorage.getItem(LANG_KEY)); } catch {}

  let toastTimer = null;
  let audioCtx = null;
  let pourTimer = null;

  let state = {
    schemaVersion: SCHEMA_VERSION,
    mode: 'daily',
    dateStr: engine.todayDateStr(),
    seedCode: engine.todayDateStr(),
    tubeCount: 7,
    initialTubes: [],
    tubes: [],
    undoStack: [],
    moves: 0,
    minHintLen: 0,
    solvedDates: [],
    prefs: {
      sound: false,
      symbols: false
    }
  };

  let selectedIdx = null;
  let hintPair = null;
  let statusKey = '';
  let statusTone = '';
  let lastPourIdx = null;
  let lastPourDir = 14;
  let isSolvedNow = false;

  function activeLang() {
    return choice || detectLanguage(navigator.languages, navigator.language);
  }

  function t(key) {
    const code = activeLang();
    return messages[code]?.[key] ?? messages.en[key] ?? key;
  }

  function formatMsg(key, vars = {}) {
    let text = t(key);
    for (const [k, v] of Object.entries(vars)) {
      text = text.replaceAll('{' + k + '}', String(v));
    }
    return text;
  }

  function safeSaveState() {
    try {
      const payload = {
        schemaVersion: SCHEMA_VERSION,
        mode: state.mode,
        dateStr: state.dateStr,
        seedCode: state.seedCode,
        tubeCount: state.tubeCount,
        initialTubes: state.initialTubes,
        tubes: state.tubes,
        undoStack: state.undoStack.slice(-200),
        moves: state.moves,
        minHintLen: Number.isInteger(state.minHintLen) && state.minHintLen >= 0 ? state.minHintLen : 0,
        solvedDates: state.solvedDates.slice(-60),
        prefs: {
          sound: Boolean(state.prefs.sound),
          symbols: Boolean(state.prefs.symbols)
        }
      };
      localStorage.setItem(STATE_KEY, JSON.stringify(payload));
    } catch {}
  }

  function safeLoadState() {
    try {
      const raw = localStorage.getItem(STATE_KEY);
      if (!raw) return null;
      const parsed = JSON.parse(raw);
      if (!parsed || typeof parsed !== 'object' || parsed.schemaVersion !== SCHEMA_VERSION) return null;
      const tubeCount = engine.sanitizeTubeCount(parsed.tubeCount);
      if (!engine.isValidBoardState(parsed.tubes, tubeCount) || !engine.isValidBoardState(parsed.initialTubes, tubeCount)) {
        return null;
      }
      const mode = parsed.mode === 'free' ? 'free' : 'daily';
      const dateStr = engine.isValidDateStr(parsed.dateStr) ? parsed.dateStr : engine.todayDateStr();
      const seedCode = mode === 'daily' ? dateStr : (engine.sanitizeSeedCode(parsed.seedCode) || engine.randomSeedCode());
      const undoStack = Array.isArray(parsed.undoStack)
        ? parsed.undoStack.filter(item => {
            if (!item || !Number.isInteger(item.moves) || item.moves < 0) return false;
            const itemTubes = item.tubeCount ? engine.sanitizeTubeCount(item.tubeCount) : tubeCount;
            if (!engine.isValidBoardState(item.tubes, itemTubes)) return false;
            if (item.initialTubes && !engine.isValidBoardState(item.initialTubes, itemTubes)) return false;
            return true;
          }).slice(-200)
        : [];
      const solvedDates = Array.isArray(parsed.solvedDates)
        ? parsed.solvedDates.filter(d => typeof d === 'string' && /^[\w:-]{4,32}$/.test(d)).slice(-60)
        : [];
      let minHintLen = Number.isInteger(parsed.minHintLen) && parsed.minHintLen > 0 ? parsed.minHintLen : 0;
      if (!minHintLen) {
        const res = engine.solvePuzzle(parsed.initialTubes, 25000);
        if (res.solved) minHintLen = res.path.length;
      }
      return {
        schemaVersion: SCHEMA_VERSION,
        mode,
        dateStr,
        seedCode,
        tubeCount,
        initialTubes: engine.cloneTubes(parsed.initialTubes),
        tubes: engine.cloneTubes(parsed.tubes),
        undoStack,
        moves: Number.isInteger(parsed.moves) && parsed.moves >= 0 ? parsed.moves : 0,
        minHintLen,
        solvedDates,
        prefs: {
          sound: Boolean(parsed.prefs?.sound),
          symbols: Boolean(parsed.prefs?.symbols)
        }
      };
    } catch {
      return null;
    }
  }

  function syncUrlHash() {
    if (location.protocol !== 'file:' && location.hash) {
      try {
        history.replaceState(null, '', location.pathname + location.search);
      } catch {}
    }
  }

  function pushBoardSnapshot(includeMeta = false) {
    const snap = {
      tubes: engine.cloneTubes(state.tubes),
      moves: state.moves
    };
    if (includeMeta) {
      snap.mode = state.mode;
      snap.dateStr = state.dateStr;
      snap.seedCode = state.seedCode;
      snap.tubeCount = state.tubeCount;
      snap.initialTubes = engine.cloneTubes(state.initialTubes);
      snap.minHintLen = state.minHintLen;
    }
    state.undoStack.push(snap);
  }

  function startPuzzle({ mode, dateStr, seedCode, tubeCount, keepUndo = false, initialStatusKey = '' }) {
    const cleanTubes = engine.sanitizeTubeCount(tubeCount ?? state.tubeCount);
    const puzzle = engine.generatePuzzle({
      mode: mode ?? state.mode,
      dateStr: dateStr ?? engine.todayDateStr(),
      seedCode: seedCode ?? '',
      tubeCount: cleanTubes
    });
    state.mode = puzzle.mode;
    state.dateStr = puzzle.dateStr;
    state.seedCode = puzzle.seedCode;
    state.tubeCount = puzzle.tubeCount;
    state.initialTubes = engine.cloneTubes(puzzle.tubes);
    state.tubes = engine.cloneTubes(puzzle.tubes);
    state.undoStack = keepUndo ? state.undoStack : [];
    state.moves = 0;
    state.minHintLen = Number.isInteger(puzzle.minHintLen) ? puzzle.minHintLen : 0;
    selectedIdx = null;
    hintPair = null;
    statusKey = initialStatusKey;
    statusTone = '';
    isSolvedNow = engine.isSolved(state.tubes);
    syncUrlHash();
    safeSaveState();
    render();
  }

  function showToast(text) {
    toastEl.textContent = text;
    try {
      if (typeof toastEl.showPopover === 'function') {
        if (!toastEl.matches(':popover-open')) toastEl.showPopover();
      }
    } catch {}
    toastEl.classList.add('is-visible');
    if (toastTimer) clearTimeout(toastTimer);
    toastTimer = setTimeout(() => {
      toastEl.classList.remove('is-visible');
      try {
        if (typeof toastEl.hidePopover === 'function' && toastEl.matches(':popover-open')) {
          toastEl.hidePopover();
        }
      } catch {}
    }, 1850);
  }

  function playTone(kind) {
    if (!state.prefs.sound) return;
    try {
      const Ctx = window.AudioContext || window.webkitAudioContext;
      if (!Ctx) return;
      if (!audioCtx) audioCtx = new Ctx();
      if (audioCtx.state === 'suspended') audioCtx.resume().catch(() => {});
      const now = audioCtx.currentTime;
      const osc = audioCtx.createOscillator();
      const gain = audioCtx.createGain();
      osc.type = kind === 'complete' ? 'sine' : 'triangle';
      if (kind === 'select') {
        osc.frequency.setValueAtTime(340, now);
        osc.frequency.exponentialRampToValueAtTime(420, now + 0.055);
        gain.gain.setValueAtTime(0.001, now);
        gain.gain.linearRampToValueAtTime(0.035, now + 0.01);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.075);
        osc.connect(gain);
        gain.connect(audioCtx.destination);
        osc.start(now);
        osc.stop(now + 0.08);
      } else if (kind === 'pour') {
        osc.frequency.setValueAtTime(260, now);
        osc.frequency.exponentialRampToValueAtTime(195, now + 0.14);
        gain.gain.setValueAtTime(0.001, now);
        gain.gain.linearRampToValueAtTime(0.045, now + 0.02);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.16);
        osc.connect(gain);
        gain.connect(audioCtx.destination);
        osc.start(now);
        osc.stop(now + 0.17);
      } else if (kind === 'complete') {
        osc.frequency.setValueAtTime(392, now);
        osc.frequency.exponentialRampToValueAtTime(523.25, now + 0.12);
        gain.gain.setValueAtTime(0.001, now);
        gain.gain.linearRampToValueAtTime(0.048, now + 0.015);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.34);
        osc.connect(gain);
        gain.connect(audioCtx.destination);
        osc.start(now);
        osc.stop(now + 0.35);
      } else if (kind === 'invalid') {
        osc.frequency.setValueAtTime(175, now);
        osc.frequency.exponentialRampToValueAtTime(140, now + 0.07);
        gain.gain.setValueAtTime(0.001, now);
        gain.gain.linearRampToValueAtTime(0.025, now + 0.01);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.08);
        osc.connect(gain);
        gain.connect(audioCtx.destination);
        osc.start(now);
        osc.stop(now + 0.09);
      }
    } catch {}
  }

  function svgEl(tag, attrs = {}) {
    const node = document.createElementNS(SVG_NS, tag);
    for (const [k, v] of Object.entries(attrs)) {
      node.setAttribute(k, String(v));
    }
    return node;
  }

  function appendSymbol(parent, colorIdx, cx, cy) {
    const stroke = 'rgba(255,255,255,0.68)';
    if (colorIdx === 0) {
      parent.appendChild(svgEl('circle', { cx, cy, r: 4.5, fill: stroke }));
    } else if (colorIdx === 1) {
      parent.appendChild(svgEl('polygon', {
        points: `${cx},${cy - 5} ${cx + 5},${cy + 4} ${cx - 5},${cy + 4}`,
        fill: stroke
      }));
    } else if (colorIdx === 2) {
      parent.appendChild(svgEl('rect', {
        x: cx - 4.2, y: cy - 4.2, width: 8.4, height: 8.4, rx: 1.4, fill: stroke
      }));
    } else if (colorIdx === 3) {
      parent.appendChild(svgEl('polygon', {
        points: `${cx},${cy - 5.2} ${cx + 5.2},${cy} ${cx},${cy + 5.2} ${cx - 5.2},${cy}`,
        fill: stroke
      }));
    } else if (colorIdx === 4) {
      parent.appendChild(svgEl('line', {
        x1: cx - 6, y1: cy, x2: cx + 6, y2: cy,
        stroke, 'stroke-width': 2.6, 'stroke-linecap': 'round'
      }));
    } else {
      parent.appendChild(svgEl('circle', {
        cx, cy, r: 4.6, fill: 'none', stroke, 'stroke-width': 2.2
      }));
    }
  }

  function describeTube(tube, idx) {
    if (tube.length === 0) {
      return formatMsg('ariaTubeEmpty', { index: idx + 1 });
    }
    const colors = tube.map(c => t('color_' + SYMBOL_NAMES[c])).join(', ');
    if (engine.isTubeComplete(tube)) {
      return formatMsg('ariaTubeDone', { index: idx + 1, color: t('color_' + SYMBOL_NAMES[tube[0]]) });
    }
    return formatMsg('ariaTube', { index: idx + 1, count: tube.length, colors });
  }

  function buildTubeSvg(tube, idx) {
    const svg = svgEl('svg', {
      viewBox: '0 0 76 172',
      class: 'tube-svg',
      'aria-hidden': 'true'
    });

    const clipId = 'tube-clip-' + idx;
    const defs = svgEl('defs');
    const clip = svgEl('clipPath', { id: clipId });
    clip.appendChild(svgEl('path', {
      d: 'M14 28 L62 28 L62 140 A24 24 0 0 1 14 140 Z'
    }));
    defs.appendChild(clip);

    // Subtle frosted glass gradient
    const glassGrad = svgEl('linearGradient', { id: 'glass-' + idx, x1: '0', y1: '0', x2: '1', y2: '0' });
    glassGrad.appendChild(svgEl('stop', { offset: '0%', 'stop-color': '#ffffff', 'stop-opacity': '0.52' }));
    glassGrad.appendChild(svgEl('stop', { offset: '22%', 'stop-color': '#ffffff', 'stop-opacity': '0.18' }));
    glassGrad.appendChild(svgEl('stop', { offset: '78%', 'stop-color': '#ece8de', 'stop-opacity': '0.12' }));
    glassGrad.appendChild(svgEl('stop', { offset: '100%', 'stop-color': '#cfc8ba', 'stop-opacity': '0.32' }));
    defs.appendChild(glassGrad);
    svg.appendChild(defs);

    // Inner frosted cavity backdrop
    svg.appendChild(svgEl('path', {
      d: 'M14 28 L62 28 L62 140 A24 24 0 0 1 14 140 Z',
      fill: 'rgba(255,255,255,0.46)'
    }));

    // Mineral sand layers clipped cleanly inside tube bottom
    const layersGroup = svgEl('g', { 'clip-path': `url(#${clipId})` });
    const layerHeight = 31;
    const baseBottom = 164;

    for (let i = 0; i < tube.length; i++) {
      const colorIdx = tube[i];
      const yTop = baseBottom - (i + 1) * layerHeight;
      const fill = SAND_HEX[colorIdx] || '#999';
      const shade = SAND_SHADE[colorIdx] || '#777';
      const hi = SAND_HIGHLIGHT[colorIdx] || '#bbb';

      layersGroup.appendChild(svgEl('rect', {
        x: 12,
        y: yTop,
        width: 52,
        height: layerHeight + (i === 0 ? 4 : 1),
        fill
      }));

      // Fine matte sand horizon bands (MUJI mineral still-life texture)
      layersGroup.appendChild(svgEl('line', {
        x1: 12, y1: yTop + 10, x2: 64, y2: yTop + 10,
        stroke: hi, 'stroke-width': 1, 'stroke-opacity': 0.28
      }));
      layersGroup.appendChild(svgEl('line', {
        x1: 12, y1: yTop + 22, x2: 64, y2: yTop + 22,
        stroke: shade, 'stroke-width': 1, 'stroke-opacity': 0.24
      }));

      // Meniscus / top bevel edge for exposed or separating layer
      if (i === tube.length - 1) {
        layersGroup.appendChild(svgEl('ellipse', {
          cx: 38, cy: yTop, rx: 24, ry: 3.4, fill: hi, 'fill-opacity': 0.52
        }));
      } else {
        layersGroup.appendChild(svgEl('line', {
          x1: 14, y1: yTop, x2: 62, y2: yTop,
          stroke: 'rgba(255,255,255,0.22)', 'stroke-width': 1
        }));
      }

      if (state.prefs.symbols) {
        appendSymbol(layersGroup, colorIdx, 38, yTop + (layerHeight / 2));
      }
    }
    svg.appendChild(layersGroup);

    // Translucent frosted satin overlay
    svg.appendChild(svgEl('path', {
      d: 'M14 28 L62 28 L62 140 A24 24 0 0 1 14 140 Z',
      fill: `url(#glass-${idx})`
    }));

    // Crisp hairline glass outline
    svg.appendChild(svgEl('path', {
      class: 'tube-glass',
      d: 'M12 28 L64 28 M14 28 L14 140 A24 24 0 0 0 62 140 L62 28',
      fill: 'none',
      stroke: '#9f998c',
      'stroke-width': 1.65,
      'stroke-linecap': 'round',
      'stroke-linejoin': 'round'
    }));

    // Subtle frosted lip ring
    svg.appendChild(svgEl('rect', {
      x: 10, y: 23, width: 56, height: 6, rx: 3,
      fill: '#fbf9f4',
      stroke: '#a7a194',
      'stroke-width': 1.2
    }));

    // Satin vertical reflection
    svg.appendChild(svgEl('path', {
      d: 'M20 34 L20 134 A17 17 0 0 0 26 148',
      fill: 'none',
      stroke: 'rgba(255,255,255,0.62)',
      'stroke-width': 2.2,
      'stroke-linecap': 'round'
    }));

    // Hinoki wood stopper when tube is complete (calm completion delight)
    if (engine.isTubeComplete(tube)) {
      const stopper = svgEl('g', { class: 'stopper-group' });
      stopper.appendChild(svgEl('path', {
        d: 'M19 8 L57 8 L55 24 L21 24 Z',
        fill: '#cbb699',
        stroke: '#9d896d',
        'stroke-width': 1.35,
        'stroke-linejoin': 'round'
      }));
      stopper.appendChild(svgEl('line', {
        x1: 25, y1: 14, x2: 51, y2: 14,
        stroke: 'rgba(255,255,255,0.4)', 'stroke-width': 1.1
      }));
      svg.appendChild(stopper);
    }

    return svg;
  }

  function animatePourArc(fromIdx, toIdx, colorIdx) {
    if (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const fromBtn = board.children[fromIdx];
    const toBtn = board.children[toIdx];
    if (!fromBtn || !toBtn) return;
    const stageRect = stage.getBoundingClientRect();
    const a = fromBtn.getBoundingClientRect();
    const b = toBtn.getBoundingClientRect();
    const x1 = a.left + a.width / 2 - stageRect.left;
    const y1 = a.top + 26 - stageRect.top;
    const x2 = b.left + b.width / 2 - stageRect.left;
    const y2 = b.top + 36 - stageRect.top;
    const midX = (x1 + x2) / 2;
    const peakY = Math.min(y1, y2) - 28;

    pourLayer.setAttribute('viewBox', `0 0 ${Math.max(1, stageRect.width)} ${Math.max(1, stageRect.height)}`);
    pourLayer.replaceChildren();
    const path = svgEl('path', {
      class: 'pour-stream',
      d: `M${x1.toFixed(1)} ${y1.toFixed(1)} Q${midX.toFixed(1)} ${peakY.toFixed(1)} ${x2.toFixed(1)} ${y2.toFixed(1)}`,
      stroke: SAND_HEX[colorIdx] || '#6b8199',
      'stroke-width': '6.5',
      'stroke-dasharray': '72'
    });
    pourLayer.appendChild(path);
    if (pourTimer) clearTimeout(pourTimer);
    pourTimer = setTimeout(() => {
      pourLayer.replaceChildren();
    }, 340);
  }

  function handleTubeClick(idx) {
    if (isSolvedNow) return;
    const clicked = state.tubes[idx];
    if (!clicked) return;

    if (selectedIdx === null) {
      if (clicked.length === 0 || engine.isTubeComplete(clicked)) return;
      selectedIdx = idx;
      hintPair = null;
      playTone('select');
      render();
      return;
    }

    if (selectedIdx === idx) {
      selectedIdx = null;
      render();
      return;
    }

    if (engine.canPour(state.tubes, selectedIdx, idx)) {
      const fromIdx = selectedIdx;
      const snapshot = { tubes: engine.cloneTubes(state.tubes), moves: state.moves };
      const res = engine.pourMove(state.tubes, fromIdx, idx);
      if (!res) return;

      const fromBtn = board.children[fromIdx];
      const toBtn = board.children[idx];
      let tiltDir = idx > fromIdx ? 12 : -12;
      if (fromBtn && toBtn) {
        const a = fromBtn.getBoundingClientRect();
        const b = toBtn.getBoundingClientRect();
        const dx = (b.left + b.width / 2) - (a.left + a.width / 2);
        if (Math.abs(dx) > 2) tiltDir = dx > 0 ? 12 : -12;
      }

      state.undoStack.push(snapshot);
      state.tubes = res.tubes;
      state.moves += 1;
      selectedIdx = null;
      hintPair = null;
      lastPourIdx = fromIdx;
      lastPourDir = tiltDir;
      statusKey = '';
      statusTone = '';

      isSolvedNow = engine.isSolved(state.tubes);
      if (isSolvedNow) {
        const badge = state.mode === 'daily' ? state.dateStr + ':' + state.tubeCount : 'free:' + state.seedCode + ':' + state.tubeCount;
        if (!state.solvedDates.includes(badge)) state.solvedDates.push(badge);
        playTone('complete');
      } else if (res.completedTarget) {
        playTone('complete');
      } else {
        playTone('pour');
      }

      safeSaveState();
      render();
      animatePourArc(fromIdx, idx, res.color);
      lastPourIdx = null;
      return;
    }

    // Smooth one-tap switching to another non-empty incomplete tube
    if (clicked.length > 0 && !engine.isTubeComplete(clicked)) {
      selectedIdx = idx;
      hintPair = null;
      playTone('select');
      render();
    } else {
      statusKey = 'invalidMove';
      statusTone = 'warn';
      playTone('invalid');
      renderStatus();
    }
  }

  function renderStatus() {
    statusBanner.classList.remove('is-solved', 'is-warn');
    if (isSolvedNow) {
      statusBanner.classList.add('is-solved');
      if (state.minHintLen > 0) {
        const key = state.moves <= state.minHintLen ? 'solvedSummaryPerfect' : 'solvedSummaryPar';
        statusText.textContent = formatMsg(key, { moves: state.moves, par: state.minHintLen });
      } else {
        statusText.textContent = formatMsg('solvedSummary', { moves: state.moves });
      }
      solvedActions.hidden = false;
      return;
    }
    solvedActions.hidden = true;
    if (statusKey) {
      statusText.textContent = t(statusKey);
      if (statusTone === 'warn') statusBanner.classList.add('is-warn');
    } else {
      statusText.textContent = '';
    }
  }

  function render() {
    stage.dataset.tubes = String(state.tubeCount);

    el('modeDaily').setAttribute('aria-pressed', String(state.mode === 'daily'));
    el('modeFree').setAttribute('aria-pressed', String(state.mode === 'free'));
    const dailyCheck = el('dailyCheck');
    if (dailyCheck) {
      const todayKey = engine.todayDateStr() + ':' + state.tubeCount;
      dailyCheck.hidden = !state.solvedDates.includes(todayKey);
    }
    for (const n of engine.ALLOWED_TUBE_COUNTS) {
      el('tubes' + n).setAttribute('aria-pressed', String(state.tubeCount === n));
    }

    el('seedLabel').textContent = state.mode === 'daily'
      ? state.dateStr.slice(5)
      : '#' + state.seedCode;
    el('movesValue').textContent = String(state.moves);
    el('undoBtn').disabled = state.undoStack.length === 0;
    el('hintBtn').disabled = isSolvedNow;
    el('resetBtn').disabled = state.moves === 0 && !selectedIdx && !hintPair;
    el('soundToggle').checked = Boolean(state.prefs.sound);
    el('symbolsToggle').checked = Boolean(state.prefs.symbols);

    board.replaceChildren();
    state.tubes.forEach((tube, idx) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'tube-btn';
      btn.dataset.index = String(idx);
      btn.setAttribute('aria-label', describeTube(tube, idx));
      btn.setAttribute('aria-pressed', String(selectedIdx === idx));
      if (selectedIdx === idx) btn.classList.add('is-selected');
      if (engine.isTubeComplete(tube)) btn.classList.add('is-complete');
      if (hintPair && hintPair[0] === idx) btn.classList.add('is-hint-from');
      if (hintPair && hintPair[1] === idx) btn.classList.add('is-hint-to');
      if (lastPourIdx === idx) {
        btn.classList.add('is-pouring');
        btn.style.setProperty('--tilt-dir', lastPourDir + 'deg');
      }
      btn.appendChild(buildTubeSvg(tube, idx));
      const shadow = document.createElement('span');
      shadow.className = 'tube-shadow';
      shadow.setAttribute('aria-hidden', 'true');
      btn.appendChild(shadow);
      btn.addEventListener('click', () => handleTubeClick(idx));
      board.appendChild(btn);
    });

    renderStatus();
  }

  function applyRichRule(node, key) {
    const raw = t(key);
    node.replaceChildren();
    const parts = raw.split(/\*\*([^*]+)\*\*/g);
    parts.forEach((part, i) => {
      if (i % 2 === 1) {
        const strong = document.createElement('strong');
        strong.textContent = part;
        node.appendChild(strong);
      } else if (part) {
        node.appendChild(document.createTextNode(part));
      }
    });
  }

  function translate() {
    const code = activeLang();
    const dict = messages[code] || messages.en;
    document.documentElement.lang = code;
    document.documentElement.dir = code === 'ar' ? 'rtl' : 'ltr';
    document.title = dict.appName;
    language.options[0].textContent = dict.auto;
    language.value = choice || 'auto';

    el('language').setAttribute('aria-label', dict.language);
    el('help').setAttribute('aria-label', dict.help);
    el('close').setAttribute('aria-label', dict.close);
    el('shareBtn').setAttribute('aria-label', dict.shareAction);

    for (const node of document.querySelectorAll('[data-text]')) {
      const key = node.dataset.text;
      if (key.startsWith('rule')) applyRichRule(node, key);
      else node.textContent = t(key);
    }

    const fb = el('feedback');
    if (fb) {
      const ver = typeof RELEASE === 'string' ? RELEASE : 'v001';
      const params = new URLSearchParams({ app: 'sand-sort', v: ver, lang: code });
      fb.setAttribute('href', 'https://peterkuo.github.io/webApps/feedback/?' + params.toString());
    }

    render();
  }

  function buildShareUrl() {
    const hash = engine.formatShareHash({
      mode: state.mode,
      dateStr: state.dateStr,
      seedCode: state.seedCode,
      tubeCount: state.tubeCount
    });
    const base = /^https?:$/.test(location.protocol)
      ? location.origin + location.pathname
      : CANONICAL_URL;
    return base + hash;
  }

  async function shareCurrent() {
    const shareUrl = buildShareUrl();
    const label = state.mode === 'daily'
      ? formatMsg('shareDailyText', { date: state.dateStr, tubes: state.tubeCount })
      : formatMsg('shareFreeText', { seed: state.seedCode, tubes: state.tubeCount });
    let shareText = label;
    if (isSolvedNow) {
      shareText = state.minHintLen > 0
        ? formatMsg('shareSolvedParText', { moves: state.moves, par: state.minHintLen, label })
        : formatMsg('shareSolvedText', { moves: state.moves, label });
    }
    const fullText = shareText + '\n' + shareUrl;

    if (navigator.share) {
      try {
        await navigator.share({ title: t('appName'), text: shareText, url: shareUrl });
        return;
      } catch (err) {
        if (err && err.name === 'AbortError') return;
      }
    }
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        await navigator.clipboard.writeText(fullText);
        showToast(t('shareCopied'));
        return;
      }
    } catch {}
    // Fallback selection copy
    try {
      const ta = document.createElement('textarea');
      ta.value = fullText;
      ta.setAttribute('readonly', '');
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      const ok = document.execCommand('copy');
      ta.remove();
      showToast(ok ? t('shareCopied') : shareUrl);
    } catch {
      showToast(shareUrl);
    }
  }

  function handleUndo() {
    if (state.undoStack.length === 0) return;
    const prev = state.undoStack.pop();
    if (prev.initialTubes && prev.tubeCount) {
      state.mode = prev.mode === 'free' ? 'free' : 'daily';
      state.dateStr = prev.dateStr || engine.todayDateStr();
      state.seedCode = prev.seedCode || state.dateStr;
      state.tubeCount = engine.sanitizeTubeCount(prev.tubeCount);
      state.initialTubes = engine.cloneTubes(prev.initialTubes);
      state.minHintLen = Number.isInteger(prev.minHintLen) ? prev.minHintLen : 0;
      syncUrlHash();
    }
    state.tubes = engine.cloneTubes(prev.tubes);
    state.moves = prev.moves;
    selectedIdx = null;
    hintPair = null;
    statusKey = '';
    statusTone = '';
    isSolvedNow = engine.isSolved(state.tubes);
    safeSaveState();
    render();
  }

  function handleHint() {
    if (isSolvedNow) return;
    const res = engine.getHint(state.tubes);
    if (res.status === 'deadend') {
      hintPair = null;
      statusKey = 'deadEndHint';
      statusTone = 'warn';
      render();
      return;
    }
    if (res.move) {
      hintPair = res.move;
      selectedIdx = res.move[0];
      statusKey = 'hintShown';
      statusTone = '';
      render();
    }
  }

  function handleReset() {
    if (state.moves === 0 && !selectedIdx && !hintPair) return;
    if (state.moves > 0) {
      state.undoStack.push({ tubes: engine.cloneTubes(state.tubes), moves: state.moves });
    }
    state.tubes = engine.cloneTubes(state.initialTubes);
    state.moves = 0;
    selectedIdx = null;
    hintPair = null;
    statusKey = 'resetDone';
    statusTone = '';
    isSolvedNow = false;
    safeSaveState();
    render();
  }

  function startPuzzleProtected(opts) {
    const hasActiveProgress = state.moves > 0 && !isSolvedNow;
    if (hasActiveProgress) {
      pushBoardSnapshot(true);
    }
    startPuzzle({
      ...opts,
      keepUndo: hasActiveProgress,
      initialStatusKey: hasActiveProgress ? 'newPuzzleUndoHint' : ''
    });
  }

  function handleNewPuzzle() {
    const newSeed = engine.randomSeedCode();
    startPuzzleProtected({
      mode: 'free',
      dateStr: engine.todayDateStr(),
      seedCode: newSeed,
      tubeCount: state.tubeCount
    });
  }

  function applyHashFromLocation() {
    const hashParams = engine.parseShareHash(location.hash);
    if (!hashParams || (!hashParams.mode && !hashParams.tubeCount)) return;
    startPuzzleProtected({
      mode: hashParams.mode || state.mode,
      dateStr: hashParams.dateStr || engine.todayDateStr(),
      seedCode: hashParams.seedCode || engine.randomSeedCode(),
      tubeCount: hashParams.tubeCount || state.tubeCount
    });
  }

  function wireControls() {
    el('version').textContent = RELEASE;
    language.add(new Option('', 'auto'));
    for (const [code, dict] of Object.entries(messages)) {
      language.add(new Option(dict.name, code));
    }

    language.addEventListener('change', () => {
      choice = matchLanguage(language.value);
      try {
        if (choice) localStorage.setItem(LANG_KEY, choice);
        else localStorage.removeItem(LANG_KEY);
      } catch {}
      if (location.protocol !== 'file:') {
        const url = new URL(location.href);
        url.searchParams.delete('lang');
        history.replaceState(null, '', url);
      }
      translate();
    });

    window.addEventListener('languagechange', () => {
      if (!choice) translate();
    });

    el('help').addEventListener('click', () => {
      if (typeof dialog.showModal === 'function') dialog.showModal();
    });

    el('shareBtn').addEventListener('click', shareCurrent);
    el('solvedShare').addEventListener('click', shareCurrent);
    el('solvedNext').addEventListener('click', handleNewPuzzle);

    el('modeDaily').addEventListener('click', () => {
      const today = engine.todayDateStr();
      if (state.mode === 'daily' && state.dateStr === today) return;
      startPuzzleProtected({ mode: 'daily', dateStr: today, tubeCount: state.tubeCount });
    });

    el('modeFree').addEventListener('click', () => {
      if (state.mode === 'free') return;
      startPuzzleProtected({ mode: 'free', seedCode: engine.randomSeedCode(), tubeCount: state.tubeCount });
    });

    for (const n of engine.ALLOWED_TUBE_COUNTS) {
      el('tubes' + n).addEventListener('click', () => {
        if (state.tubeCount === n) return;
        startPuzzleProtected({
          mode: state.mode,
          dateStr: state.mode === 'daily' ? engine.todayDateStr() : state.dateStr,
          seedCode: state.mode === 'free' ? engine.randomSeedCode() : '',
          tubeCount: n
        });
      });
    }

    window.addEventListener('hashchange', applyHashFromLocation);

    el('undoBtn').addEventListener('click', handleUndo);
    el('hintBtn').addEventListener('click', handleHint);
    el('resetBtn').addEventListener('click', handleReset);
    el('newBtn').addEventListener('click', handleNewPuzzle);

    el('soundToggle').addEventListener('change', event => {
      state.prefs.sound = Boolean(event.target.checked);
      safeSaveState();
      if (state.prefs.sound) playTone('select');
    });

    el('symbolsToggle').addEventListener('change', event => {
      state.prefs.symbols = Boolean(event.target.checked);
      safeSaveState();
      render();
    });

    el('recoverBtn').addEventListener('click', () => {
      try { localStorage.removeItem(STATE_KEY); } catch {}
      errorEscape.hidden = true;
      startPuzzle({ mode: 'daily', dateStr: engine.todayDateStr(), tubeCount: 7 });
      translate();
    });

    document.addEventListener('keydown', event => {
      if (dialog.open) return;
      if (event.target && /^(INPUT|SELECT|TEXTAREA)$/.test(event.target.tagName)) return;
      if (event.key === '?' || (event.key === '/' && event.shiftKey)) {
        event.preventDefault();
        if (typeof dialog.showModal === 'function') dialog.showModal();
      } else if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'z') {
        event.preventDefault();
        handleUndo();
      } else if (event.key === 'Escape' && selectedIdx !== null) {
        selectedIdx = null;
        render();
      } else if (!event.ctrlKey && !event.metaKey && !event.altKey) {
        if (/^[1-8]$/.test(event.key)) {
          const idx = Number(event.key) - 1;
          if (idx < state.tubes.length) handleTubeClick(idx);
        } else if (event.key.toLowerCase() === 'h') {
          handleHint();
        } else if (event.key.toLowerCase() === 'r') {
          handleReset();
        }
      }
    });

    window.addEventListener('error', () => {
      errorEscape.hidden = false;
    });
    window.addEventListener('unhandledrejection', () => {
      errorEscape.hidden = false;
    });
  }

  // Expose minimal guard for site.js manual update flow
  window.sandSortHasProgress = () => state.moves > 0 && !isSolvedNow;

  function boot() {
    wireControls();
    const saved = safeLoadState();
    const hashParams = engine.parseShareHash(location.hash);

    if (hashParams && (hashParams.mode || hashParams.tubeCount)) {
      if (saved) state.prefs = saved.prefs;
      if (saved) state.solvedDates = saved.solvedDates;
      startPuzzle({
        mode: hashParams.mode || (saved ? saved.mode : 'daily'),
        dateStr: hashParams.dateStr || engine.todayDateStr(),
        seedCode: hashParams.seedCode || engine.randomSeedCode(),
        tubeCount: hashParams.tubeCount || (saved ? saved.tubeCount : 7)
      });
    } else if (saved) {
      state = saved;
      isSolvedNow = engine.isSolved(state.tubes);
      // If daily puzzle from previous day and user hasn't started moving, quietly advance to today
      if (state.mode === 'daily' && state.dateStr !== engine.todayDateStr() && state.moves === 0) {
        startPuzzle({ mode: 'daily', dateStr: engine.todayDateStr(), tubeCount: state.tubeCount });
      }
    } else {
      startPuzzle({ mode: 'daily', dateStr: engine.todayDateStr(), tubeCount: 7 });
    }

    translate();
  }

  boot();
})();

;(() => {
  const b = typeof document !== 'undefined' && document.getElementById('helpShareApp');
  if (!b || b.dataset.boundShareApp) return;
  b.dataset.boundShareApp = '1';
  b.addEventListener('click', async () => {
    const u = (location.protocol === 'http:' || location.protocol === 'https:') ? (location.origin + location.pathname) : location.href;
    const title = document.title || '';
    try {
      if (navigator.share) { await navigator.share({ title, url: u }); return; }
    } catch (e) { if (e && e.name === 'AbortError') return; }
    try { await navigator.clipboard.writeText(u); } catch { window.prompt('URL', u); }
  });
})();
