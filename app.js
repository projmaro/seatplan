/* =========================================================
   오늘은 자리바꾸는 날 - 초등학교 자리 배치 프로그램
   ========================================================= */
(() => {
  'use strict';

  /* ---------------- 기본 값 ---------------- */
  const STORE_KEY = 'seatplan.v1';
  const TITLE = '오늘은 자리바꾸는 날';
  const TITLE_COLORS = ['#ff5c8a', '#ff9f1c', '#f2b705', '#2ec4b6', '#3a86ff', '#9b5de5'];
  const CHARACTERS = ['🐶', '🐱', '🐰', '🦊', '🐻', '🐼', '🐨', '🐯', '🦁', '🐮', '🐷', '🐸',
    '🐵', '🐧', '🐥', '🦄', '🐹', '🐭', '🐙', '🦖', '🐳', '🐬', '🦉', '🐝', '🐞', '🦋',
    '🐢', '🦔', '🐺', '🦒', '🦝', '🐲', '🦕', '🐠', '🦀', '🐣'];
  const CAR_COLORS = [
    ['#ff6b8b', '#d9466a'], ['#ffb627', '#d98e00'], ['#4ecdc4', '#2ba59c'], ['#5b8def', '#3a68c4'],
    ['#9b6bff', '#7647d6'], ['#7bd389', '#4fae5f'], ['#ff8c42', '#d96a1f'], ['#f25f5c', '#c73e3b'],
    ['#45b7e8', '#2290c0'], ['#f78fd0', '#d066a8'], ['#b5d943', '#8fb020'], ['#ffd23f', '#d9ad12'],
  ];
  const GROUP_COLORS = ['#ff7aa2', '#ffad1f', '#3cc9a8', '#4fa9ff', '#9d7bff', '#ff8f45', '#6cc77b', '#f27fcb'];
  const SPEEDS = {
    slow:   { v: 2.4, gap: 1150, turn: 0.28, park: 0.45 },
    normal: { v: 3.8, gap: 720,  turn: 0.2,  park: 0.35 },
    fast:   { v: 6.5, gap: 340,  turn: 0.12, park: 0.22 },
  };
  const LIMITS = { groups: [1, 8], perRow: [1, 4] };
  // 주차장 크기 단위 (1 = 자리 한 칸의 너비)
  const U = { M: 0.32, AISLE: 0.8, BOARD: 0.6, BOARD_GAP: 0.16, LABEL: 0.42, SLOT_H: 1.22, ROW_GAP: 0.1, ROAD_GAP: 0.18, ROAD: 0.95 };

  // 위에서 내려다본 자동차 (앞이 위쪽)
  const CAR_SVG = '<svg viewBox="0 0 60 90" aria-hidden="true">' +
    '<rect x="0.5" y="13" width="10" height="19" rx="4.5" fill="#2e2b3a"/>' +
    '<rect x="49.5" y="13" width="10" height="19" rx="4.5" fill="#2e2b3a"/>' +
    '<rect x="0.5" y="60" width="10" height="19" rx="4.5" fill="#2e2b3a"/>' +
    '<rect x="49.5" y="60" width="10" height="19" rx="4.5" fill="#2e2b3a"/>' +
    '<rect class="cb" x="5" y="3" width="50" height="84" rx="19"/>' +
    '<path d="M15 11 Q30 5 45 11" fill="none" stroke="rgba(255,255,255,.65)" stroke-width="3" stroke-linecap="round"/>' +
    '<circle cx="14" cy="10" r="4" fill="#fff7b0" stroke="rgba(0,0,0,.15)"/>' +
    '<circle cx="46" cy="10" r="4" fill="#fff7b0" stroke="rgba(0,0,0,.15)"/>' +
    '<path d="M12 27 Q30 18 48 27 L45 33 Q30 27 15 33 Z" fill="#c8ecff" stroke="rgba(0,0,0,.18)" stroke-width="1"/>' +
    '<rect x="11.5" y="32" width="37" height="34" rx="13" fill="#fff4dc" stroke="rgba(0,0,0,.15)" stroke-width="1.2"/>' +
    '<rect class="cd" x="15" y="70" width="30" height="7" rx="3.5"/>' +
    '<rect x="9" y="80.5" width="10" height="4" rx="2" fill="#ff5d5d"/>' +
    '<rect x="41" y="80.5" width="10" height="4" rx="2" fill="#ff5d5d"/>' +
    '</svg>';

  /* ---------------- 작은 도구들 ---------------- */
  const $ = (sel, root = document) => root.querySelector(sel);
  const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];
  const range = (n) => Array.from({ length: n }, (_, i) => i);
  const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const uid = () => 's' + Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
  const shuffle = (arr) => {
    const a = arr.slice();
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  };
  const seatKey = (r, g, p) => `${r}-${g}-${p}`;

  /* ---------------- 저장 / 불러오기 ---------------- */
  function loadData() {
    const def = { students: [], groups: 3, perRow: 2, speed: 'normal', sound: true, music: true };
    try {
      const raw = JSON.parse(localStorage.getItem(STORE_KEY) || 'null');
      if (!raw || typeof raw !== 'object') return def;
      const seen = new Set();
      const students = (Array.isArray(raw.students) ? raw.students : [])
        .filter((s) => s && typeof s.name === 'string' && s.name.trim())
        .map((s) => ({
          id: String(s.id || uid()),
          name: s.name.trim().slice(0, 20),
          pref: s.pref === 'front' || s.pref === 'back' ? s.pref : null,
        }))
        .filter((s) => (seen.has(s.id) ? false : (seen.add(s.id), true)));
      return {
        students,
        groups: clamp(parseInt(raw.groups, 10) || def.groups, ...LIMITS.groups),
        perRow: clamp(parseInt(raw.perRow, 10) || def.perRow, ...LIMITS.perRow),
        speed: SPEEDS[raw.speed] ? raw.speed : def.speed,
        sound: raw.sound !== false,
        music: raw.music !== false,
      };
    } catch (e) {
      return def;
    }
  }
  function save() {
    try { localStorage.setItem(STORE_KEY, JSON.stringify(state.data)); } catch (e) { /* 저장 공간 없음 */ }
  }

  const state = {
    data: loadData(),
    plan: null,      // 설정 기준으로 만든 자리 배치 { sig, arr }
    display: null,   // 홈 화면에 보여주는 배치 { arr, placed:Set }
    geo: null,       // 주차장 좌표 계산 결과
    anim: null,      // 진행 중인 애니메이션
    editingId: null, // 이름 수정 중인 학생
  };

  const studentById = (id) => state.data.students.find((s) => s.id === id);
  const speed = () => SPEEDS[state.data.speed] || SPEEDS.normal;

  /* =========================================================
     자리 배치 계산
     ========================================================= */
  function makeArrangement(students, G, P) {
    const n = students.length;
    const per = G * P;
    const R = Math.max(1, Math.ceil(n / per));
    const emptyCount = R * per - n;
    const seats = {};
    const taken = new Set();

    // 빈자리: 맨 뒷줄에서 1분단 쪽부터 비워 둠 → 뒷줄 학생은 마지막 분단 쪽에 앉음
    let e = 0;
    for (let g = 0; g < G && e < emptyCount; g++) {
      for (let p = 0; p < P && e < emptyCount; p++, e++) {
        const k = seatKey(R - 1, g, p);
        seats[k] = null;
        taken.add(k);
      }
    }
    const assign = (list, order) => {
      let i = 0;
      for (const k of order) {
        if (i >= list.length) break;
        if (taken.has(k)) continue;
        seats[k] = list[i++].id;
        taken.add(k);
      }
    };

    const front = shuffle(students.filter((s) => s.pref === 'front'));
    const back = shuffle(students.filter((s) => s.pref === 'back'));
    const rest = shuffle(students.filter((s) => s.pref !== 'front' && s.pref !== 'back'));

    // ① 앞자리: 맨 앞줄부터, 분단마다 골고루 한 명씩 돌아가며 채움
    const frontOrder = [];
    for (let r = 0; r < R; r++) {
      const posByGroup = range(G).map(() => shuffle(range(P)));
      for (let t = 0; t < P; t++) {
        for (const g of shuffle(range(G))) frontOrder.push(seatKey(r, g, posByGroup[g][t]));
      }
    }
    assign(front, frontOrder);

    // ② 뒷자리: 마지막 분단의 맨 뒷자리부터 거꾸로 채움
    const backOrder = [];
    for (let r = R - 1; r >= 0; r--) {
      for (let g = G - 1; g >= 0; g--) {
        for (let p = P - 1; p >= 0; p--) backOrder.push(seatKey(r, g, p));
      }
    }
    assign(back, backOrder);

    // ③ 나머지: 남은 자리에 무작위
    assign(rest, shuffle(backOrder.filter((k) => !taken.has(k))));

    // 학생마다 캐릭터와 자동차 색
    const emojis = shuffle(CHARACTERS);
    const colors = shuffle(CAR_COLORS);
    const looks = {};
    const names = {};
    const prefs = {};
    shuffle(students).forEach((s, i) => {
      const c = colors[i % colors.length];
      looks[s.id] = { emoji: emojis[i % emojis.length], color: c[0], dark: c[1] };
      names[s.id] = s.name;
      prefs[s.id] = s.pref;
    });
    return { G, P, R, seats, looks, names, prefs };
  }

  // 설정이 바뀌었는지 확인하는 서명 (이름 수정은 배치를 바꾸지 않음)
  const planSig = () => JSON.stringify([state.data.groups, state.data.perRow, state.data.students.map((s) => [s.id, s.pref])]);

  function getPlan(fresh) {
    const sig = planSig();
    if (!fresh && state.plan && state.plan.sig === sig) return state.plan.arr;
    const arr = makeArrangement(state.data.students, state.data.groups, state.data.perRow);
    state.plan = { sig, arr };
    return arr;
  }

  const nameOf = (arr, id) => (studentById(id) || {}).name || arr.names[id] || '?';
  const nameCls = (name) => (name.length >= 6 ? 'xlong' : name.length >= 4 ? 'long' : '');

  /* =========================================================
     홈 화면: 주차장 그리기
     ========================================================= */
  function renderTitle() {
    let i = 0;
    $('#title').innerHTML = [...TITLE].map((ch) => {
      if (ch === ' ') return '<span class="sp"> </span>';
      const html = `<span class="ch" style="color:${TITLE_COLORS[i % TITLE_COLORS.length]};animation-delay:${(i * 0.13).toFixed(2)}s">${ch}</span>`;
      i++;
      return html;
    }).join('');
    const flagColors = ['#ff7aa2', '#ffd23f', '#3cc9a8', '#4fa9ff', '#9d7bff', '#ff9f45'];
    $('#bunting').innerHTML = range(32).map((k) => `<i style="background:${flagColors[k % flagColors.length]}"></i>`).join('');
  }

  function carInner(look) {
    return `<div class="car-body">${CAR_SVG}</div><div class="driver"><span>${look.emoji}</span></div>`;
  }

  function parkedHTML(arr, id) {
    const look = arr.looks[id] || { emoji: '🙂', color: '#ccc', dark: '#999' };
    const name = nameOf(arr, id);
    return `<div class="car parked" style="--car:${look.color};--car-d:${look.dark}">${carInner(look)}</div>` +
      `<div class="nameplate ${nameCls(name)}">${esc(name)}</div>`;
  }

  function renderLot() {
    const home = $('#home');
    if (!home.classList.contains('active')) return;
    const wrap = $('#lotWrap');
    const lot = $('#lot');
    const disp = state.display;
    let G, P, R;
    if (disp) {
      ({ G, P, R } = disp.arr);
    } else {
      G = state.data.groups;
      P = state.data.perRow;
      const n = state.data.students.length;
      R = n ? Math.ceil(n / (G * P)) : 4;
    }
    const wu = 2 * U.M + (G + 1) * U.AISLE + G * P;
    const hu = 2 * U.M + U.BOARD + U.BOARD_GAP + U.LABEL + R * U.SLOT_H + (R - 1) * U.ROW_GAP + U.ROAD_GAP + U.ROAD;
    const availW = wrap.clientWidth - 60;
    const availH = wrap.clientHeight - 30;
    const s = Math.max(30, Math.min(availW / wu, availH / hu, 170));
    const px = (u) => u * s;

    const rowsT = px(U.M + U.BOARD + U.BOARD_GAP + U.LABEL);
    const geo = {
      s, G, P, R,
      wrapW: wrap.clientWidth, wrapH: wrap.clientHeight,
      lotW: px(wu), lotH: px(hu),
      carW: px(0.5), carH: px(0.75),
      rowsT,
      roadT: rowsT + px(R * U.SLOT_H + (R - 1) * U.ROW_GAP + U.ROAD_GAP),
      groupX: (g) => px(U.M + U.AISLE + g * (P + U.AISLE)),
      aisleCX: (i) => px(U.M + i * (P + U.AISLE) + U.AISLE / 2),
      slotY: (r) => rowsT + px(r * (U.SLOT_H + U.ROW_GAP)),
    };
    geo.roadY = geo.roadT + px(U.ROAD) / 2;
    geo.slotX = (g, p) => geo.groupX(g) + px(p);
    geo.slotCX = (g, p) => geo.slotX(g, p) + s / 2;
    geo.carCY = (r) => geo.slotY(r) + px(0.07) + geo.carH / 2;
    state.geo = geo;

    lot.style.width = `${geo.lotW}px`;
    lot.style.height = `${geo.lotH}px`;
    lot.style.setProperty('--s', `${s}px`);
    lot.style.setProperty('--cw', `${geo.carW}px`);
    lot.style.setProperty('--ch', `${geo.carH}px`);

    const M = px(U.M);
    let h = `<div class="asphalt" style="left:${M}px;top:${M}px;width:${geo.lotW - 2 * M}px;height:${geo.lotH - 2 * M}px"></div>`;

    // 칠판 + 선생님 책상
    const innerW = geo.lotW - 2 * M;
    const bw = Math.min(innerW * 0.56, px(6));
    const bh = px(U.BOARD - 0.1);
    const bx = (geo.lotW - bw) / 2;
    const by = M + px(0.07);
    h += `<div class="board" style="left:${bx}px;top:${by}px;width:${bw}px;height:${bh}px">칠판</div>`;
    const tw = px(1.05), th = px(0.4);
    if (bx + bw + px(0.25) + tw < geo.lotW - M - px(0.1)) {
      h += `<div class="teacher" style="left:${bx + bw + px(0.25)}px;top:${by + (bh - th) / 2}px;width:${tw}px;height:${th}px">🍎 선생님</div>`;
    }

    // 분단 이름표
    for (let g = 0; g < G; g++) {
      h += `<div class="glabel" style="left:${geo.groupX(g) + px(0.06)}px;top:${rowsT - px(U.LABEL) + px(0.03)}px;` +
        `width:${px(P) - px(0.12)}px;height:${px(U.LABEL - 0.12)}px;background:${GROUP_COLORS[g % GROUP_COLORS.length]}">${g + 1}분단</div>`;
    }
    // 통로 점선
    for (let i = 0; i <= G; i++) {
      h += `<div class="aisle-line" style="left:${geo.aisleCX(i) - px(0.02)}px;top:${rowsT}px;height:${geo.roadT - rowsT}px"></div>`;
    }
    // 도로와 입구
    h += `<div class="road" style="left:${M}px;top:${geo.roadT}px;width:${geo.lotW - M}px;height:${px(U.ROAD)}px"></div>`;
    h += `<div class="gate" style="right:${px(0.1)}px;top:${geo.roadT + px(0.05)}px">◀ 입구</div>`;

    // 나무, 꽃 장식
    const deco = (ch, x, y) => `<span class="deco-e" style="left:${x}px;top:${y}px">${ch}</span>`;
    [0.15, 0.5, 0.85].forEach((f, i) => {
      const y = rowsT + (geo.roadT - rowsT) * f;
      h += deco(['🌳', '🌼', '🌳'][i], M / 2, y) + deco(['🌷', '🌳', '🌷'][i], geo.lotW - M / 2, y);
    });
    h += deco('🌻', M / 2, M / 2 + px(0.1)) + deco('🌸', geo.lotW - M / 2, M / 2 + px(0.1));

    // 자리 (주차 칸)
    for (let r = 0; r < R; r++) {
      for (let g = 0; g < G; g++) {
        for (let p = 0; p < P; p++) {
          const key = seatKey(r, g, p);
          let cls = 'slot';
          let inner = '<span class="pmark">P</span>';
          if (disp) {
            const id = disp.arr.seats[key];
            if (!id) {
              cls += ' unused';
              inner = '<span class="pmark">빈자리</span>';
            } else if (disp.placed.has(key)) {
              cls += ' filled';
              inner = parkedHTML(disp.arr, id);
            }
          }
          h += `<div class="${cls}" data-key="${key}" style="left:${geo.slotX(g, p)}px;top:${geo.slotY(r)}px;` +
            `width:${s}px;height:${px(U.SLOT_H)}px">${inner}</div>`;
        }
      }
    }
    lot.innerHTML = h;
  }

  /* =========================================================
     자동차 애니메이션
     ========================================================= */
  function startShow(arr) {
    stopShow();
    hideBanner(true);
    state.display = { arr, placed: new Set() };
    renderLot();
    const items = Object.keys(arr.seats).filter((k) => arr.seats[k]).map((k) => ({ key: k, id: arr.seats[k] }));
    const order = shuffle(items); // 출발 순서는 무작위
    const sp = speed();
    const anim = { timers: [], movers: new Map(), total: order.length, done: 0 };
    state.anim = anim;
    statusRun(anim.total);
    bgmDuck(true); // 자동차 소리가 잘 들리게 음악은 작게
    honk();
    order.forEach((it, i) => {
      anim.timers.push(setTimeout(() => launch(it, anim), 450 + i * sp.gap));
    });
    if (!order.length) finishShow();
  }

  function launch({ key, id }, anim) {
    if (state.anim !== anim || !state.display) return;
    const g = state.geo;
    const arr = state.display.arr;
    const sp = speed();
    const [r, gi, p] = key.split('-').map(Number);
    const look = arr.looks[id];
    const name = nameOf(arr, id);

    // 가까운 통로 고르기
    const mid = (g.P - 1) / 2;
    const ai = p < mid ? gi : p > mid ? gi + 1 : gi + (Math.random() < 0.5 ? 0 : 1);
    const ax = g.aisleCX(ai);
    const tx = g.slotCX(gi, p);
    const ty = g.carCY(r);
    const dir = tx > ax ? 90 : -90;
    const v = sp.v * g.s;

    // 입구 → 도로 → 통로 → 자리 (일정한 속도로 이동, 모퉁이에서 회전)
    const kf = [];
    let x = g.lotW + g.carH * 0.6, y = g.roadY, a = -90, t = 0;
    const push = () => kf.push({ x, y, a, t });
    const moveTo = (nx, ny) => { t += Math.hypot(nx - x, ny - y) / v; x = nx; y = ny; push(); };
    const turnTo = (na, dur) => { t += dur; a = na; push(); };
    push();
    moveTo(ax, g.roadY);
    turnTo(0, sp.turn);
    moveTo(ax, ty);
    turnTo(dir, sp.turn);
    moveTo(tx, ty);
    turnTo(0, sp.park);
    const T = t;

    const el = document.createElement('div');
    el.className = 'car mover';
    el.style.setProperty('--car', look.color);
    el.style.setProperty('--car-d', look.dark);
    el.style.transform = `translate(${kf[0].x}px,${kf[0].y}px)`;
    el.innerHTML = carInner(look) + `<div class="tag">${esc(name)}</div>`;
    $('#lot').appendChild(el);
    const body = $('.car-body', el);

    const opts = { duration: T * 1000, fill: 'forwards' };
    const a1 = el.animate(kf.map((k) => ({ transform: `translate(${k.x}px,${k.y}px)`, offset: k.t / T })), opts);
    const a2 = body.animate(kf.map((k) => ({ transform: `rotate(${k.a}deg)`, offset: k.t / T })), opts);
    const a3 = el.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 250 });
    anim.movers.set(key, { el, anims: [a1, a2, a3] });
    statusNow(name, look.emoji);

    // 효과음: 출발할 때 부릉부릉, 자리에 들어갈 때 끼이익
    vroom();
    anim.timers.push(setTimeout(() => { if (state.anim === anim) screech(); }, Math.max(0, (T - sp.park - 0.12) * 1000)));

    a1.finished.then(() => {
      if (state.anim !== anim) return;
      el.remove();
      anim.movers.delete(key);
      park(key, anim);
    }).catch(() => { /* 건너뛰기로 취소됨 */ });
  }

  function park(key, anim) {
    if (state.anim !== anim || !state.display) return;
    const arr = state.display.arr;
    state.display.placed.add(key);
    const slot = $(`#lot .slot[data-key="${key}"]`);
    if (slot) {
      slot.className = 'slot filled pop';
      slot.innerHTML = parkedHTML(arr, arr.seats[key]);
      sparkle(slot);
    }
    chime();
    anim.done++;
    setProgress(anim.done, anim.total);
    if (anim.done >= anim.total) finishShow();
  }

  function stopShow() {
    const anim = state.anim;
    if (!anim) return;
    anim.timers.forEach(clearTimeout);
    anim.movers.forEach((m) => { m.anims.forEach((a) => a.cancel()); m.el.remove(); });
    state.anim = null;
  }

  function skipShow() {
    if (!state.anim || !state.display) return;
    stopShow();
    const arr = state.display.arr;
    Object.keys(arr.seats).forEach((k) => { if (arr.seats[k]) state.display.placed.add(k); });
    renderLot();
    finishShow();
  }

  let unduckTimer = null;
  function finishShow() {
    state.anim = null;
    statusDone();
    celebrate();
    clearTimeout(unduckTimer);
    unduckTimer = setTimeout(() => { if (!state.anim) bgmDuck(false); }, 1800);
  }

  function sparkle(slot) {
    const g = state.geo;
    const cx = parseFloat(slot.style.left) + g.s / 2;
    const cy = parseFloat(slot.style.top) + g.s * 0.45;
    const lot = $('#lot');
    ['✨', '⭐', '💖', '🌟', '✨', '⭐'].forEach((ch, i) => {
      const sp = document.createElement('span');
      sp.className = 'spark';
      sp.textContent = ch;
      const ang = (Math.PI * 2 * i) / 6 + Math.random() * 0.5;
      const dist = g.s * (0.55 + Math.random() * 0.25);
      sp.style.left = `${cx}px`;
      sp.style.top = `${cy}px`;
      sp.style.setProperty('--dx', `${Math.cos(ang) * dist}px`);
      sp.style.setProperty('--dy', `${Math.sin(ang) * dist}px`);
      lot.appendChild(sp);
      setTimeout(() => sp.remove(), 850);
    });
  }

  let bannerTimer = null;
  function celebrate() {
    fanfare();
    confetti();
    const lot = $('#lot');
    lot.classList.add('cheer');
    setTimeout(() => lot.classList.remove('cheer'), 2200);
    const b = $('#doneBanner');
    b.classList.remove('out');
    b.hidden = false;
    clearTimeout(bannerTimer);
    bannerTimer = setTimeout(() => hideBanner(), 3800);
  }
  function hideBanner(now) {
    const b = $('#doneBanner');
    clearTimeout(bannerTimer);
    if (b.hidden) return;
    if (now) { b.hidden = true; return; }
    b.classList.add('out');
    bannerTimer = setTimeout(() => { b.hidden = true; b.classList.remove('out'); }, 400);
  }

  function confetti() {
    const box = $('#confetti');
    const colors = ['#ff7aa2', '#ffd23f', '#3cc9a8', '#4fa9ff', '#9d7bff', '#ff9f45', '#7bd389'];
    for (let i = 0; i < 100; i++) {
      const c = document.createElement('i');
      c.style.left = `${Math.random() * 100}vw`;
      c.style.background = colors[i % colors.length];
      c.style.animationDuration = `${2.2 + Math.random() * 1.8}s`;
      c.style.animationDelay = `${Math.random() * 0.7}s`;
      c.style.setProperty('--rx', `${Math.random() * 900 - 450}deg`);
      c.style.setProperty('--dx', `${Math.random() * 200 - 100}px`);
      if (i % 3 === 0) c.style.borderRadius = '50%';
      box.appendChild(c);
      setTimeout(() => c.remove(), 5000);
    }
  }

  /* =========================================================
     소리 (Web Audio로 직접 만든 소리 - 음원 파일 없음)
     ========================================================= */
  let actx = null;
  let bgmBus = null;
  let sfxBus = null;
  let noiseBuf = null;

  // 브라우저는 사용자가 화면을 한 번 누른 뒤에만 소리를 낼 수 있음
  function audioCtx() {
    if (!actx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      try { actx = new AC(); } catch (e) { return null; }
      const master = actx.createGain();
      master.gain.value = 0.9;
      master.connect(actx.destination);
      bgmBus = actx.createGain();
      bgmBus.gain.value = 0;
      bgmBus.connect(master);
      sfxBus = actx.createGain();
      sfxBus.gain.value = 1;
      sfxBus.connect(master);
      noiseBuf = actx.createBuffer(1, actx.sampleRate, actx.sampleRate);
      const ch = noiseBuf.getChannelData(0);
      for (let i = 0; i < ch.length; i++) ch[i] = Math.random() * 2 - 1;
    }
    if (actx.state === 'suspended' && !document.hidden) actx.resume().catch(() => {});
    return actx;
  }
  const sfxCtx = () => (state.data.sound ? audioCtx() : null);
  const midiHz = (m) => 440 * Math.pow(2, (m - 69) / 12);

  function envGain(c, t, vol, attack, hold, release) {
    const g = c.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + attack);
    g.gain.setValueAtTime(vol, t + attack + hold);
    g.gain.exponentialRampToValueAtTime(0.0001, t + attack + hold + release);
    return g;
  }

  function tone(freq, start, dur, type, vol, freqEnd) {
    const c = sfxCtx();
    if (!c) return;
    const t0 = c.currentTime + start;
    const o = c.createOscillator();
    o.type = type;
    o.frequency.setValueAtTime(freq, t0);
    if (freqEnd) o.frequency.exponentialRampToValueAtTime(freqEnd, t0 + dur);
    o.connect(envGain(c, t0, vol, 0.02, 0, dur - 0.02)).connect(sfxBus);
    o.start(t0);
    o.stop(t0 + dur + 0.05);
  }
  const honk = () => { tone(440, 0, 0.11, 'square', 0.04); tone(440, 0.16, 0.13, 'square', 0.04); };
  const chime = () => { tone(1046, 0, 0.12, 'triangle', 0.035, 1568); };
  const fanfare = () => {
    [523, 659, 784].forEach((f, i) => tone(f, i * 0.13, 0.2, 'triangle', 0.08));
    tone(1047, 0.42, 0.6, 'triangle', 0.08);
  };

  // 부릉부릉~ (엔진 소리 두 번 올라감)
  let lastVroom = 0;
  function vroom() {
    const c = sfxCtx();
    if (!c || c.currentTime - lastVroom < 0.22) return;
    lastVroom = c.currentTime;
    const t = c.currentTime;
    const vol = state.data.speed === 'fast' ? 0.13 : 0.18;
    const curve = [[0, 52], [0.17, 108], [0.33, 66], [0.52, 122], [0.88, 74]];
    const oscs = [['sawtooth', 1], ['square', 0.5]].map(([type, mul]) => {
      const o = c.createOscillator();
      o.type = type;
      curve.forEach(([dt, f], i) => (i ? o.frequency.linearRampToValueAtTime(f * mul, t + dt) : o.frequency.setValueAtTime(f * mul, t)));
      return o;
    });
    const lp = c.createBiquadFilter();
    lp.type = 'lowpass';
    lp.Q.value = 5;
    curve.forEach(([dt, f], i) => (i ? lp.frequency.linearRampToValueAtTime(f * 7, t + dt) : lp.frequency.setValueAtTime(f * 7, t)));
    // 엔진이 "부르르" 떨리는 느낌
    const am = c.createGain();
    am.gain.value = 0.55;
    const lfo = c.createOscillator();
    lfo.type = 'square';
    lfo.frequency.setValueAtTime(16, t);
    lfo.frequency.linearRampToValueAtTime(28, t + 0.52);
    lfo.frequency.linearRampToValueAtTime(18, t + 0.9);
    const lfoGain = c.createGain();
    lfoGain.gain.value = 0.45;
    lfo.connect(lfoGain).connect(am.gain);
    const g = envGain(c, t, vol, 0.04, 0.6, 0.3);
    oscs.forEach((o) => o.connect(lp));
    lp.connect(am).connect(g).connect(sfxBus);
    [...oscs, lfo].forEach((o) => { o.start(t); o.stop(t + 1); });
  }

  // 끼이익! (브레이크 소리)
  function screech() {
    const c = sfxCtx();
    if (!c) return;
    const t = c.currentTime;
    const o = c.createOscillator();
    o.type = 'sawtooth';
    o.frequency.setValueAtTime(1380, t);
    o.frequency.linearRampToValueAtTime(1500, t + 0.08);
    o.frequency.linearRampToValueAtTime(1180, t + 0.42);
    const vib = c.createOscillator();
    vib.frequency.value = 34;
    const vibGain = c.createGain();
    vibGain.gain.value = 40;
    vib.connect(vibGain).connect(o.frequency);
    const bp = c.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.value = 2700;
    bp.Q.value = 5;
    o.connect(bp).connect(envGain(c, t, 0.06, 0.03, 0.22, 0.2)).connect(sfxBus);
    // 타이어 끌리는 소리
    const n = c.createBufferSource();
    n.buffer = noiseBuf;
    const nf = c.createBiquadFilter();
    nf.type = 'bandpass';
    nf.frequency.value = 3200;
    nf.Q.value = 1.2;
    n.connect(nf).connect(envGain(c, t, 0.05, 0.02, 0.15, 0.25)).connect(sfxBus);
    [o, vib].forEach((x) => { x.start(t); x.stop(t + 0.5); });
    n.start(t, Math.random() * 0.4);
    n.stop(t + 0.5);
  }

  /* ---------------- 배경음악: 직접 만든 신나는 8비트 노래 (가사 없음) ---------------- */
  const BPM = 128;
  const STEP = 60 / BPM / 2; // 8분음표 길이
  const CHORDS = ['C', 'G', 'Am', 'F', 'C', 'G', 'F', 'G', 'F', 'G', 'Em', 'Am', 'F', 'G', 'C', 'C'];
  const CHORD_NOTES = { C: [60, 64, 67], G: [59, 62, 67], Am: [57, 60, 64], F: [57, 60, 65], Em: [59, 64, 67] };
  const BASS_ROOT = { C: 48, G: 43, Am: 45, F: 41, Em: 40 };
  // [음높이(MIDI), 8분음표 개수] / 0 = 쉼표
  const MELODY = [
    [[76, 2], [79, 2], [76, 1], [72, 1], [74, 1], [76, 1]],
    [[74, 2], [71, 2], [67, 2], [71, 1], [74, 1]],
    [[72, 2], [76, 2], [81, 2], [79, 1], [76, 1]],
    [[77, 3], [76, 1], [74, 2], [72, 2]],
    [[76, 1], [76, 1], [79, 2], [84, 2], [79, 2]],
    [[81, 1], [79, 1], [77, 1], [76, 1], [74, 2], [71, 2]],
    [[72, 1], [74, 1], [76, 2], [77, 1], [76, 1], [74, 2]],
    [[74, 2], [79, 2], [0, 2], [67, 1], [71, 1]],
    [[81, 2], [77, 2], [72, 2], [77, 2]],
    [[79, 2], [74, 2], [71, 2], [74, 2]],
    [[76, 1], [79, 1], [83, 2], [79, 2], [76, 2]],
    [[81, 3], [79, 1], [76, 2], [72, 2]],
    [[77, 1], [77, 1], [81, 2], [77, 1], [76, 1], [74, 2]],
    [[79, 1], [79, 1], [83, 2], [79, 1], [77, 1], [76, 1], [74, 1]],
    [[72, 2], [76, 2], [79, 2], [76, 2]],
    [[72, 4], [0, 2], [74, 1], [76, 1]],
  ];
  const TOTAL_STEPS = MELODY.length * 8;
  const MELODY_AT = {};
  MELODY.forEach((bar, b) => {
    let pos = b * 8;
    bar.forEach(([m, len]) => { if (m) MELODY_AT[pos] = [m, len]; pos += len; });
  });

  const BGM = { timer: null, step: 0, next: 0, ducked: false };
  const bgmVolume = () => (BGM.ducked ? 0.14 : 0.5);

  function bgmNote(type, midi, t, dur, vol, cutoff) {
    const o = actx.createOscillator();
    o.type = type;
    o.frequency.value = midiHz(midi);
    let node = o;
    if (cutoff) {
      const f = actx.createBiquadFilter();
      f.type = 'lowpass';
      f.frequency.value = cutoff;
      o.connect(f);
      node = f;
    }
    node.connect(envGain(actx, t, vol, 0.012, dur * 0.45, dur * 0.55)).connect(bgmBus);
    o.start(t);
    o.stop(t + dur + 0.05);
  }
  function bgmNoise(t, dur, vol, type, freq) {
    const n = actx.createBufferSource();
    n.buffer = noiseBuf;
    const f = actx.createBiquadFilter();
    f.type = type;
    f.frequency.value = freq;
    n.connect(f).connect(envGain(actx, t, vol, 0.003, 0, dur)).connect(bgmBus);
    n.start(t, Math.random() * 0.5);
    n.stop(t + dur + 0.02);
  }
  function bgmKick(t) {
    const o = actx.createOscillator();
    o.type = 'sine';
    o.frequency.setValueAtTime(150, t);
    o.frequency.exponentialRampToValueAtTime(45, t + 0.12);
    o.connect(envGain(actx, t, 0.35, 0.004, 0.02, 0.13)).connect(bgmBus);
    o.start(t);
    o.stop(t + 0.2);
  }
  function bgmStep(step, t) {
    const pos = step % 8;
    const chord = CHORDS[Math.floor(step / 8)];
    const mel = MELODY_AT[step];
    if (mel) {
      bgmNote('square', mel[0], t, mel[1] * STEP * 0.9, 0.06, 2600);   // 멜로디
      bgmNote('triangle', mel[0] + 12, t, STEP * 0.8, 0.025);          // 반짝이는 실로폰 느낌
    }
    if (pos % 2 === 0) {
      bgmNote('square', BASS_ROOT[chord] + [0, 7, 12, 7][pos / 2], t, STEP * 1.5, 0.05, 650); // 통통 베이스
    } else {
      CHORD_NOTES[chord].forEach((m) => bgmNote('triangle', m, t, STEP * 0.6, 0.022)); // 뒷박 화음
    }
    if (pos === 0 || pos === 4) bgmKick(t);
    if (pos === 2 || pos === 6) bgmNoise(t, 0.12, 0.07, 'bandpass', 1900);
    bgmNoise(t, 0.035, 0.022, 'highpass', 7000);
  }
  function bgmTick() {
    if (!actx || actx.state !== 'running') return;
    const now = actx.currentTime;
    if (BGM.next < now - 0.1) BGM.next = now + 0.05; // 뒤처지면 건너뛰기
    while (BGM.next < now + 0.15) {
      bgmStep(BGM.step, BGM.next);
      BGM.next += STEP;
      BGM.step = (BGM.step + 1) % TOTAL_STEPS;
    }
  }
  function rampBgm(to, sec) {
    if (!actx) return;
    const now = actx.currentTime;
    bgmBus.gain.cancelScheduledValues(now);
    bgmBus.gain.setValueAtTime(bgmBus.gain.value, now);
    bgmBus.gain.linearRampToValueAtTime(to, now + sec);
  }
  const bgmPlaying = () => !!BGM.timer;
  function bgmStart() {
    if (!state.data.music || BGM.timer) return;
    const c = audioCtx();
    if (!c || c.state !== 'running') return; // 아직 화면을 누르기 전
    BGM.step = 0;
    BGM.next = c.currentTime + 0.08;
    rampBgm(bgmVolume(), 0.8);
    BGM.timer = setInterval(bgmTick, 25);
    bgmTick();
    updateToggles();
  }
  function bgmStop() {
    if (!BGM.timer) return;
    clearInterval(BGM.timer);
    BGM.timer = null;
    rampBgm(0, 0.3);
    updateToggles();
  }
  function bgmDuck(on) {
    BGM.ducked = on;
    if (BGM.timer) rampBgm(bgmVolume(), 0.5);
  }
  // 홈 화면이면 음악 켜기
  function bgmAuto() {
    if (state.data.music && $('#home').classList.contains('active')) bgmStart();
    else bgmStop();
  }
  // 첫 클릭/키 입력 때 소리 잠금 해제
  function unlockAudio(e) {
    if (e && e.target && e.target.closest && e.target.closest('#btnMusic')) return;
    const c = audioCtx();
    if (!c) return;
    const go = () => {
      if (c.state !== 'running') return;
      ['pointerdown', 'keydown', 'touchstart'].forEach((ev) => document.removeEventListener(ev, unlockAudio, true));
      bgmAuto();
    };
    if (c.state === 'running') go();
    else c.resume().then(go).catch(() => {});
  }

  /* ---------------- 상태 표시줄 ---------------- */
  function statusIdle() {
    $('#statusMsg').innerHTML = '🅿️ <b>자리배치</b> 버튼을 누르면 친구들이 자동차를 타고 자기 자리를 찾아가요!';
    $('#progress').hidden = true;
    $('#btnSkip').hidden = true;
    $('#btnSheet').hidden = true;
    $('#btnArrange').disabled = false;
  }
  function statusRun(total) {
    $('#statusMsg').innerHTML = '🚦 출발 준비! 빵빵~';
    $('#progress').hidden = false;
    setProgress(0, total);
    $('#btnSkip').hidden = false;
    $('#btnSheet').hidden = true;
    $('#btnArrange').disabled = true;
  }
  function statusNow(name, emoji) {
    $('#statusMsg').innerHTML = `<span class="now-emo">${emoji}</span> <b>${esc(name)}</b> 출발! 부릉부릉~`;
  }
  function statusDone() {
    const n = state.display ? Object.values(state.display.arr.seats).filter(Boolean).length : 0;
    $('#statusMsg').innerHTML = `🎉 모두 자기 자리를 찾았어요! <span style="color:var(--ink-soft)">(총 ${n}명)</span>`;
    $('#progress').hidden = true;
    $('#btnSkip').hidden = true;
    $('#btnSheet').hidden = false;
    const btn = $('#btnArrange');
    btn.disabled = false;
    btn.textContent = '🔄 다시 자리배치';
  }
  function setProgress(done, total) {
    $('#progressBar').style.width = `${total ? (done / total) * 100 : 0}%`;
    $('#progressText').textContent = `${done} / ${total}`;
  }

  /* =========================================================
     화면 이동
     ========================================================= */
  function showView(name) {
    if (name === 'settings') {
      stopShow();
      hideBanner(true);
      state.editingId = null;
      renderSettings();
    }
    $$('.view').forEach((v) => v.classList.toggle('active', v.id === name));
    if (name === 'settings') {
      $('#settings').scrollTop = 0;
      BGM.ducked = false;
    }
    if (name === 'home') {
      if (!state.anim && !state.display) statusIdle();
      renderLot();
    }
    bgmAuto(); // 배경음악은 홈 화면에서만
  }

  // 명단이 없을 때 안내
  function needStudents(fromHome) {
    openModal({
      icon: '🐣',
      title: '학생 명단을 등록해주세요!',
      html: '<p>아직 우리 반 친구들 명단이 없어요.</p><p>설정 화면에서 이름을 입력하거나 txt 파일을 불러와 주세요.</p>',
      actions: [{ label: '📝 명단 등록하러 가기', cls: 'btn-pink' }],
      onClose: () => {
        if (fromHome) showView('settings');
        const ta = $('#nameInput');
        ta.scrollIntoView({ behavior: 'smooth', block: 'center' });
        ta.classList.remove('attention');
        void ta.offsetWidth;
        ta.classList.add('attention');
        setTimeout(() => ta.focus({ preventScroll: true }), 300);
      },
    });
  }

  function goHomeAndArrange() {
    if (!state.data.students.length) { needStudents(false); return; }
    const arr = getPlan(false); // 미리보기로 본 배치가 있으면 그대로 사용
    showView('home');
    requestAnimationFrame(() => startShow(arr));
  }

  /* =========================================================
     설정 화면
     ========================================================= */
  function renderSettings() {
    renderStudentList();
    renderLayout();
    renderPickers();
  }

  function layoutCalc() {
    const d = state.data;
    const n = d.students.length;
    const per = d.groups * d.perRow;
    const R = Math.max(1, Math.ceil(n / per));
    const empty = n ? R * per - n : 0;
    return { n, G: d.groups, P: d.perRow, per, R, cap: R * per, empty, lastRow: per - empty };
  }

  function renderStudentList() {
    const list = $('#studentList');
    const st = state.data.students;
    $('#countBadge').textContent = `${st.length}명`;
    if (!st.length) {
      list.innerHTML = '<div class="empty-list">🐣 아직 등록된 학생이 없어요. 위에서 이름을 입력하거나 txt 파일을 불러와 주세요.</div>';
      return;
    }
    list.innerHTML = st.map((s, i) => {
      const badge = s.pref === 'front' ? '<span class="badge front">앞</span>' : s.pref === 'back' ? '<span class="badge back">뒤</span>' : '';
      if (state.editingId === s.id) {
        return `<div class="stu editing" data-id="${esc(s.id)}"><span class="no">${i + 1}</span>` +
          `<input class="edit-input" value="${esc(s.name)}" maxlength="20" aria-label="이름 고치기">` +
          '<button type="button" class="icon-btn" data-act="save" title="저장">✔️</button>' +
          '<button type="button" class="icon-btn" data-act="cancel" title="취소">✖️</button></div>';
      }
      return `<div class="stu" data-id="${esc(s.id)}"><span class="no">${i + 1}</span>` +
        `<span class="nm" title="${esc(s.name)}">${esc(s.name)}</span>${badge}` +
        '<button type="button" class="icon-btn" data-act="edit" title="이름 수정">✏️</button>' +
        '<button type="button" class="icon-btn" data-act="del" title="삭제">🗑️</button></div>';
    }).join('');
    const inp = $('.edit-input', list);
    if (inp) { inp.focus(); inp.select(); }
  }

  function renderLayout() {
    const d = state.data;
    $('#inGroups').value = d.groups;
    $('#inPerRow').value = d.perRow;
    const L = layoutCalc();
    $('#layoutInfo').innerHTML = L.n
      ? `${L.G}개 분단 × 한 줄에 ${L.P}명씩 → 분단마다 <b>${L.R}줄</b>이 만들어져요. (전체 ${L.cap}석${L.empty ? `, 빈자리 ${L.empty}석` : ''})`
      : `${L.G}개 분단 × 한 줄에 ${L.P}명씩이에요. 학생 명단을 넣으면 줄 수가 자동으로 정해져요.`;

    const R = L.n ? L.R : 4;
    let h = '<div class="mini-board">칠판</div><div class="mini-groups">';
    for (let g = 0; g < L.G; g++) {
      h += `<div class="mini-col"><div class="mini-gl" style="background:${GROUP_COLORS[g % GROUP_COLORS.length]}">${g + 1}분단</div>` +
        `<div class="mini-group" style="grid-template-columns:repeat(${L.P},auto)">`;
      for (let r = 0; r < R; r++) {
        for (let p = 0; p < L.P; p++) {
          let cls = '';
          if (r === R - 1 && g * L.P + p < L.empty) cls = 'empty';
          else if (r === 0) cls = 'front';
          else if (r === R - 1) cls = 'back';
          h += `<i class="${cls}"></i>`;
        }
      }
      h += '</div></div>';
    }
    h += '</div><div class="mini-legend"><span><i class="lg front"></i>맨 앞줄</span><span><i class="lg back"></i>맨 뒷줄</span>' +
      '<span><i class="lg"></i>가운데</span>' + (L.empty ? '<span><i class="lg empty"></i>빈자리</span>' : '') + '</div>';
    $('#miniMap').innerHTML = h;
  }

  function renderPickers() {
    const st = state.data.students;
    const chips = (kind) => (st.length
      ? st.map((s) => {
        const on = s.pref === kind;
        const locked = s.pref && !on;
        const tip = locked ? ` title="${s.pref === 'front' ? '앞자리' : '뒷자리'}로 골랐어요 (누르면 옮겨져요)"` : '';
        return `<button type="button" class="chip${on ? ' on' : ''}${locked ? ' locked' : ''}" data-id="${esc(s.id)}" data-kind="${kind}"${tip}>` +
          `${on ? (kind === 'front' ? '⬆️ ' : '⬇️ ') : ''}${esc(s.name)}</button>`;
      }).join('')
      : '<div class="empty-list">학생 명단을 먼저 등록해 주세요.</div>');
    $('#frontPicker').innerHTML = chips('front');
    $('#backPicker').innerHTML = chips('back');

    const L = layoutCalc();
    const f = st.filter((s) => s.pref === 'front').length;
    const b = st.filter((s) => s.pref === 'back').length;
    $('#frontInfo').innerHTML = !st.length ? '' : f
      ? `앞자리 <b>${f}명</b> 선택 · 맨 앞줄 자리는 ${L.per}석이에요.` +
        (f > L.per ? ` <span class="warn">맨 앞줄이 모자라서 ${f - L.per}명은 둘째 줄부터 앉아요.</span>` : '')
      : '아무도 고르지 않으면 앞자리도 무작위로 정해져요.';
    $('#backInfo').innerHTML = !st.length ? '' : b
      ? `뒷자리 <b>${b}명</b> 선택 · 맨 뒷줄 자리는 ${L.lastRow}석이에요.` +
        (b > L.lastRow ? ` <span class="warn">넘치는 ${b - L.lastRow}명은 바로 앞줄의 마지막 분단부터 앉아요.</span>` : '')
      : '아무도 고르지 않으면 뒷자리도 무작위로 정해져요.';
    $('#restInfo').innerHTML = st.length
      ? `앞자리 ${f}명, 뒷자리 ${b}명이 먼저 앉고 → 나머지 <b>${st.length - f - b}명</b>은 남은 자리에 무작위로 앉아요.`
      : '';
  }

  /* ---------------- 명단 입력 ---------------- */
  function parseNames(text) {
    return text
      .replace(/^﻿/, '')
      .split(/[\r\n,，;\t]+/)
      .map((s) => s.replace(/^\s*\d+\s*(?:번|[.)\]:\-])?\s*/, '').trim())
      .filter(Boolean)
      .map((s) => s.slice(0, 20));
  }

  function addNames(names, replace) {
    const d = state.data;
    if (replace) d.students = [];
    const exist = new Set(d.students.map((s) => s.name));
    let added = 0;
    let dup = 0;
    names.forEach((nm) => {
      if (exist.has(nm)) { dup++; return; }
      exist.add(nm);
      d.students.push({ id: uid(), name: nm, pref: null });
      added++;
    });
    save();
    renderSettings();
    let msg = added ? `🎉 ${added}명을 명단에 넣었어요!` : '새로 넣은 학생이 없어요.';
    if (dup) msg += ` (이미 있는 이름 ${dup}개는 뺐어요)`;
    toast(msg);
  }

  async function readTextFile(file) {
    const bytes = new Uint8Array(await file.arrayBuffer());
    if (bytes[0] === 0xff && bytes[1] === 0xfe) return new TextDecoder('utf-16le').decode(bytes);
    if (bytes[0] === 0xfe && bytes[1] === 0xff) return new TextDecoder('utf-16be').decode(bytes);
    try {
      return new TextDecoder('utf-8', { fatal: true }).decode(bytes);
    } catch (e) {
      // 옛날 메모장(ANSI) 파일은 EUC-KR(CP949)로 저장됨
      try { return new TextDecoder('euc-kr').decode(bytes); } catch (e2) { return new TextDecoder().decode(bytes); }
    }
  }

  async function handleFile(file) {
    if (!file) return;
    if (!/\.txt$/i.test(file.name) && file.type && file.type !== 'text/plain') {
      toast('txt 파일만 불러올 수 있어요 📄');
      return;
    }
    let names;
    try {
      names = parseNames(await readTextFile(file));
    } catch (e) {
      toast('파일을 읽지 못했어요 😢');
      return;
    }
    if (!names.length) { toast('파일에서 이름을 찾지 못했어요 🤔'); return; }
    if (!state.data.students.length) { addNames(names, false); return; }
    openModal({
      icon: '📂',
      title: `${names.length}명의 이름을 찾았어요!`,
      html: `<p>지금 명단에 ${state.data.students.length}명이 있어요. 어떻게 할까요?</p>`,
      actions: [
        { label: '🔄 새 명단으로 바꾸기', cls: 'btn-pink', onClick: () => { closeModal(false); addNames(names, true); } },
        { label: '➕ 뒤에 이어 붙이기', cls: 'btn-mint', onClick: () => { closeModal(false); addNames(names, false); } },
        { label: '취소', cls: 'btn-white', onClick: () => closeModal(false) },
      ],
    });
  }

  function exportNames() {
    const st = state.data.students;
    if (!st.length) { toast('저장할 명단이 없어요'); return; }
    const blob = new Blob(['﻿' + st.map((s) => s.name).join('\r\n')], { type: 'text/plain;charset=utf-8' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = '우리반_학생명단.txt';
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  }

  function saveEdit(id) {
    const s = studentById(id);
    const inp = $('#studentList .edit-input');
    if (!s || !inp) return;
    const nm = inp.value.trim().slice(0, 20);
    if (!nm) { toast('이름을 입력해 주세요 ✏️'); inp.focus(); return; }
    if (state.data.students.some((o) => o.id !== id && o.name === nm)) {
      toast('같은 이름이 이미 있어요. 김민수A처럼 구별해 주세요.');
      inp.focus();
      return;
    }
    s.name = nm;
    state.editingId = null;
    save();
    renderSettings();
  }

  function deleteStudent(id) {
    const d = state.data;
    const idx = d.students.findIndex((s) => s.id === id);
    if (idx < 0) return;
    const [removed] = d.students.splice(idx, 1);
    save();
    renderSettings();
    toast(`${removed.name} 학생을 명단에서 지웠어요.`, {
      label: '되돌리기',
      fn: () => {
        if (d.students.some((s) => s.name === removed.name)) return;
        d.students.splice(Math.min(idx, d.students.length), 0, removed);
        save();
        renderSettings();
      },
    });
  }

  function togglePref(id, kind) {
    const s = studentById(id);
    if (!s) return;
    if (s.pref === kind) {
      s.pref = null;
    } else {
      if (s.pref) toast(`${s.name}: ${s.pref === 'front' ? '앞자리' : '뒷자리'} → ${kind === 'front' ? '앞자리' : '뒷자리'}로 옮겼어요`);
      s.pref = kind;
    }
    save();
    renderStudentList();
    renderPickers();
  }

  function setLayout(key, value) {
    const [lo, hi] = LIMITS[key];
    const v = clamp(parseInt(value, 10) || lo, lo, hi);
    state.data[key] = v;
    save();
    renderLayout();
    renderPickers();
  }

  /* ---------------- 미리보기 (자리표) ---------------- */
  // showPrefs: 앞/뒤 지정 표시 여부 (설정 미리보기에서만 표시, 홈 화면 자리표에서는 숨김)
  function sheetHTML(arr, showPrefs) {
    const count = Object.values(arr.seats).filter(Boolean).length;
    let h = `<div class="pv"><p class="pv-sum">총 <b>${count}명</b> · ${arr.G}개 분단 · 한 줄에 ${arr.P}명씩 · 분단마다 ${arr.R}줄</p>` +
      '<div class="pv-board">칠판</div><div class="pv-groups">';
    const lists = [];
    for (let g = 0; g < arr.G; g++) {
      const color = GROUP_COLORS[g % GROUP_COLORS.length];
      const members = [];
      h += `<div class="pv-group"><div class="pv-ghead" style="background:${color}">${g + 1}분단</div>` +
        `<div class="pv-grid" style="grid-template-columns:repeat(${arr.P},auto)">`;
      for (let r = 0; r < arr.R; r++) {
        for (let p = 0; p < arr.P; p++) {
          const id = arr.seats[seatKey(r, g, p)];
          if (!id) { h += '<div class="pv-seat empty">빈자리</div>'; continue; }
          const name = nameOf(arr, id);
          const pref = showPrefs ? arr.prefs[id] : null;
          members.push(name);
          h += `<div class="pv-seat ${pref || ''}"><span class="pv-emo">${arr.looks[id].emoji}</span><span>${esc(name)}</span>` +
            (pref === 'front' ? '<span class="pv-tag">앞</span>' : pref === 'back' ? '<span class="pv-tag">뒤</span>' : '') + '</div>';
        }
      }
      h += '</div></div>';
      lists.push(`<div><strong style="color:${color}">● ${g + 1}분단 (${members.length}명)</strong>${members.map(esc).join(', ') || '-'}</div>`);
    }
    h += '</div>' +
      (showPrefs ? '<div class="pv-legend"><span><i class="lg front"></i>앞자리로 고른 학생</span>' +
        '<span><i class="lg back"></i>뒷자리로 고른 학생</span><span><i class="lg"></i>무작위</span></div>' : '') +
      `<div class="pv-list">${lists.join('')}</div></div>`;
    return h;
  }

  function openPreview() {
    if (!state.data.students.length) { needStudents(false); return; }
    openModal({
      icon: '👀',
      title: '자리 미리보기',
      wide: true,
      html: sheetHTML(getPlan(false), true),
      actions: [
        { label: '🔀 다시 섞기', cls: 'btn-orange', onClick: () => { $('#modalBody').innerHTML = sheetHTML(getPlan(true), true); toast('새로 섞었어요! 🎲'); } },
        { label: '🖨️ 인쇄', cls: 'btn-white', onClick: () => window.print() },
        { label: '🏠 이대로 자리 배치하기', cls: 'btn-pink', onClick: () => { closeModal(false); goHomeAndArrange(); } },
        { label: '닫기', cls: 'btn-white' },
      ],
    });
  }

  function openSheet() {
    if (!state.display) return;
    openModal({
      icon: '📋',
      title: '오늘의 자리표',
      wide: true,
      html: sheetHTML(state.display.arr, false),
      actions: [
        { label: '🖨️ 인쇄', cls: 'btn-white', onClick: () => window.print() },
        { label: '닫기', cls: 'btn-pink' },
      ],
    });
  }

  /* ---------------- 팝업 / 알림 ---------------- */
  let modalOnClose = null;
  function openModal({ icon = '', title = '', html = '', actions = [], wide = false, onClose = null }) {
    const m = $('#modal');
    $('.modal-card', m).classList.toggle('wide', wide);
    $('#modalHead').innerHTML = (icon ? `<div class="modal-icon">${icon}</div>` : '') + (title ? `<h3 class="modal-title">${esc(title)}</h3>` : '');
    $('#modalBody').innerHTML = html;
    const box = $('#modalActions');
    box.innerHTML = '';
    actions.forEach((a) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = `btn ${a.cls || ''}`;
      b.textContent = a.label;
      b.addEventListener('click', () => (a.onClick ? a.onClick() : closeModal()));
      box.appendChild(b);
    });
    modalOnClose = onClose;
    m.hidden = false;
    $('.modal-card', m).scrollTop = 0;
    const first = $('button', box);
    if (first) first.focus();
  }
  function closeModal(runOnClose = true) {
    const m = $('#modal');
    if (m.hidden) return;
    m.hidden = true;
    const cb = modalOnClose;
    modalOnClose = null;
    if (runOnClose && cb) cb();
  }

  let toastTimer = null;
  function toast(msg, action) {
    const t = $('#toast');
    t.innerHTML = `<span>${esc(msg)}</span>` + (action ? `<button type="button" class="toast-btn">${esc(action.label)}</button>` : '');
    if (action) {
      $('.toast-btn', t).addEventListener('click', () => { action.fn(); t.classList.remove('show'); });
    }
    t.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => t.classList.remove('show'), action ? 5000 : 2600);
  }

  /* =========================================================
     이벤트 연결
     ========================================================= */
  function updateToggles() {
    $$('.speed button').forEach((b) => b.classList.toggle('on', b.dataset.speed === state.data.speed));
    $('#btnSound').textContent = state.data.sound ? '🔊' : '🔇';
    const mb = $('#btnMusic');
    mb.classList.toggle('off', !state.data.music);
    // 음악은 켜져 있는데 아직 화면을 누르지 않아 나오지 않는 상태
    mb.classList.toggle('pulse', state.data.music && !bgmPlaying() && $('#home').classList.contains('active'));
  }

  function bind() {
    // 홈
    $('#btnArrange').addEventListener('click', () => {
      if (!state.data.students.length) { needStudents(true); return; }
      startShow(getPlan(true)); // 누를 때마다 새로 섞기
    });
    $('#btnSettings').addEventListener('click', () => showView('settings'));
    $('#btnSkip').addEventListener('click', skipShow);
    $('#btnSheet').addEventListener('click', openSheet);
    $('#doneBanner').addEventListener('click', () => hideBanner());
    $$('.speed button').forEach((b) => b.addEventListener('click', () => {
      state.data.speed = b.dataset.speed;
      save();
      updateToggles();
    }));
    $('#btnSound').addEventListener('click', () => {
      state.data.sound = !state.data.sound;
      save();
      updateToggles();
      if (state.data.sound) honk();
    });
    $('#btnMusic').addEventListener('click', () => {
      if (state.data.music && !bgmPlaying()) {
        // 켜져 있지만 아직 소리가 잠겨 있던 경우 → 바로 재생
        const c = audioCtx();
        if (c) c.resume().then(bgmAuto).catch(() => {});
        return;
      }
      state.data.music = !state.data.music;
      save();
      if (state.data.music) {
        const c = audioCtx();
        if (c) c.resume().then(bgmAuto).catch(() => {});
      } else {
        bgmStop();
      }
      updateToggles();
      toast(state.data.music ? '🎵 배경음악을 켰어요' : '🔕 배경음악을 껐어요');
    });
    $('#btnFull').addEventListener('click', () => {
      if (document.fullscreenElement) document.exitFullscreen();
      else if (document.documentElement.requestFullscreen) document.documentElement.requestFullscreen().catch(() => {});
    });

    // 설정: 명단 입력
    $('#btnAddNames').addEventListener('click', () => {
      const ta = $('#nameInput');
      const names = parseNames(ta.value);
      if (!names.length) { toast('추가할 이름을 입력해 주세요 ✏️'); ta.focus(); return; }
      addNames(names, false);
      ta.value = '';
    });
    $('#nameInput').addEventListener('keydown', (e) => {
      if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) { e.preventDefault(); $('#btnAddNames').click(); }
    });
    $('#btnFile').addEventListener('click', () => $('#fileInput').click());
    $('#fileInput').addEventListener('change', (e) => {
      const f = e.target.files[0];
      e.target.value = '';
      handleFile(f);
    });
    const drop = $('#secInput');
    drop.addEventListener('dragover', (e) => { e.preventDefault(); drop.classList.add('dragover'); });
    drop.addEventListener('dragleave', () => drop.classList.remove('dragover'));
    drop.addEventListener('drop', (e) => {
      e.preventDefault();
      drop.classList.remove('dragover');
      handleFile(e.dataTransfer.files[0]);
    });

    // 설정: 명단 수정/삭제
    $('#studentList').addEventListener('click', (e) => {
      const btn = e.target.closest('[data-act]');
      if (!btn) return;
      const id = btn.closest('.stu').dataset.id;
      const act = btn.dataset.act;
      if (act === 'edit') { state.editingId = id; renderStudentList(); }
      else if (act === 'cancel') { state.editingId = null; renderStudentList(); }
      else if (act === 'save') saveEdit(id);
      else if (act === 'del') deleteStudent(id);
    });
    $('#studentList').addEventListener('keydown', (e) => {
      if (!e.target.classList.contains('edit-input')) return;
      const id = e.target.closest('.stu').dataset.id;
      if (e.key === 'Enter') { e.preventDefault(); saveEdit(id); }
      if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); state.editingId = null; renderStudentList(); }
    });
    $('#btnExport').addEventListener('click', exportNames);
    $('#btnClearAll').addEventListener('click', () => {
      if (!state.data.students.length) { toast('지울 명단이 없어요'); return; }
      openModal({
        icon: '🗑️',
        title: '명단을 모두 지울까요?',
        html: `<p>등록된 ${state.data.students.length}명이 모두 지워져요.</p>`,
        actions: [
          { label: '모두 지우기', cls: 'btn-danger', onClick: () => { closeModal(false); state.data.students = []; state.editingId = null; save(); renderSettings(); toast('명단을 모두 지웠어요.'); } },
          { label: '취소', cls: 'btn-white', onClick: () => closeModal(false) },
        ],
      });
    });

    // 설정: 자리 모양
    $$('[data-step]').forEach((b) => b.addEventListener('click', () => {
      const [k, dv] = b.dataset.step.split(':');
      setLayout(k, state.data[k] + Number(dv));
    }));
    $('#inGroups').addEventListener('change', (e) => setLayout('groups', e.target.value));
    $('#inPerRow').addEventListener('change', (e) => setLayout('perRow', e.target.value));

    // 설정: 앞자리 / 뒷자리 고르기
    ['#frontPicker', '#backPicker'].forEach((sel) => $(sel).addEventListener('click', (e) => {
      const chip = e.target.closest('.chip');
      if (chip) togglePref(chip.dataset.id, chip.dataset.kind);
    }));
    $$('[data-clear]').forEach((b) => b.addEventListener('click', () => {
      const kind = b.dataset.clear;
      state.data.students.forEach((s) => { if (s.pref === kind) s.pref = null; });
      save();
      renderStudentList();
      renderPickers();
    }));

    // 설정: 미리보기 / 홈으로
    $('#btnPreview').addEventListener('click', openPreview);
    $('#btnGoHome').addEventListener('click', goHomeAndArrange);

    // 팝업 닫기
    $('#modalX').addEventListener('click', () => closeModal());
    $('#modal').addEventListener('click', (e) => { if (e.target.id === 'modal') closeModal(); });
    document.addEventListener('keydown', (e) => { if (e.key === 'Escape') closeModal(); });

    // 창 크기가 바뀌면 다시 그리기 (애니메이션 중이면 바로 완성)
    let rt = null;
    window.addEventListener('resize', () => {
      clearTimeout(rt);
      rt = setTimeout(() => {
        const g = state.geo;
        const wrap = $('#lotWrap');
        if (g && Math.abs(g.wrapW - wrap.clientWidth) < 2 && Math.abs(g.wrapH - wrap.clientHeight) < 2) return;
        if (state.anim) skipShow();
        else renderLot();
      }, 150);
    });
  }

  /* ---------------- 시작 ---------------- */
  renderTitle();
  bind();
  updateToggles();
  statusIdle();
  renderLot();

  // 소리: 첫 클릭 때 시작, 다른 창으로 가면 잠시 멈춤
  ['pointerdown', 'keydown', 'touchstart'].forEach((ev) => document.addEventListener(ev, unlockAudio, true));
  document.addEventListener('visibilitychange', () => {
    if (!actx) return;
    if (document.hidden) actx.suspend().catch(() => {});
    else actx.resume().catch(() => {});
  });
  if (state.data.music) setTimeout(() => toast('🎵 화면을 한 번 누르면 신나는 음악이 나와요!'), 600);
  if (document.fonts && document.fonts.ready) {
    document.fonts.ready.then(() => { if (!state.anim) renderLot(); });
  }
})();
