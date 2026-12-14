/* Bearing Down was playtested as "Loose Parts". Copy any saves from the old
   keys (best score, levels, daily, settings) to the new ones, once. The old
   keys are left in place, and an existing new key is never overwritten. */
(function () {
  'use strict';
  var OLD = 'loose-parts-proto-', NEW = 'bearing-down-';
  try {
    var ls = window.localStorage, keys = [], i;
    for (i = 0; i < ls.length; i++) keys.push(ls.key(i));
    for (i = 0; i < keys.length; i++) {
      var k = keys[i];
      if (k && k.indexOf(OLD) === 0 && ls.getItem(NEW + k.slice(OLD.length)) === null)
        ls.setItem(NEW + k.slice(OLD.length), ls.getItem(k));
    }
  } catch (e) { /* storage blocked: start fresh */ }
})();
