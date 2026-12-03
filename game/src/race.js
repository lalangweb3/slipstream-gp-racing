// SLIPSTREAM GP — race.js
// One job: the race itself — state machine (menu / countdown / racing /
// finished), player arcade physics, rival AI, laps, positions, collisions,
// nitro, drift and the slipstream that gives the game its name.

(function () {
  var CFG = window.SGP_CONFIG;

  function ordinal(n) {
    if (n === 1) return '1st';
    if (n === 2) return '2nd';
    if (n === 3) return '3rd';
    return n + 'th';
  }

  function Race(track, scene, audio) {
    this.track = track;
    this.scene = scene;
    this.audio = audio;
    this.state = 'menu';
    this.raceTime = 0;
    this.countdown = 0;
    this.lastCount = -1;
    this.autodrive = false;
    this.time = 0;
    this.overtakes = 0;
    this.wrongWayTimer = 0;
    this.collisionCooldown = 0;
    this.player = null;
    this.rivals = [];
    this.cars = [];
    this.bestLap = null;
    this.lapStartTime = 0;
    this.currentLap = 1;
    this.finishResults = null;
    this.buildCars();
    this.resetToGrid();
  }

  Race.prototype.buildCars = function () {
    var self = this;
    var playerMesh = window.SGP_makeCar(CFG.playerColor, { stripe: 0x00e5ff });
    this.scene.add(playerMesh);
    this.player = {
      mesh: playerMesh, name: CFG.playerName, isPlayer: true,
      pos: new THREE.Vector3(), heading: 0, speed: 0, dist: 0,
      startOffset: 0, progress: 0, lap: 1, nitro: 100, drifting: false,
      offTrack: false, slipstreaming: false, finished: false,
      finishTime: null, prevSampleDist: 0, prevRank: 9, wrongWay: false,
    };
    CFG.rivals.forEach(function (def) {
      var mesh = window.SGP_makeCar(def.color, { stripe: 0xffffff });
      self.scene.add(mesh);
      self.rivals.push({
        mesh: mesh, name: def.name, isPlayer: false,
        pos: new THREE.Vector3(), heading: 0, speed: 0, dist: 0,
        startOffset: 0, progress: 0, lap: 1, lateral: 0,
        skill: def.skill, lane: def.lane, phase: Math.random() * 6.28,
        finished: false, finishTime: null,
      });
    });
    this.cars = [this.player].concat(this.rivals);
  };

  // Grid slots behind the start line, staggered two abreast; the player
  // starts last (P9) so the race is about fighting through the field.
  Race.prototype.gridSlot = function (index) {
    var row = Math.floor(index / 2);
    var side = index % 2 === 0 ? -3.4 : 3.4;
    return { s: this.track.length - 6 - row * 9, lateral: side };
  };

  Race.prototype.placeCarOnGrid = function (car, index) {
    var slot = this.gridSlot(index);
    car.startOffset = this.track.length - slot.s;
    car.dist = 0;
    car.progress = -car.startOffset; // metres past the start line: negative on the grid
    car.lap = 1;
    car.speed = 0;
    car.finished = false;
    car.finishTime = null;
    var p = this.track.pointAt(slot.s);
    var n = this.track.normalAt(slot.s);
    var t = this.track.tangentAt(slot.s);
    car.pos.set(p.x + n.x * slot.lateral, 0, p.z + n.z * slot.lateral);
    car.heading = Math.atan2(t.x, t.z);
    car.mesh.position.copy(car.pos);
    car.mesh.position.y = 0;
    car.mesh.rotation.set(0, car.heading, 0);
    if (car.isPlayer) {
      car.nitro = 100;
      car.prevSampleDist = slot.s;
      car.prevRank = 9;
    } else {
      car.lateral = slot.lateral;
    }
  };

  Race.prototype.resetToGrid = function () {
    var self = this;
    // Rivals take slots 0-7, the player starts last (slot 8, P9) so the
    // race is about fighting through the field.
    this.placeCarOnGrid(this.player, 8);
    this.rivals.forEach(function (r, i) { self.placeCarOnGrid(r, i); });
    this.raceTime = 0;
    this.countdown = CFG.countdownSeconds;
    this.lastCount = -1;
    this.currentLap = 1;
    this.lapStartTime = 0;
    this.bestLap = null;
    this.overtakes = 0;
    this.finishResults = null;
    this.player.wrongWay = false;
  };

  Race.prototype.toMenu = function () {
    this.resetToGrid();
    this.state = 'menu';
  };

  Race.prototype.startRace = function () {
    this.resetToGrid();
    this.state = 'countdown';
    this.audio.ensure();
  };

  Race.prototype.startInstant = function () {
    // Skip the countdown (used for the mid-race screenshot + playtests).
    this.resetToGrid();
    this.state = 'racing';
    this.raceTime = 0;
    this.audio.ensure();
  };

  // Teleport the field to a believable mid-race moment: lap 2, the player
  // closing on the finish straight with rivals in view. Real race state,
  // not a mockup — the same physics keeps running from here.
  Race.prototype.placeMidRace = function () {
    var L = this.track.length;
    this.startInstant();
    var self = this;
    // Fixed spread, so the shot is deterministic: three rivals ahead of the
    // player (P4), the rest behind — the field reads as a race, not a parade.
    var spread = [1.78, 1.84, 1.88, 1.90, 1.94, 1.97, 2.02, 1.70];
    this.cars.forEach(function (car, i) {
      var ahead = car.isPlayer ? 1.92 * L : spread[i % spread.length] * L;
      car.dist = ahead + car.startOffset;
      car.progress = ahead;
      car.lap = 2;
    });
    this.currentLap = 2;
    this.lapStartTime = 62;
    this.raceTime = 128;
    this.player.speed = 38;
    this.player.nitro = 65;
    this.rivals.forEach(function (r) { r.speed = 34 + Math.random() * 6; });
    this.syncCarMeshes();
  };

  // Teleport to a finished race and show the results screen.
  Race.prototype.placeFinished = function (position) {
    var L = this.track.length;
    this.startInstant();
    var self = this;
    this.cars.forEach(function (car, i) {
      var ahead = car.isPlayer ? 3 * L + 12 : (2.86 + i * 0.015) * L;
      car.dist = ahead + car.startOffset;
      car.progress = ahead;
      car.lap = 3;
      car.finished = car.progress >= 3 * L;
    });
    this.player.speed = 24;
    this.raceTime = 204.5;
    this.bestLap = 62.4;
    this.overtakes = 8; // fought from P9 on the grid to the win
    this.finishRace();
    this.syncCarMeshes();
  };

  Race.prototype.syncCarMeshes = function () {
    var self = this;
    this.cars.forEach(function (car) {
      // Teleport from travelled distance, not from the old mesh position:
      // the nearest-sample lookup would still point at the pre-teleport spot.
      var s = self.rivalAbsoluteS(car);
      var p = self.track.pointAt(s);
      var n = self.track.normalAt(s);
      var lat = car.isPlayer ? 0 : car.lateral;
      car.pos.set(p.x + n.x * lat, 0, p.z + n.z * lat);
      var t = self.track.tangentAt(s);
      car.heading = Math.atan2(t.x, t.z);
      car.mesh.position.set(car.pos.x, 0, car.pos.z);
      car.mesh.rotation.set(0, car.heading, 0);
      if (car.isPlayer) car.prevSampleDist = s;
    });
  };

  Race.prototype.playerAbsoluteS = function () {
    return this.track.nearest(this.player.pos.x, this.player.pos.z).dist;
  };
  Race.prototype.rivalAbsoluteS = function (car) {
    var L = this.track.length;
    var gridS = L - car.startOffset;
    return ((gridS + car.dist) % L + L) % L;
  };

  Race.prototype.rankOf = function (car) {
    var rank = 1;
    this.cars.forEach(function (other) {
      if (other !== car && other.progress > car.progress) rank++;
    });
    return rank;
  };

  Race.prototype.update = function (dt, input) {
    this.time += dt;
    if (this.collisionCooldown > 0) this.collisionCooldown -= dt;
    if (this.state === 'menu') {
      this.updateMenuCameraDrift(dt);
      return;
    }
    if (this.state === 'countdown') {
      this.countdown -= dt;
      var whole = Math.ceil(this.countdown);
      if (whole !== this.lastCount && whole > 0) {
        this.lastCount = whole;
        this.audio.countdownBeep(false);
      }
      if (this.countdown <= 0) {
        this.state = 'racing';
        this.audio.countdownBeep(true);
      }
      return;
    }
    if (this.state === 'racing' || this.state === 'finished') {
      if (this.state === 'racing') {
        this.raceTime += dt;
        this.updatePlayer(dt, input);
        this.updateLap();
      }
      this.updateRivals(dt);
      this.updatePositions();
      this.audio.setEngine(Math.min(1, Math.abs(this.player.speed) / 60),
        this.state === 'racing');
      if (this.state === 'racing' && this.player.progress >= 3 * this.track.length) {
        this.finishRace();
      }
    }
  };

  Race.prototype.updateMenuCameraDrift = function (dt) {
    // Rivals idle on the grid; the menu camera orbits them (see render.js).
    var self = this;
    this.rivals.forEach(function (r, i) {
      r.mesh.rotation.y = r.heading + Math.sin(self.time * 0.5 + i) * 0.02;
    });
  };

  Race.prototype.updatePlayer = function (dt, input) {
    var p = this.player;
    var cfg = CFG.player;
    var auto = this.autodrive;
    var up = auto ? true : input.isDown('up');
    var down = auto ? false : input.isDown('down');
    var left = input.isDown('left');
    var right = input.isDown('right');
    if (auto) {
      var look = this.track.pointAt(this.playerAbsoluteS() + 28);
      var dx = look.x - p.pos.x; var dz = look.z - p.pos.z;
      var want = Math.atan2(dx, dz);
      var diff = want - p.heading;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      left = diff < -0.06;
      right = diff > 0.06;
      var curve = this.track.curvatureAt(this.playerAbsoluteS() + 30);
      if (curve > 0.35 && Math.abs(p.speed) > 30) up = false;
    }
    var steer = (left ? -1 : 0) + (right ? 1 : 0);
    var drifting = input.isDown('drift') && Math.abs(p.speed) > 10;
    var nitroOn = input.isDown('nitro') && p.nitro > 0 && p.speed > 5;

    // Longitudinal.
    if (up) p.speed += cfg.accel * (nitroOn ? 1.5 : 1) * dt;
    if (down) {
      if (p.speed > 1) p.speed -= cfg.brake * dt;
      else p.speed -= cfg.accel * 0.5 * dt;
    }
    if (!up && !down) p.speed -= p.speed * 0.25 * dt;
    // Slipstream: tucked behind a rival, the car pulls faster.
    p.slipstreaming = false;
    var self = this;
    this.rivals.forEach(function (r) {
      var gap = r.progress - p.progress;
      var latGap = Math.abs(r.lateral - self.track.nearest(p.pos.x, p.pos.z).lateral);
      if (gap > 1 && gap < CFG.slipstreamRange && latGap < CFG.slipstreamLateral) {
        p.slipstreaming = true;
      }
    });
    var top = nitroOn ? cfg.nitroMaxSpeed : cfg.maxSpeed;
    if (p.slipstreaming) top *= CFG.slipstreamBoost;
    if (p.offTrack) top = Math.min(top, 24);
    if (drifting) {
      p.speed -= cfg.driftSpeedBleed * dt;
      p.nitro = Math.min(100, p.nitro + 14 * dt); // drifting earns nitro back
    }
    if (nitroOn) p.nitro = Math.max(0, p.nitro - cfg.nitroDrain * dt);
    else p.nitro = Math.min(100, p.nitro + cfg.nitroRefill * dt);
    p.speed -= p.speed * (p.offTrack ? cfg.offTrackDrag : cfg.drag) * 0.12 * dt * 10;
    p.speed = Math.max(-cfg.reverseMax, Math.min(top, p.speed));
    this.audio.setNitro(nitroOn && !this.audio.muted);

    // Steering: stronger with speed, boosted while drifting.
    var speedFactor = Math.min(1, Math.abs(p.speed) / 18);
    var steerRate = cfg.steerRate * (drifting ? cfg.driftSteerBoost : 1);
    p.heading += steer * steerRate * speedFactor * dt * (p.speed < 0 ? -1 : 1);
    p.drifting = drifting;

    // Integrate and measure progress along the centreline.
    var fx = Math.sin(p.heading); var fz = Math.cos(p.heading);
    p.pos.x += fx * p.speed * dt;
    p.pos.z += fz * p.speed * dt;
    var near = this.track.nearest(p.pos.x, p.pos.z);
    var delta = near.dist - p.prevSampleDist;
    var half = this.track.length / 2;
    while (delta > half) delta -= this.track.length;
    while (delta < -half) delta += this.track.length;
    if (Math.abs(near.lateral) < 40 && Math.abs(delta) < 6) {
      p.dist += delta;
      p.progress = p.dist - p.startOffset;
      if (p.speed > 5 && delta < -0.2) this.wrongWayTimer += dt;
      else this.wrongWayTimer = 0;
    }
    p.prevSampleDist = near.dist;
    p.offTrack = Math.abs(near.lateral) > CFG.roadHalfWidth + 0.5;
    p.wrongWay = this.wrongWayTimer > 1;
    p.mesh.position.set(p.pos.x, 0, p.pos.z);
    p.mesh.rotation.set(0, p.heading, 0);
    window.SGP_poseCar(p.mesh, p.speed, steer, drifting, dt);

    // Collisions with rivals: a shove, a speed loss and a thud.
    this.rivals.forEach(function (r) {
      var dx = p.pos.x - r.pos.x; var dz = p.pos.z - r.pos.z;
      var d2 = dx * dx + dz * dz;
      if (d2 < 3.4 * 3.4 && d2 > 0.01) {
        var d = Math.sqrt(d2);
        var push = (3.4 - d) * 0.6;
        p.pos.x += (dx / d) * push;
        p.pos.z += (dz / d) * push;
        p.speed *= 0.93;
        r.speed *= 0.98;
        if (self.collisionCooldown <= 0) {
          self.audio.thud();
          self.collisionCooldown = 0.4;
        }
      }
    });

    if (input.wasPressed('respawn')) this.respawnPlayer();
  };

  Race.prototype.respawnPlayer = function () {
    var p = this.player;
    var near = this.track.nearest(p.pos.x, p.pos.z);
    var s = near.dist;
    var point = this.track.pointAt(s);
    var t = this.track.tangentAt(s);
    p.pos.set(point.x, 0, point.z);
    p.heading = Math.atan2(t.x, t.z);
    p.speed = 0;
    p.prevSampleDist = s;
    p.mesh.position.set(p.pos.x, 0, p.pos.z);
    p.mesh.rotation.set(0, p.heading, 0);
  };

  Race.prototype.updateRivals = function (dt) {
    var self = this;
    this.rivals.forEach(function (r) {
      if (self.state === 'finished' && r.finished) return;
      var curve = self.track.curvatureAt(self.rivalAbsoluteS(r) + 26);
      var target = 40 * r.skill * (1 - Math.min(0.5, curve * 0.55));
      var gap = self.player.progress - r.progress;
      if (gap > 40) target *= 1.07; // rubber-band: the field stays close
      if (gap < -40) target *= 0.94;
      if (r.speed < target) r.speed = Math.min(target, r.speed + 14 * dt);
      else r.speed = Math.max(target, r.speed - 30 * dt);
      var wantLane = r.lane * 5 + Math.sin(self.time * 0.3 + r.phase) * 1.6;
      r.lateral += (wantLane - r.lateral) * Math.min(1, dt * 0.8);
      r.dist += r.speed * dt;
      r.progress = r.dist - r.startOffset;
      r.lap = Math.min(3, Math.floor(r.progress / self.track.length) + 1);
      if (!r.finished && r.progress >= 3 * self.track.length) {
        r.finished = true;
        r.finishTime = self.raceTime;
      }
      var s = self.rivalAbsoluteS(r);
      var point = self.track.pointAt(s);
      var n = self.track.normalAt(s);
      var t = self.track.tangentAt(s);
      r.pos.set(point.x + n.x * r.lateral, 0, point.z + n.z * r.lateral);
      r.heading = Math.atan2(t.x, t.z);
      r.mesh.position.set(r.pos.x, 0, r.pos.z);
      r.mesh.rotation.set(0, r.heading, 0);
      window.SGP_poseCar(r.mesh, r.speed, 0, false, dt);
    });
  };

  Race.prototype.updateLap = function () {
    var p = this.player;
    var lap = Math.max(1, Math.min(CFG.laps, Math.floor(p.progress / this.track.length) + 1));
    if (lap > this.currentLap && p.progress > 0) {
      var lapTime = this.raceTime - this.lapStartTime;
      if (lapTime > 20 && (this.bestLap === null || lapTime < this.bestLap)) {
        this.bestLap = lapTime;
      }
      this.lapStartTime = this.raceTime;
      this.currentLap = lap;
    }
    p.lap = this.currentLap;
  };

  Race.prototype.updatePositions = function () {
    var rank = this.rankOf(this.player);
    if (rank < this.player.prevRank) this.overtakes += this.player.prevRank - rank;
    this.player.prevRank = rank;
  };

  Race.prototype.finishRace = function () {
    if (this.state === 'finished') return;
    this.state = 'finished';
    this.currentLap = CFG.laps;
    this.player.finished = true;
    this.player.finishTime = this.raceTime;
    var position = this.rankOf(this.player);
    this.finishResults = {
      position: position,
      positionText: ordinal(position),
      totalTime: this.raceTime,
      bestLap: this.bestLap,
      overtakes: this.overtakes,
    };
    this.audio.setEngine(0, false);
    this.audio.setNitro(false);
    this.audio.beep(660, 0.25);
    this.audio.beep(880, 0.4, 0.2);
  };

  Race.prototype.debugState = function () {
    return {
      state: this.state,
      lap: this.currentLap,
      position: this.rankOf(this.player),
      speedKmh: Math.round(Math.abs(this.player.speed) * 3.6),
      progress: Math.round(this.player.progress),
      nitro: Math.round(this.player.nitro),
      raceTime: Math.round(this.raceTime * 10) / 10,
      rivalsMoving: this.rivals.filter(function (r) { return r.speed > 1; }).length,
      results: this.finishResults,
    };
  };

  window.SGP_Race = Race;
  window.SGP_ordinal = ordinal;
})();
