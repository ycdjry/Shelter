// Every word on the screens, in each language, side by side. A new string is written in all of them, or it is not added.
// Every word speaks to the player: no file names, no bar numbers, no notes to yourself.
import { load, save } from './store.js';
import { LEVEL } from '../level/level.js';

const L = ['zh', 'en'];
const W = {
  title:   [LEVEL.title.zh, LEVEL.title.en],
  sub:     [LEVEL.sub.zh, LEVEL.sub.en],
  loading: ['戴上耳机，效果更好', 'Best with headphones'],
  touch:   ['点击屏幕开始', 'Tap to begin'],
  key:     ['按空格或 F 开始', 'Press Space or F to begin'],
  song:    ['选择歌曲文件', 'Choose the song'], songOn: ['歌曲已就位', 'The song is in place'], songNo: ['这个文件对不上，换一个版本试试', 'This one does not fit. Try another version'], songRead: ['正在读这首歌', 'Reading the song'],
  songNote: ['歌要你自己放进来，只留在这台设备上。没有也能玩，会用一段简单的旋律代替。', 'Bring your own copy of the song; it stays on this device. Without it a simple tune plays instead.'],
  best:    ['最远到过 {p}%', 'Best run {p}%'],
  paused:  ['暂停', 'Paused'], pause: ['暂停', 'Pause'], resume: ['继续', 'Resume'], again: ['从头再来', 'From the start'], home: ['回到标题', 'Title'],
  revive:  ['从这里继续', 'Go on from here'], retry: ['再来一次', 'Try again'],
  done:    ['走完了', 'You made it'], perfect: ['一次走完，什么都没落下', 'In one go, nothing missed'],
  nearly:  ['走完了，中途复活过，不算完美', 'You made it. Coming back on the way keeps it from being perfect'],
  settings: ['设置', 'Settings'], back: ['返回', 'Back'], lang: ['语言', 'Language'],
  volume:  ['音量', 'Volume'], delay: ['声音延迟', 'Sound delay'],
  delayNote: ['用蓝牙耳机，或者总觉得点了却算晚，就往右调。', 'With wireless headphones, or if your taps keep counting as late, move it right.'],
  measure: ['跟着点 8 下，自动测', 'Tap along 8 times to measure it'], measuring: ['听到“嘀”就点这里', 'Tap here on every beep'], few: ['没测准，再来一次', 'Not steady enough, try again'], measured: ['测好了：{v} 毫秒', 'Measured: {v} ms'],
  quality: ['画质', 'Picture'], auto: ['自动', 'Auto'], high: ['高', 'High'], low: ['低', 'Low'],
  guide:   ['引导线', 'Guide line'], calm: ['减少闪光', 'Fewer flashes'],
};
export let LANG = load('lang', null) || ((navigator.language || 'en').toLowerCase().startsWith('zh') ? 'zh' : 'en');
export const t = (k, a = {}) => { let s = W[k][L.indexOf(LANG)]; for (const q in a) s = s.replace('{' + q + '}', a[q]); return s; };
export function apply() {
  document.documentElement.lang = LANG === 'zh' ? 'zh-CN' : 'en'; document.title = t('title');
  for (const e of document.querySelectorAll('[data-t]')) e.textContent = t(e.dataset.t); for (const e of document.querySelectorAll('[data-label]')) { e.title = t(e.dataset.label); e.setAttribute('aria-label', e.title); }
}
export function setLang(l) { LANG = l; save('lang', l); apply(); }
