'use strict';

const SandSortEngine = (() => {
  const CAPACITY = 4;
  const ALLOWED_TUBE_COUNTS = [6, 7, 8];
  const COLOR_KEYS = ['clay', 'sage', 'mist', 'ochre', 'plum', 'pebble'];
  const SEED_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

  function hashString(text) {
    let h = 2166136261 >>> 0;
    const s = String(text || '');
    for (let i = 0; i < s.length; i++) {
      h ^= s.charCodeAt(i);
      h = Math.imul(h, 16777619) >>> 0;
    }
    return h >>> 0;
  }

  function createRng(seed) {
    let state = (seed >>> 0) || 1;
    return () => {
      state = (state + 0x6d2b79f5) >>> 0;
      let t = state;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function sanitizeTubeCount(value) {
    const n = Number(value);
    return ALLOWED_TUBE_COUNTS.includes(n) ? n : 7;
  }

  function todayDateStr(now = new Date()) {
    const y = now.getFullYear();
    const m = String(now.getMonth() + 1).padStart(2, '0');
    const d = String(now.getDate()).padStart(2, '0');
    return y + '-' + m + '-' + d;
  }

  function isValidDateStr(value) {
    if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
    const [y, m, d] = value.split('-').map(Number);
    if (y < 2020 || y > 2100 || m < 1 || m > 12 || d < 1 || d > 31) return false;
    const dt = new Date(Date.UTC(y, m - 1, d));
    return dt.getUTCFullYear() === y && dt.getUTCMonth() === m - 1 && dt.getUTCDate() === d;
  }

  function sanitizeSeedCode(value) {
    if (typeof value !== 'string') return '';
    const clean = value.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 8);
    return clean.length >= 4 ? clean : '';
  }

  function randomSeedCode(rng = Math.random) {
    let out = '';
    for (let i = 0; i < 6; i++) {
      out += SEED_ALPHABET[Math.floor(rng() * SEED_ALPHABET.length)];
    }
    return out;
  }

  function cloneTubes(tubes) {
    return tubes.map(t => t.slice());
  }

  function isTubeUniform(tube) {
    if (tube.length <= 1) return true;
    const first = tube[0];
    for (let i = 1; i < tube.length; i++) {
      if (tube[i] !== first) return false;
    }
    return true;
  }

  function isTubeComplete(tube) {
    return tube.length === CAPACITY && isTubeUniform(tube);
  }

  function countCompleteTubes(tubes) {
    let count = 0;
    for (let i = 0; i < tubes.length; i++) {
      if (isTubeComplete(tubes[i])) count++;
    }
    return count;
  }

  function isSolved(tubes) {
    for (let i = 0; i < tubes.length; i++) {
      const t = tubes[i];
      if (t.length === 0) continue;
      if (!isTubeComplete(t)) return false;
    }
    return true;
  }

  function topRunLength(tube) {
    if (tube.length === 0) return 0;
    const color = tube[tube.length - 1];
    let count = 1;
    for (let i = tube.length - 2; i >= 0; i--) {
      if (tube[i] === color) count++;
      else break;
    }
    return count;
  }

  function canPour(tubes, fromIdx, toIdx) {
    if (fromIdx === toIdx) return false;
    const from = tubes[fromIdx];
    const to = tubes[toIdx];
    if (!from || !to) return false;
    if (from.length === 0 || to.length >= CAPACITY) return false;
    if (to.length === 0) return true;
    return to[to.length - 1] === from[from.length - 1];
  }

  function pourMove(tubes, fromIdx, toIdx) {
    if (!canPour(tubes, fromIdx, toIdx)) return null;
    const next = cloneTubes(tubes);
    const from = next[fromIdx];
    const to = next[toIdx];
    const color = from[from.length - 1];
    const run = topRunLength(from);
    const space = CAPACITY - to.length;
    const amount = Math.min(run, space);
    for (let i = 0; i < amount; i++) {
      to.push(from.pop());
    }
    return {
      tubes: next,
      from: fromIdx,
      to: toIdx,
      color,
      amount,
      completedTarget: isTubeComplete(to)
    };
  }

  function canonicalKey(tubes) {
    const parts = new Array(tubes.length);
    for (let i = 0; i < tubes.length; i++) {
      parts[i] = tubes[i].join(',');
    }
    parts.sort();
    return parts.join('|');
  }

  function isPointlessMove(tubes, fromIdx, toIdx) {
    const from = tubes[fromIdx];
    const to = tubes[toIdx];
    // Pouring a single-color tube into an empty tube creates an identical state.
    if (to.length === 0 && isTubeUniform(from)) return true;
    // Pouring into a tube that is already complete is impossible (full), handled by canPour.
    // Avoid moving a contiguous color run from a tube onto a matching tube only to break nothing
    // when both are purely uniform and destination cannot hold all of source (causes needless swap).
    if (to.length > 0 && isTubeUniform(from) && isTubeUniform(to)) {
      if (from.length + to.length > CAPACITY) {
        return false; // Sometimes needed to condense a full stack
      }
    }
    return false;
  }

  function listMoves(tubes) {
    const moves = [];
    let seenEmptyTarget = false;
    for (let i = 0; i < tubes.length; i++) {
      const from = tubes[i];
      if (from.length === 0 || isTubeComplete(from)) continue;
      const fromColor = from[from.length - 1];
      const fromRun = topRunLength(from);
      seenEmptyTarget = false;
      for (let j = 0; j < tubes.length; j++) {
        if (i === j) continue;
        const to = tubes[j];
        if (to.length >= CAPACITY) continue;
        if (to.length === 0) {
          if (seenEmptyTarget || isTubeUniform(from)) continue;
          seenEmptyTarget = true;
          moves.push([i, j, 1]); // lower priority
        } else if (to[to.length - 1] === fromColor) {
          const space = CAPACITY - to.length;
          const amount = Math.min(fromRun, space);
          let score = 2;
          if (to.length + amount === CAPACITY && isTubeUniform(to)) score = 6; // completes a tube
          else if (isTubeUniform(to)) score = 4; // builds clean uniform stack
          else if (fromRun <= space) score = 3; // uncovers layer below
          moves.push([i, j, score]);
        }
      }
    }
    moves.sort((a, b) => b[2] - a[2]);
    return moves;
  }

  function hasAnyLegalMove(tubes) {
    for (let i = 0; i < tubes.length; i++) {
      if (tubes[i].length === 0) continue;
      for (let j = 0; j < tubes.length; j++) {
        if (canPour(tubes, i, j)) return true;
      }
    }
    return false;
  }

  function solvePuzzle(startTubes, maxNodes = 45000) {
    if (isSolved(startTubes)) return { solved: true, path: [], nodes: 0, exhausted: false };

    // True shortest-path BFS with canonical state deduplication and parent pointers.
    // Because every hint returns the strictly shortest remaining path, repeated hints
    // can never oscillate between equivalent states.
    const startKey = canonicalKey(startTubes);
    const visited = new Set([startKey]);
    const queue = [{ tubes: cloneTubes(startTubes), parent: -1, move: null }];
    let head = 0;

    while (head < queue.length && head < maxNodes) {
      const idx = head++;
      const current = queue[idx];
      const moves = listMoves(current.tubes);
      for (let m = 0; m < moves.length; m++) {
        const [from, to] = moves[m];
        if (isPointlessMove(current.tubes, from, to)) continue;
        const result = pourMove(current.tubes, from, to);
        if (!result) continue;
        if (isSolved(result.tubes)) {
          const path = [[from, to]];
          let p = idx;
          while (p > 0) {
            path.push(queue[p].move);
            p = queue[p].parent;
          }
          path.reverse();
          return { solved: true, path, nodes: head, exhausted: false };
        }
        const key = canonicalKey(result.tubes);
        if (visited.has(key)) continue;
        visited.add(key);
        queue.push({ tubes: result.tubes, parent: idx, move: [from, to] });
      }
    }

    return {
      solved: false,
      path: [],
      nodes: head,
      exhausted: head >= queue.length
    };
  }

  function getHint(tubes, maxNodes = 45000) {
    if (isSolved(tubes)) return { status: 'solved', move: null };
    const result = solvePuzzle(tubes, maxNodes);
    if (result.solved && result.path.length > 0) {
      return { status: 'move', move: result.path[0], remaining: result.path.length };
    }
    if (result.exhausted) {
      return { status: 'deadend', move: null };
    }
    // Budget fallback: offer a constructive non-pointless legal move if one exists
    const moves = listMoves(tubes);
    if (moves.length > 0) {
      return { status: 'heuristic', move: [moves[0][0], moves[0][1]] };
    }
    return { status: 'deadend', move: null };
  }

  function buildSolvedTubes(tubeCount) {
    const colorCount = tubeCount - 2;
    const tubes = [];
    for (let c = 0; c < colorCount; c++) {
      tubes.push(new Array(CAPACITY).fill(c));
    }
    tubes.push([]);
    tubes.push([]);
    return tubes;
  }

  function countMixedTubes(tubes) {
    let mixed = 0;
    for (let i = 0; i < tubes.length; i++) {
      if (tubes[i].length > 0 && !isTubeUniform(tubes[i])) mixed++;
    }
    return mixed;
  }

  function hasAdjacentPairExcess(tubes) {
    // Reject overly trivial boards where >= 2 tubes have a 3-run already
    let tripleCount = 0;
    for (let i = 0; i < tubes.length; i++) {
      const t = tubes[i];
      if (t.length === 0) continue;
      if (isTubeUniform(t)) return true;
      let run = 1;
      for (let k = 1; k < t.length; k++) {
        if (t[k] === t[k - 1]) {
          run++;
          if (run >= 3) tripleCount++;
        } else {
          run = 1;
        }
      }
    }
    return tripleCount >= 2;
  }

  function buildRandomDeal(tubeCount, rng) {
    const colorCount = tubeCount - 2;
    const pool = [];
    for (let c = 0; c < colorCount; c++) {
      for (let k = 0; k < CAPACITY; k++) pool.push(c);
    }
    for (let i = pool.length - 1; i > 0; i--) {
      const j = Math.floor(rng() * (i + 1));
      const tmp = pool[i];
      pool[i] = pool[j];
      pool[j] = tmp;
    }
    const tubes = [];
    for (let t = 0; t < colorCount; t++) {
      tubes.push(pool.slice(t * CAPACITY, (t + 1) * CAPACITY));
    }
    tubes.push([]);
    tubes.push([]);
    return tubes;
  }

  function reverseShuffleFallback(tubeCount, rng) {
    // Mathematically guaranteed solvable reverse moves:
    // Moving m units of color X from B to A is always reversible when B becomes empty
    // or B's new top remains color X.
    const tubes = buildSolvedTubes(tubeCount);
    const steps = 40 + tubeCount * 6;
    for (let s = 0; s < steps; s++) {
      const candidates = [];
      for (let b = 0; b < tubes.length; b++) {
        const sourceTube = tubes[b];
        if (sourceTube.length === 0) continue;
        const run = topRunLength(sourceTube);
        const maxM = sourceTube.length === run ? run : run - 1;
        if (maxM < 1) continue;
        for (let a = 0; a < tubes.length; a++) {
          if (a === b) continue;
          const space = CAPACITY - tubes[a].length;
          if (space >= 1) {
            candidates.push([b, a, Math.min(maxM, space)]);
          }
        }
      }
      if (!candidates.length) break;
      const [b, a, cap] = candidates[Math.floor(rng() * candidates.length)];
      const m = 1 + Math.floor(rng() * Math.min(cap, 2));
      for (let k = 0; k < m; k++) tubes[a].push(tubes[b].pop());
    }
    return tubes;
  }

  function generatePuzzle({ mode = 'daily', dateStr = todayDateStr(), seedCode = '', tubeCount = 7 } = {}) {
    const cleanTubes = sanitizeTubeCount(tubeCount);
    const cleanMode = mode === 'free' ? 'free' : 'daily';
    const cleanDate = isValidDateStr(dateStr) ? dateStr : todayDateStr();
    const cleanSeed = cleanMode === 'free'
      ? (sanitizeSeedCode(seedCode) || randomSeedCode())
      : cleanDate;

    const baseKey = cleanMode === 'daily'
      ? 'sand-sort:daily:' + cleanDate + ':' + cleanTubes
      : 'sand-sort:free:' + cleanSeed + ':' + cleanTubes;
    const rng = createRng(hashString(baseKey));
    const colorCount = cleanTubes - 2;

    let chosen = null;
    let solution = null;

    for (let attempt = 0; attempt < 60; attempt++) {
      const candidate = buildRandomDeal(cleanTubes, rng);
      if (isSolved(candidate)) continue;
      if (countMixedTubes(candidate) < colorCount) continue;
      if (hasAdjacentPairExcess(candidate)) continue;
      const res = solvePuzzle(candidate, 25000);
      if (res.solved && res.path.length >= colorCount + 4) {
        chosen = candidate;
        solution = res.path;
        break;
      }
    }

    if (!chosen) {
      // Second pass relaxing triple-run check
      for (let attempt = 0; attempt < 40; attempt++) {
        const candidate = buildRandomDeal(cleanTubes, rng);
        if (isSolved(candidate) || countMixedTubes(candidate) < Math.max(2, colorCount - 1)) continue;
        const res = solvePuzzle(candidate, 35000);
        if (res.solved) {
          chosen = candidate;
          solution = res.path;
          break;
        }
      }
    }

    if (!chosen) {
      chosen = reverseShuffleFallback(cleanTubes, rng);
      const res = solvePuzzle(chosen, 30000);
      solution = res.solved ? res.path : [];
    }

    const colorKeys = COLOR_KEYS.slice(0, colorCount);
    return {
      mode: cleanMode,
      dateStr: cleanDate,
      seedCode: cleanSeed,
      tubeCount: cleanTubes,
      colorCount,
      colorKeys,
      tubes: chosen,
      minHintLen: solution ? solution.length : 0
    };
  }

  function parseShareHash(hashText) {
    const raw = String(hashText || '').replace(/^#/, '');
    if (!raw) return null;
    const params = new URLSearchParams(raw);
    const tubeRaw = params.get('tubes');
    const tubeCount = tubeRaw ? sanitizeTubeCount(tubeRaw) : null;
    const daily = params.get('daily');
    if (daily && isValidDateStr(daily)) {
      return { mode: 'daily', dateStr: daily, seedCode: daily, tubeCount };
    }
    const seed = sanitizeSeedCode(params.get('seed'));
    if (seed) {
      return { mode: 'free', dateStr: todayDateStr(), seedCode: seed, tubeCount };
    }
    if (tubeCount) {
      return { mode: null, dateStr: null, seedCode: null, tubeCount };
    }
    return null;
  }

  function formatShareHash({ mode, dateStr, seedCode, tubeCount }) {
    const params = new URLSearchParams();
    if (mode === 'daily') {
      params.set('daily', isValidDateStr(dateStr) ? dateStr : todayDateStr());
    } else {
      params.set('seed', sanitizeSeedCode(seedCode) || randomSeedCode());
    }
    params.set('tubes', String(sanitizeTubeCount(tubeCount)));
    return '#' + params.toString();
  }

  function isValidBoardState(tubes, tubeCount) {
    if (!Array.isArray(tubes) || tubes.length !== tubeCount) return false;
    const colorCount = tubeCount - 2;
    const counts = new Array(colorCount).fill(0);
    for (let i = 0; i < tubes.length; i++) {
      const t = tubes[i];
      if (!Array.isArray(t) || t.length > CAPACITY) return false;
      for (let j = 0; j < t.length; j++) {
        const c = t[j];
        if (!Number.isInteger(c) || c < 0 || c >= colorCount) return false;
        counts[c]++;
      }
    }
    return counts.every(n => n === CAPACITY);
  }

  return {
    CAPACITY,
    ALLOWED_TUBE_COUNTS,
    COLOR_KEYS,
    hashString,
    createRng,
    sanitizeTubeCount,
    todayDateStr,
    isValidDateStr,
    sanitizeSeedCode,
    randomSeedCode,
    cloneTubes,
    isTubeUniform,
    isTubeComplete,
    countCompleteTubes,
    isSolved,
    topRunLength,
    canPour,
    pourMove,
    canonicalKey,
    hasAnyLegalMove,
    solvePuzzle,
    getHint,
    generatePuzzle,
    parseShareHash,
    formatShareHash,
    isValidBoardState
  };
})();

if (typeof module !== 'undefined') module.exports = SandSortEngine;
