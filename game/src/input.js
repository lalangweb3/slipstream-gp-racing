// SLIPSTREAM GP — input.js
// One job: keyboard (and click-to-start) input state. Nothing else reads
// key events directly; the race asks this module what the player wants.

(function () {
  var keys = {};
  var pressed = {}; // edge-triggered: true only on the frame the key went down

  var KEYMAP = {
    ArrowUp: 'up', KeyW: 'up',
    ArrowDown: 'down', KeyS: 'down',
    ArrowLeft: 'left', KeyA: 'left',
    ArrowRight: 'right', KeyD: 'right',
    ShiftLeft: 'nitro', ShiftRight: 'nitro', Space: 'nitro',
    ControlLeft: 'drift', ControlRight: 'drift', KeyC: 'drift',
    Enter: 'confirm', KeyR: 'respawn', KeyM: 'mute', Escape: 'pause',
  };

  function onKeyDown(e) {
    var action = KEYMAP[e.code];
    if (!action) return;
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].indexOf(e.code) !== -1) {
      e.preventDefault();
    }
    if (!keys[action]) pressed[action] = true;
    keys[action] = true;
  }
  function onKeyUp(e) {
    var action = KEYMAP[e.code];
    if (!action) return;
    keys[action] = false;
  }

  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  window.addEventListener('blur', function () { keys = {}; });

  window.SGP_input = {
    isDown: function (action) { return !!keys[action]; },
    // True once after the key goes down; consumed by the caller each frame.
    wasPressed: function (action) { return !!pressed[action]; },
    endFrame: function () { pressed = {}; },
    // Touch / mouse fallback: the on-screen pedals set the same actions.
    setAction: function (action, value) { keys[action] = !!value; },
  };
})();
