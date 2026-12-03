// SLIPSTREAM GP — main.js
// One job: boot the game — build the scene, own the frame loop, wire the
// menu / results buttons, and honour the ?shot= modes the screenshots use
// (menu / play / finish) plus ?auto=1 autodrive for playtests.

(function () {
  var CFG = window.SGP_CONFIG;
  var params = new URLSearchParams(window.location.search);
  var shot = params.get('shot') || '';
  var autodrive = params.get('auto') === '1' || shot === 'play';

  function $(id) { return document.getElementById(id); }

  function boot() {
    var view = window.SGP_createRenderer(document.getElementById('game'));
    var track = window.SGP_buildTrack(view.scene);
    var audio = new window.SGP_EngineAudio();
    var race = new window.SGP_Race(track, view.scene, audio);
    race.autodrive = autodrive;

    // Buttons: mouse is a first-class way to start / restart.
    var startBtn = $('start-btn');
    if (startBtn) startBtn.addEventListener('click', function () {
      audio.ensure();
      window.SGP_showMenu(false);
      window.SGP_showResults(race, false);
      race.startRace();
    });
    var restartBtn = $('restart-btn');
    if (restartBtn) restartBtn.addEventListener('click', function () {
      audio.ensure();
      window.SGP_showResults(race, false);
      race.startRace();
    });
    var menuBtn = $('menu-btn');
    if (menuBtn) menuBtn.addEventListener('click', function () {
      window.SGP_showResults(race, false);
      race.toMenu();
      window.SGP_showMenu(true);
    });
    // Touch pedals (bottom corners on small screens).
    document.querySelectorAll('[data-action]').forEach(function (btn) {
      var action = btn.getAttribute('data-action');
      btn.addEventListener('pointerdown', function (e) {
        e.preventDefault();
        window.SGP_input.setAction(action, true);
      });
      ['pointerup', 'pointerleave', 'pointercancel'].forEach(function (ev) {
        btn.addEventListener(ev, function () { window.SGP_input.setAction(action, false); });
      });
    });

    // Screenshot / demo modes. These are real race states, not pictures:
    // the same physics keeps running after the shot is taken.
    if (shot === 'play') {
      race.placeMidRace();
      window.SGP_showMenu(false);
    } else if (shot === 'finish') {
      race.placeFinished();
      window.SGP_showMenu(false);
      window.SGP_showResults(race, true);
    } else {
      race.toMenu();
      window.SGP_showMenu(true);
    }
    window.SGP_updateHUD(race);

    // Debug handle for headless playtests (read-only state, no cheats).
    window.__SGP = {
      race: race,
      state: function () { return race.debugState(); },
      version: 'slipstream-gp-1.0.0',
    };

    var clock = new THREE.Clock();
    var wasFinished = false;
    function frame() {
      requestAnimationFrame(frame);
      var dt = Math.min(0.05, clock.getDelta());
      var input = window.SGP_input;
      if (input.wasPressed('confirm')) {
        if (race.state === 'menu') {
          audio.ensure();
          window.SGP_showMenu(false);
          race.startRace();
        } else if (race.state === 'finished') {
          window.SGP_showResults(race, false);
          race.startRace();
        }
      }
      if (input.wasPressed('mute')) audio.toggleMute();
      race.update(dt, input);
      if (race.state === 'finished' && !wasFinished) {
        window.SGP_showResults(race, true);
      }
      wasFinished = race.state === 'finished';
      window.SGP_updateCamera(view, race, dt);
      window.SGP_updateHUD(race);
      view.renderer.render(view.scene, view.camera);
      input.endFrame();
    }
    frame();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot);
  } else {
    boot();
  }
})();
