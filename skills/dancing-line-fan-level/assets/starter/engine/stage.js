// The stage: everything on the page lies in it, and it is always as wide as the player wants it. A level is composed for a wide picture, so on
// a phone held upright the whole stage (picture, words, buttons) lies on its side until the phone is turned, or until the player asks
// for the upright picture in the settings. Only on touch screens: nobody turns a monitor. Nothing else asks for innerWidth.
export const stage = { w: innerWidth, h: innerHeight, turned: false };
const coarse = matchMedia('(pointer: coarse)').matches, root = document.documentElement;
export function fit(view) {
  const W = innerWidth, H = innerHeight, turned = coarse && view !== 'tall' && H > W; stage.turned = turned; stage.w = turned ? H : W; stage.h = turned ? W : H;
  document.body.classList.toggle('turned', turned); root.style.setProperty('--sw', stage.w + 'px'); root.style.setProperty('--sh', stage.h + 'px');
}
// Full screen, and on a phone the screen itself is held the way the picture wants. Where the browser has none (iPhone: put the page on the
// home screen instead) the button is not shown.
export const canFill = !!(root.requestFullscreen || root.webkitRequestFullscreen) && (document.fullscreenEnabled ?? document.webkitFullscreenEnabled) !== false;
const full = () => document.fullscreenElement || document.webkitFullscreenElement;
export async function hold(view) { if (full() && coarse) try { await screen.orientation.lock(view === 'tall' ? 'portrait' : 'landscape'); } catch (e) { /* not every phone lets a page do that: the stage lies on its side instead */ } }
export async function fill(view) {
  try { if (full()) await (document.exitFullscreen || document.webkitExitFullscreen).call(document); else { await (root.requestFullscreen || root.webkitRequestFullscreen).call(root, { navigationUI: 'hide' }); await hold(view); } } catch (e) { /* refused */ }
}
