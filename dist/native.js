/* Native shell bridge.
   In a browser this only defines a no-op window.orbitNative. Inside the
   Capacitor app it adds haptics, fullscreen system bars and the Android
   back button. The game calls orbitNative.haptic(name); nothing here
   reaches into game state beyond the DOM the game already exposes. */
(function () {
  'use strict';
  var cap = window.Capacitor;
  var isNative = !!(cap && typeof cap.isNativePlatform === 'function' && cap.isNativePlatform());
  var plugins = isNative && cap.Plugins ? cap.Plugins : {};
  function call(plugin, method, arg) {
    try {
      var p = plugins[plugin];
      if (!p || typeof p[method] !== 'function') return;
      var result = p[method](arg);
      if (result && typeof result.catch === 'function') result.catch(function () { /* optional feature */ });
    } catch (err) { /* optional feature */ }
  }
  /* Rare, meaningful events only. Firing and kills stay silent in the hand. */
  var HAPTICS = {
    hurt: ['impact', { style: 'HEAVY' }],
    die: ['notification', { type: 'ERROR' }],
    level: ['notification', { type: 'SUCCESS' }],
    magnet: ['impact', { style: 'MEDIUM' }]
  };
  function reducedEffects() {
    var box = document.getElementById('fx-reduce');
    return !!(box && box.checked);
  }
  window.orbitNative = {
    isNative: isNative,
    haptic: function (name) {
      var h = HAPTICS[name];
      if (!isNative || !h || reducedEffects()) return;
      call('Haptics', h[0], h[1]);
    },
    /* Share sheet with a picture. The sheet takes files, not image data, so the
       card is written to the app cache first. Resolves false only when nothing
       could be shared; closing the sheet counts as done. */
    share: function (card) {
      var fs = plugins.Filesystem, sh = plugins.Share;
      if (!isNative || !sh || typeof sh.share !== 'function') return Promise.resolve(false);
      function closed(err) { return /cancel/i.test(String((err && err.message) || err)); }
      function wordsOnly() {
        return sh.share({ title: card.title, text: card.text, dialogTitle: card.title })
          .then(function () { return true; }, function (err) { return closed(err); });
      }
      if (!card.base64 || !fs || typeof fs.writeFile !== 'function') return wordsOnly();
      return fs.writeFile({ path: card.name, data: card.base64, directory: 'CACHE' })
        .then(function (file) {
          return sh.share({ title: card.title, text: card.text, files: [file.uri], dialogTitle: card.title })
            .then(function () { return true; }, function (err) { return closed(err) ? true : wordsOnly(); });
        }, wordsOnly);
    }
  };
  if (!isNative) return;

  document.documentElement.classList.add('native-app');
  call('SystemBars', 'hide');

  /* Android back: leave the app from the menu, return to the menu from the
     results screen, otherwise behave like Escape (pause, close, resume). */
  function visible(id) { var el = document.getElementById(id); return !!(el && !el.hidden); }
  if (plugins.App && typeof plugins.App.addListener === 'function') {
    plugins.App.addListener('backButton', function () {
      if (visible('ov-dead')) { var menu = document.getElementById('btn-menu-d'); if (menu) menu.click(); return; }
      if (visible('ov-start')) { call('App', 'minimizeApp'); return; }
      window.dispatchEvent(new KeyboardEvent('keydown', { code: 'Escape', key: 'Escape', bubbles: true, cancelable: true }));
    });
    /* Returning from the home screen: bars can reappear after a resume. */
    plugins.App.addListener('resume', function () { call('SystemBars', 'hide'); });
  }
})();
