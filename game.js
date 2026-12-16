/* Fruit Slash - swipe to slice flying fruit, dodge the bombs.
 * PewPlay original, revised 14/12/2026: common pp-start/pp-panel shell,
 * tropical dawn market sky (warm dusk in dark theme), a Gentle mode beside the original
 * Classic and Time Attack, keyboard blade (hold Space + arrow keys),
 * aria-live announcements and reduced-motion support. Classic and Time
 * Attack keep their original numbers and saved bests.
 * Plain JavaScript, no dependencies. All art is drawn with the canvas API
 * and every sound is synthesized with Web Audio.
 */
(function () {
  'use strict';

  var GAME_ID = 'fruit-slash';
  var FONT = 'ui-rounded, "SF Pro Rounded", "Arial Rounded MT Bold", "Nunito", "Trebuchet MS", system-ui, sans-serif';
  var TAU = Math.PI * 2;
  var REDUCED = !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  function isLight() { return document.documentElement.getAttribute('data-theme') === 'light'; }
  function announce(msg) {
    var el = document.getElementById('sr-status');
    if (el) el.textContent = msg;
  }

  /* ------------------------------------------------------------------ */
  /* Small helpers                                                       */
  /* ------------------------------------------------------------------ */
  var store = {
    get: function (k, d) {
      try { var v = localStorage.getItem(GAME_ID + ':' + k); return v === null ? d : JSON.parse(v); } catch (e) { return d; }
    },
    set: function (k, v) {
      try { localStorage.setItem(GAME_ID + ':' + k, JSON.stringify(v)); } catch (e) { /* storage blocked */ }
    }
  };
  function rand(a, b) { return a + Math.random() * (b - a); }
  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
  function lerp(a, b, t) { return a + (b - a) * t; }
  function pick(arr) { return arr[(Math.random() * arr.length) | 0]; }
  // deterministic RNG for sprite textures (same look every resize)
  function seeded(seed) {
    return function () {
      seed |= 0; seed = seed + 0x6D2B79F5 | 0;
      var t = Math.imul(seed ^ seed >>> 15, 1 | seed);
      t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
      return ((t ^ t >>> 14) >>> 0) / 4294967296;
    };
  }
  function radial(c, x0, y0, r0, x1, y1, r1, stops) {
    var g = c.createRadialGradient(x0, y0, r0, x1, y1, r1);
    for (var i = 0; i < stops.length; i++) g.addColorStop(stops[i][0], stops[i][1]);
    return g;
  }
  function linear(c, x0, y0, x1, y1, stops) {
    var g = c.createLinearGradient(x0, y0, x1, y1);
    for (var i = 0; i < stops.length; i++) g.addColorStop(stops[i][0], stops[i][1]);
    return g;
  }
  function circlePath(c, r) { c.beginPath(); c.arc(0, 0, r, 0, TAU); }
  function gloss(c, x, y, rx, ry, a) {
    c.save();
    c.translate(x, y);
    c.scale(rx, ry);
    c.fillStyle = radial(c, 0, 0, 0, 0, 0, 1, [[0, 'rgba(255,255,255,' + a + ')'], [1, 'rgba(255,255,255,0)']]);
    circlePath(c, 1); c.fill();
    c.restore();
  }
  function seedDrop(c, x, y, ang, w, h, col) {
    c.save(); c.translate(x, y); c.rotate(ang);
    c.fillStyle = col;
    c.beginPath(); c.moveTo(0, -h);
    c.bezierCurveTo(w, -h * 0.4, w, h, 0, h);
    c.bezierCurveTo(-w, h, -w, -h * 0.4, 0, -h);
    c.fill();
    c.fillStyle = 'rgba(255,255,255,0.35)';
    c.beginPath(); c.ellipse(-w * 0.3, 0, w * 0.22, h * 0.4, 0, 0, TAU); c.fill();
    c.restore();
  }
  function leaf(c, x, y, ang, len, wid, c1, c2) {
    c.save(); c.translate(x, y); c.rotate(ang);
    c.fillStyle = linear(c, 0, -wid, 0, wid, [[0, c1], [1, c2]]);
    c.beginPath(); c.moveTo(0, 0);
    c.quadraticCurveTo(len * 0.5, -wid, len, 0);
    c.quadraticCurveTo(len * 0.5, wid, 0, 0);
    c.fill();
    c.strokeStyle = 'rgba(0,60,0,0.45)'; c.lineWidth = wid * 0.12;
    c.beginPath(); c.moveTo(len * 0.05, 0); c.lineTo(len * 0.9, 0); c.stroke();
    c.restore();
  }

  /* ------------------------------------------------------------------ */
  /* Fruit art: each type draws its skin and its cross-section ("inside")*/
  /* in unit space (radius 1).                                           */
  /* ------------------------------------------------------------------ */
  var TYPES = {};

  // --- Watermelon ---
  TYPES.watermelon = {
    scale: 1.2, ext: 1.3, juice: '#ff3355', juice2: '#ff8095', hit: 1.05,
    skin: function (c) {
      c.save();
      c.beginPath(); c.ellipse(0, 0, 1.18, 0.95, 0, 0, TAU);
      c.fillStyle = radial(c, -0.35, -0.35, 0.05, 0, 0, 1.3, [[0, '#8ee070'], [0.45, '#3c9c34'], [1, '#14501b']]);
      c.fill(); c.clip();
      c.strokeStyle = 'rgba(12,58,18,0.85)'; c.lineWidth = 0.13; c.lineJoin = 'round';
      for (var i = -4; i <= 4; i++) {
        c.beginPath();
        for (var s = 0; s <= 24; s++) {
          var y = -1 + s / 12;
          var k = Math.sqrt(Math.max(0, 1 - y * y));
          var x = i * 0.27 * (0.35 + 0.65 * k) * 1.3 + Math.sin(s * 1.9 + i) * 0.035;
          if (s === 0) c.moveTo(x, y); else c.lineTo(x, y);
        }
        c.stroke();
      }
      c.restore();
      gloss(c, -0.42, -0.45, 0.5, 0.3, 0.45);
      c.beginPath(); c.ellipse(0, 0, 1.18, 0.95, 0, 0, TAU);
      c.strokeStyle = 'rgba(0,30,0,0.35)'; c.lineWidth = 0.04; c.stroke();
    },
    inside: function (c) {
      c.beginPath(); c.ellipse(0, 0, 1.18, 0.95, 0, 0, TAU); c.fillStyle = '#1d6a24'; c.fill();
      c.beginPath(); c.ellipse(0, 0, 1.1, 0.88, 0, 0, TAU); c.fillStyle = '#eafbc8'; c.fill();
      c.beginPath(); c.ellipse(0, 0, 1.0, 0.79, 0, 0, TAU);
      c.fillStyle = radial(c, 0, 0, 0, 0, 0, 1.05, [[0, '#ff8a96'], [0.55, '#f5384f'], [1, '#d81d3a']]);
      c.fill();
      var r = seeded(11);
      c.fillStyle = 'rgba(255,200,205,0.35)';
      for (var i = 0; i < 40; i++) { var a = r() * TAU, d = r() * 0.85; c.beginPath(); c.arc(Math.cos(a) * d, Math.sin(a) * d * 0.78, 0.02 + r() * 0.025, 0, TAU); c.fill(); }
      for (i = 0; i < 12; i++) { a = i / 12 * TAU; seedDrop(c, Math.cos(a) * 0.62, Math.sin(a) * 0.48, a + Math.PI / 2, 0.045, 0.075, '#1c0f10'); }
      for (i = 0; i < 6; i++) { a = i / 6 * TAU + 0.5; seedDrop(c, Math.cos(a) * 0.3, Math.sin(a) * 0.23, a + Math.PI / 2, 0.04, 0.065, '#2a1414'); }
    }
  };

  // --- Orange ---
  TYPES.orange = {
    scale: 0.95, ext: 1.25, juice: '#ff9a12', juice2: '#ffd06a', hit: 1.05,
    skin: function (c) {
      circlePath(c, 1);
      c.fillStyle = radial(c, -0.35, -0.4, 0.05, 0, 0, 1.15, [[0, '#ffdc7a'], [0.45, '#ff9d1c'], [1, '#d9590a']]);
      c.fill();
      c.save(); circlePath(c, 1); c.clip();
      var r = seeded(5); c.fillStyle = 'rgba(150,55,0,0.22)';
      for (var i = 0; i < 160; i++) { var a = r() * TAU, d = Math.sqrt(r()); c.beginPath(); c.arc(Math.cos(a) * d, Math.sin(a) * d, 0.012 + r() * 0.012, 0, TAU); c.fill(); }
      c.restore();
      gloss(c, -0.38, -0.42, 0.42, 0.3, 0.55);
      c.fillStyle = '#5d7a1c'; c.beginPath(); c.arc(0.05, -0.9, 0.08, 0, TAU); c.fill();
      leaf(c, 0.08, -0.92, -0.5, 0.55, 0.2, '#8fe05a', '#2f8a2a');
    },
    inside: function (c) {
      circlePath(c, 1); c.fillStyle = '#f07f0c'; c.fill();
      circlePath(c, 0.93); c.fillStyle = '#fff1d8'; c.fill();
      for (var i = 0; i < 10; i++) {
        var a0 = i / 10 * TAU + 0.035, a1 = (i + 1) / 10 * TAU - 0.035, am = (a0 + a1) / 2;
        c.beginPath();
        c.moveTo(Math.cos(am) * 0.1, Math.sin(am) * 0.1);
        c.arc(0, 0, 0.86, a0, a1);
        c.closePath();
        c.fillStyle = radial(c, 0, 0, 0.05, 0, 0, 0.9, [[0, '#ffd36a'], [0.6, '#ffab2a'], [1, '#ff8a10']]);
        c.fill();
        c.strokeStyle = 'rgba(255,240,200,0.45)'; c.lineWidth = 0.025;
        for (var k = 0; k < 3; k++) {
          var aa = lerp(a0, a1, 0.25 + k * 0.25);
          c.beginPath(); c.moveTo(Math.cos(aa) * 0.3, Math.sin(aa) * 0.3); c.lineTo(Math.cos(aa) * 0.72, Math.sin(aa) * 0.72); c.stroke();
        }
      }
      circlePath(c, 0.1); c.fillStyle = '#fff1d8'; c.fill();
      gloss(c, -0.3, -0.35, 0.35, 0.25, 0.3);
    }
  };

  // --- Apple ---
  function applePath(c) {
    c.beginPath();
    c.moveTo(0, -0.62);
    c.bezierCurveTo(0.35, -1.0, 1.05, -0.85, 1.0, -0.1);
    c.bezierCurveTo(0.98, 0.55, 0.55, 1.0, 0.18, 0.95);
    c.bezierCurveTo(0.08, 0.93, -0.08, 0.93, -0.18, 0.95);
    c.bezierCurveTo(-0.55, 1.0, -0.98, 0.55, -1.0, -0.1);
    c.bezierCurveTo(-1.05, -0.85, -0.35, -1.0, 0, -0.62);
    c.closePath();
  }
  function appleStem(c) {
    c.strokeStyle = '#6b3d1a'; c.lineWidth = 0.09; c.lineCap = 'round';
    c.beginPath(); c.moveTo(0, -0.6); c.quadraticCurveTo(0.02, -0.9, 0.14, -1.08); c.stroke();
    leaf(c, 0.06, -0.86, -0.35, 0.6, 0.22, '#9ae860', '#2e8f2c');
  }
  TYPES.apple = {
    scale: 0.95, ext: 1.3, juice: '#ffe8a0', juice2: '#fff6d4', hit: 1.0,
    skin: function (c) {
      applePath(c);
      c.fillStyle = radial(c, -0.35, -0.3, 0.05, 0, 0.1, 1.2, [[0, '#ff7b6b'], [0.5, '#e0232b'], [1, '#860c16']]);
      c.fill();
      c.save(); applePath(c); c.clip();
      c.strokeStyle = 'rgba(255,220,120,0.1)'; c.lineWidth = 0.04;
      for (var i = -3; i <= 3; i += 2) { c.beginPath(); c.moveTo(i * 0.18, -0.7); c.quadraticCurveTo(i * 0.25, 0.1, i * 0.12, 0.95); c.stroke(); }
      c.restore();
      gloss(c, -0.42, -0.35, 0.32, 0.26, 0.7);
      appleStem(c);
    },
    inside: function (c) {
      applePath(c); c.fillStyle = '#c21b22'; c.fill();
      c.save(); c.scale(0.92, 0.92); c.translate(0, 0.02); applePath(c);
      c.fillStyle = radial(c, 0, 0, 0.05, 0, 0, 1, [[0, '#fffbe6'], [0.7, '#fbeec0'], [1, '#f1dc98']]);
      c.fill(); c.restore();
      c.strokeStyle = 'rgba(200,160,80,0.5)'; c.lineWidth = 0.03;
      c.beginPath();
      for (var i = 0; i <= 10; i++) { var a = i / 10 * TAU - Math.PI / 2, d = i % 2 ? 0.12 : 0.3; c.lineTo(Math.cos(a) * d, Math.sin(a) * d + 0.05); }
      c.stroke();
      for (i = 0; i < 5; i++) { a = i / 5 * TAU - Math.PI / 2; seedDrop(c, Math.cos(a) * 0.17, Math.sin(a) * 0.17 + 0.05, a + Math.PI / 2, 0.04, 0.07, '#5a3010'); }
      appleStem(c);
    }
  };

  // --- Kiwi ---
  TYPES.kiwi = {
    scale: 0.85, ext: 1.25, juice: '#8fdc2e', juice2: '#d2f78a', hit: 1.08,
    skin: function (c) {
      c.beginPath(); c.ellipse(0, 0, 1.08, 0.9, 0, 0, TAU);
      c.fillStyle = radial(c, -0.3, -0.3, 0.05, 0, 0, 1.2, [[0, '#c4945c'], [0.5, '#8a5a33'], [1, '#4b2e19']]);
      c.fill();
      c.save(); c.clip();
      var r = seeded(9); c.lineWidth = 0.014; c.lineCap = 'round';
      for (var i = 0; i < 340; i++) {
        var a = r() * TAU, d = Math.sqrt(r()), x = Math.cos(a) * d * 1.08, y = Math.sin(a) * d * 0.9, aa = r() * TAU;
        c.strokeStyle = r() < 0.5 ? 'rgba(235,200,140,0.3)' : 'rgba(40,20,5,0.3)';
        c.beginPath(); c.moveTo(x, y); c.lineTo(x + Math.cos(aa) * 0.06, y + Math.sin(aa) * 0.06); c.stroke();
      }
      c.restore();
      gloss(c, -0.4, -0.35, 0.4, 0.25, 0.25);
    },
    inside: function (c) {
      c.beginPath(); c.ellipse(0, 0, 1.08, 0.9, 0, 0, TAU); c.fillStyle = '#6b4526'; c.fill();
      c.beginPath(); c.ellipse(0, 0, 1.0, 0.82, 0, 0, TAU);
      c.fillStyle = radial(c, 0, 0, 0.1, 0, 0, 1.0, [[0, '#e8fb9c'], [0.35, '#a7e443'], [1, '#4f9e19']]);
      c.fill();
      c.strokeStyle = 'rgba(245,255,210,0.28)'; c.lineWidth = 0.018;
      for (var i = 0; i < 44; i++) { var a = i / 44 * TAU; c.beginPath(); c.moveTo(Math.cos(a) * 0.28, Math.sin(a) * 0.23); c.lineTo(Math.cos(a) * 0.92, Math.sin(a) * 0.76); c.stroke(); }
      for (i = 0; i < 30; i++) {
        a = i / 30 * TAU + (i % 2) * 0.05; var d = i % 2 ? 0.4 : 0.47;
        c.save(); c.translate(Math.cos(a) * d, Math.sin(a) * d * 0.82); c.rotate(a);
        c.fillStyle = '#140d06'; c.beginPath(); c.ellipse(0, 0, 0.05, 0.022, 0, 0, TAU); c.fill(); c.restore();
      }
      c.beginPath(); c.ellipse(0, 0, 0.24, 0.18, 0, 0, TAU);
      c.fillStyle = radial(c, 0, 0, 0, 0, 0, 0.26, [[0, '#ffffff'], [1, '#f1f8c8']]); c.fill();
      gloss(c, -0.35, -0.3, 0.35, 0.2, 0.25);
    }
  };

  // --- Banana (curved, so it gets its own path) ---
  function bananaPath(c) {
    c.beginPath();
    c.moveTo(-1.08, -0.38);
    c.quadraticCurveTo(0, 1.35, 1.08, -0.38);
    c.quadraticCurveTo(1.04, -0.52, 0.94, -0.5);
    c.quadraticCurveTo(0, 0.45, -0.94, -0.5);
    c.quadraticCurveTo(-1.04, -0.52, -1.08, -0.38);
    c.closePath();
  }
  function bananaTips(c) {
    c.strokeStyle = '#6a4a1c'; c.lineWidth = 0.1; c.lineCap = 'round';
    c.beginPath(); c.moveTo(-1.0, -0.45); c.lineTo(-1.2, -0.66); c.stroke();
    c.fillStyle = '#3a2810'; c.beginPath(); c.arc(1.04, -0.43, 0.06, 0, TAU); c.fill();
  }
  TYPES.banana = {
    scale: 1.1, ext: 1.3, juice: '#fff0a0', juice2: '#fffbe0', hit: 0.85,
    skin: function (c) {
      bananaPath(c);
      c.fillStyle = linear(c, 0, -0.5, 0, 0.5, [[0, '#fff59a'], [0.5, '#ffd83a'], [1, '#e19d0c']]);
      c.fill();
      c.save(); bananaPath(c); c.clip();
      c.strokeStyle = 'rgba(160,110,0,0.4)'; c.lineWidth = 0.035;
      c.beginPath(); c.moveTo(-1.0, -0.42); c.quadraticCurveTo(0, 0.95, 1.0, -0.42); c.stroke();
      var r = seeded(3); c.fillStyle = 'rgba(110,70,10,0.45)';
      for (var i = 0; i < 9; i++) { var t = r(), x = lerp(-0.8, 0.8, t), y = 0.25 - Math.abs(x) * 0.5 + r() * 0.15; c.beginPath(); c.arc(x, y, 0.02 + r() * 0.03, 0, TAU); c.fill(); }
      c.restore();
      c.strokeStyle = 'rgba(255,255,255,0.55)'; c.lineWidth = 0.06; c.lineCap = 'round';
      c.beginPath(); c.moveTo(-0.6, -0.12); c.quadraticCurveTo(0, 0.35, 0.55, -0.1); c.stroke();
      bananaTips(c);
    },
    inside: function (c) {
      bananaPath(c); c.fillStyle = '#f2c316'; c.fill();
      c.save(); c.translate(0, 0.02); c.scale(0.9, 0.82); bananaPath(c);
      c.fillStyle = linear(c, 0, -0.5, 0, 0.5, [[0, '#fffbe4'], [1, '#fbe7a6']]); c.fill(); c.restore();
      c.fillStyle = 'rgba(140,90,30,0.55)';
      for (var i = 0; i < 9; i++) { var t = lerp(-0.7, 0.7, i / 8); var y = 0.32 * (1 - t * t / 0.6) - 0.08; c.beginPath(); c.arc(t, y, 0.025, 0, TAU); c.fill(); }
      bananaTips(c);
    }
  };

  // --- Pineapple ---
  function pineCrown(c) {
    var leaves = [[-0.9, 0.95], [-0.55, 1.15], [-0.2, 1.3], [0.2, 1.3], [0.55, 1.15], [0.9, 0.95], [0, 1.05]];
    for (var i = 0; i < leaves.length; i++) {
      var a = -Math.PI / 2 + leaves[i][0] * 0.62;
      leaf(c, leaves[i][0] * 0.12, -0.72, a, leaves[i][1] * 0.75, 0.16, i % 2 ? '#7ad84e' : '#5cc23e', '#1f7a2e');
    }
  }
  function pineBody(c) { c.beginPath(); c.ellipse(0, 0.1, 0.84, 1.0, 0, 0, TAU); }
  TYPES.pineapple = {
    scale: 1.1, ext: 1.9, juice: '#ffd23a', juice2: '#fff3a0', hit: 1.0,
    skin: function (c) {
      pineCrown(c);
      pineBody(c);
      c.fillStyle = radial(c, -0.3, -0.25, 0.05, 0, 0.1, 1.15, [[0, '#ffe58a'], [0.5, '#f2ad25'], [1, '#b56a0c']]);
      c.fill();
      c.save(); pineBody(c); c.clip();
      c.strokeStyle = 'rgba(130,70,5,0.65)'; c.lineWidth = 0.035;
      for (var k = -8; k <= 8; k++) {
        c.beginPath(); c.moveTo(k * 0.26 - 1.2, -1.1); c.lineTo(k * 0.26 + 1.2, 1.3); c.stroke();
        c.beginPath(); c.moveTo(k * 0.26 + 1.2, -1.1); c.lineTo(k * 0.26 - 1.2, 1.3); c.stroke();
      }
      for (var i = -6; i <= 6; i++) for (var j = -6; j <= 6; j++) {
        var x = i * 0.13 + (j % 2 ? 0.065 : 0) * 2, y = j * 0.135 + 0.1;
        if ((i + j) % 2) continue;
        c.fillStyle = 'rgba(110,55,0,0.55)'; c.beginPath(); c.arc(x, y + 0.03, 0.028, 0, TAU); c.fill();
        c.fillStyle = 'rgba(255,240,170,0.5)'; c.beginPath(); c.arc(x - 0.01, y - 0.01, 0.018, 0, TAU); c.fill();
      }
      c.restore();
      gloss(c, -0.35, -0.3, 0.3, 0.38, 0.35);
    },
    inside: function (c) {
      pineCrown(c);
      pineBody(c); c.fillStyle = '#c47d10'; c.fill();
      c.save(); c.translate(0, 0.1); c.scale(0.9, 0.92); c.translate(0, -0.1); pineBody(c);
      c.fillStyle = radial(c, 0, 0.1, 0.1, 0, 0.1, 1, [[0, '#fff8c8'], [0.4, '#ffe66e'], [1, '#ffc632']]); c.fill(); c.restore();
      c.strokeStyle = 'rgba(255,255,230,0.4)'; c.lineWidth = 0.02;
      for (var i = 0; i < 36; i++) { var a = i / 36 * TAU; c.beginPath(); c.moveTo(Math.cos(a) * 0.25, 0.1 + Math.sin(a) * 0.3); c.lineTo(Math.cos(a) * 0.7, 0.1 + Math.sin(a) * 0.85); c.stroke(); }
      c.beginPath(); c.ellipse(0, 0.1, 0.2, 0.26, 0, 0, TAU); c.fillStyle = 'rgba(255,252,220,0.9)'; c.fill();
    }
  };

  // --- Peach ---
  TYPES.peach = {
    scale: 0.95, ext: 1.25, juice: '#ffa64a', juice2: '#ffd6a0', hit: 1.05,
    skin: function (c) {
      circlePath(c, 1);
      c.fillStyle = radial(c, -0.4, -0.4, 0.05, 0.1, 0.1, 1.2, [[0, '#ffe7ae'], [0.35, '#ffb877'], [0.75, '#ff7468'], [1, '#c63a52']]);
      c.fill();
      c.strokeStyle = 'rgba(170,40,60,0.45)'; c.lineWidth = 0.05; c.lineCap = 'round';
      c.beginPath(); c.moveTo(0.05, -0.95); c.bezierCurveTo(0.35, -0.5, 0.3, 0.2, -0.05, 0.55); c.stroke();
      c.save(); circlePath(c, 1); c.clip();
      var r = seeded(21); c.fillStyle = 'rgba(255,240,220,0.18)';
      for (var i = 0; i < 120; i++) { var a = r() * TAU, d = Math.sqrt(r()); c.beginPath(); c.arc(Math.cos(a) * d, Math.sin(a) * d, 0.012, 0, TAU); c.fill(); }
      c.restore();
      gloss(c, -0.42, -0.4, 0.38, 0.28, 0.45);
      leaf(c, 0.05, -0.95, -0.9, 0.55, 0.2, '#9be05e', '#2f8a2a');
    },
    inside: function (c) {
      circlePath(c, 1); c.fillStyle = '#ec5f5c'; c.fill();
      circlePath(c, 0.93);
      c.fillStyle = radial(c, 0, 0, 0.2, 0, 0, 0.95, [[0, '#ff9a4a'], [0.4, '#ffbe5c'], [1, '#ffd88a']]); c.fill();
      c.strokeStyle = 'rgba(220,60,40,0.35)'; c.lineWidth = 0.03;
      for (var i = 0; i < 26; i++) { var a = i / 26 * TAU; c.beginPath(); c.moveTo(Math.cos(a) * 0.3, Math.sin(a) * 0.36); c.lineTo(Math.cos(a) * 0.5, Math.sin(a) * 0.56); c.stroke(); }
      c.beginPath(); c.ellipse(0, 0, 0.3, 0.38, 0, 0, TAU);
      c.fillStyle = radial(c, -0.08, -0.1, 0.02, 0, 0, 0.4, [[0, '#b8653f'], [1, '#6a2c18']]); c.fill();
      c.strokeStyle = 'rgba(60,20,8,0.6)'; c.lineWidth = 0.025;
      for (i = -2; i <= 2; i++) { c.beginPath(); c.moveTo(-0.22, i * 0.12); c.quadraticCurveTo(0, i * 0.12 + 0.07, 0.22, i * 0.12); c.stroke(); }
      leaf(c, 0.05, -0.95, -0.9, 0.55, 0.2, '#9be05e', '#2f8a2a');
    }
  };

  // --- Coconut ---
  TYPES.coconut = {
    scale: 1.0, ext: 1.2, juice: '#f2f7ff', juice2: '#ffffff', hit: 1.05,
    skin: function (c) {
      circlePath(c, 1);
      c.fillStyle = radial(c, -0.35, -0.35, 0.05, 0, 0, 1.15, [[0, '#a8774d'], [0.5, '#6c4226'], [1, '#341d0f']]);
      c.fill();
      c.save(); circlePath(c, 1); c.clip();
      var r = seeded(7); c.lineWidth = 0.02; c.lineCap = 'round';
      for (var i = 0; i < 260; i++) {
        var a = r() * TAU, d = Math.sqrt(r()), x = Math.cos(a) * d, y = Math.sin(a) * d, aa = a + Math.PI / 2 + (r() - 0.5) * 0.8, l = 0.08 + r() * 0.12;
        c.strokeStyle = r() < 0.55 ? 'rgba(210,160,110,0.35)' : 'rgba(25,12,4,0.4)';
        c.beginPath(); c.moveTo(x, y); c.lineTo(x + Math.cos(aa) * l, y + Math.sin(aa) * l); c.stroke();
      }
      c.restore();
      c.fillStyle = '#21110a';
      [[-0.18, -0.5], [0.18, -0.5], [0, -0.26]].forEach(function (p) { c.beginPath(); c.ellipse(p[0], p[1], 0.08, 0.1, 0, 0, TAU); c.fill(); });
      gloss(c, -0.4, -0.42, 0.35, 0.25, 0.25);
    },
    inside: function (c) {
      circlePath(c, 1); c.fillStyle = '#4b2b16'; c.fill();
      circlePath(c, 0.88); c.fillStyle = '#2e1a0c'; c.fill();
      circlePath(c, 0.84); c.fillStyle = radial(c, 0, 0, 0.5, 0, 0, 0.84, [[0, '#ffffff'], [1, '#efe6d2']]); c.fill();
      circlePath(c, 0.56); c.fillStyle = radial(c, -0.1, -0.1, 0.05, 0, 0, 0.56, [[0, 'rgba(240,250,255,1)'], [1, 'rgba(176,214,240,1)']]); c.fill();
      gloss(c, -0.2, -0.22, 0.25, 0.15, 0.8);
    }
  };

  // --- Special: Frost Berry (freezes time) ---
  function snowflake(c, s, col) {
    c.strokeStyle = col; c.lineWidth = 0.07 * s; c.lineCap = 'round';
    for (var i = 0; i < 6; i++) {
      var a = i / 6 * TAU;
      c.save(); c.rotate(a);
      c.beginPath(); c.moveTo(0, 0); c.lineTo(0, -0.55 * s);
      c.moveTo(0, -0.3 * s); c.lineTo(0.14 * s, -0.42 * s); c.moveTo(0, -0.3 * s); c.lineTo(-0.14 * s, -0.42 * s);
      c.stroke(); c.restore();
    }
  }
  TYPES.frost = {
    scale: 0.95, ext: 1.25, juice: '#8fe6ff', juice2: '#ffffff', hit: 1.15, special: 'freeze',
    skin: function (c) {
      circlePath(c, 1);
      c.fillStyle = radial(c, -0.35, -0.4, 0.05, 0, 0, 1.15, [[0, '#f2fdff'], [0.45, '#7fd6ff'], [1, '#2165c9']]);
      c.fill();
      c.save(); circlePath(c, 1); c.clip();
      c.strokeStyle = 'rgba(255,255,255,0.35)'; c.lineWidth = 0.03;
      for (var i = 0; i < 7; i++) { var a = i / 7 * TAU; c.beginPath(); c.moveTo(Math.cos(a) * 0.3, Math.sin(a) * 0.3); c.lineTo(Math.cos(a + 0.5) * 1, Math.sin(a + 0.5) * 1); c.stroke(); }
      c.restore();
      snowflake(c, 1, 'rgba(255,255,255,0.95)');
      gloss(c, -0.4, -0.45, 0.35, 0.25, 0.7);
      leaf(c, 0.05, -0.95, -0.8, 0.5, 0.18, '#d8fbff', '#58b8e8');
    },
    inside: function (c) {
      circlePath(c, 1); c.fillStyle = '#2f7fd6'; c.fill();
      circlePath(c, 0.92); c.fillStyle = radial(c, 0, 0, 0.1, 0, 0, 0.92, [[0, '#ffffff'], [1, '#a6e8ff']]); c.fill();
      snowflake(c, 1.2, 'rgba(60,150,220,0.7)');
    }
  };

  // --- Special: Golden Plum (double points) ---
  function star(c, r1, r2) {
    c.beginPath();
    for (var i = 0; i < 10; i++) { var a = i / 10 * TAU - Math.PI / 2, d = i % 2 ? r2 : r1; c.lineTo(Math.cos(a) * d, Math.sin(a) * d); }
    c.closePath();
  }
  TYPES.gold = {
    scale: 0.95, ext: 1.25, juice: '#ffd21f', juice2: '#fff6b0', hit: 1.15, special: 'double',
    skin: function (c) {
      circlePath(c, 1);
      c.fillStyle = radial(c, -0.35, -0.4, 0.05, 0, 0, 1.15, [[0, '#fffbe0'], [0.4, '#ffd23a'], [1, '#b87400']]);
      c.fill();
      star(c, 0.62, 0.27); c.fillStyle = 'rgba(255,255,230,0.9)'; c.fill();
      c.strokeStyle = 'rgba(170,100,0,0.6)'; c.lineWidth = 0.04; c.stroke();
      c.save(); c.scale(0.01, 0.01);
      c.fillStyle = '#a35c00'; c.font = '900 40px ' + FONT; c.textAlign = 'center'; c.textBaseline = 'middle';
      c.fillText('x2', 0, 4); c.restore();
      gloss(c, -0.4, -0.45, 0.35, 0.25, 0.7);
      leaf(c, 0.05, -0.95, -0.8, 0.5, 0.18, '#fff59a', '#c99400');
    },
    inside: function (c) {
      circlePath(c, 1); c.fillStyle = '#c98a00'; c.fill();
      circlePath(c, 0.92); c.fillStyle = radial(c, 0, 0, 0.1, 0, 0, 0.92, [[0, '#fffde8'], [1, '#ffdc4a']]); c.fill();
      star(c, 0.5, 0.22); c.fillStyle = '#ffb800'; c.fill();
    }
  };

  // --- Bomb ---
  TYPES.bomb = {
    scale: 1.0, ext: 1.65, hit: 0.95, bomb: true,
    skin: function (c) {
      c.fillStyle = linear(c, -0.25, -1.05, 0.25, -0.8, [[0, '#c3c7d6'], [1, '#5a5e70']]);
      c.fillRect(-0.24, -1.08, 0.48, 0.26);
      c.strokeStyle = '#c99b5a'; c.lineWidth = 0.08; c.lineCap = 'round';
      c.beginPath(); c.moveTo(0, -1.08); c.bezierCurveTo(0.05, -1.35, 0.3, -1.25, 0.3, -1.48); c.stroke();
      circlePath(c, 0.95);
      c.fillStyle = radial(c, -0.35, -0.38, 0.03, 0, 0, 1.05, [[0, '#7d8299'], [0.4, '#2f3244'], [1, '#08090f']]);
      c.fill();
      c.lineWidth = 0.05; c.strokeStyle = 'rgba(255,60,80,0.85)'; c.stroke();
      // hazard emblem
      circlePath(c, 0.36); c.fillStyle = '#e8213a'; c.fill();
      c.lineWidth = 0.05; c.strokeStyle = '#ffd0d6'; c.stroke();
      c.fillStyle = '#fff';
      c.beginPath(); c.moveTo(-0.06, -0.24); c.lineTo(0.06, -0.24); c.lineTo(0.035, 0.07); c.lineTo(-0.035, 0.07); c.closePath(); c.fill();
      c.beginPath(); c.arc(0, 0.17, 0.055, 0, TAU); c.fill();
      gloss(c, -0.38, -0.42, 0.32, 0.2, 0.55);
    },
    inside: null
  };
  TYPES.bomb.fuseTip = { x: 0.3, y: -1.48 };

  var FRUIT_LIST = ['watermelon', 'orange', 'apple', 'kiwi', 'banana', 'pineapple', 'peach', 'coconut'];

  /* ------------------------------------------------------------------ */
  /* Sound: everything synthesized with Web Audio                        */
  /* ------------------------------------------------------------------ */
  var Sound = {
    ac: null, out: null, noise: null, muted: !!store.get('muted', false),
    unlock: function () {
      if (!this.ac) {
        var AC = window.AudioContext || window.webkitAudioContext;
        if (!AC) return;
        try { this.ac = new AC(); } catch (e) { return; }
        var comp = this.ac.createDynamicsCompressor();
        comp.threshold.value = -14; comp.ratio.value = 6;
        this.out = this.ac.createGain();
        this.out.gain.value = this.muted ? 0 : 0.8;
        this.out.connect(comp); comp.connect(this.ac.destination);
        var len = this.ac.sampleRate, buf = this.ac.createBuffer(1, len, this.ac.sampleRate), d = buf.getChannelData(0);
        for (var i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
        this.noise = buf;
      }
      if (this.ac.state === 'suspended') this.ac.resume();
    },
    setMuted: function (m) {
      this.muted = m; store.set('muted', m);
      if (this.out) this.out.gain.setTargetAtTime(m ? 0 : 0.8, this.ac.currentTime, 0.02);
    },
    ok: function () { return this.ac && !this.muted && this.ac.state === 'running'; },
    env: function (g, t, a, peak, dec) {
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(peak, t + a);
      g.gain.exponentialRampToValueAtTime(0.0001, t + a + dec);
    },
    pan: function (x) {
      if (!this.ac.createStereoPanner) return null;
      var p = this.ac.createStereoPanner(); p.pan.value = clamp(x, -1, 1) * 0.6; return p;
    },
    chain: function (nodes) { for (var i = 0; i < nodes.length - 1; i++) if (nodes[i] && nodes[i + 1]) nodes[i].connect(nodes[i + 1]); },
    noiseSrc: function (t, dur) {
      var s = this.ac.createBufferSource(); s.buffer = this.noise; s.loop = true;
      s.start(t, Math.random() * 0.5); s.stop(t + dur + 0.05); return s;
    },
    tone: function (type, f0, f1, t, a, peak, dec, panX) {
      var o = this.ac.createOscillator(), g = this.ac.createGain(), p = panX !== undefined ? this.pan(panX) : null;
      o.type = type; o.frequency.setValueAtTime(f0, t);
      if (f1 !== f0) o.frequency.exponentialRampToValueAtTime(f1, t + a + dec);
      this.env(g, t, a, peak, dec);
      o.connect(g); if (p) { g.connect(p); p.connect(this.out); } else g.connect(this.out);
      o.start(t); o.stop(t + a + dec + 0.05);
    },
    // blade whoosh
    swish: function (power, panX) {
      if (!this.ok()) return;
      var t = this.ac.currentTime, dur = 0.16 + power * 0.08;
      var s = this.noiseSrc(t, dur), bp = this.ac.createBiquadFilter(), g = this.ac.createGain(), p = this.pan(panX);
      bp.type = 'bandpass'; bp.Q.value = 1.4;
      var f = rand(900, 1300);
      bp.frequency.setValueAtTime(f, t); bp.frequency.exponentialRampToValueAtTime(f * rand(3, 4.5), t + dur * 0.6);
      bp.frequency.exponentialRampToValueAtTime(f * 1.5, t + dur);
      this.env(g, t, dur * 0.35, 0.22 + power * 0.18, dur * 0.65);
      this.chain([s, bp, g, p || this.out]); if (p) p.connect(this.out);
    },
    // wet fruit hit
    squish: function (panX, pitch) {
      if (!this.ok()) return;
      var t = this.ac.currentTime;
      var s = this.noiseSrc(t, 0.25), lp = this.ac.createBiquadFilter(), g = this.ac.createGain(), p = this.pan(panX);
      lp.type = 'lowpass'; lp.Q.value = 6;
      lp.frequency.setValueAtTime(2600 * pitch, t); lp.frequency.exponentialRampToValueAtTime(300, t + 0.2);
      this.env(g, t, 0.005, 0.55, 0.2);
      this.chain([s, lp, g, p || this.out]); if (p) p.connect(this.out);
      this.tone('sine', 520 * pitch, 140 * pitch, t, 0.004, 0.32, 0.12, panX);
      // tiny splat crackle
      var s2 = this.noiseSrc(t + 0.02, 0.06), hp = this.ac.createBiquadFilter(), g2 = this.ac.createGain();
      hp.type = 'highpass'; hp.frequency.value = 3500;
      this.env(g2, t + 0.02, 0.003, 0.18, 0.05);
      this.chain([s2, hp, g2, this.out]);
    },
    bomb: function () {
      if (!this.ok()) return;
      var t = this.ac.currentTime;
      var s = this.noiseSrc(t, 1.8), lp = this.ac.createBiquadFilter(), g = this.ac.createGain();
      lp.type = 'lowpass'; lp.frequency.setValueAtTime(3000, t); lp.frequency.exponentialRampToValueAtTime(80, t + 1.5);
      this.env(g, t, 0.01, 1.0, 1.6);
      this.chain([s, lp, g, this.out]);
      this.tone('sine', 120, 28, t, 0.01, 0.9, 1.0);
      this.tone('square', 60, 30, t, 0.01, 0.2, 0.5);
    },
    fuse: function () {
      if (!this.ok()) return;
      var t = this.ac.currentTime;
      var s = this.noiseSrc(t, 0.5), hp = this.ac.createBiquadFilter(), g = this.ac.createGain();
      hp.type = 'highpass'; hp.frequency.value = 5000;
      this.env(g, t, 0.05, 0.07, 0.45);
      this.chain([s, hp, g, this.out]);
    },
    toss: function () {
      if (!this.ok()) return;
      this.tone('sine', 150, 260, this.ac.currentTime, 0.01, 0.12, 0.1);
    },
    combo: function (n) {
      if (!this.ok()) return;
      var t = this.ac.currentTime, notes = [523, 659, 784, 1047, 1319, 1568, 2093];
      for (var i = 0; i < Math.min(n, 7); i++) this.tone('triangle', notes[i], notes[i], t + i * 0.06, 0.005, 0.22, 0.22);
    },
    miss: function () {
      if (!this.ok()) return;
      var t = this.ac.currentTime;
      this.tone('sawtooth', 240, 110, t, 0.01, 0.12, 0.3);
      this.tone('sine', 180, 90, t, 0.01, 0.25, 0.3);
    },
    freeze: function () {
      if (!this.ok()) return;
      var t = this.ac.currentTime;
      for (var i = 0; i < 9; i++) this.tone('sine', rand(1800, 3600), rand(1500, 3000), t + i * 0.04, 0.005, 0.08, 0.5);
      var s = this.noiseSrc(t, 0.8), hp = this.ac.createBiquadFilter(), g = this.ac.createGain();
      hp.type = 'highpass'; hp.frequency.value = 6000; this.env(g, t, 0.1, 0.12, 0.7);
      this.chain([s, hp, g, this.out]);
    },
    double: function () {
      if (!this.ok()) return;
      var t = this.ac.currentTime;
      this.tone('triangle', 400, 1200, t, 0.01, 0.2, 0.3);
      [784, 988, 1175, 1568].forEach(function (f, i) { Sound.tone('square', f, f, t + 0.08 + i * 0.07, 0.005, 0.06, 0.18); });
    },
    tick: function (hi) {
      if (!this.ok()) return;
      this.tone('sine', hi ? 1400 : 1000, hi ? 1400 : 1000, this.ac.currentTime, 0.003, 0.15, 0.06);
    },
    start: function () {
      if (!this.ok()) return;
      var t = this.ac.currentTime;
      [392, 523, 659, 784].forEach(function (f, i) { Sound.tone('triangle', f, f, t + i * 0.07, 0.005, 0.2, 0.2); });
    },
    over: function () {
      if (!this.ok()) return;
      var t = this.ac.currentTime;
      [659, 523, 440, 330].forEach(function (f, i) { Sound.tone('triangle', f, f * 0.98, t + i * 0.13, 0.01, 0.2, 0.3); });
    },
    click: function () {
      if (!this.ok()) return;
      this.tone('sine', 700, 900, this.ac.currentTime, 0.003, 0.12, 0.06);
    }
  };

  /* ------------------------------------------------------------------ */
  /* Canvas, sizing, sprites                                             */
  /* ------------------------------------------------------------------ */
  var cvs = document.getElementById('game');
  var ctx = cvs.getContext('2d');
  var W = 0, H = 0, DPR = 1, R = 40, GRAV = 900, UNIT = 1;
  var bgCanvas = document.createElement('canvas');
  var bokehSprites = [];

  function makeCanvas(w, h) { var c = document.createElement('canvas'); c.width = Math.max(1, w); c.height = Math.max(1, h); return c; }

  function buildSprites() {
    for (var k in TYPES) {
      var T = TYPES[k];
      T.rad = R * T.scale;
      T.half = T.rad * T.ext;
      var px = Math.ceil(T.half * 2 * DPR);
      T.skinImg = renderSprite(px, T.rad, T.skin);
      T.insideImg = T.inside ? renderSprite(px, T.rad, T.inside) : null;
    }
  }
  function renderSprite(px, rad, fn) {
    var c = makeCanvas(px, px), g = c.getContext('2d');
    g.translate(px / 2, px / 2); g.scale(rad * DPR, rad * DPR);
    fn(g);
    return c;
  }

  function buildBokeh() {
    bokehSprites = ['255,120,170', '255,190,90', '120,230,255'].map(function (rgb) {
      var c = makeCanvas(64, 64), g = c.getContext('2d');
      g.fillStyle = radial(g, 32, 32, 0, 32, 32, 32, [[0, 'rgba(' + rgb + ',0.9)'], [0.6, 'rgba(' + rgb + ',0.35)'], [1, 'rgba(' + rgb + ',0)']]);
      g.fillRect(0, 0, 64, 64);
      return c;
    });
  }

  // tropical dusk backdrop with a giant citrus-slice sun
  function buildBackground() {
    bgCanvas.width = Math.round(W * DPR); bgCanvas.height = Math.round(H * DPR);
    var c = bgCanvas.getContext('2d');
    c.setTransform(DPR, 0, 0, DPR, 0, 0);
    var light = isLight();
    c.fillStyle = light
      ? linear(c, 0, 0, 0, H, [[0, '#fff6e3'], [0.42, '#ffe3c2'], [0.78, '#ffc49a'], [1, '#ff9d7a']])
      : linear(c, 0, 0, 0, H, [[0, '#33161c'], [0.45, '#5c2430'], [0.8, '#8a3a34'], [1, '#b85a38']]);
    c.fillRect(0, 0, W, H);
    var r = seeded(42), m = Math.min(W, H);
    // stars (dusk only)
    for (var i = 0; i < (light ? 0 : (W * H) / 9000); i++) {
      c.fillStyle = 'rgba(255,240,255,' + (0.2 + r() * 0.6) + ')';
      c.beginPath(); c.arc(r() * W, r() * H * 0.6, r() * 1.4 + 0.3, 0, TAU); c.fill();
    }
    // citrus sun on the horizon
    var sx = W * 0.5, sy = H * 1.02, sr = Math.max(m * 0.55, W * 0.32);
    c.fillStyle = radial(c, sx, sy, sr * 0.6, sx, sy, sr * 1.9, [[0, 'rgba(255,140,100,0.32)'], [1, 'rgba(255,120,90,0)']]);
    c.fillRect(0, 0, W, H);
    c.save(); c.globalAlpha = light ? 0.3 : 0.18; c.translate(sx, sy);
    c.beginPath(); c.arc(0, 0, sr, 0, TAU); c.fillStyle = '#ffb347'; c.fill();
    c.beginPath(); c.arc(0, 0, sr * 0.93, 0, TAU); c.fillStyle = '#fff1d0'; c.fill();
    for (i = 0; i < 12; i++) {
      var a0 = i / 12 * TAU + 0.03, a1 = (i + 1) / 12 * TAU - 0.03, am = (a0 + a1) / 2;
      c.beginPath(); c.moveTo(Math.cos(am) * sr * 0.08, Math.sin(am) * sr * 0.08); c.arc(0, 0, sr * 0.86, a0, a1); c.closePath();
      c.fillStyle = '#ff9a3a'; c.fill();
    }
    c.restore();
    // distant green hills + market awning stripes along the bottom
    c.fillStyle = light ? 'rgba(47,138,42,0.20)' : 'rgba(20,60,28,0.45)';
    c.beginPath(); c.moveTo(0, H);
    c.quadraticCurveTo(W * 0.22, H * 0.80, W * 0.48, H * 0.92);
    c.quadraticCurveTo(W * 0.74, H * 1.02, W, H * 0.86);
    c.lineTo(W, H); c.closePath(); c.fill();
    c.fillStyle = light ? 'rgba(255,255,255,0.16)' : 'rgba(255,190,140,0.07)';
    for (i = 0; i < 4; i++) { c.fillRect(0, H * (0.55 + i * 0.09), W, H * 0.025); }
    var aw = Math.max(34, W / 26);
    for (i = 0; i * aw < W; i++) {
      c.fillStyle = i % 2 ? (light ? 'rgba(230,59,78,0.5)' : 'rgba(160,40,50,0.55)')
                          : (light ? 'rgba(255,250,238,0.55)' : 'rgba(230,200,170,0.4)');
      c.beginPath();
      c.moveTo(i * aw, H); c.lineTo(i * aw, H - 16);
      c.quadraticCurveTo(i * aw + aw / 2, H - 30, (i + 1) * aw, H - 16);
      c.lineTo((i + 1) * aw, H); c.closePath(); c.fill();
    }
    // palm fronds in the top corners and leaves at the bottom corners
    var s = m * 0.0024 + Math.max(W, H) * 0.0006;
    drawPalm(c, -20 * s, -30 * s, s, 1, r);
    drawPalm(c, W + 20 * s, -30 * s, s, -1, r);
    drawBush(c, 0, H, s, 1);
    drawBush(c, W, H, s, -1);
    // vignette
    c.fillStyle = radial(c, W / 2, H / 2, m * 0.35, W / 2, H / 2, Math.hypot(W, H) * 0.62, [[0, 'rgba(0,0,0,0)'], [1, light ? 'rgba(150,70,40,0.22)' : 'rgba(20,5,8,0.5)']]);
    c.fillRect(0, 0, W, H);
  }
  function drawPalm(c, x, y, s, dir, r) {
    var light = isLight();
    c.save(); c.globalAlpha = light ? 0.5 : 0.85; c.translate(x, y); c.scale(dir * s, s);
    var fronds = [0.15, 0.55, 0.95, 1.3];
    for (var f = 0; f < fronds.length; f++) {
      var ang = fronds[f], len = 230 - f * 18;
      c.save(); c.rotate(ang - 0.2);
      c.strokeStyle = light ? '#2c5a24' : '#1c0f14'; c.lineWidth = 6; c.lineCap = 'round';
      c.beginPath(); c.moveTo(0, 0); c.quadraticCurveTo(len * 0.5, -30, len, 25); c.stroke();
      c.fillStyle = f % 2 ? (light ? '#35702c' : '#241118') : (light ? '#2c5a24' : '#1c0f14');
      for (var i = 2; i < 18; i++) {
        var t = i / 18, px = len * t, py = lerp(0, 25, t * t) - Math.sin(t * Math.PI) * 18, ll = (1 - t) * 70 + 18;
        for (var side = -1; side <= 1; side += 2) {
          c.beginPath(); c.moveTo(px, py);
          c.quadraticCurveTo(px + 14, py + side * ll * 0.5, px + 26, py + side * ll + 18);
          c.quadraticCurveTo(px + 8, py + side * ll * 0.4, px + 10, py);
          c.fill();
        }
      }
      c.restore();
    }
    c.restore();
  }
  function drawBush(c, x, y, s, dir) {
    var light = isLight();
    c.save(); c.globalAlpha = light ? 0.55 : 0.9; c.translate(x, y); c.scale(dir * s, s);
    var leaves = [[-0.2, 170], [-0.6, 150], [-1.0, 190], [-1.35, 130]];
    for (var i = 0; i < leaves.length; i++) {
      c.save(); c.rotate(leaves[i][0]);
      var L = leaves[i][1];
      c.fillStyle = i % 2 ? (light ? '#2f7a2a' : '#201016') : (light ? '#256b22' : '#2a141c');
      c.beginPath(); c.moveTo(0, 0);
      c.quadraticCurveTo(L * 0.5, -L * 0.42, L, 0);
      c.quadraticCurveTo(L * 0.5, L * 0.42, 0, 0); c.fill();
      c.strokeStyle = 'rgba(20,80,30,0.5)'; c.lineWidth = 2;
      c.beginPath(); c.moveTo(0, 0); c.lineTo(L * 0.92, 0); c.stroke();
      c.restore();
    }
    c.restore();
  }

  var prevW = 0, prevH = 0;
  function resize() {
    var nw = Math.max(1, window.innerWidth), nh = Math.max(1, window.innerHeight);
    DPR = Math.min(window.devicePixelRatio || 1, 2.5);
    W = nw; H = nh;
    cvs.width = Math.round(W * DPR); cvs.height = Math.round(H * DPR);
    var m = Math.min(W, H);
    R = clamp(m * 0.086, 30, 74);
    UNIT = R / 50;              // scales effects to the fruit size
    GRAV = H * 1.3;
    // keep moving things in place relative to the new screen
    if (prevW && prevH && (prevW !== W || prevH !== H)) {
      var sx = W / prevW, sy = H / prevH;
      var all = [world.objects, world.halves, world.drops, world.stains, world.popups, world.flashes];
      all.forEach(function (list) { list.forEach(function (o) { o.x *= sx; o.y *= sy; if (o.vx !== undefined) { o.vx *= sx; o.vy *= sy; } }); });
      world.objects.forEach(function (o) { o.r = TYPES[o.type].rad * TYPES[o.type].hit; });
    }
    prevW = W; prevH = H;
    buildSprites();
    buildBackground();
  }

  /* ------------------------------------------------------------------ */
  /* World state                                                         */
  /* ------------------------------------------------------------------ */
  var world = {
    objects: [],  // whole fruits and bombs in flight
    halves: [],   // sliced halves
    drops: [],    // juice droplets and sparks
    stains: [],   // fading juice splats
    popups: [],   // floating texts
    flashes: [],  // slice streaks
    bokeh: [],
    blasts: []    // bomb explosions
  };
  var trails = [];           // blade trails (one per stroke)
  var strokes = {};          // active pointers
  var game = {
    state: 'menu',           // menu | play | paused | ending | over
    mode: 'classic',
    score: 0, lives: 3, livesMax: 3, misses: 0,
    timeLeft: 60, elapsed: 0,
    sliced: 0, bestCombo: 0,
    waveT: 0, queue: [],
    specialT: 0,
    freezeT: 0, doubleT: 0,
    endT: 0, endReason: '',
    shake: 0, flash: 0, ambientT: 0,
    lastTick: 0, now: 0
  };
  var best = { gentle: store.get('best-gentle', 0), classic: store.get('best-classic', 0), time: store.get('best-time', 0) };

  /* ------------------------------------------------------------------ */
  /* Spawning                                                            */
  /* ------------------------------------------------------------------ */
  function launch(type, opts) {
    opts = opts || {};
    var T = TYPES[type];
    var x0 = opts.x !== undefined ? opts.x : rand(0.14, 0.86) * W;
    var y0 = H + T.rad * 1.1;
    var hFrac = opts.h !== undefined ? opts.h : rand(0.55, 0.86);
    var topLimit = Math.max(H * 0.1, 70) + T.rad;   // stay under the HUD at the top
    var hgt = Math.min(H * hFrac, y0 - topLimit);
    var vy = -Math.sqrt(2 * GRAV * hgt);
    var tUp = -vy / GRAV;
    var xt = opts.tx !== undefined ? opts.tx : clamp(lerp(x0, W / 2, 0.45) + rand(-0.22, 0.22) * W, 0.12 * W, 0.88 * W);
    var o = {
      type: type, x: x0, y: y0, vx: (xt - x0) / (2 * tUp), vy: vy,
      rot: rand(0, TAU), spin: rand(-3.5, 3.5), r: T.rad * T.hit,
      bomb: !!T.bomb, special: T.special || null, age: 0, demo: !!opts.demo
    };
    world.objects.push(o);
    if (o.bomb) Sound.fuse(); else Sound.toss();
    return o;
  }
  function randomFruit() { return pick(FRUIT_LIST); }

  // schedule a wave of fruit (and maybe bombs)
  function spawnWave() {
    var d, count, bombs = 0, style, gap;
    if (game.mode === 'gentle') {
      d = clamp(game.score / 160 + game.elapsed / 200, 0, 1);
      count = 1 + Math.floor(Math.random() * (1.5 + d * 2.5));
      if (game.elapsed > 8 && Math.random() < 0.12 + d * 0.15) bombs = 1;
      if (game.elapsed < 4) count = Math.min(count, 2);
    } else if (game.mode === 'classic') {
      d = clamp(game.score / 160 + game.elapsed / 200, 0, 1);
      count = 1 + Math.floor(Math.random() * (1.5 + d * 4.5));
      if (game.elapsed > 6 && Math.random() < 0.18 + d * 0.3) bombs = d > 0.6 && Math.random() < 0.3 ? 2 : 1;
      if (game.elapsed < 4) count = Math.min(count, 2);
    } else {
      d = clamp(game.elapsed / 50, 0, 1);
      count = 2 + Math.floor(Math.random() * (2 + d * 3));
      if (game.elapsed > 3 && Math.random() < 0.32 + d * 0.15) bombs = Math.random() < 0.25 ? 2 : 1;
    }
    style = Math.random();
    gap = style < 0.4 ? 0 : style < 0.8 ? rand(0.12, 0.3) : 0.1;
    var fountainX = rand(0.25, 0.75) * W;
    var items = [];
    for (var i = 0; i < count; i++) items.push(randomFruit());
    for (i = 0; i < bombs; i++) items.splice((Math.random() * (items.length + 1)) | 0, 0, 'bomb');
    for (i = 0; i < items.length; i++) {
      var opts = {};
      if (style >= 0.8) { opts.x = fountainX + rand(-0.04, 0.04) * W; opts.tx = clamp(fountainX + (i - items.length / 2) * 0.12 * W, 0.1 * W, 0.9 * W); }
      game.queue.push({ delay: i * gap, type: items[i], opts: opts });
    }
    game.waveT = (game.mode === 'gentle' ? lerp(2.6, 1.5, d) : game.mode === 'classic' ? lerp(2.1, 1.05, d) : lerp(1.35, 0.9, d)) + rand(0, 0.4) + items.length * gap;
  }

  /* ------------------------------------------------------------------ */
  /* Effects                                                             */
  /* ------------------------------------------------------------------ */
  function addPopup(x, y, text, color, size, life) {
    world.popups.push({ x: x, y: y, vx: 0, vy: -40 * UNIT, text: text, color: color, size: size, life: life || 1.1, max: life || 1.1 });
  }
  function juiceBurst(x, y, ang, T) {
    var n = 22;
    for (var i = 0; i < n; i++) {
      var side = i % 2 ? 1 : -1;
      var a = ang + side * Math.PI / 2 + rand(-0.9, 0.9);
      if (i % 5 === 0) a = ang + rand(-0.3, 0.3);
      var sp = rand(120, 520) * UNIT;
      world.drops.push({
        x: x, y: y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 80 * UNIT,
        r: rand(2, 6.5) * UNIT, life: rand(0.5, 1.0), max: 1, color: i % 3 ? T.juice : T.juice2, grav: 1
      });
    }
    // splat stain on the "glass"
    var blobs = [], k = T.rad;
    blobs.push({ dx: 0, dy: 0, r: k * 0.5 });
    for (i = 0; i < 6; i++) {
      var ba = rand(0, TAU), bd = rand(0.2, 0.5) * k;
      blobs.push({ dx: Math.cos(ba) * bd + Math.cos(ang) * rand(-0.4, 0.4) * k, dy: Math.sin(ba) * bd + Math.sin(ang) * rand(-0.4, 0.4) * k, r: rand(0.25, 0.42) * k });
    }
    for (i = 0; i < 12; i++) {
      var aa = rand(0, TAU), dist = rand(0.5, 1.9) * k;
      var along = Math.abs(Math.cos(aa - ang));
      dist *= 0.7 + along * 0.7;
      blobs.push({ dx: Math.cos(aa) * dist, dy: Math.sin(aa) * dist, r: rand(0.06, 0.24) * k * (1.4 - dist / (2.6 * k)) });
    }
    world.stains.push({ x: x, y: y, color: T.juice, blobs: blobs, life: 3.2, max: 3.2 });
    if (world.stains.length > 28) world.stains.shift();
  }
  function sparkBurst(x, y, n, colors, speed) {
    for (var i = 0; i < n; i++) {
      var a = rand(0, TAU), sp = rand(0.3, 1) * speed * UNIT;
      world.drops.push({ x: x, y: y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, r: rand(1.5, 4) * UNIT, life: rand(0.4, 0.9), max: 0.9, color: pick(colors), grav: 0.3, glow: true });
    }
  }

  /* ------------------------------------------------------------------ */
  /* Slicing                                                             */
  /* ------------------------------------------------------------------ */
  function segHitsCircle(ax, ay, bx, by, cx, cy, r) {
    var dx = bx - ax, dy = by - ay, l2 = dx * dx + dy * dy;
    var t = l2 > 0 ? clamp(((cx - ax) * dx + (cy - ay) * dy) / l2, 0, 1) : 0;
    var px = ax + dx * t - cx, py = ay + dy * t - cy;
    return px * px + py * py <= r * r;
  }

  function canSlice() { return game.state === 'play' || game.state === 'menu' || game.state === 'over'; }

  function sliceSegment(ax, ay, bx, by, stroke) {
    if (!canSlice()) return;
    var ang = Math.atan2(by - ay, bx - ax);
    for (var i = world.objects.length - 1; i >= 0; i--) {
      var o = world.objects[i];
      if (!segHitsCircle(ax, ay, bx, by, o.x, o.y, o.r + 4)) continue;
      if (o.bomb) {
        if (game.state !== 'play') continue;
        world.objects.splice(i, 1);
        hitBomb(o);
        if (game.state !== 'play') return;
        continue;
      }
      world.objects.splice(i, 1);
      sliceFruit(o, ang, stroke);
    }
  }

  function sliceFruit(o, ang, stroke) {
    var T = TYPES[o.type];
    // two halves flying apart perpendicular to the cut
    var nx = -Math.sin(ang), ny = Math.cos(ang), sep = 110 * UNIT;
    for (var s = -1; s <= 1; s += 2) {
      world.halves.push({
        type: o.type, x: o.x + nx * s * 3, y: o.y + ny * s * 3,
        vx: o.vx * 0.6 + nx * s * sep + Math.cos(ang) * 40 * UNIT, vy: Math.min(o.vy, 0) * 0.4 + ny * s * sep - 60 * UNIT,
        rot: o.rot, spin: o.spin + s * rand(1.5, 3.5), clip: ang - o.rot, side: s
      });
    }
    world.flashes.push({ x: o.x, y: o.y, ang: ang, len: T.rad * 2.8, life: 0.2, max: 0.2 });
    juiceBurst(o.x, o.y, ang, T);
    Sound.squish((o.x / W) * 2 - 1, rand(0.85, 1.2) * (T.scale > 1.05 ? 0.8 : 1.1));
    if (o.demo || game.state !== 'play') return;

    var pts = game.doubleT > 0 ? 2 : 1;
    addScore(pts);
    game.sliced++;
    if (pts > 1) addPopup(o.x, o.y - T.rad, '+2', '#ffd23f', 26 * UNIT + 8, 0.7);
    if (o.special === 'freeze') {
      game.freezeT = 5;
      Sound.freeze();
      addPopup(o.x, o.y - T.rad * 1.6, 'FREEZE!', '#aef0ff', 40 * UNIT + 10, 1.3);
      announce('Frost Berry: clock frozen for five seconds.');
      sparkBurst(o.x, o.y, 30, ['#ffffff', '#aef0ff', '#6fd2ff'], 420);
    } else if (o.special === 'double') {
      game.doubleT = 7;
      Sound.double();
      addPopup(o.x, o.y - T.rad * 1.6, 'DOUBLE POINTS!', '#ffd23f', 36 * UNIT + 10, 1.3);
      announce('Golden Plum: double points for seven seconds.');
      sparkBurst(o.x, o.y, 30, ['#fff6b0', '#ffd21f', '#ffffff'], 420);
    }
    if (stroke) {
      stroke.count++; stroke.lastSlice = game.now;
      stroke.cx += o.x; stroke.cy += o.y;
    }
  }

  function hitBomb(o) {
    world.blasts.push({ x: o.x, y: o.y, t: 0, max: game.mode === 'classic' ? 1.3 : 0.9 });
    sparkBurst(o.x, o.y, 60, ['#ffffff', '#ffe27a', '#ff8a3a', '#ff3b55'], 900);
    if (!REDUCED) { game.shake = Math.max(game.shake, 26 * UNIT); game.flash = 1; }
    Sound.bomb();
    if (game.mode === 'classic') {
      endGame('bomb', 1.4);
    } else if (game.mode === 'gentle') {
      game.lives--; game.misses++;
      updateHud();
      addPopup(o.x, o.y - o.r, 'BOOM! -1 LIFE', '#ff5a6e', 36 * UNIT + 10, 1.2);
      announce('Bomb sliced. ' + game.lives + (game.lives === 1 ? ' life' : ' lives') + ' left.');
      if (game.lives <= 0) endGame('bomb', 1.4);
    } else {
      var loss = Math.min(game.score, 10);
      game.score -= loss;
      updateHud();
      addPopup(o.x, o.y - o.r, loss ? '-' + loss : 'BOOM!', '#ff5a6e', 44 * UNIT + 10, 1.2);
    }
  }

  function addScore(n) {
    game.score += n;
    scoreEl.textContent = game.score;
    scoreChip.classList.remove('pop'); void scoreChip.offsetWidth; scoreChip.classList.add('pop');
    clearTimeout(addScore.t); addScore.t = setTimeout(function () { scoreChip.classList.remove('pop'); }, 120);
  }

  // a stroke's combo resolves once it stops cutting
  function resolveCombo(st) {
    if (st.count >= 3 && game.state === 'play') {
      var bonus = st.count * (game.doubleT > 0 ? 2 : 1);
      addScore(bonus);
      var x = clamp(st.cx / st.count, W * 0.2, W * 0.8), y = clamp(st.cy / st.count, H * 0.22, H * 0.8);
      addPopup(x, y, st.count + ' FRUIT COMBO', '#ffe14d', 34 * UNIT + 10, 1.3);
      addPopup(x, y + 40 * UNIT + 8, '+' + bonus, '#ffffff', 30 * UNIT + 8, 1.3);
      Sound.combo(st.count);
      announce(st.count + ' fruit combo, plus ' + bonus + ' points. Score ' + game.score + '.');
      if (!REDUCED) game.shake = Math.max(game.shake, 6 * UNIT);
    }
    if (st.count > game.bestCombo && game.state === 'play') game.bestCombo = st.count;
    st.count = 0; st.cx = 0; st.cy = 0;
  }

  function loseLife(o) {
    if ((game.mode !== 'classic' && game.mode !== 'gentle') || game.state !== 'play' || o.demo) return;
    game.lives--;
    game.misses++;
    Sound.miss();
    announce('Fruit missed. ' + game.lives + (game.lives === 1 ? ' life' : ' lives') + ' left.');
    if (!REDUCED) game.shake = Math.max(game.shake, 8 * UNIT);
    var x = clamp(o.x, 40, W - 40);
    addPopup(x, H - 50 * UNIT - 20, '✖', '#ff3b55', 46 * UNIT + 10, 1.0);
    updateHud();
    if (game.lives <= 0) endGame('lives', 1.0);
  }

  /* ------------------------------------------------------------------ */
  /* Game flow                                                           */
  /* ------------------------------------------------------------------ */
  function clearWorld() {
    world.objects.length = 0; world.halves.length = 0; world.drops.length = 0;
    world.popups.length = 0; world.flashes.length = 0; world.blasts.length = 0;
    game.queue.length = 0;
  }

  function saveBest() {
    if (game.score > best[game.mode]) { best[game.mode] = game.score; store.set('best-' + game.mode, game.score); return true; }
    return false;
  }

  function startGame(mode) {
    Sound.unlock();
    game.mode = mode;
    game.state = 'play';
    game.score = 0; game.livesMax = mode === 'gentle' ? 5 : 3; game.lives = game.livesMax; game.misses = 0;
    game.timeLeft = 60; game.elapsed = 0; game.sliced = 0; game.bestCombo = 0;
    game.waveT = 0.9; game.specialT = rand(6, 9);
    game.freezeT = 0; game.doubleT = 0; game.endT = 0; game.flash = 0;
    game.lastTick = 61;
    store.set('played', store.get('played', 0) + 1);
    clearWorld();
    world.stains.length = 0;
    startEl.classList.add('hidden');
    overlay.classList.add('hidden');
    hud.classList.remove('hidden');
    btnPause.classList.remove('hidden');
    timerEl.classList.toggle('hidden', mode !== 'time');
    livesEl.classList.toggle('hidden', mode === 'time');
    paintMode();
    buildLives();
    updateHud();
    addPopup(W / 2, H * 0.45, mode === 'time' ? '60 SECONDS!' : 'SLICE!', '#ffffff', 52 * UNIT + 12, 1.0);
    announce(mode === 'time' ? 'Time Attack: sixty seconds. Slice the fruit, bombs cost ten points.'
      : mode === 'gentle' ? 'Gentle: five lives. Slice the fruit, a bomb costs one life.'
      : 'Classic: three lives. Slice the fruit, never touch a bomb.');
    Sound.start();
  }

  function endGame(reason, delay) {
    if (game.state !== 'play') return;
    game.state = 'ending';
    game.endReason = reason;
    game.endT = delay;
    game.queue.length = 0;
    btnPause.classList.add('hidden');
    if (reason === 'time') addPopup(W / 2, H * 0.45, "TIME'S UP!", '#ffe14d', 56 * UNIT + 12, 1.6);
  }

  function showGameOver() {
    game.state = 'over';
    hud.classList.add('hidden');
    var isBest = saveBest();
    var titles = {
      bomb: ['Boom!', game.mode === 'gentle' ? 'The last bomb took your last life.' : 'You sliced a bomb.'],
      lives: ['Game Over', game.livesMax === 5 ? 'Five fruits got away.' : 'Three fruits got away.'],
      time: ["Time's Up!", 'Sixty juicy seconds.']
    };
    ovTitle.textContent = game.mode === 'time' ? 'TIME ATTACK' : game.mode === 'gentle' ? 'GENTLE' : 'CLASSIC';
    ovName.textContent = titles[game.endReason][0];
    ovText.textContent = titles[game.endReason][1] + ' Score ' + game.score +
      (isBest && game.score > 0 ? ' — new best!' : ' (best ' + best[game.mode] + ').') +
      ' ' + game.sliced + ' fruits sliced, best combo ' + game.bestCombo + '.';
    ovPrimary.textContent = 'Play again';
    ovSecondary.textContent = 'Main menu';
    overlay.classList.remove('hidden');
    announce(titles[game.endReason][0] + ' ' + ovText.textContent);
    Sound.over();
    refreshBests();
    game.ambientT = 1.5;
    ovPrimary.focus();
  }

  function goMenu() {
    if (game.state === 'play' || game.state === 'paused') saveBest();
    game.state = 'menu';
    clearWorld();
    hud.classList.add('hidden');
    btnPause.classList.add('hidden');
    overlay.classList.add('hidden');
    refreshBests();
    startEl.classList.remove('hidden');
    game.ambientT = 0.4;
  }

  function pauseGame() {
    if (game.state !== 'play') return;
    game.state = 'paused';
    for (var id in strokes) delete strokes[id];
    ovTitle.textContent = game.mode === 'time' ? 'TIME ATTACK' : game.mode === 'gentle' ? 'GENTLE' : 'CLASSIC';
    ovName.textContent = 'Paused';
    ovText.textContent = 'Score ' + game.score + (game.mode === 'time'
      ? ', ' + Math.ceil(game.timeLeft) + ' seconds left.'
      : ', ' + game.lives + (game.lives === 1 ? ' life' : ' lives') + ' left.');
    ovPrimary.textContent = 'Resume';
    ovSecondary.textContent = 'Main menu';
    overlay.classList.remove('hidden');
    ovPrimary.focus();
  }
  function resumeGame() {
    if (game.state !== 'paused') return;
    game.state = 'play';
    overlay.classList.add('hidden');
  }

  /* ------------------------------------------------------------------ */
  /* Update                                                              */
  /* ------------------------------------------------------------------ */
  function update(dt) {
    game.now += dt;
    if (game.state === 'paused') return;
    kbStep(dt);

    // time scale: frost slows the world, game over gets a slow-motion beat
    var ts = 1;
    if (game.freezeT > 0) ts = 0.4;
    if (game.state === 'ending') ts = game.endReason === 'time' ? 0.6 : 0.3;
    var wdt = dt * ts;

    if (game.state === 'play') {
      game.elapsed += dt;
      if (game.freezeT > 0) { game.freezeT = Math.max(0, game.freezeT - dt); }
      if (game.doubleT > 0) { game.doubleT = Math.max(0, game.doubleT - dt); }
      if (game.mode === 'time') {
        if (game.freezeT <= 0) game.timeLeft -= dt;
        var sec = Math.ceil(game.timeLeft);
        if (sec < game.lastTick && sec <= 5 && sec > 0) Sound.tick(sec <= 2);
        game.lastTick = sec;
        if (game.timeLeft <= 0) { game.timeLeft = 0; endGame('time', 1.3); }
        // special fruits
        game.specialT -= dt;
        if (game.specialT <= 0 && game.state === 'play') {
          var hasSpecial = world.objects.some(function (o) { return o.special; });
          if (!hasSpecial && game.timeLeft > 3) launch(Math.random() < 0.5 ? 'frost' : 'gold', { h: rand(0.6, 0.8) });
          game.specialT = rand(8, 12);
        }
      }
      // waves
      game.waveT -= wdt;
      var onScreen = world.objects.length;
      if (onScreen === 0 && game.queue.length === 0) game.waveT -= wdt * 2;
      if (game.waveT <= 0 && game.state === 'play') spawnWave();
      for (var q = game.queue.length - 1; q >= 0; q--) {
        var it = game.queue[q];
        it.delay -= wdt;
        if (it.delay <= 0) { game.queue.splice(q, 1); launch(it.type, it.opts); }
      }
      updatePowersHud();
      if (game.mode === 'time') updateTimer();
    } else if (game.state === 'ending') {
      game.endT -= dt;
      if (game.endT <= 0) showGameOver();
    } else if (game.state === 'menu' || game.state === 'over') {
      // decorative fruit you can slice for fun
      game.ambientT -= dt;
      if (game.ambientT <= 0) {
        var n = 1 + (Math.random() < 0.4 ? 1 : 0);
        for (var a = 0; a < n; a++) launch(randomFruit(), { demo: true, h: rand(0.5, 0.8) });
        game.ambientT = rand(1.1, 1.8);
      }
    }

    // flying objects
    for (var i = world.objects.length - 1; i >= 0; i--) {
      var o = world.objects[i];
      o.vy += GRAV * wdt; o.x += o.vx * wdt; o.y += o.vy * wdt; o.rot += o.spin * wdt; o.age += wdt;
      if (o.bomb) {
        // fuse sparks
        if (Math.random() < 0.7) {
          var T = TYPES.bomb, ca = Math.cos(o.rot), sa = Math.sin(o.rot);
          var fx = o.x + (T.fuseTip.x * ca - T.fuseTip.y * sa) * T.rad, fy = o.y + (T.fuseTip.x * sa + T.fuseTip.y * ca) * T.rad;
          world.drops.push({ x: fx, y: fy, vx: rand(-80, 80) * UNIT, vy: rand(-120, 20) * UNIT, r: rand(1.2, 3) * UNIT, life: rand(0.15, 0.35), max: 0.35, color: pick(['#fff3a0', '#ffb43a', '#ff6a2a']), grav: 0.2, glow: true });
        }
      } else if (o.special && Math.random() < 0.5) {
        var col = o.special === 'freeze' ? ['#ffffff', '#aef0ff'] : ['#fff6b0', '#ffd21f'];
        var ang = rand(0, TAU), rr = o.r * rand(0.8, 1.3);
        world.drops.push({ x: o.x + Math.cos(ang) * rr, y: o.y + Math.sin(ang) * rr, vx: 0, vy: -30 * UNIT, r: rand(1.5, 3) * UNIT, life: 0.5, max: 0.5, color: pick(col), grav: 0, glow: true });
      }
      if (o.vy > 0 && o.y > H + o.r * 1.6) {
        world.objects.splice(i, 1);
        if (!o.bomb && !o.special) loseLife(o);
      }
    }
    for (i = world.halves.length - 1; i >= 0; i--) {
      var h = world.halves[i];
      h.vy += GRAV * wdt; h.x += h.vx * wdt; h.y += h.vy * wdt; h.rot += h.spin * wdt;
      if (h.y > H + TYPES[h.type].half * 2) world.halves.splice(i, 1);
    }
    for (i = world.drops.length - 1; i >= 0; i--) {
      var p = world.drops[i];
      p.vy += GRAV * p.grav * wdt; p.x += p.vx * wdt; p.y += p.vy * wdt;
      p.vx *= Math.pow(0.4, wdt);
      p.life -= wdt;
      if (p.life <= 0) world.drops.splice(i, 1);
    }
    for (i = world.stains.length - 1; i >= 0; i--) { world.stains[i].life -= dt; if (world.stains[i].life <= 0) world.stains.splice(i, 1); }
    for (i = world.popups.length - 1; i >= 0; i--) {
      var pp = world.popups[i]; pp.life -= dt; pp.y += pp.vy * dt;
      if (pp.life <= 0) world.popups.splice(i, 1);
    }
    for (i = world.flashes.length - 1; i >= 0; i--) { world.flashes[i].life -= dt; if (world.flashes[i].life <= 0) world.flashes.splice(i, 1); }
    for (i = world.blasts.length - 1; i >= 0; i--) { world.blasts[i].t += dt; if (world.blasts[i].t >= world.blasts[i].max) world.blasts.splice(i, 1); }

    // combos resolve shortly after the blade stops cutting
    for (var id in strokes) { var st = strokes[id]; if (st.count && game.now - st.lastSlice > 0.25) resolveCombo(st); }
    if (kb.stroke.count && game.now - kb.stroke.lastSlice > 0.25) resolveCombo(kb.stroke);

    // blade trails fade
    for (i = trails.length - 1; i >= 0; i--) {
      var tr = trails[i];
      while (tr.pts.length && game.now - tr.pts[0].t > 0.13) tr.pts.shift();
      if (!tr.active && !tr.pts.length) trails.splice(i, 1);
    }

    // background bokeh
    if (!REDUCED && world.bokeh.length < 16) world.bokeh.push({ x: rand(0, W), y: H + 40, r: rand(18, 60) * UNIT, vy: -rand(8, 24) * UNIT, k: (Math.random() * 3) | 0, a: rand(0.08, 0.22), ph: rand(0, TAU) });
    for (i = world.bokeh.length - 1; i >= 0; i--) {
      var b = world.bokeh[i]; b.y += b.vy * dt; b.ph += dt;
      if (b.y < -b.r * 2) world.bokeh.splice(i, 1);
    }

    game.shake *= Math.pow(0.004, dt);
    if (game.shake < 0.3) game.shake = 0;
    game.flash = Math.max(0, game.flash - dt * 1.6);
  }

  /* ------------------------------------------------------------------ */
  /* Render                                                              */
  /* ------------------------------------------------------------------ */
  function drawSprite(img, half, x, y, rot) {
    ctx.save(); ctx.translate(x, y); ctx.rotate(rot);
    ctx.drawImage(img, -half, -half, half * 2, half * 2);
    ctx.restore();
  }

  function render() {
    ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
    ctx.drawImage(bgCanvas, 0, 0, W, H);

    // bokeh lights
    for (var i = 0; i < world.bokeh.length; i++) {
      var b = world.bokeh[i];
      ctx.globalAlpha = b.a * (0.7 + 0.3 * Math.sin(b.ph * 1.3));
      ctx.drawImage(bokehSprites[b.k], b.x - b.r + Math.sin(b.ph * 0.6) * 10, b.y - b.r, b.r * 2, b.r * 2);
    }
    ctx.globalAlpha = 1;

    ctx.save();
    if (game.shake) ctx.translate(rand(-1, 1) * game.shake, rand(-1, 1) * game.shake);

    // juice stains
    for (i = 0; i < world.stains.length; i++) {
      var s = world.stains[i], f = s.life / s.max;
      ctx.globalAlpha = 0.5 * Math.min(1, f * 1.5);
      ctx.fillStyle = s.color;
      ctx.beginPath();
      for (var j = 0; j < s.blobs.length; j++) {
        var bl = s.blobs[j];
        ctx.moveTo(s.x + bl.dx + bl.r, s.y + bl.dy + bl.r * 0.3 * (1 - f) * 4);
        ctx.arc(s.x + bl.dx, s.y + bl.dy + bl.r * 0.3 * (1 - f) * 4, bl.r, 0, TAU);
      }
      ctx.fill();
    }
    ctx.globalAlpha = 1;

    // halves (clipped cross-sections)
    for (i = 0; i < world.halves.length; i++) {
      var h = world.halves[i], T = TYPES[h.type], big = T.half * 2;
      ctx.save();
      ctx.translate(h.x, h.y); ctx.rotate(h.rot);
      ctx.rotate(h.clip);
      ctx.beginPath();
      if (h.side < 0) ctx.rect(-big, -big, big * 2, big); else ctx.rect(-big, 0, big * 2, big);
      ctx.clip();
      ctx.rotate(-h.clip);
      ctx.drawImage(T.insideImg, -T.half, -T.half, T.half * 2, T.half * 2);
      ctx.restore();
    }

    // whole fruit & bombs
    for (i = 0; i < world.objects.length; i++) {
      var o = world.objects[i], OT = TYPES[o.type];
      if (o.bomb || o.special) {
        var pulse = 0.6 + 0.4 * Math.sin(game.now * 10 + i);
        var col = o.bomb ? '255,40,70' : o.special === 'freeze' ? '120,220,255' : '255,210,40';
        ctx.fillStyle = radial(ctx, o.x, o.y, OT.rad * 0.6, o.x, o.y, OT.rad * 1.75, [[0, 'rgba(' + col + ',' + (0.55 * pulse) + ')'], [1, 'rgba(' + col + ',0)']]);
        ctx.beginPath(); ctx.arc(o.x, o.y, OT.rad * 1.75, 0, TAU); ctx.fill();
      }
      drawSprite(OT.skinImg, OT.half, o.x, o.y, o.rot);
    }

    // juice droplets & sparks
    for (i = 0; i < world.drops.length; i++) {
      var p = world.drops[i], a = clamp(p.life / p.max, 0, 1);
      ctx.globalAlpha = p.glow ? a : Math.min(1, a * 1.6);
      ctx.fillStyle = p.color;
      ctx.beginPath(); ctx.arc(p.x, p.y, p.r * (p.glow ? 0.6 + a * 0.6 : 1), 0, TAU); ctx.fill();
    }
    ctx.globalAlpha = 1;

    // slice streaks
    ctx.lineCap = 'round';
    for (i = 0; i < world.flashes.length; i++) {
      var fl = world.flashes[i], k = fl.life / fl.max, len = fl.len * (1.3 - k * 0.3);
      var dx = Math.cos(fl.ang) * len / 2, dy = Math.sin(fl.ang) * len / 2;
      ctx.strokeStyle = 'rgba(255,255,255,' + k + ')'; ctx.lineWidth = 6 * UNIT * k + 1;
      ctx.beginPath(); ctx.moveTo(fl.x - dx, fl.y - dy); ctx.lineTo(fl.x + dx, fl.y + dy); ctx.stroke();
    }

    // bomb blasts
    for (i = 0; i < world.blasts.length; i++) drawBlast(world.blasts[i]);

    ctx.restore();

    // blade trails
    for (i = 0; i < trails.length; i++) drawTrail(trails[i]);

    // keyboard blade cursor
    if (kb.seen && game.state !== 'paused') {
      ctx.save();
      ctx.strokeStyle = kb.armed ? '#ffffff' : 'rgba(174,240,255,0.85)';
      ctx.lineWidth = 2.5;
      ctx.beginPath(); ctx.arc(kb.x, kb.y, 13 * UNIT + 4, 0, TAU); ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(kb.x - 20 * UNIT - 4, kb.y); ctx.lineTo(kb.x - 6 * UNIT, kb.y);
      ctx.moveTo(kb.x + 6 * UNIT, kb.y); ctx.lineTo(kb.x + 20 * UNIT + 4, kb.y);
      ctx.moveTo(kb.x, kb.y - 20 * UNIT - 4); ctx.lineTo(kb.x, kb.y - 6 * UNIT);
      ctx.moveTo(kb.x, kb.y + 6 * UNIT); ctx.lineTo(kb.x, kb.y + 20 * UNIT + 4);
      ctx.stroke();
      ctx.restore();
    }

    // floating texts
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.lineJoin = 'round';
    for (i = 0; i < world.popups.length; i++) {
      var pp = world.popups[i], t = 1 - pp.life / pp.max;
      var sc = t < 0.15 ? 0.5 + t / 0.15 * 0.6 : t < 0.25 ? 1.1 - (t - 0.15) : 1;
      ctx.globalAlpha = Math.min(1, pp.life / 0.3);
      ctx.save(); ctx.translate(pp.x, pp.y); ctx.scale(sc, sc);
      ctx.font = '900 ' + Math.round(pp.size) + 'px ' + FONT;
      ctx.lineWidth = Math.max(4, pp.size * 0.16);
      ctx.strokeStyle = 'rgba(90,30,18,0.88)';
      ctx.strokeText(pp.text, 0, 0);
      ctx.fillStyle = pp.color; ctx.fillText(pp.text, 0, 0);
      ctx.restore();
    }
    ctx.globalAlpha = 1;

    // frost / double tints
    if (game.freezeT > 0 && game.state !== 'over') {
      var fa = Math.min(1, game.freezeT * 2) * 0.55;
      ctx.fillStyle = radial(ctx, W / 2, H / 2, Math.min(W, H) * 0.3, W / 2, H / 2, Math.hypot(W, H) * 0.6, [[0, 'rgba(150,230,255,0)'], [1, 'rgba(170,235,255,' + fa + ')']]);
      ctx.fillRect(0, 0, W, H);
    }
    if (game.doubleT > 0 && game.state !== 'over') {
      var da = Math.min(1, game.doubleT * 2) * (0.25 + 0.1 * Math.sin(game.now * 6));
      ctx.fillStyle = radial(ctx, W / 2, H / 2, Math.min(W, H) * 0.4, W / 2, H / 2, Math.hypot(W, H) * 0.6, [[0, 'rgba(255,210,40,0)'], [1, 'rgba(255,200,40,' + da + ')']]);
      ctx.fillRect(0, 0, W, H);
    }
    if (game.flash > 0) {
      ctx.fillStyle = 'rgba(255,245,230,' + Math.min(1, game.flash) * 0.85 + ')';
      ctx.fillRect(0, 0, W, H);
    }
  }

  function drawBlast(b) {
    var t = b.t / b.max, m = Math.max(W, H);
    ctx.save(); ctx.translate(b.x, b.y);
    // light rays
    ctx.globalAlpha = (1 - t) * 0.8;
    ctx.fillStyle = '#fff4d0';
    for (var i = 0; i < 12; i++) {
      var a = i / 12 * TAU + t * 0.8, w = 0.07;
      ctx.beginPath(); ctx.moveTo(0, 0);
      ctx.lineTo(Math.cos(a - w) * m, Math.sin(a - w) * m);
      ctx.lineTo(Math.cos(a + w) * m, Math.sin(a + w) * m); ctx.closePath(); ctx.fill();
    }
    // fireball + shock ring
    var r = R * (0.8 + t * 4);
    ctx.globalAlpha = 1 - t;
    ctx.fillStyle = radial(ctx, 0, 0, 0, 0, 0, r, [[0, '#ffffff'], [0.3, '#ffe27a'], [0.7, 'rgba(255,90,40,0.6)'], [1, 'rgba(255,40,60,0)']]);
    ctx.beginPath(); ctx.arc(0, 0, r, 0, TAU); ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,' + (1 - t) + ')'; ctx.lineWidth = 8 * UNIT * (1 - t) + 1;
    ctx.beginPath(); ctx.arc(0, 0, R * (1 + t * 8), 0, TAU); ctx.stroke();
    ctx.restore();
    ctx.globalAlpha = 1;
  }

  // tapered glowing ribbon following the pointer
  function drawTrail(tr) {
    var pts = tr.pts, n = pts.length;
    if (n < 2) return;
    var maxW = clamp(R * 0.3, 7, 18);
    var passes = [[2.4, 'rgba(110,235,255,0.22)'], [1.4, 'rgba(170,250,255,0.6)'], [0.6, '#ffffff']];
    for (var pass = 0; pass < passes.length; pass++) {
      var mul = passes[pass][0];
      var left = [], right = [];
      for (var i = 0; i < n; i++) {
        var p = pts[i], q = pts[Math.min(n - 1, i + 1)], o = pts[Math.max(0, i - 1)];
        var dx = q.x - o.x, dy = q.y - o.y, l = Math.hypot(dx, dy) || 1;
        var age = clamp(1 - (game.now - p.t) / 0.13, 0, 1);
        var w = maxW * mul * Math.pow((i + 1) / n, 0.9) * (0.35 + 0.65 * age) / 2;
        left.push([p.x - dy / l * w, p.y + dx / l * w]);
        right.push([p.x + dy / l * w, p.y - dx / l * w]);
      }
      ctx.fillStyle = passes[pass][1];
      ctx.beginPath();
      ctx.moveTo(left[0][0], left[0][1]);
      for (i = 1; i < n; i++) ctx.lineTo(left[i][0], left[i][1]);
      var last = pts[n - 1], lw = Math.hypot(left[n - 1][0] - last.x, left[n - 1][1] - last.y);
      ctx.arc(last.x, last.y, lw, Math.atan2(left[n - 1][1] - last.y, left[n - 1][0] - last.x), Math.atan2(right[n - 1][1] - last.y, right[n - 1][0] - last.x), true);
      for (i = n - 1; i >= 0; i--) ctx.lineTo(right[i][0], right[i][1]);
      ctx.closePath();
      ctx.fill();
    }
  }

  /* ------------------------------------------------------------------ */
  /* HUD & screens                                                       */
  /* ------------------------------------------------------------------ */
  var hud = document.getElementById('hud');
  var scoreEl = document.getElementById('score');
  var scoreChip = scoreEl.parentElement;
  var bestLine = document.getElementById('bestLine');
  var timerEl = document.getElementById('timer');
  var livesEl = document.getElementById('lives');
  var powersEl = document.getElementById('powers');
  var startEl = document.getElementById('start');
  var overlay = document.getElementById('overlay');
  var ovTitle = document.getElementById('ov-title');
  var ovName = document.getElementById('ov-name');
  var ovText = document.getElementById('ov-text');
  var ovPrimary = document.getElementById('ov-primary');
  var ovSecondary = document.getElementById('ov-secondary');
  var btnPause = document.getElementById('btn-pause');
  var btnSound = document.getElementById('btn-sound');
  var btnFs = document.getElementById('btn-fullscreen');
  var hudModeName = document.getElementById('hud-mode-name');
  var hudModeSub = document.getElementById('hud-mode-sub');
  var sbSideLabel = document.getElementById('sb-side-label');
  var MODE_INFO = {
    gentle: ['Gentle', 'Five lives, calmer sky'],
    classic: ['Classic', 'Three lives, dodge the bombs'],
    time: ['Time Attack', '60 seconds, bombs cost 10']
  };
  function paintMode() {
    hudModeName.textContent = MODE_INFO[game.mode][0];
    hudModeSub.textContent = MODE_INFO[game.mode][1];
    sbSideLabel.textContent = game.mode === 'time' ? 'SECONDS' : 'LIVES';
  }

  function buildLives() {
    var html = '';
    for (var i = 0; i < game.livesMax; i++) {
      html += '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 5 L19 19 M19 5 L5 19"/></svg>';
    }
    livesEl.innerHTML = html;
  }
  function updateHud() {
    scoreEl.textContent = game.score;
    bestLine.textContent = 'Best ' + Math.max(best[game.mode], game.score);
    var svgs = livesEl.querySelectorAll('svg');
    for (var i = 0; i < svgs.length; i++) svgs[i].classList.toggle('lost', i < game.misses);
    livesEl.setAttribute('aria-label', game.lives + (game.lives === 1 ? ' life' : ' lives') + ' left');
    updateTimer();
    updatePowersHud();
  }
  var lastTimerTxt = '', lastPowers = '';
  function updateTimer() {
    var txt = String(Math.ceil(Math.max(0, game.timeLeft)));
    if (txt !== lastTimerTxt) { timerEl.textContent = txt; lastTimerTxt = txt; }
    timerEl.classList.toggle('low', game.timeLeft <= 10 && game.freezeT <= 0);
    timerEl.classList.toggle('frozen', game.freezeT > 0);
  }
  function updatePowersHud() {
    var html = '';
    if (game.freezeT > 0) html += '<span class="power freeze">FREEZE ' + Math.ceil(game.freezeT) + 's</span>';
    if (game.doubleT > 0) html += '<span class="power double">DOUBLE ' + Math.ceil(game.doubleT) + 's</span>';
    if (html !== lastPowers) { powersEl.innerHTML = html; lastPowers = html; }
  }
  function refreshBests() {
    var played = store.get('played', 0);
    document.getElementById('record').textContent =
      'Best — Gentle ' + best.gentle + ' · Classic ' + best.classic + ' · Time Attack ' + best.time +
      (played ? ' · ' + played + (played === 1 ? ' run' : ' runs') + ' played' : '') +
      '. Swipe, or hold Space + arrow keys.';
  }
  function syncMute() {
    btnSound.setAttribute('aria-pressed', String(!Sound.muted));
    btnSound.setAttribute('aria-label', Sound.muted ? 'Sound off' : 'Sound on');
  }

  /* ------------------------------------------------------------------ */
  /* Input                                                               */
  /* ------------------------------------------------------------------ */
  function pos(e) {
    var r = cvs.getBoundingClientRect();
    return { x: (e.clientX - r.left) * (W / r.width), y: (e.clientY - r.top) * (H / r.height) };
  }
  cvs.addEventListener('pointerdown', function (e) {
    e.preventDefault();
    Sound.unlock();
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    try { cvs.setPointerCapture(e.pointerId); } catch (err) { /* ignore */ }
    var p = pos(e);
    var tr = { pts: [{ x: p.x, y: p.y, t: game.now }], active: true };
    trails.push(tr);
    strokes[e.pointerId] = { x: p.x, y: p.y, ts: e.timeStamp, trail: tr, count: 0, cx: 0, cy: 0, lastSlice: 0, lastSwish: -1, fast: false };
  });
  cvs.addEventListener('pointermove', function (e) {
    var st = strokes[e.pointerId];
    if (!st) return;
    e.preventDefault();
    var evs = e.getCoalescedEvents ? e.getCoalescedEvents() : null;
    if (!evs || !evs.length) evs = [e];
    for (var i = 0; i < evs.length; i++) moveStroke(st, evs[i]);
  });
  function moveStroke(st, e) {
    var p = pos(e);
    var dist = Math.hypot(p.x - st.x, p.y - st.y);
    if (dist < 1) return;
    var dt = Math.max(1, e.timeStamp - st.ts) / 1000;
    var speed = dist / dt;
    st.trail.pts.push({ x: p.x, y: p.y, t: game.now });
    if (st.trail.pts.length > 40) st.trail.pts.shift();
    var minSpeed = Math.min(W, H) * 0.35;
    if (speed > minSpeed) {
      sliceSegment(st.x, st.y, p.x, p.y, st);
      if (!st.fast && game.now - st.lastSwish > 0.15 && speed > minSpeed * 2) {
        Sound.swish(clamp(speed / (minSpeed * 8), 0, 1), (p.x / W) * 2 - 1);
        st.lastSwish = game.now; st.fast = true;
      }
    } else st.fast = false;
    if (game.now - st.lastSwish > 0.35) st.fast = false;
    st.x = p.x; st.y = p.y; st.ts = e.timeStamp;
  }
  function endStroke(e) {
    var st = strokes[e.pointerId];
    if (!st) return;
    resolveCombo(st);
    st.trail.active = false;
    delete strokes[e.pointerId];
  }
  cvs.addEventListener('pointerup', endStroke);
  cvs.addEventListener('pointercancel', endStroke);
  cvs.addEventListener('lostpointercapture', endStroke);
  document.addEventListener('contextmenu', function (e) { e.preventDefault(); });

  // Buttons react on pointerup (reliable on touch even when a click event gets swallowed),
  // with click kept for keyboard activation; a short guard prevents double firing.
  function onButton(el, fn) {
    var last = 0;
    function fire(e) {
      var now = Date.now();
      if (now - last < 400) return;
      last = now;
      e.preventDefault();
      Sound.unlock(); Sound.click(); fn();
    }
    el.addEventListener('pointerup', function (e) {
      if (e.pointerType === 'mouse' && e.button !== 0) return;
      fire(e);
    });
    el.addEventListener('click', fire);
  }
  onButton(document.getElementById('btn-gentle'), function () { startGame('gentle'); });
  onButton(document.getElementById('btn-classic'), function () { startGame('classic'); });
  onButton(document.getElementById('btn-time'), function () { startGame('time'); });
  onButton(btnPause, pauseGame);
  onButton(ovPrimary, function () {
    if (game.state === 'paused') resumeGame();
    else if (game.state === 'over') startGame(game.mode);
  });
  onButton(ovSecondary, goMenu);
  onButton(btnSound, function () { Sound.setMuted(!Sound.muted); syncMute(); });

  // fullscreen: pulsante rosso dentro il gioco, anche in menu; nascosto
  // se non supportato (Safari iPhone) o se la richiesta viene rifiutata.
  function fsElement() { return document.fullscreenElement || document.webkitFullscreenElement || null; }
  function fsSupported() {
    var el = document.documentElement;
    return !!((document.fullscreenEnabled || document.webkitFullscreenEnabled) &&
              (el.requestFullscreen || el.webkitRequestFullscreen));
  }
  function syncFs() { btnFs.setAttribute('aria-label', fsElement() ? 'Exit fullscreen' : 'Enter fullscreen'); }
  if (!fsSupported()) btnFs.classList.add('hidden');
  document.addEventListener('fullscreenchange', syncFs);
  document.addEventListener('webkitfullscreenchange', syncFs);
  function toggleFs() {
    try {
      var pr;
      if (fsElement()) pr = document.exitFullscreen ? document.exitFullscreen() : document.webkitExitFullscreen();
      else {
        var el = document.documentElement;
        pr = el.requestFullscreen ? el.requestFullscreen() : el.webkitRequestFullscreen();
      }
      if (pr && pr.catch) pr.catch(function () { btnFs.classList.add('hidden'); });
    } catch (err) { btnFs.classList.add('hidden'); }
  }
  onButton(btnFs, toggleFs);

  // Keyboard blade: hold Space to arm it, steer with arrows or WASD.
  var kb = { x: 0, y: 0, armed: false, seen: false, keys: {}, trail: null,
             stroke: { count: 0, cx: 0, cy: 0, lastSlice: 0 } };
  var KB_KEYS = { ArrowLeft: 1, ArrowRight: 1, ArrowUp: 1, ArrowDown: 1, a: 1, d: 1, w: 1, s: 1, A: 1, D: 1, W: 1, S: 1 };
  function kbStep(dt) {
    if (!kb.seen || game.state === 'paused' || game.state === 'ending') return;
    var dx = ((kb.keys.ArrowRight || kb.keys.d || kb.keys.D) ? 1 : 0) - ((kb.keys.ArrowLeft || kb.keys.a || kb.keys.A) ? 1 : 0);
    var dy = ((kb.keys.ArrowDown || kb.keys.s || kb.keys.S) ? 1 : 0) - ((kb.keys.ArrowUp || kb.keys.w || kb.keys.W) ? 1 : 0);
    if (!dx && !dy) return;
    var sp = Math.min(W, H) * 1.15, l = Math.hypot(dx, dy);
    var nx = clamp(kb.x + dx / l * sp * dt, 0, W), ny = clamp(kb.y + dy / l * sp * dt, 0, H);
    if (kb.armed) {
      if (!kb.trail) { kb.trail = { pts: [{ x: kb.x, y: kb.y, t: game.now }], active: true }; trails.push(kb.trail); }
      kb.trail.pts.push({ x: nx, y: ny, t: game.now });
      if (kb.trail.pts.length > 40) kb.trail.pts.shift();
      sliceSegment(kb.x, kb.y, nx, ny, kb.stroke);
    }
    kb.x = nx; kb.y = ny;
  }

  window.addEventListener('keydown', function (e) {
    Sound.unlock();
    var k = e.key;
    if (KB_KEYS[k] || k === ' ') {
      if (document.activeElement === document.body || document.activeElement === cvs) e.preventDefault();
      if (!kb.seen) { kb.seen = true; kb.x = W / 2; kb.y = H / 2; }
      if (k === ' ') kb.armed = true; else kb.keys[k] = true;
      return;
    }
    if (k === 'p' || k === 'P' || k === 'Escape') {
      if (k === 'Escape' && fsElement()) return; // Esc esce dal fullscreen, niente pausa
      if (game.state === 'play') pauseGame(); else if (game.state === 'paused') resumeGame();
    } else if (k === 'm' || k === 'M') {
      Sound.setMuted(!Sound.muted); syncMute();
    } else if (k === 'Enter' && game.state === 'over' && document.activeElement === document.body) {
      e.preventDefault(); startGame(game.mode);
    }
  });
  window.addEventListener('keyup', function (e) {
    if (e.key === ' ') {
      kb.armed = false;
      resolveCombo(kb.stroke);
      if (kb.trail) { kb.trail.active = false; kb.trail = null; }
    } else if (KB_KEYS[e.key]) kb.keys[e.key] = false;
  });

  document.addEventListener('visibilitychange', function () {
    if (document.hidden) {
      pauseGame();
      if (Sound.ac && Sound.ac.state === 'running') Sound.ac.suspend();
    } else if (Sound.ac && Sound.ac.state === 'suspended') {
      Sound.ac.resume();
    }
  });
  window.addEventListener('blur', function () { pauseGame(); });
  window.addEventListener('resize', resize);
  window.addEventListener('orientationchange', function () { setTimeout(resize, 120); });

  /* ------------------------------------------------------------------ */
  /* Main loop                                                           */
  /* ------------------------------------------------------------------ */
  var lastT = 0;
  function frame(t) {
    var dt = lastT ? Math.min(0.05, (t - lastT) / 1000) : 0.016;
    lastT = t;
    if (window.innerWidth !== W || window.innerHeight !== H) resize();
    update(dt);
    render();
    requestAnimationFrame(frame);
  }

  window.addEventListener('pewplay-theme', function () { buildBackground(); });
  buildBokeh();
  resize();
  refreshBests();
  syncMute();
  game.ambientT = 0.3;
  requestAnimationFrame(frame);

  // small hook for automated testing and screenshots
  window.FruitSlash = {
    get game() { return game; },
    get world() { return world; },
    start: startGame,
    launch: launch,
    step: function (sec) { var n = Math.round(sec * 60); for (var i = 0; i < n; i++) update(1 / 60); render(); },
    slice: function (x1, y1, x2, y2) {
      var st = { count: 0, cx: 0, cy: 0, lastSlice: 0 };
      var steps = 12;
      for (var i = 0; i < steps; i++) {
        sliceSegment(lerp(x1, x2, i / steps), lerp(y1, y2, i / steps), lerp(x1, x2, (i + 1) / steps), lerp(y1, y2, (i + 1) / steps), st);
      }
      resolveCombo(st);
      return st;
    },
    arrange: function (n) {
      // deterministic scenes for screenshots (1280x720)
      var mode = n === 2 ? 'time' : n === 3 ? 'gentle' : 'classic';
      startGame(mode);
      game.queue.length = 0; game.waveT = 99; game.specialT = 99;
      function put(type, fx, fy, vx, vy) {
        var o = launch(type, { x: fx * W, tx: fx * W, h: 0.5 });
        o.x = fx * W; o.y = fy * H; o.vx = vx || 0; o.vy = vy || 0; o.rot = 0.4; o.spin = 0;
        return o;
      }
      if (n === 1) {
        put('watermelon', 0.34, 0.42, 30, -60);
        put('orange', 0.52, 0.3, -20, -40);
        put('kiwi', 0.66, 0.48, -35, 30);
        put('bomb', 0.82, 0.34, -25, 60);
        put('banana', 0.2, 0.62, 45, -90);
        var st = { count: 0, cx: 0, cy: 0, lastSlice: 0 };
        sliceSegment(W * 0.24, H * 0.52, W * 0.44, H * 0.34, st);
        this.trail([[W * 0.2, H * 0.56], [W * 0.3, H * 0.47], [W * 0.4, H * 0.38], [W * 0.48, H * 0.3]]);
        game.score = 24; updateHud();
      } else if (n === 2) {
        put('frost', 0.3, 0.4, 25, -50);
        put('gold', 0.55, 0.3, -15, -30);
        put('pineapple', 0.74, 0.46, -30, 20);
        put('apple', 0.44, 0.58, 20, -70);
        put('peach', 0.64, 0.62, -20, -60);
        game.freezeT = 4; game.doubleT = 6; game.timeLeft = 37; game.score = 58;
        addPopup(W * 0.5, H * 0.52, '4 FRUIT COMBO', '#ffe14d', 44, 3);
        updateHud();
      } else {
        put('coconut', 0.3, 0.44, 25, -50);
        put('watermelon', 0.56, 0.36, -20, -40);
        put('orange', 0.76, 0.54, -30, 10);
        put('kiwi', 0.44, 0.64, 15, -80);
        var st3 = { count: 0, cx: 0, cy: 0, lastSlice: 0 };
        sliceSegment(W * 0.46, H * 0.46, W * 0.66, H * 0.28, st3);
        this.trail([[W * 0.42, H * 0.5], [W * 0.52, H * 0.4], [W * 0.62, H * 0.3], [W * 0.7, H * 0.24]]);
        game.score = 17; game.misses = 1; game.lives = 4; updateHud();
      }
      render();
    },
    state: function () {
      return { state: game.state, mode: game.mode, score: game.score, lives: game.lives,
               livesMax: game.livesMax, misses: game.misses, sliced: game.sliced,
               bestCombo: game.bestCombo, timeLeft: game.timeLeft,
               freezeT: game.freezeT, doubleT: game.doubleT,
               objects: world.objects.length, halves: world.halves.length,
               best: { gentle: best.gentle, classic: best.classic, time: best.time } };
    },
    trail: function (points) {
      var tr = { pts: points.map(function (p, i) { return { x: p[0], y: p[1], t: game.now - (points.length - 1 - i) * 0.008 }; }), active: false };
      trails.push(tr);
    }
  };
  window.__fruitSlash = window.FruitSlash;
})();
