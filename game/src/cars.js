// SLIPSTREAM GP — cars.js
// One job: build a race car mesh. Each car gets its own colour, spoiler and
// cabin so the nine cars are told apart by silhouette at a glance.

(function () {
  var WHEEL_R = 0.42;

  function makeWheel() {
    var wheel = new THREE.Mesh(
      new THREE.CylinderGeometry(WHEEL_R, WHEEL_R, 0.35, 12),
      new THREE.MeshLambertMaterial({ color: 0x111111 })
    );
    wheel.rotation.z = Math.PI / 2;
    wheel.castShadow = true;
    var hub = new THREE.Mesh(
      new THREE.CylinderGeometry(0.2, 0.2, 0.37, 8),
      new THREE.MeshLambertMaterial({ color: 0xcccccc })
    );
    hub.rotation.z = Math.PI / 2;
    wheel.add(hub);
    return wheel;
  }

  // color: body colour. opts: { spoiler: bool, longNose: bool, stripe: color }
  function makeCar(color, opts) {
    opts = opts || {};
    var car = new THREE.Group();
    var bodyMat = new THREE.MeshLambertMaterial({ color: color });
    var darkMat = new THREE.MeshLambertMaterial({ color: 0x14181f });
    var glassMat = new THREE.MeshLambertMaterial({ color: 0x0e2a3a });

    var body = new THREE.Mesh(new THREE.BoxGeometry(2.0, 0.55, 4.2), bodyMat);
    body.position.y = 0.62;
    body.castShadow = true;
    car.add(body);
    // Tapered nose so the front reads as a front, even from above.
    var nose = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.34, 1.3), bodyMat);
    nose.position.set(0, 0.52, 2.35);
    car.add(nose);
    var cabin = new THREE.Mesh(new THREE.BoxGeometry(1.35, 0.5, 1.7), glassMat);
    cabin.position.set(0, 1.1, -0.25);
    cabin.castShadow = true;
    car.add(cabin);
    // Racing stripe down the middle.
    var stripe = new THREE.Mesh(
      new THREE.BoxGeometry(0.5, 0.06, 4.25),
      new THREE.MeshLambertMaterial({ color: opts.stripe != null ? opts.stripe : 0xffffff })
    );
    stripe.position.set(0, 0.92, 0);
    car.add(stripe);
    // Rear wing: the silhouette that separates the cars at speed.
    if (opts.spoiler !== false) {
      var wing = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.09, 0.55), darkMat);
      wing.position.set(0, 1.25, -2.05);
      wing.castShadow = true;
      car.add(wing);
      [-0.7, 0.7].forEach(function (x) {
        var strut = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.5, 0.3), darkMat);
        strut.position.set(x, 0.98, -2.05);
        car.add(strut);
      });
    }
    // Headlights + tail lights, so direction reads in a still frame.
    [-0.6, 0.6].forEach(function (x) {
      var head = new THREE.Mesh(
        new THREE.BoxGeometry(0.35, 0.14, 0.08),
        new THREE.MeshBasicMaterial({ color: 0xfffde7 })
      );
      head.position.set(x, 0.6, 3.02);
      car.add(head);
      var tail = new THREE.Mesh(
        new THREE.BoxGeometry(0.4, 0.12, 0.08),
        new THREE.MeshBasicMaterial({ color: 0xff1744 })
      );
      tail.position.set(x, 0.68, -2.12);
      car.add(tail);
    });
    // Wheels.
    [[-0.95, 1.35], [0.95, 1.35], [-0.95, -1.35], [0.95, -1.35]].forEach(function (p) {
      var w = makeWheel();
      w.position.set(p[0], WHEEL_R, p[1]);
      car.add(w);
    });
    car.userData.wheels = car.children.filter(function (c) {
      return c.geometry && c.geometry.type === 'CylinderGeometry';
    });
    return car;
  }

  // Spin the wheels to match road speed; tilt the body into corners and drift.
  function poseCar(car, speed, steer, drifting, dt) {
    var spin = (speed / WHEEL_R) * dt;
    car.userData.wheels.forEach(function (w) { w.rotation.x += spin; });
    var targetRoll = -steer * 0.06 - (drifting ? steer * 0.1 : 0);
    car.rotation.z += (targetRoll - car.rotation.z) * Math.min(1, dt * 8);
    var targetPitch = drifting ? 0.02 : -Math.min(0.03, speed * 0.0004);
    car.rotation.x += (targetPitch - car.rotation.x) * Math.min(1, dt * 6);
  }

  window.SGP_makeCar = makeCar;
  window.SGP_poseCar = poseCar;
})();
