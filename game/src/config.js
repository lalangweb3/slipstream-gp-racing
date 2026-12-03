// SLIPSTREAM GP — config.js
// One job: every tunable number for the race (track, cars, physics, HUD).
// Nothing here touches the DOM or Three.js; other files read SGP_CONFIG.

window.SGP_CONFIG = {
  gameTitle: 'SLIPSTREAM GP',
  trackName: 'Ember Ridge Circuit',
  laps: 3,
  rivalCount: 8,
  roadHalfWidth: 8,
  // Closed-loop centreline control points (x, z). Twelve corners by design:
  // hairpin, S-curves, a long sweeper and a fast final bend onto the straight.
  trackPoints: [
    [0, -170], [95, -162], [155, -118], [168, -42], [132, 8], [152, 72],
    [112, 132], [42, 152], [-32, 132], [-92, 152], [-152, 112],
    [-172, 42], [-142, -32], [-162, -102], [-92, -142], [-32, -172],
  ],
  // Player physics (arcade, metres / seconds).
  player: {
    accel: 24, brake: 42, reverseMax: 12, drag: 0.35, offTrackDrag: 2.2,
    maxSpeed: 54, nitroMaxSpeed: 70, nitroDrain: 34, nitroRefill: 5,
    steerRate: 1.9, driftSteerBoost: 1.55, driftSpeedBleed: 6,
  },
  // Rival drivers: name, colour, skill (target-speed multiplier), lane style.
  rivals: [
    { name: 'VEX',    color: 0xe63329, skill: 1.00, lane: 0.55 },
    { name: 'NOVA',   color: 0x2563eb, skill: 0.99, lane: -0.6 },
    { name: 'JOLT',   color: 0xfacc15, skill: 0.98, lane: 0.35 },
    { name: 'MIRA',   color: 0x16a34a, skill: 0.97, lane: -0.35 },
    { name: 'ORBIT',  color: 0x9333ea, skill: 0.96, lane: 0.7 },
    { name: 'PIXL',   color: 0xec4899, skill: 0.95, lane: -0.7 },
    { name: 'GHOST',  color: 0xe5e7eb, skill: 0.94, lane: 0.2 },
    { name: 'DUSK',   color: 0x0ea5a5, skill: 0.93, lane: -0.2 },
  ],
  playerColor: 0xff5a00,
  playerName: 'YOU',
  // Slipstream: tuck in behind a rival to go faster and refill nitro.
  slipstreamRange: 20, slipstreamLateral: 3.2, slipstreamBoost: 1.14,
  // Countdown / timing.
  countdownSeconds: 3,
  // Camera chase offsets.
  cameraBack: 11.5, cameraUp: 5.4, cameraLookAhead: 9,
};
