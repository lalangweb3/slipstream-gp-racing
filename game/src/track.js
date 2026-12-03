// SLIPSTREAM GP — track.js
// One job: the Ember Ridge Circuit — closed-loop spline, road ribbon, kerbs,
// start/finish gantry, grass, trees, stands and lights — plus the helpers the
// race logic uses to measure progress along the loop.

(function () {
  var CFG = window.SGP_CONFIG;
  var SAMPLES = 480; // centreline samples around the loop

  // Deterministic pseudo-random, so the scenery is identical every load.
  function mulberry32(seed) {
    return function () {
      seed |= 0; seed = (seed + 0x6d2b79f5) | 0;
      var t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function buildTrack(scene) {
    var pts = CFG.trackPoints.map(function (p) {
      return new THREE.Vector3(p[0], 0, p[1]);
    });
    var curve = new THREE.CatmullRomCurve3(pts, true, 'centripetal', 0.5);
    var samples = curve.getSpacedPoints(SAMPLES);
    samples.pop(); // getSpacedPoints repeats the first point for a closed loop
    var length = curve.getLength();
    var tangents = [];
    for (var i = 0; i < SAMPLES; i++) {
      tangents.push(curve.getTangentAt(i / SAMPLES));
    }
    // Corner sharpness per sample: angle between tangents a few samples apart.
    var curvature = [];
    for (var j = 0; j < SAMPLES; j++) {
      var a = tangents[(j + 4) % SAMPLES];
      var b = tangents[(j - 4 + SAMPLES) % SAMPLES];
      curvature.push(Math.acos(Math.max(-1, Math.min(1, a.dot(b)))));
    }

    var track = {
      curve: curve, samples: samples, tangents: tangents,
      curvature: curvature, length: length, sampleCount: SAMPLES,
    };
    track.pointAt = function (dist) {
      var u = ((dist % length) + length) % length;
      return curve.getPointAt(u / length);
    };
    track.tangentAt = function (dist) {
      var u = ((dist % length) + length) % length;
      return curve.getTangentAt(u / length);
    };
    track.normalAt = function (dist) {
      var t = track.tangentAt(dist);
      return new THREE.Vector3(-t.z, 0, t.x).normalize();
    };
    // Nearest centreline sample to (x, z); returns { index, dist, lateral }.
    track.nearest = function (x, z) {
      var best = -1; var bestD = Infinity;
      for (var i = 0; i < SAMPLES; i++) {
        var dx = samples[i].x - x; var dz = samples[i].z - z;
        var d = dx * dx + dz * dz;
        if (d < bestD) { bestD = d; best = i; }
      }
      var p = samples[best];
      var t = tangents[best];
      var lateral = (x - p.x) * -t.z + (z - p.z) * t.x;
      return { index: best, dist: best * (length / SAMPLES), lateral: lateral };
    };
    track.curvatureAt = function (dist) {
      var idx = Math.floor((((dist % length) + length) % length) / length * SAMPLES) % SAMPLES;
      var ahead = 0;
      for (var k = 0; k < 10; k++) ahead = Math.max(ahead, curvature[(idx + k) % SAMPLES]);
      return ahead;
    };

    buildGround(scene);
    buildRoad(scene, track);
    buildKerbs(scene, track);
    buildCentreDashes(scene, track);
    buildStartLine(scene, track);
    buildScenery(scene, track);
    return track;
  }

  function ribbonGeometry(track, lateralInner, lateralOuter, y) {
    var pos = []; var idx = [];
    for (var i = 0; i <= SAMPLES; i++) {
      var s = track.samples[i % SAMPLES];
      var t = track.tangents[i % SAMPLES];
      var nx = -t.z; var nz = t.x;
      pos.push(s.x + nx * lateralInner, y, s.z + nz * lateralInner);
      pos.push(s.x + nx * lateralOuter, y, s.z + nz * lateralOuter);
    }
    for (var j = 0; j < SAMPLES; j++) {
      var a = j * 2;
      idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
    }
    var g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setIndex(idx);
    g.computeVertexNormals();
    return g;
  }

  function buildGround(scene) {
    var ground = new THREE.Mesh(
      new THREE.PlaneGeometry(760, 760),
      new THREE.MeshLambertMaterial({ color: 0x2e7d32 })
    );
    ground.rotation.x = -Math.PI / 2;
    ground.position.y = -0.15;
    ground.receiveShadow = true;
    scene.add(ground);
    // Mown infield patch, a shade darker, so the loop reads from above.
    var infield = new THREE.Mesh(
      new THREE.CircleGeometry(120, 40),
      new THREE.MeshLambertMaterial({ color: 0x2a6e2e })
    );
    infield.rotation.x = -Math.PI / 2;
    infield.position.set(-10, -0.1, 0);
    scene.add(infield);
  }

  function buildRoad(scene, track) {
    var road = new THREE.Mesh(
      ribbonGeometry(track, -CFG.roadHalfWidth, CFG.roadHalfWidth, 0.02),
      new THREE.MeshLambertMaterial({ color: 0x2b2e36 })
    );
    road.receiveShadow = true;
    scene.add(road);
  }

  function buildKerbs(scene, track) {
    // Red/white edge strips, alternating per segment via vertex colours.
    [-1, 1].forEach(function (side) {
      var inner = side * CFG.roadHalfWidth;
      var outer = side * (CFG.roadHalfWidth + 1.4);
      var geo = ribbonGeometry(track, inner, outer, 0.04);
      var colors = [];
      var count = geo.attributes.position.count;
      for (var i = 0; i < count; i++) {
        var seg = Math.floor((i / 2) / 6) % 2; // alternate every 6 samples
        if (seg === 0) colors.push(0.85, 0.08, 0.08);
        else colors.push(0.95, 0.95, 0.95);
      }
      geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
      var kerb = new THREE.Mesh(geo, new THREE.MeshLambertMaterial({ vertexColors: true }));
      scene.add(kerb);
    });
  }

  function buildCentreDashes(scene, track) {
    var pos = []; var idx = []; var v = 0;
    for (var i = 0; i < SAMPLES; i += 12) {
      var s = track.samples[i]; var t = track.tangents[i];
      var nx = -t.z; var nz = t.x;
      var f = 2.2; // half dash length along the tangent
      pos.push(
        s.x - t.x * f - nx * 0.25, 0.05, s.z - t.z * f - nz * 0.25,
        s.x - t.x * f + nx * 0.25, 0.05, s.z - t.z * f + nz * 0.25,
        s.x + t.x * f - nx * 0.25, 0.05, s.z + t.z * f - nz * 0.25,
        s.x + t.x * f + nx * 0.25, 0.05, s.z + t.z * f + nz * 0.25
      );
      idx.push(v, v + 1, v + 2, v + 1, v + 3, v + 2);
      v += 4;
    }
    var g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setIndex(idx);
    g.computeVertexNormals();
    scene.add(new THREE.Mesh(g, new THREE.MeshLambertMaterial({ color: 0xf5f5f0 })));
  }

  function checkerTexture() {
    var c = document.createElement('canvas');
    c.width = 128; c.height = 32;
    var ctx = c.getContext('2d');
    for (var x = 0; x < 8; x++) {
      for (var y = 0; y < 2; y++) {
        ctx.fillStyle = (x + y) % 2 === 0 ? '#111111' : '#ffffff';
        ctx.fillRect(x * 16, y * 16, 16, 16);
      }
    }
    var tex = new THREE.CanvasTexture(c);
    return tex;
  }

  function bannerTexture(text) {
    var c = document.createElement('canvas');
    c.width = 512; c.height = 64;
    var ctx = c.getContext('2d');
    ctx.fillStyle = '#ff5a00';
    ctx.fillRect(0, 0, 512, 64);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 40px Arial, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(text, 256, 34);
    return new THREE.CanvasTexture(c);
  }

  function buildStartLine(scene, track) {
    var p0 = track.samples[0];
    var t0 = track.tangents[0];
    var nx = -t0.z; var nz = t0.x;
    // Checkered strip across the road at the start line.
    var strip = new THREE.Mesh(
      new THREE.PlaneGeometry(CFG.roadHalfWidth * 2, 4),
      new THREE.MeshLambertMaterial({ map: checkerTexture() })
    );
    strip.rotation.x = -Math.PI / 2;
    strip.rotation.z = Math.atan2(t0.x, t0.z);
    strip.position.set(p0.x, 0.06, p0.z);
    scene.add(strip);
    // Gantry: two poles + banner so the finish reads from far away.
    var poleMat = new THREE.MeshLambertMaterial({ color: 0x222222 });
    [-1, 1].forEach(function (side) {
      var pole = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.35, 7, 8), poleMat);
      pole.position.set(p0.x + nx * side * (CFG.roadHalfWidth + 1.5), 3.5, p0.z + nz * side * (CFG.roadHalfWidth + 1.5));
      pole.castShadow = true;
      scene.add(pole);
    });
    var banner = new THREE.Mesh(
      new THREE.BoxGeometry(CFG.roadHalfWidth * 2 + 3, 1.4, 0.3),
      new THREE.MeshLambertMaterial({ map: bannerTexture('SLIPSTREAM GP  •  FINISH') })
    );
    banner.position.set(p0.x, 6.6, p0.z);
    banner.rotation.y = Math.atan2(t0.x, t0.z);
    scene.add(banner);
  }

  function buildScenery(scene, track) {
    var rand = mulberry32(20261202);
    // Trees: dark trunks + green cones, kept clear of the road.
    var trunkMat = new THREE.MeshLambertMaterial({ color: 0x5d4037 });
    var leafMat = new THREE.MeshLambertMaterial({ color: 0x1e6b2a });
    var leafMat2 = new THREE.MeshLambertMaterial({ color: 0x2e8b3a });
    for (var i = 0; i < 90; i++) {
      var x = (rand() - 0.5) * 560;
      var z = (rand() - 0.5) * 560;
      if (Math.abs(x) < 200 && Math.abs(z) < 200) {
        var near = track.nearest(x, z);
        if (Math.abs(near.lateral) < 26) continue;
      }
      var h = 4 + rand() * 4;
      var trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.45, 2, 6), trunkMat);
      trunk.position.set(x, 1, z);
      scene.add(trunk);
      var cone = new THREE.Mesh(
        new THREE.ConeGeometry(2 + rand() * 1.4, h, 7),
        rand() > 0.5 ? leafMat : leafMat2
      );
      cone.position.set(x, 2 + h / 2, z);
      cone.castShadow = true;
      scene.add(cone);
    }
    // Grandstand beside the start straight.
    var standMat = new THREE.MeshLambertMaterial({ color: 0x37474f });
    var seatMat = new THREE.MeshLambertMaterial({ color: 0xff8f00 });
    for (var s = 0; s < 3; s++) {
      var step = new THREE.Mesh(new THREE.BoxGeometry(46, 2.2, 3), s === 0 ? standMat : seatMat);
      step.position.set(26 + s * 3.2, 1.1 + s * 2.2, -196 - s * 0);
      step.rotation.y = 0.05;
      step.castShadow = true;
      scene.add(step);
    }
    var roof = new THREE.Mesh(
      new THREE.BoxGeometry(48, 0.5, 12),
      new THREE.MeshLambertMaterial({ color: 0xff5a00 })
    );
    roof.position.set(30, 9.5, -196);
    roof.rotation.y = 0.05;
    scene.add(roof);
    // Floodlight poles around the loop.
    var poleMat = new THREE.MeshLambertMaterial({ color: 0x455a64 });
    var lampMat = new THREE.MeshBasicMaterial({ color: 0xfff9c4 });
    for (var k = 0; k < 10; k++) {
      var d = (k / 10) * track.length;
      var n = track.normalAt(d);
      var base = track.pointAt(d);
      var px = base.x + n.x * (CFG.roadHalfWidth + 14);
      var pz = base.z + n.z * (CFG.roadHalfWidth + 14);
      var pole = new THREE.Mesh(new THREE.CylinderGeometry(0.25, 0.3, 12, 6), poleMat);
      pole.position.set(px, 6, pz);
      scene.add(pole);
      var lamp = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.8, 0.8), lampMat);
      lamp.position.set(px, 12.2, pz);
      scene.add(lamp);
    }
  }

  window.SGP_buildTrack = buildTrack;
})();
