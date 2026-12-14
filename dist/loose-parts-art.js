/* Loose Parts: a read-only visual layer over Orbit's original simulation.
   No collision, input, random-number, progression or timing state is written here.
   Shapes are resolution-independent; the background and bead sprites are cached. */
(function () {
  'use strict';
  window.LoosePartsArt = function (game) {
    var TAU = Math.PI * 2, floor = null, floorW = 0, floorH = 0, beads = {};
    var C = { ink: '#273b43', blue: '#235ae2', yellow: '#f3c745', purple: '#9437ba', coral: '#c45436', green: '#267b59' };
    var TITLE = 'BEARING DOWN';
    /* Tabletops. Every surface stays mid-to-light so the dark faces, red threat
       brackets, purple return rings and warning lines keep their contrast.
       Each repaints the toys (hue/saturation shift of their original colours). */
    var SCENES = [
      { name: 'WORKBENCH', toyHue: 0, toySat: 1, frame: ['#f1e8d5', '#ddccb1'], edge: '#bdcec2',
        mat: ['#dce8d7', '#d2dfcd', '#c6d7c5'], ink: '67,105,90', label: 'rgba(51,83,70,.22)', tick: 'rgba(35,90,180,.34)' },
      { name: 'KITCHEN TABLE', toyHue: 155, toySat: .95, frame: ['#efe3cf', '#d9c3a2'], edge: '#b98d5c',
        mat: ['#e9c99c', '#dfbb88', '#d3aa75'], ink: '120,78,36', label: 'rgba(98,62,28,.26)', tick: 'rgba(35,90,180,.38)', decor: 'wood' },
      { name: 'PLAYROOM', toyHue: -50, toySat: 1.05, frame: ['#f4ece0', '#e2d6c6'], edge: '#d9c9a7',
        mat: ['#f6efd9', '#f1e7cb', '#eadfbf'], ink: '160,128,70', label: 'rgba(120,96,52,.24)', tick: 'rgba(35,90,180,.34)', decor: 'rug' },
      { name: 'GARAGE', toyHue: 70, toySat: 1.1, frame: ['#d9d9d4', '#bdbdb6'], edge: '#9da19f',
        mat: ['#c9ccc8', '#bfc3bf', '#b3b8b4'], ink: '60,66,66', label: 'rgba(45,50,50,.28)', tick: 'rgba(35,90,180,.42)', decor: 'peg' },
      { name: 'NIGHT DESK', toyHue: -22, toySat: 1.15, frame: ['#c9cfda', '#a9b2c3'], edge: '#7f8ca3',
        mat: ['#b8c3d4', '#aab6c9', '#9aa8be'], ink: '40,54,84', label: 'rgba(28,38,66,.30)', tick: 'rgba(25,70,170,.48)', decor: 'lamp' }
    ];
    var sceneNo = 0, prevFloor = null, sceneAt = -10, paintCache = {};
    function sceneFor() {
      if (game.twists) return game.twists.scene();
      if (game.mode === 'attract') return 0;
      if (game.levelNo > 0) return Math.min(SCENES.length - 1, Math.floor((game.levelNo - 1) / 4));
      var start = game.daily ? ((game.dailyDay - 1) % SCENES.length + SCENES.length) % SCENES.length : 0;
      return (start + Math.floor(Math.max(0, (game.wave || 1) - 1) / 2)) % SCENES.length;
    }
    /* Repaint a toy colour for the current tabletop (cached per scene). */
    function P(hex) {
      var s = SCENES[sceneNo];
      if (!s.toyHue && s.toySat === 1) return hex;
      var key = sceneNo + hex;
      if (paintCache[key]) return paintCache[key];
      var r = parseInt(hex.substr(1, 2), 16) / 255, g = parseInt(hex.substr(3, 2), 16) / 255, b = parseInt(hex.substr(5, 2), 16) / 255;
      var mx = Math.max(r, g, b), mn = Math.min(r, g, b), l = (mx + mn) / 2, h = 0, sat = 0, d = mx - mn;
      if (d) {
        sat = l > .5 ? d / (2 - mx - mn) : d / (mx + mn);
        h = mx === r ? (g - b) / d + (g < b ? 6 : 0) : mx === g ? (b - r) / d + 2 : (r - g) / d + 4; h *= 60;
      }
      h = ((h + s.toyHue) % 360 + 360) % 360; sat = Math.min(1, sat * s.toySat);
      function f(n) { var k = (n + h / 30) % 12, a = sat * Math.min(l, 1 - l); return Math.round(255 * (l - a * Math.max(-1, Math.min(k - 3, 9 - k, 1)))); }
      var out = '#' + [f(0), f(8), f(4)].map(function (v) { return ('0' + v.toString(16)).slice(-2); }).join('');
      return paintCache[key] = out;
    }
    function circle(g, x, y, r, fill) {
      g.beginPath(); g.arc(x, y, r, 0, TAU); g.fillStyle = fill; g.fill();
    }
    function rounded(g, x, y, w, h, r, fill, stroke) {
      g.beginPath();
      if (g.roundRect) g.roundRect(x, y, w, h, r); else g.rect(x, y, w, h);
      g.fillStyle = fill; g.fill();
      if (stroke) { g.strokeStyle = stroke; g.lineWidth = 1; g.stroke(); }
    }
    function shadow(g, r, y) {
      var gr = g.createRadialGradient(2, y || r * .38, r * .1, 2, y || r * .38, r * 1.3);
      gr.addColorStop(0, 'rgba(35,48,45,.27)'); gr.addColorStop(1, 'rgba(35,48,45,0)');
      g.save(); g.scale(1, .72); circle(g, 2, (y || r * .38) / .72, r * 1.3, gr); g.restore();
    }
    /* Polished chrome ball lit from the top-left: bright sky above a hard dark
       horizon, the warm workbench reflected below, a crisp specular and a rim
       glint. `tint` colours the reflection (purple = live shot, gold = Nova). */
    function metal(g, x, y, r, tint, tintAlpha) {
      circle(g, x + r * .12, y + r * .22, r * 1.08, 'rgba(30,44,40,.22)');
      g.save();
      g.beginPath(); g.arc(x, y, r, 0, TAU); g.clip();
      var v = g.createLinearGradient(x, y - r, x, y + r);
      v.addColorStop(0, '#ffffff'); v.addColorStop(.30, '#dfe7ee'); v.addColorStop(.47, '#8d9aa6');
      v.addColorStop(.53, '#25303a'); v.addColorStop(.62, '#5b5446'); v.addColorStop(.84, '#c9b48c');
      v.addColorStop(1, '#f4ead2');
      g.fillStyle = v; g.fillRect(x - r, y - r, r * 2, r * 2);
      if (tint) { g.globalAlpha = tintAlpha || .32; g.fillStyle = tint; g.fillRect(x - r, y - r, r * 2, r * 2); g.globalAlpha = 1; }
      var shade = g.createRadialGradient(x - r * .35, y - r * .4, r * .2, x, y, r * 1.05);
      shade.addColorStop(0, 'rgba(255,255,255,0)'); shade.addColorStop(.75, 'rgba(20,30,38,0)'); shade.addColorStop(1, 'rgba(20,30,38,.55)');
      g.fillStyle = shade; g.fillRect(x - r, y - r, r * 2, r * 2);
      g.restore();
      g.strokeStyle = 'rgba(28,38,46,.85)'; g.lineWidth = Math.max(.45, r * .07);
      g.beginPath(); g.arc(x, y, r, 0, TAU); g.stroke();
      g.save(); g.translate(x - r * .36, y - r * .42); g.rotate(-.6);
      g.beginPath(); g.ellipse(0, 0, r * .34, r * .17, 0, 0, TAU); g.fillStyle = '#ffffff'; g.fill(); g.restore();
      circle(g, x + r * .42, y + r * .5, r * .09, 'rgba(255,255,255,.85)');
    }
    function face(g, r, dx, dy, angry) {
      rounded(g, -r * .64, -r * .40, r * 1.28, r * .72, r * .23, '#263d49');
      [-1, 1].forEach(function (side) {
        var ex = side * r * .29;
        circle(g, ex, -r * .06, r * .14, '#fffdf0');
        circle(g, ex + dx * r * .055, -r * .06 + dy * r * .055, r * .063, '#21333b');
        if (angry) {
          g.strokeStyle = '#e9a77e'; g.lineWidth = r * .09;
          g.beginPath(); g.moveTo(ex - r * .14, -r * .27 - side * r * .05);
          g.lineTo(ex + r * .14, -r * .27 + side * r * .05); g.stroke();
        }
      });
    }
    function puck(g, r, amount, tier, aim, low, moving) {
      shadow(g, r, r * .57);
      /* The visible reserve lives INSIDE the fixed-size body: collecting never
         makes the player's collision shape or apparent silhouette larger. */
      g.save(); g.rotate(aim);
      rounded(g, r * .67, -r * .25, r * .53, r * .5, r * .13, '#1c4dad', '#214477');
      rounded(g, r * .97, -r * .16, r * .21, r * .32, r * .07, '#f2f4e7');
      g.restore();
      circle(g, 0, r * .13, r, '#b58925');
      var gr = g.createRadialGradient(-r * .35, -r * .45, 1, 0, 0, r * 1.3);
      gr.addColorStop(0, '#ffed9a'); gr.addColorStop(.45, '#f7d14d'); gr.addColorStop(1, low ? '#df8c38' : '#deaa27');
      circle(g, 0, 0, r, gr); g.strokeStyle = '#a77723'; g.lineWidth = r * .045; g.stroke();
      g.strokeStyle = 'rgba(255,255,235,.8)'; g.lineWidth = r * .07;
      g.beginPath(); g.arc(0, 0, r * .88, Math.PI * 1.04, Math.PI * 1.85); g.stroke();
      var count = Math.min(8, Math.ceil(amount / 10));
      for (var i = 0; i < 8; i++) {
        var a = .38 + i * (Math.PI - .76) / 7;
        var x = Math.cos(a) * r * .74, y = Math.sin(a) * r * .74;
        if (i < count) metal(g, x, y, r * .105);
        else circle(g, x, y, r * .09, '#bc972e');
      }
      var visor = g.createLinearGradient(0, -r * .42, 0, r * .28);
      visor.addColorStop(0, '#4984fa'); visor.addColorStop(.3, '#235ae2'); visor.addColorStop(1, '#1747bd');
      rounded(g, -r * .69, -r * .42, r * 1.38, r * .75, r * .27, visor, '#204baf');
      [-1, 1].forEach(function (side) {
        var ex = side * r * .29 + Math.cos(aim) * r * .045, ey = -r * .04 + Math.sin(aim) * r * .035;
        circle(g, ex, ey, r * .12, '#202c3b'); circle(g, ex - r * .035, ey - r * .045, r * .032, '#9ab8e8');
      });
      g.strokeStyle = '#896f2c'; g.lineWidth = r * .055; g.lineCap = 'round';
      g.beginPath(); g.arc(0, r * .28, r * .12, .15, Math.PI - .15); g.stroke();
      for (var n = 0; n < tier; n++) circle(g, (n - (tier - 1) / 2) * r * .18, -r * .68, r * .05, '#235ae2');
    }
    function makeFloor(s) {
      var W = game.W, H = game.H, dpr = Math.min(2, window.devicePixelRatio || 1);
      var c = document.createElement('canvas'); c.width = Math.ceil(W * dpr); c.height = Math.ceil(H * dpr);
      var g = c.getContext('2d'); g.scale(dpr, dpr);
      var gr = g.createLinearGradient(0, 0, W, H);
      gr.addColorStop(0, s.frame[0]); gr.addColorStop(1, s.frame[1]); g.fillStyle = gr; g.fillRect(0, 0, W, H);
      /* Slim border; all edges remain open and wrap exactly as before. */
      g.strokeStyle = 'rgba(' + s.ink + ',.09)'; g.lineWidth = 1;
      for (var j = 3; j < W; j += 6) { g.beginPath(); g.moveTo(j, 0); g.lineTo(j + 4, H); g.stroke(); }
      g.shadowColor = 'rgba(40,58,51,.20)'; g.shadowBlur = 12; g.shadowOffsetY = 4;
      rounded(g, 7, 7, W - 14, H - 14, 21, s.edge);
      g.shadowBlur = 0; g.shadowOffsetY = 0;
      gr = g.createLinearGradient(0, 0, W, H);
      gr.addColorStop(0, s.mat[0]); gr.addColorStop(.5, s.mat[1]); gr.addColorStop(1, s.mat[2]);
      rounded(g, 10, 10, W - 20, H - 20, 19, gr);
      g.save(); g.beginPath();
      if (g.roundRect) g.roundRect(10, 10, W - 20, H - 20, 19); else g.rect(10, 10, W - 20, H - 20);
      g.clip(); decor(g, s, W, H); g.restore();
      if (!s.decor || s.decor === 'lamp') {
        g.lineWidth = .7; g.strokeStyle = 'rgba(' + s.ink + ',.055)'; g.beginPath();
        for (var x = 30; x < W - 15; x += 36) { g.moveTo(x, 16); g.lineTo(x, H - 16); }
        for (var y = 30; y < H - 15; y += 36) { g.moveTo(16, y); g.lineTo(W - 16, y); }
        g.stroke();
        for (y = 30; y < H - 15; y += 36) for (x = 30; x < W - 15; x += 36) circle(g, x, y, .8, 'rgba(' + s.ink + ',.13)');
      }
      g.lineWidth = 1; g.strokeStyle = 'rgba(' + s.ink + ',.14)'; g.beginPath();
      if (g.roundRect) g.roundRect(18, 18, W - 36, H - 36, 14); else g.rect(18, 18, W - 36, H - 36);
      g.stroke();
      g.fillStyle = s.label; g.font = '700 11px system-ui,sans-serif';
      g.textAlign = 'center'; g.fillText(TITLE + '  /  ' + s.name, W / 2, H - 25);
      /* Paired ticks explain the opposite-edge return without looking like walls. */
      g.strokeStyle = s.tick; g.lineWidth = 2;
      for (var edge = 0; edge < 4; edge++) {
        g.save();
        if (edge < 2) { g.translate(W / 2, edge ? H - 12 : 12); if (edge) g.rotate(Math.PI); }
        else { g.translate(edge === 2 ? 12 : W - 12, H / 2); g.rotate(edge === 2 ? -Math.PI / 2 : Math.PI / 2); }
        for (var q = -1; q <= 1; q += 2) { g.beginPath(); g.moveTo(q * 22 - 4, 2); g.lineTo(q * 22, 6); g.lineTo(q * 22 + 4, 2); g.stroke(); }
        g.restore();
      }
      return c;
    }
    /* Surface detail is low-contrast and kept mostly to edges and corners, so
       the play area stays as readable as the original mat. Seeded, not random. */
    function decor(g, s, W, H) {
      var seed = 7, i, x, y;
      function rand() { seed = (seed * 16807) % 2147483647; return seed / 2147483647; }
      if (s.decor === 'wood') {
        g.lineWidth = 1.2;
        for (y = 14; y < H; y += 9 + rand() * 9) {
          g.strokeStyle = 'rgba(' + s.ink + ',' + (.06 + rand() * .07) + ')'; g.beginPath(); g.moveTo(0, y);
          for (x = 0; x <= W; x += 40) g.lineTo(x, y + Math.sin(x / 90 + y) * 3);
          g.stroke();
        }
        g.strokeStyle = 'rgba(255,255,255,.2)'; g.lineWidth = 1;
        for (y = 120; y < H; y += 260) { g.beginPath(); g.moveTo(10, y); g.lineTo(W, y); g.stroke(); }
        g.strokeStyle = 'rgba(110,62,26,.16)'; g.lineWidth = 5; g.beginPath(); g.arc(W - 62, 70, 30, .3, TAU - .5); g.stroke();
        g.lineWidth = 2; g.beginPath(); g.arc(W - 62, 70, 24, 1.4, 4.6); g.stroke();
        for (i = 0; i < 14; i++) circle(g, 40 + rand() * 90, H - 60 - rand() * 70, .8 + rand() * 1.4, 'rgba(160,110,50,.30)');
      } else if (s.decor === 'rug') {
        var bands = ['rgba(98,182,170,.16)', 'rgba(236,128,104,.13)', 'rgba(248,196,92,.16)'];
        for (y = 40, i = 0; y < H; y += 74, i++) {
          g.fillStyle = bands[i % 3]; g.fillRect(10, y, W - 20, 16);
          g.fillStyle = 'rgba(255,255,255,.35)'; g.fillRect(10, y + 18, W - 20, 2);
        }
        g.strokeStyle = 'rgba(' + s.ink + ',.10)'; g.lineWidth = 1;
        for (x = 14; x < W; x += 5) { g.beginPath(); g.moveTo(x, 12); g.lineTo(x, 20); g.moveTo(x, H - 20); g.lineTo(x, H - 12); g.stroke(); }
        [[46, 70, 'rgba(248,190,70,.40)'], [W - 52, H - 110, 'rgba(236,128,104,.32)'], [W - 70, 64, 'rgba(98,182,170,.36)']].forEach(function (st) {
          g.save(); g.translate(st[0], st[1]); g.beginPath();
          for (var k = 0; k < 10; k++) { var rr = k % 2 ? 6 : 14, a = k * Math.PI / 5 - Math.PI / 2; g.lineTo(Math.cos(a) * rr, Math.sin(a) * rr); }
          g.closePath(); g.fillStyle = st[2]; g.fill(); g.restore();
        });
      } else if (s.decor === 'peg') {
        for (y = 28; y < H - 14; y += 22) for (x = 28; x < W - 14; x += 22) {
          circle(g, x, y + .8, 2.1, 'rgba(255,255,255,.28)'); circle(g, x, y, 2.1, 'rgba(' + s.ink + ',.16)');
        }
        var oil = g.createRadialGradient(W * .78, H * .8, 4, W * .78, H * .8, 80);
        oil.addColorStop(0, 'rgba(40,44,52,.16)'); oil.addColorStop(1, 'rgba(40,44,52,0)');
        g.fillStyle = oil; g.beginPath(); g.ellipse(W * .78, H * .8, 80, 48, .4, 0, TAU); g.fill();
        g.save(); g.translate(30, H - 46); g.rotate(-.25);
        for (i = 0; i < 8; i++) { g.fillStyle = i % 2 ? 'rgba(232,176,40,.30)' : 'rgba(40,40,40,.22)'; g.fillRect(i * 14, 0, 14, 7); }
        g.restore();
      } else if (s.decor === 'lamp') {
        var lamp = g.createRadialGradient(W * .22, H * .16, 10, W * .22, H * .16, Math.max(W, H) * .75);
        lamp.addColorStop(0, 'rgba(255,226,160,.55)'); lamp.addColorStop(.45, 'rgba(255,214,150,.18)'); lamp.addColorStop(1, 'rgba(20,30,60,.10)');
        g.fillStyle = lamp; g.fillRect(0, 0, W, H);
        g.save(); g.translate(W - 70, H - 120); g.rotate(.12);
        g.fillStyle = 'rgba(255,255,255,.34)'; g.fillRect(-60, -40, 110, 140);
        g.strokeStyle = 'rgba(70,100,170,.18)'; g.lineWidth = 1;
        for (i = 0; i < 9; i++) { g.beginPath(); g.moveTo(-52, -26 + i * 14); g.lineTo(42, -26 + i * 14); g.stroke(); }
        g.restore();
      }
    }
    function drawBackdrop() {
      var want = sceneFor();
      if (want !== sceneNo) {
        prevFloor = floor; sceneNo = want; floor = null; sceneAt = performance.now();
        if (game.mode === 'attract' || game.reduce) prevFloor = null;
      }
      if (!floor || floorW !== game.W || floorH !== game.H) { floorW = game.W; floorH = game.H; floor = makeFloor(SCENES[sceneNo]); }
      var g = game.ctx, t = (performance.now() - sceneAt) / 1000;
      if (prevFloor && t < .9) {
        g.drawImage(prevFloor, 0, 0, game.W, game.H);
        g.globalAlpha = Math.max(0, t / .9); g.drawImage(floor, 0, 0, game.W, game.H); g.globalAlpha = 1;
      } else { prevFloor = null; g.drawImage(floor, 0, 0, game.W, game.H); }
      if (game.twists && sceneNo) drawTwist(g, sceneNo, Math.min(1, t / .9));
      if (sceneNo && t < 3.6 && game.mode !== 'attract') {
        /* A small name tag near the bottom edge, clear of the centre cues,
           with one line saying what this tabletop changes. */
        var a = Math.max(0, Math.min(1, t / .3, (3.6 - t) / .6)), size = Math.max(12, 11 / game.view.scale);
        var text = SCENES[sceneNo].name, hint = game.twists ? game.twists.hint(sceneNo) : '', small = size * .82;
        g.save(); g.globalAlpha = a; g.textAlign = 'center';
        g.font = '800 ' + size + 'px system-ui,sans-serif'; var w = g.measureText(text).width;
        g.font = '600 ' + small + 'px system-ui,sans-serif'; w = Math.max(w, g.measureText(hint).width) + size * 1.8;
        var y = game.H - 64 / Math.max(.6, game.view.scale), h = hint ? size * 3.1 : size * 1.9;
        rounded(g, game.W / 2 - w / 2, y - size * 1.25, w, h, size * .95, 'rgba(255,252,239,.95)');
        g.fillStyle = C.ink; g.font = '800 ' + size + 'px system-ui,sans-serif'; g.fillText(text, game.W / 2, y);
        if (hint) { g.fillStyle = '#566b63'; g.font = '600 ' + small + 'px system-ui,sans-serif'; g.fillText(hint, game.W / 2, y + size * 1.2); }
        g.restore();
      }
    }
    /* ---- tabletop twists: drawn on the floor, under every toy and bead ---- */
    function drawTwist(g, s, a) {
      var z = game.twists.zones(), now = game.clock, i;
      g.save(); g.globalAlpha = a;
      if (s === 1) {
        for (i = 0; i < z.syrup.length; i++) {
          var p = z.syrup[i];
          g.save(); g.translate(p.x, p.y); g.rotate(p.a);
          g.fillStyle = 'rgba(120,62,8,.18)'; g.beginPath(); g.ellipse(2, 4, p.rx, p.ry, 0, 0, TAU); g.fill();
          var gr = g.createRadialGradient(-p.rx * .3, -p.ry * .35, 2, 0, 0, p.rx);
          gr.addColorStop(0, 'rgba(244,182,76,.78)'); gr.addColorStop(.7, 'rgba(208,128,30,.66)'); gr.addColorStop(1, 'rgba(170,92,14,.62)');
          g.fillStyle = gr; g.beginPath(); g.ellipse(0, 0, p.rx, p.ry, 0, 0, TAU); g.fill();
          g.strokeStyle = 'rgba(132,70,8,.55)'; g.lineWidth = 1.5; g.stroke();
          var wob = game.reduce ? 0 : Math.sin(now * 1.6 + i) * .06;
          g.fillStyle = 'rgba(255,246,214,.55)';
          g.beginPath(); g.ellipse(-p.rx * .38, -p.ry * .42, p.rx * (.28 + wob), p.ry * .16, -.2, 0, TAU); g.fill();
          circle(g, p.rx * .42, p.ry * .3, 2.2, 'rgba(255,246,214,.5)');
          g.restore();
        }
      } else if (s === 2) {
        var cols = ['#e2564f', '#2a9d8f', '#f0a830', '#5a6fd6'];
        for (i = 0; i < z.bumpers.length; i++) {
          var b = z.bumpers[i], k = Math.max(0, 1 - (now - b.hit) / .25), rr = b.r * (1 + .14 * k), lw = b.r * .42;
          circle(g, b.x + 2, b.y + 4, rr + lw * .5, 'rgba(60,40,30,.16)');
          g.lineWidth = lw; g.strokeStyle = cols[i % 4];
          g.beginPath(); g.arc(b.x, b.y, rr, 0, TAU); g.stroke();
          g.lineWidth = lw * .3; g.strokeStyle = 'rgba(255,255,255,.42)';
          g.beginPath(); g.arc(b.x, b.y, rr + lw * .12, Math.PI * 1.05, Math.PI * 1.6); g.stroke();
          g.lineWidth = 1.2; g.strokeStyle = 'rgba(40,30,30,.38)';
          g.beginPath(); g.arc(b.x, b.y, rr + lw / 2, 0, TAU); g.stroke();
          g.beginPath(); g.arc(b.x, b.y, rr - lw / 2, 0, TAU); g.stroke();
          if (k > 0) { g.strokeStyle = 'rgba(255,255,255,' + (.8 * k) + ')'; g.lineWidth = 2; g.beginPath(); g.arc(b.x, b.y, rr + lw / 2 + 5 * (1 - k), 0, TAU); g.stroke(); }
        }
      } else if (s === 3) {
        var belt = z.belt, W = game.W, bh = belt.y1 - belt.y0;
        g.fillStyle = 'rgba(40,44,50,.16)'; g.fillRect(0, belt.y0 + 4, W, bh);
        g.fillStyle = '#4b5158'; g.fillRect(0, belt.y0, W, bh);
        g.fillStyle = 'rgba(255,255,255,.07)'; g.fillRect(0, belt.y0 + 3, W, bh * .35);
        for (var e2 = 0; e2 < 2; e2++) {
          var ry = e2 ? belt.y1 - 4 : belt.y0;
          g.fillStyle = '#b9bfc4'; g.fillRect(0, ry, W, 4);
          g.fillStyle = 'rgba(0,0,0,.25)'; g.fillRect(0, ry + 3, W, 1);
        }
        var step = 34, off = game.reduce ? 0 : (now * belt.speed) % step, cy = (belt.y0 + belt.y1) / 2;
        g.strokeStyle = 'rgba(243,199,69,.75)'; g.lineWidth = 4; g.lineCap = 'round'; g.lineJoin = 'round';
        for (var x = -step + off; x < W + step; x += step) {
          g.beginPath(); g.moveTo(x - 6, cy - 11); g.lineTo(x + 5, cy); g.lineTo(x - 6, cy + 11); g.stroke();
        }
      }
      g.restore();
    }
    /* Night Desk: the table past your lamp is dim. Drawn over the toys but
       under the puck and the live beads, at half resolution. */
    var darkC = null;
    function drawDark(a) {
      var W = game.W, H = game.H, p = game.P, sc = .5, cw = Math.ceil(W * sc), ch = Math.ceil(H * sc);
      if (!darkC) darkC = document.createElement('canvas');
      if (darkC.width !== cw || darkC.height !== ch) { darkC.width = cw; darkC.height = ch; }
      var d = darkC.getContext('2d'), R = Math.min(W, H) * .44;
      d.setTransform(sc, 0, 0, sc, 0, 0); d.globalCompositeOperation = 'source-over'; d.clearRect(0, 0, W, H);
      d.fillStyle = 'rgba(14,20,44,' + (.62 * a) + ')'; d.fillRect(0, 0, W, H);
      d.globalCompositeOperation = 'destination-out';
      game.wrapped(p.x, p.y, R, function (x, y) {
        var gr = d.createRadialGradient(x, y, R * .38, x, y, R);
        gr.addColorStop(0, 'rgba(0,0,0,1)'); gr.addColorStop(1, 'rgba(0,0,0,0)');
        d.fillStyle = gr; d.fillRect(x - R, y - R, R * 2, R * 2);
      });
      game.ctx.drawImage(darkC, 0, 0, W, H);
      game.wrapped(p.x, p.y, R, function (x, y) {
        var g = game.ctx, gr = g.createRadialGradient(x, y, 0, x, y, R * .8);
        gr.addColorStop(0, 'rgba(255,214,140,' + (.16 * a) + ')'); gr.addColorStop(1, 'rgba(255,214,140,0)');
        g.fillStyle = gr; g.fillRect(x - R, y - R, R * 2, R * 2);
      });
    }
    function toy(g, e, dx, dy) {
      var r = e.r, type = e.type, rot = game.reduce ? 0 : Math.sin(game.clock * 8 + e.id) * .055;
      shadow(g, r * 1.25);
      if (type === 'tank') {
        rounded(g, -r, -r * .85 + 4, r * 2, r * 1.7, r * .23, P('#824c32'));
        var gr = g.createLinearGradient(-r, -r, r, r);
        gr.addColorStop(0, P('#e6ab7e')); gr.addColorStop(1, P('#bc744e'));
        rounded(g, -r, -r * .85, r * 2, r * 1.7, r * .23, gr, P('#9d5f3e'));
        g.strokeStyle = P('#ffe2b3'); g.lineWidth = 1; g.beginPath(); g.moveTo(-r * .7, -r * .65); g.lineTo(r * .6, -r * .65); g.stroke();
        for (var q = -1; q <= 1; q += 2) metal(g, q * r * .74, r * .54, r * .12);
        face(g, r * .9, dx, dy, true);
      } else if (type === 'dasher') {
        g.rotate(e.rot || 0);
        /* The spring compresses while the original charge warning is active. */
        var compression = e.lock && !e.dash ? .6 : 1, length = r * 1.1 * compression;
        g.strokeStyle = P('#5e7478'); g.lineWidth = 2.5; g.beginPath(); g.moveTo(-r * .35, 0);
        for (var n = 0; n < 7; n++) g.lineTo(-r * .35 - length * n / 6, (n % 2 ? 1 : -1) * r * .42);
        g.stroke();
        rounded(g, -r * .37 - length, -r * .65, r * .27, r * 1.3, r * .1, P('#ad542f'));
        rounded(g, -r * .35, -r * .72, r * 1.35, r * 1.44, r * .4, P('#e89554'), P('#96502c'));
        circle(g, r * .47, -r * .25, r * .13, P('#382f2a')); circle(g, r * .47, r * .25, r * .13, P('#382f2a'));
        rounded(g, r * .86, -r * .55, r * .22, r * 1.1, r * .08, P('#f2d9a5'));
      } else if (type === 'weaver') {
        g.rotate((e.rot || 0) + rot);
        for (var a = -1; a <= 1; a += 2) {
          circle(g, 0, a * r * .77 + 2, r * .66, P('#8e3e27'));
          circle(g, 0, a * r * .77, r * .66, P('#d17955'));
          circle(g, 0, a * r * .77, r * .33, P('#f6c4a2'));
        }
        rounded(g, -r * .56, -r * .7, r * 1.12, r * 1.4, r * .3, P('#e9ab7c'), P('#a06240'));
        face(g, r * .8, dx, dy, false);
      } else if (type === 'splitter') {
        g.rotate(rot);
        rounded(g, -r, -r * .8 + 3, r * 2, r * 1.6, r * .32, P('#9a492e'));
        rounded(g, -r, -r * .8, r * .95, r * 1.6, r * .24, P('#ec8e68'), P('#a85939'));
        rounded(g, r * .05, -r * .8, r * .95, r * 1.6, r * .24, P('#d97650'), P('#a85939'));
        g.strokeStyle = P('#f4d8b5'); g.lineWidth = 2; g.setLineDash([3, 3]); g.beginPath(); g.moveTo(0, -r * .7); g.lineTo(0, r * .7); g.stroke(); g.setLineDash([]);
        circle(g, -r * .42, -r * .13, r * .13, P('#343a34')); circle(g, r * .42, -r * .13, r * .13, P('#343a34'));
      } else if (type === 'swarm') {
        g.rotate(e.rot || 0); g.beginPath();
        for (var h = 0; h < 6; h++) { var angle = h * TAU / 6; if (!h) g.moveTo(Math.cos(angle) * r, Math.sin(angle) * r); else g.lineTo(Math.cos(angle) * r, Math.sin(angle) * r); }
        g.closePath(); g.fillStyle = P('#c97851'); g.fill(); g.strokeStyle = P('#904e36'); g.lineWidth = 1; g.stroke();
        circle(g, 0, 0, r * .47, P('#f0c7a1')); circle(g, 0, 0, r * .25, P('#7d5943'));
      } else {
        /* Red rubber rollers: an immediate material/silhouette contrast to Pip. */
        g.rotate(rot);
        rounded(g, -r * .94, -r * .84 + 3, r * 1.88, r * 1.68, r * .68, P('#a44830'));
        var roller = g.createLinearGradient(-r, -r, r, r);
        roller.addColorStop(0, P('#f8b792')); roller.addColorStop(.55, P('#e18563')); roller.addColorStop(1, P('#c25e41'));
        rounded(g, -r * .94, -r * .84, r * 1.88, r * 1.68, r * .68, roller, P('#a65a3e'));
        rounded(g, -r * 1.08, -r * .6, r * .28, r * 1.2, r * .13, P('#634f42'));
        rounded(g, r * .8, -r * .6, r * .28, r * 1.2, r * .13, P('#634f42'));
        face(g, r * .9, dx, dy, false);
      }
    }
    function drawEnemy(e) {
      var g = game.ctx;
      if (e.warp > 0) {
        var progress = 1 - e.warp / e.warp0;
        g.save(); g.globalAlpha = .3 + .6 * progress;
        g.strokeStyle = C.coral; g.lineWidth = 2; g.setLineDash([4, 4]);
        g.beginPath(); g.arc(e.x, e.y, e.r + e.warp * 34, 0, TAU); g.stroke(); g.setLineDash([]);
        g.font = '700 15px system-ui'; g.textAlign = 'center'; g.fillStyle = C.coral; g.fillText('!', e.x, e.y + 5); g.restore();
        if (e.type === 'dasher') game.warnMark(e.x, e.y, [Math.PI / 2, Math.PI, -Math.PI / 2, 0][e.edge]);
        return;
      }
      var dx = game.td(e.x, game.P.x, game.W), dy = game.td(e.y, game.P.y, game.H), len = Math.hypot(dx, dy) || 1;
      dx /= len; dy /= len;
      if (e.type === 'dasher' && e.lock && !e.dash) {
        /* Keep the same authoritative warning length and wrapped paths. */
        var prog = Math.min(1, (e.st - game.LOCK_AT) / game.LOCK_T);
        game.wrapped(e.x, e.y, game.DASH_LEN + 20, function (x, y) {
          g.strokeStyle = 'rgba(142,77,6,' + (game.reduce ? .95 : .75 + .2 * prog) + ')'; g.lineWidth = 2; g.setLineDash([9, 7]);
          g.beginPath(); g.moveTo(x + e.lx * 18, y + e.ly * 18); g.lineTo(x + e.lx * game.DASH_LEN, y + e.ly * game.DASH_LEN); g.stroke(); g.setLineDash([]);
        });
        var ex = e.x + e.lx * game.DASH_LEN, ey = e.y + e.ly * game.DASH_LEN, k;
        if (ex > game.W) { k = (game.W - e.x) / (e.lx * game.DASH_LEN); game.warnMark(14, game.mod(e.y + e.ly * game.DASH_LEN * k, game.H), 0); }
        else if (ex < 0) { k = -e.x / (e.lx * game.DASH_LEN); game.warnMark(game.W - 14, game.mod(e.y + e.ly * game.DASH_LEN * k, game.H), Math.PI); }
        if (ey > game.H) { k = (game.H - e.y) / (e.ly * game.DASH_LEN); game.warnMark(game.mod(e.x + e.lx * game.DASH_LEN * k, game.W), 14, Math.PI / 2); }
        else if (ey < 0) { k = -e.y / (e.ly * game.DASH_LEN); game.warnMark(game.mod(e.x + e.lx * game.DASH_LEN * k, game.W), game.H - 14, -Math.PI / 2); }
      }
      var age = e.age === undefined ? 1 : e.age;
      var scale = Math.max(game.VS, (e.type === 'swarm' ? 8 : e.type === 'tank' ? 16 : 12) / (e.r * game.view.scale));
      var appear = game.reduce || age >= .25 ? 1 : game.pop(age / .25);
      game.wrapped(e.x, e.y, e.r * scale * 2, function (x, y) {
        g.save(); g.translate(x, y); g.scale(scale * appear, scale * appear);
        toy(g, e, dx, dy);
        if (e.hp < e.max) {
          rounded(g, -e.r * .65, e.r * 1.24, e.r * 1.3, 2.5, 1.2, '#a5b19f');
          rounded(g, -e.r * .65, e.r * 1.24, e.r * 1.3 * Math.max(0, e.hp / e.max), 2.5, 1.2, C.coral);
        }
        if (e.flash > 0 && !game.reduce) { g.globalAlpha = .45 * e.flash / .12; circle(g, 0, 0, e.r, '#fffbea'); }
        g.restore();
      });
    }
    function beadSprite(lv, tier, cssScale) {
      var live = lv > 1, key = lv + ':' + tier + ':' + cssScale.toFixed(2);
      if (beads[key]) return beads[key];
      var radius = Math.max(live ? 3.4 + (lv - 2) * .8 : [2.8, 3.1, 3.2, 4.8][tier || 0], (live ? 3.1 : 2.3) / cssScale);
      var pad = 3, tail = live ? 16 + lv * 3 : 11, w = radius * 2 + tail + pad * 2, h = radius * 2 + pad * 2, ox = tail + radius + pad, oy = radius + pad;
      var RES = 4, col = live ? C.purple : tier === 3 ? '#bc810c' : C.blue;
      /* Trail and rings rotate with travel; the chrome ball is a separate sprite
         drawn upright so its highlight always faces the same light. */
      var c = document.createElement('canvas'); c.width = Math.ceil(w * RES); c.height = Math.ceil(h * RES);
      var g = c.getContext('2d'); g.scale(RES, RES);
      var gr = g.createLinearGradient(ox - tail - radius, 0, ox, 0);
      gr.addColorStop(0, 'rgba(35,59,66,0)'); gr.addColorStop(1, live ? 'rgba(148,55,186,.35)' : 'rgba(120,140,155,.32)');
      g.fillStyle = gr; g.beginPath(); g.moveTo(ox - tail - radius, oy); g.lineTo(ox, oy - radius * .66); g.lineTo(ox, oy + radius * .66); g.fill();
      if (live && lv >= 3) { g.strokeStyle = col; g.lineWidth = 1; g.beginPath(); g.arc(ox, oy, radius + 2.3, -.8, .8); g.stroke(); }
      var bs = Math.ceil((radius + 3) * 2), bc = document.createElement('canvas'); bc.width = bc.height = bs * RES;
      var bg = bc.getContext('2d'); bg.scale(RES, RES);
      metal(bg, bs / 2, bs / 2, radius, live ? col : tier === 3 ? '#e0a21c' : null, live ? .16 : .42);
      /* A slim colour ring just outside the metal keeps the danger read
         (blue = yours, purple = coming back) without hiding the chrome. */
      bg.strokeStyle = col; bg.lineWidth = live ? 1.05 : .75; bg.globalAlpha = live ? .95 : .7;
      bg.beginPath(); bg.arc(bs / 2, bs / 2, radius + (live ? 1.1 : .9), 0, TAU); bg.stroke();
      return beads[key] = { c: c, w: w, h: h, ox: ox, oy: oy, ball: bc, bs: bs, r: radius };
    }
    function glint(g, x, y, s, a) {
      g.save(); g.globalAlpha = a; g.fillStyle = '#ffffff'; g.beginPath();
      g.moveTo(x, y - s); g.quadraticCurveTo(x, y, x + s, y); g.quadraticCurveTo(x, y, x, y + s);
      g.quadraticCurveTo(x, y, x - s, y); g.quadraticCurveTo(x, y, x, y - s); g.fill(); g.restore();
    }
    function drawBullet(b) {
      var g = game.ctx, lv = game.level(b), sprite = beadSprite(lv, b.tier, game.view.scale), threat = game.shotState(b);
      if (b.mag && game.magnetT > 0) {
        g.strokeStyle = 'rgba(35,90,226,.22)'; g.lineWidth = 1;
        var gx = game.td(b.x, game.P.x, game.W), gy = game.td(b.y, game.P.y, game.H);
        g.beginPath(); g.moveTo(b.x, b.y); g.lineTo(b.x + gx, b.y + gy); g.stroke();
        g.strokeStyle = C.blue; g.beginPath(); g.arc(b.x, b.y, Math.max(8, 4 / game.view.scale), 0, TAU); g.stroke();
      } else if (threat === 'threat') {
        var rr = Math.max(11, 6 / game.view.scale);
        g.strokeStyle = '#bd382c'; g.lineWidth = Math.max(1.8, 1.1 / game.view.scale);
        for (var q = 0; q < 4; q++) { var a = q * Math.PI / 2 + .12; g.beginPath(); g.arc(b.x, b.y, rr, a, a + .8); g.stroke(); }
      }
      g.save(); g.translate(b.x, b.y); g.rotate(Math.atan2(b.vy, b.vx)); g.drawImage(sprite.c, -sprite.ox, -sprite.oy, sprite.w, sprite.h); g.restore();
      g.drawImage(sprite.ball, b.x - sprite.bs / 2, b.y - sprite.bs / 2, sprite.bs, sprite.bs);
      if (!game.reduce) {
        /* A brief star-glint as each bead catches the light; phase comes from the
           bead's own position so neighbours sparkle at different moments. */
        var ph = (performance.now() / 900 + (b.x * 7 + b.y * 13) / 997) % 1;
        if (ph < .18) glint(g, b.x - sprite.r * .4, b.y - sprite.r * .45, sprite.r * 1.5 * Math.sin(ph / .18 * Math.PI), .95);
      }
    }
    function label(text, x, y, color, minSize) {
      var g = game.ctx, size = Math.max(12, (minSize || 10) / game.view.scale);
      g.save(); g.font = '700 ' + size + 'px system-ui,sans-serif'; g.textAlign = 'center';
      var w = g.measureText(text).width + 14 / game.view.scale;
      x = Math.max(w / 2 + 4, Math.min(game.W - w / 2 - 4, x)); y = Math.max(size + 10, Math.min(game.H - 8, y));
      rounded(g, x - w / 2, y - size - 3 / game.view.scale, w, size + 9 / game.view.scale, 5 / game.view.scale, 'rgba(255,252,239,.94)');
      g.fillStyle = color; g.fillText(text, x, y); g.restore();
    }
    function drawMagField() {
      if (!(game.magnetT > 0) || !game.inRun()) return;
      var g = game.ctx, radius = game.magR(), frac = Math.max(0, game.magnetT / game.MAG_DUR), low = game.magnetT < 1.5;
      game.wrapped(game.P.x, game.P.y, radius + 30, function (x, y) {
        g.save(); circle(g, x, y, radius, 'rgba(51,101,220,.055)');
        g.strokeStyle = 'rgba(35,90,226,.27)'; g.lineWidth = 1.3; g.stroke();
        g.strokeStyle = low ? '#a96c0b' : C.blue; g.lineWidth = Math.max(3, 2 / game.view.scale);
        g.beginPath(); g.arc(x, y, radius, -Math.PI / 2, -Math.PI / 2 + TAU * frac); g.stroke();
        g.lineWidth = 1.3; g.globalAlpha = .36;
        for (var j = 0; j < 8; j++) {
          var angle = j * TAU / 8, phase = game.reduce ? .45 : ((game.clock * .65 + j * .13) % 1), r = radius * (1 - phase * .58);
          g.save(); g.translate(x + Math.cos(angle) * r, y + Math.sin(angle) * r); g.rotate(angle);
          g.beginPath(); g.moveTo(4, -4); g.lineTo(0, 0); g.lineTo(4, 4); g.stroke(); g.restore();
        }
        g.restore();
        if (!game.tutorial.active && x === game.P.x && y === game.P.y) {
          var ly = y - radius - 12 < 40 || (game.cue && game.mode === 'play') ? y + radius + 24 : y - radius - 12;
          label('MAGNET ' + game.magnetT.toFixed(1) + 's', x, ly, low ? '#916015' : C.blue, 11);
        }
      });
    }
    function drawMagPickup(pk) {
      var g = game.ctx, fin = isFinite(pk.life), bob = game.reduce ? 0 : Math.sin(game.clock * 2.4 + pk.x) * 1.5;
      var x = pk.x, y = pk.y + bob, vis = Math.max(1, .9 / game.view.scale), low = fin && pk.life < 2.5;
      var age = typeof pk.born === 'number' ? Math.max(0, game.clock - pk.born) : 2;
      g.save();
      if (!game.reduce && age < 1.8) {
        g.strokeStyle = C.blue; g.lineWidth = 1.5 / game.view.scale;
        for (var pulse = 0; pulse < 2; pulse++) { var phase = age / 1.8 - pulse * .24; if (phase < 0) continue; g.globalAlpha = .5 * (1 - phase); g.beginPath(); g.arc(x, y, (24 + 28 * phase) / game.view.scale, 0, TAU); g.stroke(); }
      }
      g.globalAlpha = 1; g.translate(x, y); g.scale(vis, vis); shadow(g, 22, 12);
      circle(g, 0, 0, 24, '#fff9df'); g.strokeStyle = '#b5bda9'; g.lineWidth = 1; g.stroke();
      g.strokeStyle = low ? '#a66a0a' : '#235ae2'; g.lineWidth = 2;
      g.beginPath(); g.arc(0, 0, 25, -Math.PI / 2, -Math.PI / 2 + TAU * (fin ? Math.max(0, pk.life / pk.max) : 1)); g.stroke();
      g.lineWidth = 9; g.lineCap = 'butt'; g.strokeStyle = '#153e99';
      g.beginPath(); g.moveTo(-9, -10); g.lineTo(-9, 2); g.arc(0, 2, 9, Math.PI, 0, true); g.lineTo(9, -10); g.stroke();
      g.translate(0, -1.5); g.lineWidth = 7; g.strokeStyle = '#3b70ef'; g.stroke();
      rounded(g, -13.5, -13, 9, 7, 1, '#f0d75a'); rounded(g, 4.5, -13, 9, 7, 1, '#f0d75a');
      g.restore();
      var ly = y + Math.max(42 * vis, 30 / game.view.scale);
      if (ly > game.H - 8 / game.view.scale) ly = y - Math.max(34 * vis, 24 / game.view.scale);
      label(pk.lesson ? 'MAGNET' : 'MAGNET +' + game.MAG_SUPPLY, x, ly, C.blue, 10);
    }
    function drawPack(pk) {
      if (pk.kind === 'mag') { drawMagPickup(pk); return; }
      var g = game.ctx, y = pk.y + (game.reduce ? 0 : Math.sin(game.clock * 2.4 + pk.x) * 1.5), vis = Math.max(1, .8 / game.view.scale);
      g.save(); g.translate(pk.x, y); g.scale(vis, vis); shadow(g, 18, 8);
      rounded(g, -14, -11 + 3, 28, 22, 5, '#487b50');
      rounded(g, -14, -11, 28, 22, 5, '#f6f8de', '#70916a');
      rounded(g, -5, -15, 10, 5, 2, '#5f8561');
      g.fillStyle = C.green; g.fillRect(-7, -2.5, 14, 5); g.fillRect(-2.5, -7, 5, 14); g.restore();
      label('REPAIR +' + game.AID_GAIN, pk.x, y + Math.max(34 * vis, 25 / game.view.scale), C.green, 10);
    }
    function drawPlayer() {
      var p = game.P, g = game.ctx;
      if (game.twists && sceneNo === 4 && game.mode === 'play') drawDark(Math.min(1, (performance.now() - sceneAt) / 900));
      if (p.inv > 0 && !game.reduce && Math.floor(p.inv * 12) % 2 === 0) return;
      var radius = Math.max(20, 18 / Math.max(.01, game.view.scale));
      game.wrapped(p.x, p.y, radius * 1.6, function (x, y) {
        g.save(); g.translate(x, y);
        var tilt = game.reduce ? 0 : Math.sin(game.clock * 17) * Math.min(.045, Math.hypot(p.vx, p.vy) / 9000);
        g.rotate(tilt); puck(g, radius, game.ammo, game.tier, p.aim, game.energy < 30, Math.hypot(p.vx, p.vy));
        if (p.inv > 0 && game.reduce) { g.strokeStyle = C.blue; g.lineWidth = 1.5; g.beginPath(); g.arc(0, 0, radius + 3, 0, TAU); g.stroke(); }
        g.restore();
        var w = Math.max(30, 24 / game.view.scale), h = 4 / game.view.scale, yy = y + radius * 1.4;
        rounded(g, x - w / 2, yy, w, h, h / 2, '#9bab94');
        if (game.energy > 0) rounded(g, x - w / 2, yy, w * game.energy / 100, h, h / 2, game.energy < 30 ? '#bc4131' : '#2c6c50');
      });
    }
    function drawShareCard(r) {
      var c = document.createElement('canvas'), g = c.getContext('2d'); c.width = 1080; c.height = 1350;
      g.fillStyle = '#f7f1de'; g.fillRect(0, 0, 1080, 1350);
      g.textAlign = 'left'; g.fillStyle = C.ink; g.font = '900 76px system-ui,sans-serif'; g.fillText('Bearing Down', 72, 130);
      g.font = '600 25px system-ui,sans-serif'; g.fillStyle = '#60786e'; g.fillText(r.day ? 'DAILY MESS  /  DAY ' + r.day : 'SMALL PARTS. BIG TROUBLE.', 76, 178);
      g.save(); g.beginPath(); g.roundRect ? g.roundRect(60, 220, 960, 525, 32) : g.rect(60, 220, 960, 525); g.clip();
      g.fillStyle = '#d2dfcd'; g.fillRect(60, 220, 960, 525);
      if (game.deathShot && r.ship) {
        var s = game.deathShot, cw = Math.min(s.width, s.height * 960 / 525), ch = cw * 525 / 960;
        var cx = Math.max(0, Math.min(s.width - cw, r.ship.x * s.width - cw / 2)), cy = Math.max(0, Math.min(s.height - ch, r.ship.y * s.height - ch / 2));
        g.drawImage(s, cx, cy, cw, ch, 60, 220, 960, 525);
      } else { g.translate(540, 475); puck(g, 130, 60, 1, -.7, false, 0); }
      g.restore();
      g.font = '700 24px system-ui,sans-serif'; g.fillStyle = '#65776d'; g.fillText('SCORE', 72, 806);
      var num = r.score.toLocaleString('en-CA'), size = 154; g.font = '800 ' + size + 'px system-ui,sans-serif';
      if (g.measureText(num).width > 936) { size *= 936 / g.measureText(num).width; g.font = '800 ' + size + 'px system-ui,sans-serif'; }
      g.fillStyle = C.blue; g.fillText(num, 66, 963);
      g.font = '600 38px system-ui,sans-serif'; g.fillStyle = C.ink;
      var how = game.shareCause(r) + (r.cause === 'bullet' && r.p > 1 ? ' · ×' + r.p : '');
      if (g.measureText(how).width > 936) g.font = '600 ' + Math.floor(38 * 936 / g.measureText(how).width) + 'px system-ui,sans-serif';
      g.fillText(how, 72, 1032);
      g.fillStyle = '#cbd2bd'; g.fillRect(72, 1080, 936, 2);
      var stats = [['SURVIVED', game.fmtTime(r.time)], ['WAVE', String(r.wave)], ['RETURN KILLS', String(r.returns)]];
      stats.forEach(function (item, i) {
        g.font = '600 21px system-ui,sans-serif'; g.fillStyle = '#65776d'; g.fillText(item[0], 72 + 316 * i, 1134);
        g.font = '800 45px system-ui,sans-serif'; g.fillStyle = C.ink; g.fillText(item[1], 72 + 316 * i, 1200);
      });
      g.font = '700 30px system-ui,sans-serif'; g.fillStyle = C.blue; g.fillText('Make a mess. Pull it together.', 72, 1290);
      return c;
    }
    return { drawBackdrop: drawBackdrop, drawEnemy: drawEnemy, drawBullet: drawBullet, drawMagField: drawMagField,
      drawMagPickup: drawMagPickup, drawPack: drawPack, drawPlayer: drawPlayer, drawShareCard: drawShareCard };
  };
})();
