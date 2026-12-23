// The catalogue. Sizes (width, height, depth in metres) and triangles are measured on seed 1 with no options, not guessed:
// after adding or changing a model, open gallery.html?measure and paste what it prints over the rows below.
import * as plants from './plants.js';
import * as rocks from './rocks.js';
import * as ruins from './ruins.js';
import * as seaside from './seaside.js';
import * as crystals from './crystals.js';
import * as room from './room.js';
import * as home from './home.js';
import * as play from './play.js';
import * as shrine from './shrine.js';
import * as japan from './japan.js';
import * as street from './street.js';
import * as market from './market.js';
import * as workshop from './workshop.js';
import * as xmas from './xmas.js';
import * as sky from './sky.js';

export const GROUPS = { plants: '植物', rocks: '石头和雪', ruins: '古城遗迹', seaside: '海边', crystals: '水晶和冰', room: '卧室', home: '客厅', play: '公园和玩具', shrine: '神社和桥', japan: '和室和灯', street: '街道', market: '夜市', workshop: '机库工坊', xmas: '圣诞', sky: '天空和远处' };
const FILES = { plants, rocks, ruins, seaside, crystals, room, home, play, shrine, japan, street, market, workshop, xmas, sky };
// id, Chinese name, size, triangles, its own options (a number or a yes/no: the value it takes when left out; a list: the choices,
// the first is used or the seed picks one). Every one also takes seed, scale and colors { role: colour }
const ROWS = {
  plants: [
    ['azalea', '杜鹃花丛', [4.4, 2.2, 3.8], 9106],
    ['bamboo', '竹丛', [6.6, 12, 6.6], 22224, { count: 5, height: 11 }],
    ['bareTree', '枯树', [3.4, 4.6, 3.7], 4348, { height: 5.5 }],
    ['bush', '灌木', [3.3, 2.3, 3.8], 3200, { size: 1, flowers: false }],
    ['cherry', '樱花树', [7.7, 5.7, 8.1], 32340, { height: 5.6, far: false }],
    ['fir', '冷杉', [3.8, 5.5, 3.5], 4016, { height: 5, snow: 0, far: false }],
    ['flowers', '一丛花', [0.9, 1.1, 0.9], 2404, { kind: ['daisy', 'tulip', 'cosmos', 'spider', 'bell'], count: 7, open: false }],
    ['gardenTree', '小庭树', [4.1, 4.7, 4], 7874, { height: 4.2 }],
    ['grassTuft', '草丛', [1.2, 0.8, 1.3], 208],
    ['lawn', '草地', [6.7, 0.4, 6.7], 9360, { width: 6, depth: 6, density: 130 }],
    ['lotus', '莲叶莲花', [3.6, 1.3, 3.1], 4800, { pads: 4, standing: 2, open: false }],
    ['planter', '长花箱', [2.2, 1.1, 1.4], 10730],
    ['potPalm', '盆栽棕榈', [2.3, 2.1, 2.2], 3604],
    ['reeds', '芦苇菖蒲', [1.5, 1.5, 1.7], 1172, { iris: false }],
    ['silverGrass', '芒草', [2.3, 2.1, 2], 844],
    ['tree', '阔叶树', [7.7, 8.3, 7.4], 14346, { height: 7, style: ['round', 'tall', 'wild'], far: [0, 1, 2] }],
  ],
  rocks: [
    ['boulder', '大石头', [3.5, 1.6, 2.9], 1524, { size: 1.2, lies: ['moss', 'sand', 'snow', 'bare'] }],
    ['cairn', '石堆', [1.5, 1.1, 1.6], 2820, { count: 6, lies: ['moss', 'bare', 'snow'] }],
    ['cliff', '岩壁', [13.8, 11.2, 10], 9769, { kind: ['layered', 'columns'], width: 9, height: 10, depth: 6, lies: ['sand', 'moss', 'snow', 'bare'] }],
    ['rubble', '碎石堆', [3.3, 1, 2.5], 6048, { count: 9, width: 3, lies: ['bare', 'moss', 'sand', 'snow'] }],
    ['snowDrift', '雪堆', [5.7, 1.5, 3.6], 684, { size: 2, crest: false }],
    ['standingStone', '立石', [2.4, 5.5, 1.8], 2160, { width: 2.2, height: 5.5, depth: 1.4, lies: ['moss', 'bare', 'snow'] }],
  ],
  ruins: [
    ['blocks', '落石块', [3.5, 1.1, 2], 220, { count: 5, width: 3, glaze: true }],
    ['cityGate', '琉璃城门', [23.7, 16.5, 8.2], 6804],
    ['colonnade', '柱廊', [17.1, 10.5, 3.2], 14900, { height: 7, gap: 4.4, radius: 0.85 }],
    ['column', '石柱', [2.3, 7.3, 2.3], 3316, { height: 7, radius: 0.85, whole: false }],
    ['datePalm', '椰枣树', [6.3, 8.6, 5.7], 7410, { height: 7.5 }],
    ['dryTuft', '枯草', [1.3, 1.1, 1.3], 184],
    ['fallenColumn', '倒下的柱子', [7.6, 1.9, 2.1], 2880, { count: 4, radius: 0.85 }],
    ['jar', '陶瓮', [1.7, 2.1, 1.5], 1740],
    ['ruinWall', '残墙', [9.6, 5.8, 1.3], 1364, { width: 9, height: 5.5, depth: 1.1, door: [0, 1] }],
    ['stump', '断柱', [2.6, 2.4, 2.7], 2152, { height: 1.9, radius: 0.8 }],
    ['sunDisc', '铜日盘', [2.8, 2.5, 1.7], 2772],
    ['ziggurat', '塔庙', [44.1, 30.4, 55.6], 7340, { width: 44, height: 30 }],
  ],
  seaside: [
    ['cottage', '海边小屋', [9.7, 8.2, 6.9], 4420, { light: false }],
    ['dryWall', '干石墙', [7.6, 2, 2.9], 9120, { length: 7, height: 1.25 }],
    ['gull', '海鸥', [2.8, 0.8, 1.4], 1444, { flying: false }],
    ['headland', '一整条崖边', [87.2, 25, 88.5], 69976, { left: 16, right: 10, drop: 18, back: 16, tip: 18, trail: true }],
    ['lighthouse', '灯塔', [9.8, 24.3, 11], 9734],
    ['lobsterPot', '龙虾笼', [2.6, 0.8, 1.5], 1868],
    ['ropeFence', '绳栏', [7.7, 1.8, 0.5], 1012],
    ['sea', '开阔海面', [840, 0, 840], 64, { kind: ['day', 'dusk', 'night'], size: 420, reach: 420 }],
    ['seaStack', '海里的石柱', [16.6, 18.4, 15.7], 5744, { width: 9, height: 15, depth: 8 }],
    ['stormLamp', '马灯', [2.1, 3.5, 1.6], 2240],
  ],
  crystals: [
    ['crystals', '水晶簇', [3.9, 4.2, 4.1], 5814, { height: 4, kind: ['amethyst', 'ice', 'green', 'rose'], rock: true }],
    ['iceBlock', '冰块', [2.2, 1.5, 1.6], 1360, { width: 2.2, height: 1.4, depth: 1.6 }],
    ['icicles', '冰凌', [5.7, 5.2, 1.3], 11520, { height: 8, width: 5, count: 16 }],
  ],
  room: [
    ['armchair', '扶手椅', [3.3, 3.5, 2.6], 14452],
    ['ball', '皮球', [1.5, 1.9, 1.7], 720],
    ['basketPlant', '藤篮绿植', [4.4, 6.1, 3.9], 8992],
    ['bed', '铁床', [8.8, 4.3, 5.8], 21740],
    ['blanket', '叠好的毯子', [1.5, 0.4, 1.1], 2568],
    ['bookcase', '书柜', [4.5, 7.6, 1.6], 11460, { width: 4.2, height: 7.4 }],
    ['books', '书堆', [1.8, 0.5, 1.3], 444, { count: 3 }],
    ['box', '收纳箱', [1.5, 1.1, 1.2], 1328],
    ['chair', '椅子', [1.8, 3.6, 2.1], 3744],
    ['chest', '斗柜', [3.7, 2.9, 2.2], 5140],
    ['curtain', '窗帘', [1.8, 8.1, 0.5], 5216, { height: 8, side: [1, -1] }],
    ['cushion', '靠垫', [1.9, 1, 1.9], 1720],
    ['desk', '书桌', [4.8, 4.5, 2.4], 10738, { light: true }],
    ['floorLamp', '落地灯', [1.8, 5, 1.8], 4140, { light: false }],
    ['lamp', '台灯', [1.3, 2, 1.3], 3636, { light: false }],
    ['potFlower', '盆花', [1, 2.2, 1], 4140, { open: false }],
    ['rug', '地毯', [7, 0.1, 4.4], 292, { width: 6.4, depth: 4.4, kind: [0, 1, 2] }],
    ['teaTable', '小圆几', [1.6, 2, 1.6], 3832],
    ['toyCastle', '积木城堡', [4, 2.3, 3.1], 7196],
    ['wall', '墙板', [7, 10.8, 0.5], 2238, { width: 7, height: 10.6 }],
    ['wardrobe', '衣柜', [4.4, 8.4, 2.1], 1792, { height: 7.5 }],
    ['window', '窗', [6.5, 8.4, 1.3], 12258, { width: 4.6, height: 8, light: 1.1, curtains: true }],
  ],
  home: [
    ['counter', '橱柜', [6.6, 3, 1.5], 5824, { width: 6.5 }],
    ['fireplace', '壁炉', [5.7, 6.1, 2.6], 26665, { festive: true }],
    ['gift', '礼物盒', [0.9, 1.5, 1], 792],
    ['roundTable', '圆桌', [4.1, 2.8, 4.1], 3562],
    ['sofa', '沙发', [7.1, 2.8, 2.6], 9392],
  ],
  play: [
    ['beachBall', '沙滩球', [1.4, 1.1, 1.5], 752],
    ['bench', '长椅', [3.3, 1.7, 1.2], 3992],
    ['picnic', '野餐布', [3.3, 1, 2.6], 4152],
    ['pictureBook', '图画书', [2, 1.4, 0.5], 425],
    ['rockingHorse', '木马', [0.9, 2.2, 2.8], 7568],
    ['sandbox', '沙坑', [4.1, 1.5, 4.1], 14036],
    ['seesaw', '跷跷板', [3.9, 1.7, 1.1], 1624],
    ['slide', '滑梯', [1.8, 3.8, 6], 6866],
    ['springRider', '弹簧摇摇', [0.7, 1.3, 1.2], 3084],
    ['swing', '秋千', [5.7, 3.8, 2.9], 8356],
    ['tinRobot', '铁皮机器人', [1.2, 2, 0.8], 1960],
    ['toyPile', '玩具堆', [3.6, 2.2, 3.6], 8596],
    ['toyShelf', '玩具架', [5, 3.2, 1.3], 12656],
    ['toyTrain', '玩具火车', [5.6, 0.7, 3.5], 7324],
  ],
  shrine: [
    ['banner', '旗幡', [1.1, 4.7, 0.7], 984],
    ['bridge', '拱桥', [10.3, 2.8, 3.5], 6316, { length: 9, width: 3, rise: 1.1 }],
    ['picketFence', '木栅栏', [7.2, 1.8, 0.2], 1372, { length: 7 }],
    ['redFence', '红栅栏', [7.4, 2.2, 0.4], 3796, { length: 7 }],
    ['stoneLantern', '石灯笼', [2.1, 3.7, 2.4], 5968],
    ['waterBasin', '手水舍', [4.7, 4.1, 4], 3584],
    ['wishRack', '绘马架', [4.1, 3.2, 1.3], 5728],
  ],
  japan: [
    ['floorCushion', '坐垫', [2.1, 0.3, 2.2], 1696, { count: 1 }],
    ['lowTable', '矮桌', [3, 1.3, 3], 2766],
    ['paperLamp', '纸灯', [1, 2, 1], 3080],
    ['riverLantern', '河灯', [1.7, 1.4, 1.7], 548, { light: false }],
    ['shojiWall', '障子门', [9.5, 5.5, 0.5], 108, { length: 9, open: [-1, 0, 1, 2] }],
    ['shrineHall', '神社大殿', [8.9, 6.1, 7.5], 14674],
    ['torii', '鸟居', [6.9, 5.4, 0.6], 2800, { width: 5, height: 4.8 }],
  ],
  street: [
    ['cornerMirror', '街角镜', [2.1, 4.2, 1], 2012],
    ['gardenWall', '院墙', [9.1, 1.7, 1.3], 1056, { length: 9, height: 1.3, gate: true, gateAt: 0.15 }],
    ['house', '住宅', [9.2, 9.1, 8], 3606, { width: 8, depth: 6, floors: [2, 1], style: [0, 1, 2, 3, 4, 5] }],
    ['streetLamp', '路灯', [1, 5.6, 0.7], 1232, { light: false }],
    ['trafficCone', '路锥', [0.8, 1.3, 0.8], 844],
    ['utilityPole', '电线杆', [1.9, 9.2, 1.8], 3648],
    ['vendingMachine', '自动贩卖机', [1.5, 2.7, 1.1], 8300, { variant: [0, 1, 2] }],
  ],
  market: [
    ['fruitCrates', '水果筐', [3.1, 1.4, 1.8], 2972],
    ['hangSign', '竖招牌', [0.4, 4, 2], 164, { hue: ['amber', 'teal', 'rose'], light: false }],
    ['lanternPole', '灯笼杆', [1.4, 3.2, 0.9], 670, { light: false }],
    ['lanternString', '灯笼串', [12.3, 5.3, 0.9], 3302, { length: 12, height: 5.2, count: 7, poles: true, light: false }],
    ['marketGate', '牌坊', [15.8, 10.5, 4.2], 9434, { light: false }],
    ['matStall', '地摊', [5.4, 0.9, 2.5], 4440, { light: false }],
    ['parasol', '纸伞桌', [3.4, 4.7, 3.6], 1448, { open: false }],
    ['shopHouse', '沿街铺面', [7.5, 13.2, 5.1], 4591, { floors: [3, 2, 1], lit: 0.55 }],
    ['shopRow', '一排铺面', [30.2, 13.2, 5.4], 20536, { count: 4, floors: [3, 2, 1], lit: 0.55 }],
    ['signBoard', '立牌', [1.5, 2.1, 0.8], 310, { hue: ['amber', 'teal', 'rose'], light: false }],
    ['stall', '小摊', [5.6, 4.7, 3.5], 4760, { kind: ['soup', 'buns', 'fruit', 'skewer', 'tea'], roof: ['awning', 'gable'], cloth: [0, 1, 2, 3, 4], light: false }],
    ['steamers', '蒸笼', [1.3, 2.1, 1.3], 936],
    ['stools', '塑料凳', [1.8, 1.3, 1.1], 544],
  ],
  workshop: [
    ['crates', '运输箱', [1.6, 1, 1.3], 1520],
    ['drum', '油桶', [1.3, 1.7, 1.3], 1624],
    ['gasBottles', '气瓶', [2, 2.4, 1.2], 4328],
    ['rack', '机柜', [2.1, 3.8, 2.8], 8576],
    ['scaffold', '脚手架', [5.6, 8.3, 3.1], 3636, { width: 5, depth: 2.6, height: 6.7 }],
    ['workDesk', '工作台', [6, 4.2, 4.2], 8522],
    ['workLamp', '工作灯', [1.6, 3.2, 1.3], 2894],
  ],
  xmas: [
    ['christmasTree', '圣诞树', [5, 7.3, 5.3], 20920, { height: 7, gifts: 5 }],
    ['partyTable', '聚会桌', [4.4, 2.5, 2.7], 15700],
  ],
  sky: [
    ['cloud', '积云', [12, 6.6, 0], 2, { width: 12 }],
    ['farHills', '远山', [818.4, 51.9, 818.4], 20736, { kind: ['day', 'dusk', 'night'], near: 110, far: 330, rows: 4, peak: 0 }],
    ['rowboat', '小船', [2.1, 1.3, 5.8], 7558, { dry: false }],
    ['sky', '天空', [800, 800, 800], 1840, { kind: ['day', 'dusk', 'night'], clouds: 0.5, radius: 400 }],
    ['towers', '夜楼群', [12.8, 17.5, 13.1], 4588, { count: 7, width: 14, height: 16 }],
    ['water', '水面', [16, 0, 12], 2, { kind: ['day', 'dusk', 'night'], width: 16, depth: 12, round: false }],
  ],
};
const maker = (id) => 'make' + id[0].toUpperCase() + id.slice(1);
export const CATALOG = Object.entries(ROWS).flatMap(([file, rows]) => rows.map(([id, name, size, tris, opts = {}]) => { const make = FILES[file][maker(id)]; return { id, name, group: file, make, size, tris, opts, tags: make.meta.tags, colors: make.meta.colors ?? {} }; }));
// one by its id: make('tree', { seed: 3 })
const BY = new Map(CATALOG.map(c => [c.id, c]));
export const make = (id, opts) => { const c = BY.get(id); if (!c) throw new Error('no model called ' + id); return c.make(opts); };
export { SKIES } from './sky.js';
export { tick, setWind, fuse, held, known } from './core.js';
