// SVG stick-figure production rigs.
// Loaded by harness.html before a unit scene. Everything is deterministic in t.
// Stage: FLOOR=1240 so pipeline captions (y~1382) sit on empty foreground floor,
// structurally below every grounded character (caption-clear by construction).
'use strict';

const V2 = (() => {
  const lerp = (a, b, t) => a + (b - a) * t;
  const clamp01 = t => Math.max(0, Math.min(1, t));
  const ease = t => { t = clamp01(t); return t * t * (3 - 2 * t); };
  const easeOutBack = t => { t = clamp01(t); const c = 1.70158; return 1 + (c + 1) * Math.pow(t - 1, 3) + c * Math.pow(t - 1, 2); };
  function track(keys, t) {
    if (t <= keys[0][0]) return keys[0][1];
    for (let i = 1; i < keys.length; i++)
      if (t <= keys[i][0]) return lerp(keys[i-1][1], keys[i][1], ease((t - keys[i-1][0]) / (keys[i][0] - keys[i-1][0])));
    return keys[keys.length - 1][1];
  }
  function gait(t, hz = 2.2, amp = 16) {
    const p = t * hz * 2 * Math.PI;
    return { thighL: Math.sin(p) * amp, thighR: Math.sin(p + Math.PI) * amp,
             bob: Math.abs(Math.sin(p)) * 9, arm: Math.sin(p + Math.PI) * amp * 0.8 };
  }

  const SVGNS = 'http://www.w3.org/2000/svg';
  const el = (tag, attrs, parent) => {
    const e = document.createElementNS(SVGNS, tag);
    for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, v);
    if (parent) parent.appendChild(e);
    return e;
  };
  const INK = '#1c1c24';
  const FLOOR = 1240;            // character baseline (feet)
  const WALL_B = 1180;           // wall/floor boundary

  // ---- sets. look: day | night | sunset | dusk
  const LOOKS = {
    day:    { wall: '#cfc3dd', skirt: '#e6e0ef', floor: '#e3b98a', plank: '#c89a66' },
    night:  { wall: '#3a4060', skirt: '#4a5174', floor: '#8a6a4a', plank: '#755838' },
    sunset: { wall: '#e8a87c', skirt: '#f3c9a8', floor: '#c98a5a', plank: '#a96f42' },
  };
  LOOKS.dusk = LOOKS.sunset;
  function addSet(svg, opts = {}) {
    const L = LOOKS[opts.look || 'day'];
    el('rect', { x: 0, y: 0, width: 1080, height: WALL_B, fill: L.wall }, svg);
    el('rect', { x: 0, y: WALL_B - 80, width: 1080, height: 80, fill: L.skirt, stroke: INK, 'stroke-width': 6 }, svg);
    el('rect', { x: 0, y: WALL_B, width: 1080, height: 1920 - WALL_B, fill: L.floor }, svg);
    // flat-style detail so camera moves register on optical flow (QC) and the
    // frame has texture: dado rail, outlined wall panels, dense floor planks.
    const deco = el('g', { stroke: L.plank, 'stroke-width': 5, fill: 'none', opacity: 0.8 }, svg);
    el('line', { x1: 0, y1: 640, x2: 1080, y2: 640, 'stroke-width': 7 }, deco);
    [90, 420, 750].forEach(x => el('rect', { x, y: 220, width: 240, height: 360, rx: 6 }, deco));
    const g = el('g', { stroke: L.plank, 'stroke-width': 6 }, svg);
    [[0,1310,1080,1310],[0,1430,1080,1430],[0,1550,1080,1550],[0,1660,1080,1660],[0,1790,1080,1790],
     [240,WALL_B,240,1310],[700,1310,700,1430],[380,1430,380,1550],[820,1550,820,1660],
     [420,1660,420,1790],[900,1790,900,1920],[150,1790,150,1920]]
      .forEach(([x1,y1,x2,y2]) => el('line', { x1, y1, x2, y2 }, g));
    return L;
  }

  // ---- character rigs; identity = headwear on shared stick geometry.
  const KINDS = {
    you:          { legs: 120, legW: 15, torso: 130, torsoW: 16, arm: 100, armW: 13, headR: 48, headCy: -178 },
    guard:        { legs: 145, legW: 16, torso: 150, torsoW: 18, arm: 112, armW: 14, headR: 54, headCy: -205 },
    thief:        { legs: 170, legW: 14, torso: 170, torsoW: 15, arm: 118, armW: 12, headR: 46, headCy: -216 },
    thief_cop:    { legs: 170, legW: 14, torso: 170, torsoW: 15, arm: 118, armW: 12, headR: 46, headCy: -216 },
    thief_sparky: { legs: 170, legW: 14, torso: 170, torsoW: 15, arm: 118, armW: 12, headR: 46, headCy: -216 },
  };
  const RIGS = [];               // geometry-assert registry
  let NOW = 0;                   // scene clock, drives built-in idle motion

  function addRig(svg, kind, id) {
    const K = KINDS[kind];
    const root = el('g', { id, stroke: INK, 'stroke-linecap': 'round', fill: 'none' }, svg);
    const leg = side => {
      const g = el('g', {}, root);
      el('line', { x1: 0, y1: 0, x2: 0, y2: K.legs, 'stroke-width': K.legW }, g);
      el('line', { x1: 0, y1: K.legs, x2: 28, y2: K.legs, 'stroke-width': K.legW }, g);
      return g;
    };
    const legL = leg('L'), legR = leg('R');
    const torso = el('g', {}, root);
    el('line', { x1: 0, y1: 0, x2: 0, y2: -K.torso, 'stroke-width': K.torsoW }, torso);
    const arm = () => {
      const g = el('g', {}, torso);
      el('line', { x1: 0, y1: 0, x2: 0, y2: K.arm, 'stroke-width': K.armW }, g);
      return g;
    };
    const armL = arm(), armR = arm();
    const head = el('g', {}, torso);
    const hc = K.headCy;
    el('circle', { cx: 0, cy: hc, r: K.headR, fill: '#fdf7ee', 'stroke-width': 10 }, head);

    const nose = () => el('path', { d: `M 40 ${hc-2} L 86 ${hc+10} L 42 ${hc+20} Z`, fill: '#fdf7ee', 'stroke-width': 7 }, head);
    const dotEye = (x, y) => el('circle', { cx: x, cy: y, r: 6, fill: INK, stroke: 'none' }, head);
    const mouth = d => el('path', { id: `${id}-mouth`, d, 'stroke-width': 7 }, head);

    if (kind === 'you') {               // white hard hat
      el('path', { d: `M -50 ${hc-18} A 50 42 0 0 1 50 ${hc-18} L 50 ${hc-10} L -50 ${hc-10} Z`, fill: '#f4f4f4', 'stroke-width': 8 }, head);
      el('rect', { x: -58, y: hc-14, width: 116, height: 12, rx: 6, fill: '#f4f4f4', 'stroke-width': 7 }, head);
      dotEye(-18, hc+6); dotEye(18, hc+6);
      mouth(`M -14 ${hc+30} Q 0 ${hc+40} 14 ${hc+30}`);
    } else if (kind === 'guard') {      // sky-blue cap + glasses
      el('path', { d: `M -56 ${hc-23} A 56 56 0 0 1 56 ${hc-23} L 56 ${hc-13} L -56 ${hc-13} Z`, fill: '#79b8e8', 'stroke-width': 8 }, head);
      el('rect', { x: -34, y: hc-57, width: 68, height: 14, rx: 7, fill: '#79b8e8', 'stroke-width': 7 }, head);
      el('circle', { cx: -30, cy: hc+1, r: 16, 'stroke-width': 6 }, head);
      el('circle', { cx: 12, cy: hc+1, r: 16, 'stroke-width': 6 }, head);
      el('circle', { id: `${id}-pupL`, cx: -26, cy: hc+1, r: 6, fill: INK, stroke: 'none' }, head);
      el('circle', { id: `${id}-pupR`, cx: 16, cy: hc+1, r: 6, fill: INK, stroke: 'none' }, head);
      mouth(`M -18 ${hc+37} Q 0 ${hc+47} 18 ${hc+37}`);
    } else if (kind === 'thief') {      // teal hood arc + goggles + pointy nose + scarf
      el('path', { d: `M -26 -150 Q 0 -162 26 -150`, stroke: '#d9a62e', 'stroke-width': 12, fill: 'none' }, torso);
      el('path', { d: `M -48 ${hc-22} A 48 48 0 0 1 48 ${hc-22}`, stroke: '#2f8d84', 'stroke-width': 12, fill: 'none' }, head);
      el('circle', { cx: -4, cy: hc-36, r: 11, fill: '#e8923a', 'stroke-width': 6 }, head);
      el('circle', { cx: 22, cy: hc-38, r: 11, fill: '#e8923a', 'stroke-width': 6 }, head);
      nose(); dotEye(14, hc+4);
      mouth(`M 4 ${hc+32} Q 20 ${hc+38} 34 ${hc+32}`);
    } else if (kind === 'thief_cop') {  // same thief, navy driver's cap, no goggles
      el('path', { d: `M -50 ${hc-20} A 50 50 0 0 1 50 ${hc-20} L 50 ${hc-10} L -50 ${hc-10} Z`, fill: '#324a78', 'stroke-width': 8 }, head);
      el('rect', { x: -58, y: hc-16, width: 116, height: 13, rx: 6, fill: '#324a78', 'stroke-width': 7 }, head);
      nose(); dotEye(14, hc+4);
      mouth(`M 4 ${hc+32} Q 20 ${hc+38} 34 ${hc+32}`);
    } else {                            // thief_sparky: same thief, yellow hard hat + goggles
      el('path', { d: `M -50 ${hc-18} A 50 42 0 0 1 50 ${hc-18} L 50 ${hc-10} L -50 ${hc-10} Z`, fill: '#f2c14e', 'stroke-width': 8 }, head);
      el('rect', { x: -58, y: hc-14, width: 116, height: 12, rx: 6, fill: '#f2c14e', 'stroke-width': 7 }, head);
      el('circle', { cx: -4, cy: hc-34, r: 11, fill: '#e8923a', 'stroke-width': 6 }, head);
      el('circle', { cx: 22, cy: hc-36, r: 11, fill: '#e8923a', 'stroke-width': 6 }, head);
      nose(); dotEye(14, hc+4);
      mouth(`M 4 ${hc+32} Q 20 ${hc+38} 34 ${hc+32}`);
    }

    const T = (e, s) => e.setAttribute('transform', s);
    const hip = -K.torso + 10, shoulder = -K.torso + 2;
    const rig = {
      root, kind, id, K,
      x: 0, y: FLOOR, offstage: false, phase: RIGS.length * 2.1,
      // attach a held prop into a hand (inherits arm rotation); returns the group
      attach(side, buildFn) {
        const g = el('g', { transform: `translate(0 ${K.arm})` }, side === 'L' ? armL : armR);
        buildFn(g, el);
        return g;
      },
      pose(p) {
        const g = p.gait || null;
        const walking = !!g;
        // built-in idle life: every standing character breathes, sways and drifts its
        // arms a little, phase-offset per rig — a pose hold must never read as frozen.
        const ph = rig.phase, sway = walking ? 0 : Math.sin(NOW * 1.7 + ph) * 2.6;
        const breath = walking ? 0 : Math.sin(NOW * 2.3 + ph) * 4.5;
        const drift = walking ? 0 : Math.sin(NOW * 1.9 + ph) * 5;
        rig.x = p.x; rig.y = (p.y ?? FLOOR); rig.offstage = p.x < -80 || p.x > 1160;
        T(root, `translate(${p.x} ${rig.y - (walking ? g.bob : 0) + (p.crouch || 0) + breath * 0.4}) scale(${p.flip ? -1 : 1} 1)`);
        T(torso, `translate(0 ${hip}) rotate(${(p.torso || 0) + sway} 0 0)`);
        T(legL, `translate(-11 ${hip}) rotate(${walking ? g.thighL : (p.legL ?? 2)} 0 0)`);
        T(legR, `translate(11 ${hip}) rotate(${walking ? g.thighR : (p.legR ?? -2)} 0 0)`);
        T(armL, `translate(-9 ${shoulder - hip}) rotate(${(walking && p.armL == null ? g.arm : (p.armL || 0)) + drift} 0 0)`);
        T(armR, `translate(9 ${shoulder - hip}) rotate(${(walking && p.armR == null ? -g.arm : (p.armR || 0)) - drift} 0 0)`);
        T(head, `translate(0 ${(p.headDy || 0) + breath * 0.6}) rotate(${(p.head || 0) + sway * 0.8} 0 ${hc})`);
      },
    };
    RIGS.push(rig);
    return rig;
  }

  // ---- geometry asserts (iteration-budget rule: geometry never needs an eyeball pass).
  // Called by the renderer every N frames; throws with a precise message on violation.
  // Scene opt-outs: window.SCENE.air = [ids allowed off the floor],
  //                 window.SCENE.near = [[idA, idB] pairs allowed to overlap].
  function checkGeometry(t) {
    const S = window.SCENE || {};
    const air = new Set(S.air || []);
    const near = (S.near || []).map(p => p.join('|'));
    for (const r of RIGS) {
      if (r.offstage || air.has(r.id)) continue;
      if (Math.abs(r.y - FLOOR) > 80)
        throw new Error(`geometry@${t.toFixed(2)}s: ${r.id} off the floor (y=${r.y}, FLOOR=${FLOOR})`);
      const feet = r.y + 14;  // feet land at root y (hip offset cancels leg length)
      if (feet > 1290)
        throw new Error(`geometry@${t.toFixed(2)}s: ${r.id} feet enter caption band (y=${feet})`);
    }
    for (let i = 0; i < RIGS.length; i++) for (let j = i + 1; j < RIGS.length; j++) {
      const a = RIGS[i], b = RIGS[j];
      if (a.offstage || b.offstage) continue;
      if (near.includes(`${a.id}|${b.id}`) || near.includes(`${b.id}|${a.id}`)) continue;
      if (Math.abs(a.x - b.x) < 130)
        throw new Error(`geometry@${t.toFixed(2)}s: ${a.id} overlaps ${b.id} (dx=${Math.abs(a.x - b.x).toFixed(0)})`);
    }
    return true;
  }
  const resetRigs = () => { RIGS.length = 0; };
  const setNow = t => { NOW = t; };

  // ---- props ----------------------------------------------------------------
  const P = {};
  // big round vault door on the wall; returns dial setters, clock, door shake
  P.vaultDoor = (svg, x = 540, opts = {}) => {
    const g = el('g', { transform: `translate(${x} 0)` }, svg);
    el('rect', { x: -230, y: 420, width: 460, height: 760, fill: '#9aa3b2', stroke: INK, 'stroke-width': 10 }, g);
    el('circle', { cx: 0, cy: 790, r: 170, fill: '#b9c2d0', stroke: INK, 'stroke-width': 10 }, g);
    const dial = dx => {
      const d = el('g', { transform: `translate(${dx} 790)` }, g);
      el('circle', { cx: 0, cy: 0, r: 52, fill: '#e6e0ef', stroke: INK, 'stroke-width': 8 }, d);
      const nd = el('line', { x1: 0, y1: 0, x2: 0, y2: -40, stroke: INK, 'stroke-width': 8, 'stroke-linecap': 'round' }, d);
      return a => nd.setAttribute('transform', `rotate(${a})`);
    };
    const out = { g, setShake: dx => g.setAttribute('transform', `translate(${x + dx} 0)`) };
    if (opts.dials === 2) { out.dialL = dial(-85); out.dialR = dial(85); }
    else out.dial = dial(0);
    if (opts.clock) {
      const c = el('g', { transform: 'translate(0 560)' }, g);
      el('circle', { cx: 0, cy: 0, r: 64, fill: '#fdf7ee', stroke: INK, 'stroke-width': 8 }, c);
      const nd = el('line', { x1: 0, y1: 0, x2: 0, y2: -46, stroke: '#c44', 'stroke-width': 8, 'stroke-linecap': 'round' }, c);
      out.clockNeedle = a => nd.setAttribute('transform', `rotate(${a})`);
    }
    return out;
  };
  // swinging door in a frame; pivot at left edge. setOpen(0..1)
  P.door = (svg, x, opts = {}) => {
    const w = opts.w || 170, h = opts.h || 560, top = WALL_B - h;
    const g = el('g', { transform: `translate(${x} ${top})` }, svg);
    el('rect', { x: -14, y: -14, width: w + 28, height: h + 14, fill: 'none', stroke: INK, 'stroke-width': 12 }, g);
    const leaf = el('g', {}, g);
    el('rect', { x: 0, y: 0, width: w, height: h, fill: opts.fill || '#8c93a4', stroke: INK, 'stroke-width': 9 }, leaf);
    el('circle', { cx: w - 28, cy: h / 2, r: 10, fill: INK, stroke: 'none' }, leaf);
    return { g, setOpen: f => leaf.setAttribute('transform', `translate(0 0) scale(${1 - 0.82 * clamp01(f)} 1)`) };
  };
  P.pillar = (svg, x) => {
    const g = el('g', {}, svg);
    el('rect', { x: x - 55, y: 0, width: 110, height: WALL_B, fill: '#bdb3cf', stroke: INK, 'stroke-width': 8 }, g);
    return g;
  };
  P.partition = (svg, x, w = 300) => {   // glass partition panel
    const g = el('g', {}, svg);
    el('rect', { x, y: 430, width: w, height: WALL_B - 430, fill: '#dfe9f2', 'fill-opacity': 0.55, stroke: INK, 'stroke-width': 8 }, g);
    el('line', { x1: x + 24, y1: 470, x2: x + w * 0.45, y2: 560, stroke: '#ffffff', 'stroke-width': 10, opacity: 0.8 }, g);
    return g;
  };
  P.closet = (svg, x) => {               // grey supply closet w/ opening door
    const g = el('g', {}, svg);
    el('rect', { x: x - 10, y: 560, width: 240, height: WALL_B - 560, fill: '#9aa0ab', stroke: INK, 'stroke-width': 9 }, g);
    const leaf = el('g', {}, g);
    el('rect', { x, y: 570, width: 220, height: WALL_B - 570, fill: '#8a909b', stroke: INK, 'stroke-width': 8 }, leaf);
    el('circle', { cx: x + 190, cy: 880, r: 9, fill: INK, stroke: 'none' }, leaf);
    return { g, setOpen: f => leaf.setAttribute('transform', `translate(${-70 * clamp01(f)} 0) scale(${1 - 0.5 * clamp01(f)} 1)`) };
  };
  P.lamp = (svg, x, y = 520) => {        // wall alarm lamp; setOn(0..1)
    const g = el('g', { transform: `translate(${x} ${y})` }, svg);
    el('rect', { x: -26, y: 28, width: 52, height: 18, fill: '#8a8f9c', stroke: INK, 'stroke-width': 7 }, g);
    const glow = el('circle', { cx: 0, cy: 0, r: 46, fill: '#e0262c', opacity: 0, stroke: 'none' }, g);
    const bulb = el('circle', { cx: 0, cy: 0, r: 30, fill: '#7a2c30', stroke: INK, 'stroke-width': 8 }, g);
    return { g, setOn: f => { glow.setAttribute('opacity', 0.45 * f); bulb.setAttribute('fill', f > 0.5 ? '#e0262c' : '#7a2c30'); } };
  };
  P.lever = (svg, x, y = 700) => {       // red wall lever; setPull(0..1)
    const g = el('g', { transform: `translate(${x} ${y})` }, svg);
    el('rect', { x: -22, y: -60, width: 44, height: 120, rx: 10, fill: '#cfc8dd', stroke: INK, 'stroke-width': 8 }, g);
    const arm = el('g', {}, g);
    el('line', { x1: 0, y1: 0, x2: 0, y2: -70, stroke: INK, 'stroke-width': 12, 'stroke-linecap': 'round' }, arm);
    el('circle', { cx: 0, cy: -70, r: 16, fill: '#e0262c', stroke: INK, 'stroke-width': 7 }, arm);
    return { g, setPull: f => arm.setAttribute('transform', `rotate(${lerp(-40, 50, clamp01(f))})`) };
  };
  P.panel = (svg, x, y = 600) => {       // small wall panel w/ switch + light
    const g = el('g', { transform: `translate(${x} ${y})` }, svg);
    el('rect', { x: -70, y: -90, width: 140, height: 180, rx: 14, fill: '#e6e0ef', stroke: INK, 'stroke-width': 9 }, g);
    const sw = el('line', { x1: 0, y1: 40, x2: 0, y2: -8, stroke: INK, 'stroke-width': 12, 'stroke-linecap': 'round' }, g);
    const light = el('circle', { cx: 0, cy: -55, r: 16, fill: '#8a8f9c', stroke: INK, 'stroke-width': 6 }, g);
    return { g, setFlip: f => sw.setAttribute('transform', `rotate(${lerp(-25, 25, clamp01(f))} 0 40)`),
             setLight: c => light.setAttribute('fill', c) };
  };
  P.pad = (svg, x, y = 640) => {         // round biometric pad; setColor
    const g = el('g', { transform: `translate(${x} ${y})` }, svg);
    el('rect', { x: -44, y: -58, width: 88, height: 116, rx: 12, fill: '#e6e0ef', stroke: INK, 'stroke-width': 8 }, g);
    const dot = el('circle', { cx: 0, cy: 0, r: 24, fill: '#8a8f9c', stroke: INK, 'stroke-width': 7 }, g);
    return { g, setColor: c => dot.setAttribute('fill', c) };
  };
  P.tray = (svg, id) => {                // cash tray (movable); setPos; burst dye
    const g = el('g', { id }, svg);
    el('rect', { x: -90, y: -34, width: 180, height: 44, rx: 8, fill: '#8c93a4', stroke: INK, 'stroke-width': 8 }, g);
    [[-60, -56], [-10, -56], [40, -56]].forEach(([bx, by]) =>
      el('rect', { x: bx, y: by, width: 44, height: 26, rx: 5, fill: '#9fcf9a', stroke: INK, 'stroke-width': 6 }, g));
    const dye = el('g', { opacity: 0 }, g);
    [[-50, -70, 34], [0, -92, 44], [48, -66, 30], [-8, -56, 26]].forEach(([cx, cy, r]) =>
      el('circle', { cx, cy, r, fill: '#ef7bac', stroke: INK, 'stroke-width': 7 }, dye));
    return { g, set: s => g.setAttribute('transform', s),
             setDye: f => { dye.setAttribute('opacity', clamp01(f)); dye.setAttribute('transform', `scale(${0.4 + 0.6 * clamp01(f)})`); } };
  };
  P.floorPad = (svg, x) => {             // mantrap floor sensor; setColor
    const e = el('ellipse', { cx: x, cy: FLOOR + 40, rx: 95, ry: 24, fill: '#8a8f9c', stroke: INK, 'stroke-width': 8 }, svg);
    return { g: e, setColor: c => e.setAttribute('fill', c) };
  };
  // held props (build inside rig.attach)
  P.heldDrill = (g, mk) => {
    mk('rect', { x: -10, y: -14, width: 95, height: 30, rx: 10, fill: '#8c93a4', stroke: INK, 'stroke-width': 7 }, g);
    mk('rect', { x: 85, y: -7, width: 55, height: 16, fill: '#3c3c46', stroke: INK, 'stroke-width': 6 }, g);
  };
  P.heldClipboard = (g, mk) => {
    mk('rect', { x: -8, y: -60, width: 110, height: 140, rx: 8, fill: '#c9a36a', stroke: INK, 'stroke-width': 7 }, g);
    mk('rect', { x: 4, y: -48, width: 86, height: 116, fill: '#fdf7ee', stroke: INK, 'stroke-width': 5 }, g);
  };
  P.heldBadge = (g, mk) => mk('rect', { x: -6, y: -20, width: 70, height: 46, rx: 6, fill: '#fdf7ee', stroke: INK, 'stroke-width': 6 }, g);
  P.heldSkimmer = (g, mk) => mk('rect', { x: -6, y: -14, width: 56, height: 34, rx: 6, fill: '#3c3c46', stroke: INK, 'stroke-width': 6 }, g);
  P.heldSensor = (g, mk) => mk('circle', { cx: 0, cy: 0, r: 22, fill: '#e6e0ef', stroke: INK, 'stroke-width': 7 }, g);
  P.heldToolbox = (g, mk) => {
    mk('rect', { x: -40, y: 0, width: 110, height: 60, rx: 8, fill: '#c0533e', stroke: INK, 'stroke-width': 7 }, g);
    mk('path', { d: 'M -20 0 Q 15 -28 50 0', fill: 'none', stroke: INK, 'stroke-width': 8 }, g);
  };
  P.heldBag = (g, mk) => {
    mk('path', { d: 'M -50 10 Q -55 70 0 72 Q 55 70 50 10 Q 25 -6 -50 10 Z', fill: '#5d5d68', stroke: INK, 'stroke-width': 7 }, g);
  };
  // full-screen diagram sets (no wall/floor)
  P.diagramBG = (svg, fill = '#3a4060') => el('rect', { x: 0, y: 0, width: 1080, height: 1920, fill }, svg);
  P.bankExterior = svg => {              // night exterior w/ moon
    el('rect', { x: 0, y: 0, width: 1080, height: 1920, fill: '#232b4a' }, svg);
    el('circle', { cx: 540, cy: 430, r: 150, fill: '#f2ebc8', stroke: INK, 'stroke-width': 8 }, svg);
    const b = el('g', { transform: 'translate(540 1150)' }, svg);
    el('rect', { x: -330, y: 0, width: 660, height: 520, fill: '#8a7f9e', stroke: INK, 'stroke-width': 10 }, b);
    el('path', { d: 'M -380 0 L 0 -200 L 380 0 Z', fill: '#9a8fae', stroke: INK, 'stroke-width': 10 }, b);
    [[-240, 60], [-80, 60], [80, 60], [200, 60], [-240, 260], [-80, 260], [80, 260], [200, 260]].forEach(([wx, wy]) =>
      el('rect', { x: wx, y: wy, width: 90, height: 120, fill: '#2b3252', stroke: INK, 'stroke-width': 7 }, b));
    el('rect', { x: -70, y: 320, width: 140, height: 200, fill: '#3c3c46', stroke: INK, 'stroke-width': 8 }, b);
    return b;
  };
  return { lerp, clamp01, ease, easeOutBack, track, gait, el, addSet, addRig, LOOKS, SVGNS,
           FLOOR, WALL_B, INK, P, checkGeometry, resetRigs, setNow };
})();
window.V2 = V2;
