# 《星火归途》· AI 短剧全流程开源样片

> 一本小说/一段故事 → 30 集 AI 短剧成片。**大纲、剧本、分镜、角色图、场景图、道具图、成片**全套工程资产公开。
>
> 生成链：Agent 技能流水线 → Qwen 出分镜帧 → MiniMax H3 出视频 → 逐集拼接。
> 全部质量门由脚本确定性校验，不靠模型自觉。

![成片片段](assets/media/cover.png)

> **想直接要成品？** 技能小单 ¥10 起 · 样片拆解 ¥199 · 单集样片 ¥699 · 整季定制 ¥2,999 起 → [**扫码下单**](docs/付款方式.md)

---

## 这个仓库是什么

一份**可以直接验证的 AI 短剧生产实例**，不是 PPT，不是教程，是真的跑通了 30 集。

| 环节 | 产物 | 规模 |
| --- | --- | --- |
| 改编大纲 | `pipeline/outline/` | 30 集 · 14 道质量门全过 |
| 角色设定 | `pipeline/outline/*-cast.json` | 11 个角色 · 含形象/音色提示词 |
| 美术设定 | `pipeline/outline/*-art.json` | 9 场景 + 5 道具 · 10 道质量门全过 |
| 剧本 | `pipeline/script/` | 30 集 · 10 道质量门全过 |
| 分镜 | `pipeline/storyboard/` | 30 集 · 18 道质量门全过 |
| 角色参考图 | `assets/characters/` | 11 张 |
| 场景图 | `assets/scenes/` | 9 张 |
| 道具图 | `assets/props/` | 5 张 |
| 分镜关键帧 | `assets/frames/` | 样例若干 |
| 成片 | `assets/media/` | 片段与封面 |

**一句话故事**：月球背面失联的中国空间站只剩四十八小时氧气，一个刚回国的年轻工程师用爷爷四十年前的手稿，把三代航天人的办法接成了同一条回家的路。

---

## 为什么值得看

这套资产不是"AI 生成的垃圾堆"，它解决的是 AI 短剧最容易翻车的四件事：

1. **人物长得不一样** → 每个角色有锚点图，全片靠锚点保持一致
2. **场景每集重建** → 场景/道具设定带光照变体与尺度参照
3. **剧本没人看** → 每集 2 分钟，冷开场钩子必须在头 3 拍兑现，结尾必须留悬念
4. **分镜和剧本对不上** → 分镜逐拍认领剧本节拍，台词逐字进提示词

质量门是**确定性脚本检查**，不是"我保证"：

```
novel-outline    14 道    novel-art    10 道
novel-script     10 道    novel-storyboard  18 道
novel-staging     8 道    character-refs  图级一致性追踪
```

---

## 流水线

```mermaid
flowchart TD
    novel[原始故事] --> outline[novel-outline 改编大纲]
    outline --> characters[novel-characters 角色设定]
    outline --> art[novel-art 美术设定]
    outline --> script[novel-script 剧本]
    characters <--> art
    art <--> script
    script <--> characters
    characters -. 角色图 .-> refs[character-refs 参考图]
    art --> staging[novel-staging 开场站位]
    script --> staging
    staging --> storyboard[novel-storyboard 分镜]
    refs -. 参考图 .-> storyboard
    storyboard --> production[视频生产包 → 成片]
```

底层技能来自开源项目 [shuohao-skills](https://github.com/eternityspring/shuohao-skills)（Apache-2.0），本仓库是它在**真实项目上的完整落地样例**。

---

## 目录结构

```
xinghuo-guitou/
├─ README.md                     ← 你在这里
├─ docs/
│  ├─ 角色表.md                   11 个角色的完整画像
│  ├─ 美术设定.md                 场景 + 道具的一致性方案
│  ├─ 交付清单.md                 成片规格与抽检结论
│  └─ 商业服务说明.md             ← 服务形态与报价
├─ pipeline/
│  ├─ outline/                    大纲 / 角色 / 美术（json + md）
│  ├─ script/                     30 集剧本（json + md）
│  └─ storyboard/                 30 集分镜（json + md）
├─ assets/
│  ├─ characters/  scenes/  props/    参考图
│  ├─ frames/                      分镜关键帧样例
│  └─ media/                       成片片段与封面
└─ scripts/                       生成与拼接脚本（ComfyUI / ffmpeg）
```

---

## 怎么跑起来

```bash
# 1. 安装底层技能（7 个 skill）
git clone https://github.com/eternityspring/shuohao-skills.git
cd shuohao-skills && bash scripts/install.sh

# 2. 起 ComfyUI（需要 Qwen Image + MiniMax H3 工作流）
#    默认地址 http://127.0.0.1:8188

# 3. 分镜帧生成
node scripts/gen-frames.js

# 4. 视频生成（每段 ≤15s）
node scripts/gen-h3-video.js

# 5. 逐集拼接
python scripts/concat-videos.py
```

技术栈：Node.js（ComfyUI API 调度）· Python（moviepy 拼接）· ffmpeg · Qwen Image · MiniMax H3。

---

## 成本参考

| 项 | 数量 | 说明 |
| --- | --- | --- |
| 分镜帧 | 30 集 × ~9 张 | Qwen Image |
| 视频段 | ~270 段 × 15s | MiniMax H3（turbo 8 步 + LoRA） |
| 成片 | 67.9 分钟 | 1344×768 · 24fps · H.264+AAC |

流水线自身**零 API key 消耗**——大纲、角色、美术、剧本、分镜、站位全部由 Agent 技能在本会话额度内完成，只在真正出图/出视频时花钱。

---

## 商业服务

### 技能小单 · ¥10–30（快速交付）

排版 / PPT 美化 / 图片去水印 / 文案润色，小额高频，当天交付。

### 短剧流水线 · ¥199 起

| 服务 | 内容 | 价格 |
| --- | --- | --- |
| 技能小单 | 排版 / PPT / 去水印 / 润色，当天交付 | ¥10–30 |
| 样片拆解 | 逐集讲透 30 集怎么从故事变成成片，含全部 json 讲解 | ¥199 |
| 单集样片 | 挑你的一段故事，出完整 1 集（大纲+剧本+分镜+图+视频） | ¥699 |
| 整季定制 | 10 集完整短剧，含分镜图与视频 | ¥2,999 起 |
| 企业内训 | 团队用这套流水线自己跑，2 小时带跑 + 答疑 | ¥4,999/场 |

### 想直接下单？

👉 **[付款方式与下单流程](docs/付款方式.md)**（支付宝 / 微信扫码，Issue 登记开工）

**意向登记 / 合作**：[GitHub Issues](https://github.com/longhumazheng/xinghuo-guitou/issues) 开个 issue，或看 [商业服务说明](docs/商业服务说明.md)。

---

## 关于本仓库

- 故事、角色、剧本均为原创。
- 底层技能 [shuohao-skills](https://github.com/eternityspring/shuohao-skills) 为 Apache-2.0，本仓库同协议。
- 视频帧由 Qwen Image 生成，视频段由 MiniMax H3 生成，人物为虚构。

**给同样在做 AI 短剧的人**：别再一集集手动凑了，先把质量门立起来，剩下的交给流水线。
