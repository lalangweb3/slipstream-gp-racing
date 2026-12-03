// SLIPSTREAM GP — render.js
// One job: everything the player sees — the Three.js scene, the chase
// camera, and the HUD (lap, position, speed, nitro, minimap, messages).

(function () {
  var CFG = window.SGP_CONFIG;

  function formatTime(seconds) {
    if (seconds === null || seconds === undefined || !isFinite(seconds)) return '--:--.---';
    var m = Math.floor(seconds / 60);
    var s = seconds - m * 60;
    return m + ':' + (s < 10 ? '0' : '') + s.toFixed(3);
  }

  function createRenderer(container) {
    var renderer = new THREE.WebGLRenderer({ antialias: true });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(window.innerWidth, window.innerHeight);
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    container.appendChild(renderer.domElement);

    var scene = new THREE.Scene();
    scene.background = new THREE.Color(0x87bfe8);
    scene.fog = new THREE.Fog(0x87bfe8, 180, 520);

    var hemi = new THREE.HemisphereLight(0xcfe8ff, 0x3a7d33, 0.75);
    scene.add(hemi);
    var sun = new THREE.DirectionalLight(0xffffff, 1.05);
    sun.position.set(120, 180, 60);
    sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048);
    sun.shadow.camera.left = -260; sun.shadow.camera.right = 260;
    sun.shadow.camera.top = 260; sun.shadow.camera.bottom = -260;
    sun.shadow.camera.far = 600;
    scene.add(sun);

    var camera = new THREE.PerspectiveCamera(68, window.innerWidth / window.innerHeight, 0.1, 1200);
    camera.position.set(0, 30, 60);

    window.addEventListener('resize', function () {
      camera.aspect = window.innerWidth / window.innerHeight;
      camera.updateProjectionMatrix();
      renderer.setSize(window.innerWidth, window.innerHeight);
    });

    return { renderer: renderer, scene: scene, camera: camera, sun: sun };
  }

  // Chase camera behind the player; slow orbit while in the menu / results.
  function updateCamera(view, race, dt) {
    var camera = view.camera;
    var p = race.player;
    if (race.state === 'menu' || race.state === 'finished') {
      var target = race.state === 'menu' ? race.rivals[0].pos : p.pos;
      var a = race.time * 0.12;
      var cx = target.x + Math.cos(a) * 30;
      var cz = target.z + Math.sin(a) * 30;
      camera.position.x += (cx - camera.position.x) * Math.min(1, dt * 3);
      camera.position.y += (16 - camera.position.y) * Math.min(1, dt * 3);
      camera.position.z += (cz - camera.position.z) * Math.min(1, dt * 3);
      camera.lookAt(target.x, 2, target.z);
      return;
    }
    var fx = Math.sin(p.heading); var fz = Math.cos(p.heading);
    var back = CFG.cameraBack + Math.abs(p.speed) * 0.03;
    var dx = p.pos.x - fx * back;
    var dz = p.pos.z - fz * back;
    var dy = CFG.cameraUp + Math.abs(p.speed) * 0.02;
    var k = Math.min(1, dt * 5);
    camera.position.x += (dx - camera.position.x) * k;
    camera.position.y += (dy - camera.position.y) * k;
    camera.position.z += (dz - camera.position.z) * k;
    if (race.collisionCooldown > 0) {
      camera.position.x += (Math.random() - 0.5) * 0.5;
      camera.position.y += (Math.random() - 0.5) * 0.3;
    }
    camera.lookAt(p.pos.x + fx * CFG.cameraLookAhead, 1.6, p.pos.z + fz * CFG.cameraLookAhead);
  }

  function drawMinimap(track, race) {
    var canvas = document.getElementById('minimap');
    if (!canvas) return;
    var ctx = canvas.getContext('2d');
    var W = canvas.width; var H = canvas.height;
    ctx.clearRect(0, 0, W, H);
    ctx.fillStyle = 'rgba(8, 20, 12, 0.72)';
    ctx.fillRect(0, 0, W, H);
    // Fit the whole loop into the canvas.
    var minX = Infinity, maxX = -Infinity, minZ = Infinity, maxZ = -Infinity;
    track.samples.forEach(function (s) {
      if (s.x < minX) minX = s.x;
      if (s.x > maxX) maxX = s.x;
      if (s.z < minZ) minZ = s.z;
      if (s.z > maxZ) maxZ = s.z;
    });
    var scale = Math.min((W - 24) / (maxX - minX), (H - 24) / (maxZ - minZ));
    function map(x, z) {
      return [
        12 + (x - minX) * scale + ((W - 24) - (maxX - minX) * scale) / 2,
        12 + (z - minZ) * scale + ((H - 24) - (maxZ - minZ) * scale) / 2,
      ];
    }
    ctx.beginPath();
    track.samples.forEach(function (s, i) {
      var m = map(s.x, s.z);
      if (i === 0) ctx.moveTo(m[0], m[1]);
      else ctx.lineTo(m[0], m[1]);
    });
    ctx.closePath();
    ctx.strokeStyle = '#e8e8e8';
    ctx.lineWidth = 5;
    ctx.stroke();
    ctx.strokeStyle = '#2b2e36';
    ctx.lineWidth = 3;
    ctx.stroke();
    // Finish line tick at sample 0.
    var f = map(track.samples[0].x, track.samples[0].z);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(f[0] - 4, f[1] - 4, 8, 8);
    ctx.strokeStyle = '#111111';
    ctx.lineWidth = 1;
    ctx.strokeRect(f[0] - 4, f[1] - 4, 8, 8);
    // Cars: rivals grey, player big orange.
    race.rivals.forEach(function (r) {
      var m = map(r.pos.x, r.pos.z);
      ctx.fillStyle = '#bbbbbb';
      ctx.beginPath(); ctx.arc(m[0], m[1], 3, 0, 6.29); ctx.fill();
    });
    var pm = map(race.player.pos.x, race.player.pos.z);
    ctx.fillStyle = '#ff5a00';
    ctx.beginPath(); ctx.arc(pm[0], pm[1], 5, 0, 6.29); ctx.fill();
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 1.5;
    ctx.stroke();
  }

  function el(id) { return document.getElementById(id); }

  function updateHUD(race) {
    var p = race.player;
    var lapEl = el('hud-lap');
    if (lapEl) lapEl.textContent = 'LAP ' + race.currentLap + '/' + CFG.laps;
    var posEl = el('hud-pos');
    if (posEl) {
      var rank = race.rankOf(p);
      posEl.textContent = window.SGP_ordinal(rank);
      var sub = el('hud-pos-sub');
      if (sub) sub.textContent = 'OF 9  •  ' + CFG.trackName.toUpperCase();
    }
    var speedEl = el('hud-speed');
    if (speedEl) speedEl.textContent = Math.round(Math.abs(p.speed) * 3.6);
    var nitroEl = el('hud-nitro-fill');
    if (nitroEl) {
      nitroEl.style.width = Math.round(p.nitro) + '%';
      nitroEl.className = 'nitro-fill' + (p.nitro < 25 ? ' low' : '');
    }
    var timeEl = el('hud-time');
    if (timeEl) timeEl.textContent = formatTime(race.raceTime);
    var bestEl = el('hud-best');
    if (bestEl) bestEl.textContent = 'BEST ' + formatTime(race.bestLap);
    var countEl = el('hud-countdown');
    if (countEl) {
      if (race.state === 'countdown') {
        countEl.textContent = String(Math.ceil(race.countdown));
        countEl.style.display = 'block';
      } else if (race.state === 'racing' && race.raceTime < 0.8) {
        countEl.textContent = 'GO!';
        countEl.style.display = 'block';
      } else {
        countEl.style.display = 'none';
      }
    }
    // Centre status line: one message at a time, highest priority first.
    var msg = el('hud-msg');
    if (msg) {
      var text = '';
      var cls = '';
      if (race.state === 'racing') {
        if (p.wrongWay) { text = '⚠ WRONG WAY — TURN AROUND'; cls = 'warn'; }
        else if (p.offTrack) { text = 'OFF TRACK — SLOW'; cls = 'warn'; }
        else if (p.slipstreaming) { text = '» SLIPSTREAM! +SPEED +NITRO «'; cls = 'good'; }
        else if (p.drifting) { text = 'DRIFT!'; cls = 'good'; }
      }
      msg.textContent = text;
      msg.className = 'hud-msg ' + cls;
    }
    drawMinimap(race.track, race);
  }

  function showMenu(show) {
    var menu = el('menu');
    if (menu) menu.style.display = show ? 'flex' : 'none';
    var hud = el('hud');
    if (hud) hud.style.display = show ? 'none' : 'block';
  }

  function showResults(race, show) {
    var res = el('results');
    if (!res) return;
    res.style.display = show ? 'flex' : 'none';
    if (show && race.finishResults) {
      var r = race.finishResults;
      var set = function (id, text) { var e = el(id); if (e) e.textContent = text; };
      set('res-pos', r.positionText);
      set('res-time', formatTime(r.totalTime));
      set('res-best', formatTime(r.bestLap));
      set('res-overtakes', String(r.overtakes));
      var title = el('res-title');
      if (title) title.textContent = r.position === 1 ? '🏆 YOU WIN!' : '🏁 RACE FINISHED';
    }
  }

  window.SGP_createRenderer = createRenderer;
  window.SGP_updateCamera = updateCamera;
  window.SGP_updateHUD = updateHUD;
  window.SGP_showMenu = showMenu;
  window.SGP_showResults = showResults;
  window.SGP_formatTime = formatTime;
})();
