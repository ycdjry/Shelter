# 工具

`tap.html` 是给人用的打点页面：用浏览器打开，选歌，听着打。其余都是自查工具，没有显卡的机器也能跑（无头 Chromium 用处理器画）。

工具只抓数得出来的毛病。好不好看，还得把图拼出来用眼睛看（`../references/process.md`）。

## 准备

```
npm i -D playwright && npx playwright install chromium   # 已经有 Playwright 就跳过
pip install pillow numpy                                   # 图片工具；filmframes.py 还要 ffmpeg
python3 -m http.server 8765                                # 在项目的根目录
```

下面的 `URL` 是你的关卡地址，比如 `http://localhost:8765/starter/`。每个工具不带参数会打印用法。

## 改完跑哪几个

| 改了什么 | 跑 |
|---|---|
| 收工、交给人、一夜里每隔一阵 | `gate.cjs --src 你的代码 --chart 谱面`，把机器能查的一次全跑完 |
| 每次提交前、每次合并后 | `syntax.cjs`，两秒 |
| 任何东西 | `stills.cjs`，横屏一次，`--portrait` 一次，拼图看 |
| 换地方放在哪一拍 | `phrases.py` |
| 谱面 | `chartcheck.py`、`playthrough.cjs`、`camsim.mjs` |
| 手感、判定、复活 | `hand.cjs`、`fair.cjs`、`same.cjs` |
| 路面、镜头 | `way.cjs` |
| 摆放 | `fair.cjs`、`layout.cjs --with 改前.json`、`pierce.cjs`、`tapcheck.cjs`、`weigh.cjs` |
| 换景、拾取、点击的回应 | `motion.cjs --strip` |
| 模型 | `lab.cjs`、`solid.cjs`、`holes.cjs`、`fight.cjs` |
| 界面、文字 | `screens.cjs` |
| 加载、换库、发布之前 | `faults.cjs`，单独跑 |

## 看图

| 工具 | 做什么 | 用法 |
|---|---|---|
| `stills.cjs` | 任意拍的截图，带数字 | `node stills.cjs --url URL --beats 12,40.5,0-32:4 --out shots/a_ [--portrait]` |
| `glance.cjs` | 全关的灰色小图：线是不是第一眼（红框是最抢眼的别处）；画面是不是被白雾洗淡、白得什么都没有；顺便查黑块（NaN） | `node glance.cjs --url URL --out shots/g_` |
| `motion.cjs` | 一小段连成一排小图（`--cols` 一行几张，`--keep` 留下单张）；或者量没有点击时世界动不动 | `node motion.cjs --url URL --strip 31-33.5:0.1 --out shots/front` |
| `lab.cjs` | 单个模型：正面、镜头的高度、近看，加尺寸和三角形数 | `node lab.cjs --url http://localhost:8765/ --ids armchair --out shots/lab` |
| `screens.cjs` | 每个界面 × 六种屏幕 × 每种语言，量出界、重叠、按钮太小、按钮被别的东西盖住点不到、标题的字压在线头上、点空白处会不会误继续；竖的手机看到的是转成横的画面，加 `--view tall` 查竖屏 | `node screens.cjs --url URL --out shots/ui_` |
| `sheet.py` | 多张图拼成一张 | `python3 sheet.py out.jpg *.jpg --cols 4` |
| `beforeafter.py` | 改前改后并排 | `python3 beforeafter.py out.jpg old/a_ new/a_ "12:卧室,80:峡谷"` |
| `blind.py` | 把新旧、或者我们的和原作的打乱，只标 A、B，给评审看 | `python3 blind.py out.jpg old/a_32.jpg new/a_32.jpg` |
| `aircheck.py` | 远处是不是比近处柔和 | `python3 aircheck.py --before old/a_ --after new/a_ --beats 12,80` |
| `palette.py` | 每张图的主色 | `python3 palette.py strip.png a.jpg b.jpg` |
| `filmframes.py` | 从参考视频按小节取帧，只放私有文件夹 | `python3 filmframes.py film.mp4 --offset 12.5 --bpm 100 --bars 1-32 --out study/` |

## 查毛病

| 工具 | 查什么 | 用法 |
|---|---|---|
| `gate.cjs` | 下面大半的工具一次跑完，一样一行；`WRONG` 是坏了，`READ` 是要逐条看的 | `node gate.cjs --url URL --out shots/gate/` |
| `faults.cjs` | 开场的十种坏法（歌不来、显卡不答话、显卡被收走、少一个文件……）：开场画面还出不出，点一下还走不走。量真的时间，别和别的一起跑 | `node faults.cjs --url URL` |
| `accept.py` | 看住验收表：条件锁上不能改，打勾要证据，改过关卡旧勾作废 | `python3 accept.py show accept.json --work game/` |
| `way.cjs` | 路看不看得清：每个拐角在点它之前露面多少秒；路和周围的颜色差多少；点着的时候镜头每秒转几度；百分号露着几秒；点下去路面闪不闪 | `node way.cjs --url URL` |
| `pierce.cjs` | 两样东西互相插着、镜头钻进东西里：写成一张表，每条配一张圈出来的图 | `node pierce.cjs --url URL --out shots/pierce_` |
| `fight.cjs` | 贴在同一层、镜头一动就闪的面 | `node fight.cjs --url URL --out shots/fight_` |
| `syntax.cjs` | 脚本读不读得懂、合并留下的标记、取不到的文件 | `node syntax.cjs --src game/` |
| `holes.cjs` | 空心和看穿：背面涂成洋红，什么都没有的地方涂成绿 | `node holes.cjs --url URL --out shots/holes_ [--portrait]` |
| `solid.cjs` | 没挨着的零件、离地悬着的东西、被拉长的贴图 | `node solid.cjs --url URL` |
| `playthrough.cjs` | 自动跑到底：0 失误、0 报错、全收集；一下不点必须马上失败 | `node playthrough.cjs --url URL` |
| `hand.cjs` | 像人一样带误差地打，中途摔、误触，再复活：线画过的地方不许动，不许横滑、倒退，镜头不许抖 | `node hand.cjs --url URL --fall 20,45 --double 25` |
| `fair.cjs` | 摔得公不公平：每个拐角早点、晚点 0.16 秒，什么都不许碰到；不点的话撞上什么、多远 | `node fair.cjs --url URL` |
| `same.cjs` | 复活回来的关卡和原来一不一样：一样样比，再一张张比画面（摔一次以后满屏白光，靠它抓） | `node same.cjs --url URL --at 12 --play 30` |
| `tapcheck.cjs` | 每一下点击，附近有没有东西动、变色、亮起来 | `node tapcheck.cjs --url URL` |
| `layout.cjs` | 有没有东西压在路上；皇冠标识和百分号有没有浮空、半埋、被线压住；东西有没有悬在边缘外；改前改后谁挪了位置 | `node layout.cjs --url URL --out now.json --with before.json` |
| `weigh.cjs` | 三角形、绘制次数、显存，最重的那一拍重在哪；有没有材质用了超过 16 张贴图（在 Windows 和手机上会不画） | `node weigh.cjs --url URL` |
| `camsim.mjs` | 不开浏览器，一秒扫完全关的镜头 | `node camsim.mjs camera.example.mjs --runs` |
| `moment.cjs` | 大场面立不立得住：前后各 8 拍排成一条，量前面够不够安静、它多大、在不在正中 | `node moment.cjs --url URL --out shots/m_ --at 72:bowl,120` |
| `phrases.py` | 歌在哪几拍变样，你换地方的拍排第几 | `python3 phrases.py song.wav chart.json --places 32,64` |
| `chartcheck.py` | 谱面：哪几下没写踩在什么上（`why`）、间隔、连点、跳的时候有没有点、复活助跑、`stop_beat` 停得对不对、每段密度 | `python3 chartcheck.py chart.json` |

`metrics.js`、`motiondiff.py`、`common.cjs` 是给它们用的。

## 数字怎么读

- **`lwPct`** 线头处线宽占画面短边的百分比，4–9。**`head`** 线头的位置，竖向 0.45–0.65，天占得多的镜头可以到 0.88。
- **`aheadS`** 前方连续看得见的路有几秒，至少 2；`why` 说明被什么挡住或出了画面；`the line rests` 是线已经停在终点，不算毛病。给东西起名字（`name`），这里才认得出。
- **`headHiddenBy`** 必须是 `null`，**`hidden2`**（接下来 2 拍被挡的比例）应该是 0。
- **holes** 最大的一块洋红超过画面的 0.05% 才算；细边不算。绿的四面被围住才算窟窿，连着天的只列出来：下面是云海就好，是虚空就不好。两面都画的大东西它看不出，会列名字，要自己看。
- **glance** 的分数只是提醒，看图，别看数。
- **way** 的颜色差低于 20 就算看不清；路面亮度变 8% 以上算闪（路边的灯亮起来会有五六）。
- **pierce** 按名字认东西：没起名字的只写 `Mesh`；一整块合成的街、着色器里动的草，它看不出。爬上栏杆的灌木、垂到床沿的毯子是对的，逐条看。
- **fight** 报的是一片在抢的点，边上零星几个不算。
- **solid** 等线走近了才量每样东西，还没到场的不算。列出来的不全是错，逐条看：该挂着的写 `userData.hangs = '挂在哪'`。按世界坐标画花纹的它量不了，陡的面要用眼睛看。
- **tapcheck** 只知道动没动，不知道好不好看。**motiondiff** 是 0.8 秒内变了的像素：有风的草地约 8%，只有石头的地方约 0.2%。
- **stills** 只拍得到 `end` 以前；最后一幕用 `motion.cjs`。
- 一次只跑一两个工具，机器忙的时候会超时。起步关卡在 4 核无显卡的机器上，`gate.cjs` 全跑一遍约 8 分钟。

## 关卡要给工具留什么

起步关卡都有。你自己从别处搬来的游戏，照 `adapter.example.js` 写一个适配层，用 `--adapter` 传进来，不用改游戏。

网址参数：`?mute` 不出声、只走时钟；`?auto` 自己完美地打；`?from=小节`；`?at=拍` 停在那一拍（风、水、灯照常）；`?fixed` 不自动降画质。时间按时钟走，不按帧数。

| `window.__review` | 谁要 |
|---|---|
| `THREE` `scene` `camera` `lineWidth` `beat()` `state()` `head()` `pathAt(beat)` `taps` | 都要 |
| `hold(beat)` 把停的地方移到另一拍 | stills、tapcheck、weigh |
| `renderer` `start` `end` | weigh、stills 的三角形数 |
| `line` 装着线的那个组 | hand |
| `rules`（路线、判定的函数和 `world.hits`，见起步工程 `main.js`） | fair |
| `reset(beat)` 放回去，站在那一拍 | same |
| `world`（`blocked()` `flats()` `taken` `places` `root` `answers`） | layout；way 认百分号；pierce 没有它就查整个场景 |
| `bpm` `gems()` `crowns()` `fails()` `fps()` `ready()` `ignore` `camOverride(v)` | 有更好 |

工具在页面里装了一个假时钟（`window.__clock`）：一步一步推着走，只在要看的那一刻画，所以快，而且每次一样。游戏里的时间只能来自 `performance.now()` 和 `requestAnimationFrame`，用 `setTimeout` 编排的动画会对不上。
