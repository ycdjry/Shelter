// An adapter: builds window.__review for a game that doesn't have one, without changing the game.
// The review scripts load it before the page's own scripts (--adapter this-file.js); it waits until the
// game's own globals exist and then maps them. Rename the globals below to your game's.
//
// The contract (scripts/README.md):
//   THREE, scene, camera        the three.js namespace, the scene, the camera in use
//   lineWidth                   metres (the line is a lineWidth x lineWidth block)
//   bpm                         optional: lets the numbers be given in seconds too
//   beat()                      the beat the picture shows now
//   state()                     'title' | 'starting' | 'play' | 'pause' | 'fail' | 'end' ...
//   head()                      {x, y, z}: the head of the line (y: the surface it runs on)
//   pathAt(beat)                {x, y, z}: where the route is at that beat (y: the surface)
//   taps                        the beats of the corners, ascending
//   hold(beat)                  optional: move the ?at hold on (tapcheck needs it)
//   gems()                      optional: {got, total}
//   fails()                     optional: failures so far
//   fps()                       optional
//   ready()                     optional: true once a key press would start the run
//   ignore                      optional: objects the occlusion test should look through (the line, glows, sky)
//   renderer, start, end, line, crowns(), reset(beat), world     optional: some tools need them, see the README
//   camOverride(v)              optional: v = {pos:[x,y,z], look:[x,y,z], fov} to look at one thing up close; null to stop
(function wait() {
  const G = window.myGame;                       // <- your game's global (whatever it exposes)
  if (!G || !G.scene || !G.camera) return setTimeout(wait, 100);
  window.__review = {
    THREE: G.THREE,
    scene: G.scene,
    camera: G.camera,
    lineWidth: 0.8,
    bpm: 100,
    beat: () => G.beat,
    state: () => G.state,
    head: () => ({ x: G.head.x, y: G.head.y || 0, z: G.head.z }),
    pathAt: (b) => G.route.at(b),                 // must not depend on what the player did
    taps: G.chart.taps.map(t => +t.beat || +t),
    hold: (b) => { G.holdAt = b; },
    gems: () => ({ got: G.gems, total: G.gemsTotal }),
    fails: () => G.fails,
    fps: () => G.fps,
    ready: () => G.state === 'title' && G.loaded,
    ignore: [G.lineGroup, G.sky],
    camOverride: (v) => { G.camOverride = v; },
  };
})();
