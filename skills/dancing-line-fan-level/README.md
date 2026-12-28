# 跳舞的线饭制关卡 skill（dancing-line-fan-level）

给 AI 用的美术指导、起步工程和模型库：你出歌、出想法、亲手打点、说哪里不对，Claude、Codex 这样的 AI 照着它帮你做"跳舞的线"（Dancing Line）式的 3D 节奏关卡。

**代码不是壁垒，审美才是。** 它来自两个真的关卡：一首歌，十天、二十二轮返工；后来是一部动画电影的四首歌，连成一个故事。做的是一位第一次做游戏的制作人和几个 AI，每一条都做错过、被指出来、改过。

| | |
|---|---|
| `SKILL.md` | 入口：怎么开始、做一关的顺序、底线 |
| `references/` | 眼光和细节。先看 `art.md`（为什么好看）、`scenes.md` 和 `pictures/`（一个地方一个地方怎么做，带图） |
| `assets/starter/` | 能跑的小关卡，复制一份就能开工 |
| `assets/models/` | 自己建的模型库，换颜色、大小、种子 |
| `templates/` | 项目总说明、每轮对照的清单、反馈记录等 |
| `scripts/` | 打点页面 `tap.html` 和自查工具 |

有两件事 AI 替不了你：**点打得顺不顺要你的手和耳朵说，好不好看要你的眼睛说。** 其余的交给它。

## 怎么装

- **Claude Code**：把整个 `dancing-line-fan-level` 文件夹复制到 `~/.claude/skills/`（所有项目都能用），或者你项目里的 `.claude/skills/`。之后让 Claude 做跳舞的线关卡时它会自己读；也可以直接输入 `/dancing-line-fan-level`。
- **Claude 应用（网页、桌面）**：把这个文件夹打成 zip（zip 的第一层就是这个文件夹，`SKILL.md` 在它里面），在设置里上传为自定义 skill。
- **Codex**：把文件夹放进 Codex 会扫描的 skills 目录（见 [Codex 的 Agent Skills 文档](https://developers.openai.com/codex/skills)），或者在项目的 `AGENTS.md` 里写一句"做关卡前先读 `skills/dancing-line-fan-level/SKILL.md`"。
- **别的 AI**：让它先读 `SKILL.md`，用到哪篇再读哪篇。

自查工具要 Node.js + Playwright 和 Python（pillow、numpy），用法见 `scripts/README.md`。

## 许可和版权

- 这份 skill（文字、模板、工具）用 MIT 许可，见 `LICENSE`：随便用、改、转发，保留版权声明就行。
- 这份 skill 里没有任何歌、歌词、原作画面或官方关卡的截图；文字、模型、工具和图例都是自己做的。
- 用它做关卡时也一样：歌、原作画面、歌词原文不进仓库、不进游戏、不进可分享的页面；模型自己做；饭制作品不商用，写清楚出处。

## English summary

A skill that lets one person and an AI agent (Claude Code, Codex, others) build a good-looking "Dancing Line" style rhythm level. Code is not the hard part; taste is. Distilled from two real projects: a 122-bar web level that went through 22 rounds of review by its maker, then four songs of an animated film made into one story. It contains art direction with the reasons behind it, scene-by-scene recipes with before and after pictures, a starter level that already runs, a library of self-made models, a page for tapping a chart by hand, project templates and review tools. Two things stay with the human: whether the chart feels right in the hand, and what looks wrong. Text is in Chinese. License: MIT.
