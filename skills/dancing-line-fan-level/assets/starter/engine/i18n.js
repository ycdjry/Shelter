// Every word on the screens, in each language, side by side. A new string is written in all of them, or it is not added.
// Every word speaks to the player: no file names, no bar numbers, no notes to yourself.
import { load, save } from './store.js';
import { LEVEL } from '../level/level.js';

const L = ['zh', 'en', 'ja'];
const W = {
  title:   L.map(l => LEVEL.title[l]),
  sub:     L.map(l => LEVEL.sub[l]),
  touch:   ['点击屏幕开始', 'Tap to begin', 'タップしてスタート'],
  key:     ['按空格或 F 开始', 'Press Space or F to begin', 'スペースか F でスタート'],
  song:    ['选择歌曲文件', 'Choose the song', '曲のファイルを選ぶ'], songOn: ['歌曲已就位', 'The song is in place', '曲の準備ができました'], songNo: ['这个文件对不上，换一个版本试试', 'This one does not fit. Try another version', 'このファイルは合いません。別の版をお試しください'], songRead: ['正在读这首歌', 'Reading the song', '曲を読み込んでいます'],
  songNote: ['歌要你自己放进来，只留在这台设备上。没有也能玩，会用一段简单的旋律代替。', 'Bring your own copy of the song; it stays on this device. Without it a simple tune plays instead.', '曲はご自分でご用意ください。この端末の中だけに保存されます。なくても、簡単なメロディーで遊べます。'],
  best:    ['最远到过 {p}%', 'Best run {p}%', '最高 {p}%'],
  paused:  ['暂停', 'Paused', '一時停止'], pause: ['暂停', 'Pause', '一時停止'], resume: ['继续', 'Resume', 'つづける'], again: ['从头再来', 'From the start', '最初から'], home: ['回到标题', 'Title', 'タイトルへ'],
  revive:  ['从这里继续', 'Go on from here', 'ここからつづける'], retry: ['再来一次', 'Try again', 'もう一度'],
  done:    ['走完了', 'You made it', 'クリア'], perfect: ['完美通关', 'Perfect', 'パーフェクト'], shown: ['演示结束', 'That was the demo', 'デモ終了'],
  settings: ['设置', 'Settings', '設定'], back: ['返回', 'Back', '戻る'], lang: ['语言', 'Language', '言語'],
  volume:  ['音量', 'Volume', '音量'], delay: ['声音延迟', 'Sound delay', '音の遅れ'],
  delayNote: ['用蓝牙耳机，或者总觉得点了却算晚，就往右调。', 'With wireless headphones, or if your taps keep counting as late, move it right.', 'ワイヤレスイヤホンのときや、合っているのに遅いと判定されるときは、右へ。'],
  measure: ['跟着点 8 下，自动测', 'Tap along 8 times to measure it', '8 回タップして自動で測る'], measuring: ['听到“嘀”就点这里', 'Tap here on every beep', '音に合わせてここをタップ'], few: ['没测准，再来一次', 'Not steady enough, try again', 'うまく測れませんでした。もう一度'], measured: ['测好了：{v} 毫秒', 'Measured: {v} ms', '測定できました：{v} ミリ秒'],
  quality: ['画质', 'Picture', '画質'], auto: ['自动', 'Auto', '自動'], high: ['高', 'High', '高'], low: ['低', 'Low', '低'],
  view:    ['画面方向', 'Screen', '画面の向き'], wide: ['横屏', 'Wide', '横'], tall: ['竖屏', 'Upright', '縦'], full: ['全屏', 'Full screen', '全画面'], fullTip: ['点我全屏', 'Full screen', '全画面はここ'],
  autoplay: ['自动演示', 'Plays itself', '自動プレイ'], off: ['关', 'Off', 'オフ'], bar: ['演示到哪里', 'Place in the song', '曲の位置'],
  guide:   ['引导线', 'Guide line', 'ガイド線'], calm: ['减少闪光', 'Fewer flashes', '光をひかえめに'],
};
export let LANG = load('lang', null) || L.find(l => (navigator.language || '').toLowerCase().startsWith(l)) || 'en';
export const t = (k, a = {}) => { let s = W[k][L.indexOf(LANG)]; for (const q in a) s = s.replace('{' + q + '}', a[q]); return s; };
export function apply() {
  document.documentElement.lang = LANG === 'zh' ? 'zh-CN' : LANG; document.title = t('title');
  for (const e of document.querySelectorAll('[data-t]')) e.textContent = t(e.dataset.t); for (const e of document.querySelectorAll('[data-label]')) { e.title = t(e.dataset.label); e.setAttribute('aria-label', e.title); }
}
export function setLang(l) { LANG = l; save('lang', l); apply(); }
