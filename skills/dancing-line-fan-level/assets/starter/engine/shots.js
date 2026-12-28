// The shots: how a place is looked at. One place, one shot, never the same one twice running: a level that is always seen from
// behind the line at one height looks like one place, whatever is built in it. (level/level.js uses them; data only)
//   VIEWS = [{ b: 0, ...shot('wide') }, { b: 32, ease: 6, ...shot('tele', { turn: -8 }) }, ...]
// Say first how much of the picture is sky, the rest follows (camera.js). The second argument changes what a place needs changed.
const SHOTS = {
  follow: { sky: 0.33, turn: 8, far: 1.1, fov: 8 },                                                         // behind the line, the everyday one: at most a third of a level
  wide:   { sky: 0.42, turn: 14, far: 2.2, fov: 2, line: 0.72, tallFar: 1.5 },                              // the line small in a big country: arriving, being alone
  tele:   { sky: 0.4, turn: -6, far: 2.4, fov: -20, line: 0.74, tall: -4, tallFar: 1.5 },                   // a long lens: what stands far off comes near and big. A gate, a tower, a moon
  side:   { sky: 0.42, turn: 50, far: 1.25, fov: 2, line: 0.7, tall: 24, tallFar: 1.15 },                   // the place passes by like a frieze: a long wall, a train, two walking face to face
  above:  { tilt: 30, turn: -20, far: 1.7, tall: -10, tallTilt: 20, tallFar: 1.25 },                        // looking down: roofs, a crossing, a crowd. 8 to 16 beats at a time, for a floor or a pattern worth it
  low:    { sky: 0.5, turn: -24, far: 0.75, fov: 12, line: 0.78, tall: -12, tallSky: 0.45, tallFar: 0.8 },  // near the ground, flowers in front of the lens, much sky: close to somebody, a fall, wonder
};
export const shot = (name, own) => { if (!SHOTS[name]) throw new Error(`no shot called ${name}`); return { ...SHOTS[name], ...own }; };
