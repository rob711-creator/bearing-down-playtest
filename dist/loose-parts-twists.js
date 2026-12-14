/* Loose Parts tabletop twists.
   Each tabletop after the Workbench changes one rule, and only while it is on
   screen. The core game calls three hooks (body, bead and scene); nothing here
   draws from the run's random numbers, so the Daily timetable stays identical
   on every phone.

     0 WORKBENCH      no twist (the classic game)
     1 KITCHEN TABLE  syrup spills: you and the toys move at half speed in them
     2 PLAYROOM       rubber bumpers: beads bounce off them
     3 GARAGE         conveyor belt: carries you and the toys sideways
     4 NIGHT DESK     lamp light: past your desk lamp the table is dark
*/
(function () {
  'use strict';
  window.LoosePartsTwists = function (game) {
    var COUNT = 5, SYRUP = 0.5, BELT_SPEED = 85, BELT_H = 58, BOUNCE_MAX = 6;
    var HINTS = ['', 'Syrup slows everyone down', 'Rubber bumpers bounce beads',
      'The belt carries you sideways', 'It is dark past your lamp'];
    var zone = null, zoneW = 0, zoneH = 0;

    function scene() {
      if (game.mode === 'attract' || (game.tutorial && game.tutorial.active)) return 0;
      if (game.levelNo > 0) return Math.min(COUNT - 1, Math.floor((game.levelNo - 1) / 4));
      var start = game.daily ? ((game.dailyDay - 1) % COUNT + COUNT) % COUNT : 0;
      return (start + Math.floor(Math.max(0, (game.wave || 1) - 1) / 2)) % COUNT;
    }
    /* Shapes scale with the arena and keep clear of the centre, where every run starts. */
    function zones() {
      var W = game.W, H = game.H;
      if (zone && zoneW === W && zoneH === H) return zone;
      zoneW = W; zoneH = H;
      var m = Math.min(W, H);
      zone = {
        syrup: [
          { x: W * 0.24, y: H * 0.72, rx: m * 0.17, ry: m * 0.11, a: 0.35 },
          { x: W * 0.77, y: H * 0.27, rx: m * 0.15, ry: m * 0.10, a: -0.5 },
          { x: W * 0.80, y: H * 0.80, rx: m * 0.09, ry: m * 0.065, a: 0.9 }
        ],
        bumpers: [
          { x: W * 0.25, y: H * 0.27, r: m * 0.065, hit: -9 },
          { x: W * 0.75, y: H * 0.73, r: m * 0.065, hit: -9 },
          { x: W * 0.78, y: H * 0.24, r: m * 0.045, hit: -9 },
          { x: W * 0.22, y: H * 0.77, r: m * 0.045, hit: -9 }
        ],
        belt: { y0: H * 0.25 - BELT_H / 2, y1: H * 0.25 + BELT_H / 2, speed: BELT_SPEED }
      };
      return zone;
    }
    function inSyrup(o) {
      var list = zones().syrup;
      for (var i = 0; i < list.length; i++) {
        var p = list[i], dx = o.x - p.x, dy = o.y - p.y, c = Math.cos(-p.a), s = Math.sin(-p.a);
        var u = (dx * c - dy * s) / p.rx, v = (dx * s + dy * c) / p.ry;
        if (u * u + v * v < 1) return true;
      }
      return false;
    }
    /* Called after a body (the player or a toy) has moved this step. */
    function body(o, dt) {
      var s = scene();
      if (s === 1 && inSyrup(o)) {
        o.x = game.mod(o.x - o.vx * dt * SYRUP, game.W);
        o.y = game.mod(o.y - o.vy * dt * SYRUP, game.H);
      } else if (s === 3) {
        var b = zones().belt;
        if (o.y > b.y0 && o.y < b.y1) o.x = game.mod(o.x + b.speed * dt, game.W);
      }
    }
    /* Called after a bead has moved this step, before it wraps. */
    function bead(b) {
      if (scene() !== 2 || b.demo || b.tut || b.mag) return;
      if ((b.bounces || 0) >= BOUNCE_MAX) return;
      var list = zones().bumpers;
      for (var i = 0; i < list.length; i++) {
        var p = list[i], dx = b.x - p.x, dy = b.y - p.y, d = Math.hypot(dx, dy), rr = p.r + 4;
        if (d >= rr || d < 0.001) continue;
        var nx = dx / d, ny = dy / d, dot = b.vx * nx + b.vy * ny;
        if (dot >= 0) continue;
        /* Reflect, with a slight turn so a bead can never rattle between two bumpers forever. */
        var rx = b.vx - 2 * dot * nx, ry = b.vy - 2 * dot * ny, tw = i % 2 ? 0.1 : -0.1;
        b.vx = rx * Math.cos(tw) - ry * Math.sin(tw); b.vy = rx * Math.sin(tw) + ry * Math.cos(tw);
        b.x = p.x + nx * rr; b.y = p.y + ny * rr;
        b.bounces = (b.bounces || 0) + 1;
        p.hit = game.clock;
        return;
      }
    }
    return { scene: scene, zones: zones, body: body, bead: bead, hint: function (s) { return HINTS[s] || ''; } };
  };
})();
