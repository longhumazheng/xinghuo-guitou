import fs from 'node:fs';

const DIR = 'C:/Users/zheng/Documents/deepseek-harness/default-workspace/星火归途';
const script = JSON.parse(fs.readFileSync(process.argv[2] ?? `${DIR}/星火归途-script-ep07-09.json`, 'utf8'));
const OUT_PATH = process.argv[3] ?? `${DIR}/星火归途-storyboard-ep07-09.json`;

const SIZE_ZH = { 'extreme-wide': '大远景', 'wide': '全景', 'medium': '中景', 'close': '特写', 'extreme-close': '大特写' };
const r1 = (n) => Math.round(n * 10) / 10;
const r2 = (n) => Math.round(n * 100) / 100;

// 角色名 -> 通用身份（视频提示词禁角色名）
const GENERIC = {
  沈星河: '一名戴黑框眼镜的年轻工程师',
  韩铎: '一名穿深色西装的中年男子',
  陆怀远: '一名白发的中年总师',
  周烈: '一名头发花白的老年工程师',
  林小满: '一名扛着摄像机的年轻女性',
  苏晴: '一名短发女航天员',
  沈砚秋: '一名躺在病床上的瘦削老人',
  医生: '一名穿白大褂的中年医生',
  载荷专家: '一名穿舱内服的年轻工程师',
  外方代表: '一名穿深色西装的西方中年男子',
  老同志: '一名守场的老工作人员',
};

const CAMERA_ZH = {
  'Static Shot': '固定镜头',
  'Push In': '镜头缓慢推近',
  'Pull Out': '镜头缓慢拉远',
  'Tracking Shot': '镜头平稳跟拍',
  'Pan Left': '镜头向左摇',
  'Pan Right': '镜头向右摇',
};

function beatSeconds(b, params) {
  if (b.speaker) {
    const n = [...(b.line ?? '')].filter((c) => !/\s/.test(c)).length;
    return r2(n / params.charsPerSecond);
  }
  return params.actionSeconds;
}

function clean(t) {
  return t.replace(/[「」『』“”"]/g, '').replace(/。$/, '');
}

function genericText(t) {
  let s = t;
  for (const [name, g] of Object.entries(GENERIC)) s = s.split(name).join(g);
  return clean(s);
}

function fmtAt(t) {
  const m = Math.floor(t / 60);
  const rest = t - m * 60;
  return `${String(m).padStart(2, '0')}:${rest.toFixed(3).padStart(6, '0')}`;
}

// —— 自动打包：每切 1-2 拍、2-5 秒；每段 ≤15 秒 ——
function packScene(scene, params) {
  const beats = scene.flow.map((b, i) => ({ ...b, n: i + 1, seconds: beatSeconds(b, params) }));
  const cuts = [];
  let cur = [];
  let sum = 0;
  const push = () => {
    const dlg = Math.ceil(cur.filter((b) => b.speaker).reduce((a, b) => a + b.seconds, 0) * 10) / 10;
    const secs = r2(Math.min(5, Math.max(2, sum, dlg > 0 ? dlg + 0.01 : 0)));
    cuts.push({ beats: [cur[0].n, cur[cur.length - 1].n], seconds: secs, items: cur });
    cur = [];
    sum = 0;
  };
  for (const b of beats) {
    const would = r2(sum + b.seconds);
    if (cur.length && (cur.length >= 2 || would > 5)) push();
    cur.push(b);
    sum = r2(sum + b.seconds);
  }
  if (cur.length) push();
  return { beats, cuts };
}

const SEG_SOUND = '机房的低频嗡鸣、脚步与衣料摩擦声，键盘与纸页的细小响动';
const SEG_MUSIC = '极低音量的持续弦乐，速度很慢';

const segments = [];
let segNo = 1;
for (const ep of script.episodes) {
  const params = { charsPerSecond: 4.5, actionSeconds: 2.5 };
  for (let si = 0; si < ep.scenes.length; si++) {
    const scene = ep.scenes[si];
    const { cuts } = packScene(scene, params);
    // 段：累计 ≤15 秒
    let group = [];
    let sum = 0;
    const flush = () => {
      if (!group.length) return;
      const id = `E${String(ep.ep).padStart(2, '0')}-${String(segNo).padStart(2, '0')}`;
      segNo++;
      segments.push({ id, ep: ep.ep, sceneIndex: si + 1, sceneId: scene.sceneId, lighting: scene.lighting, cuts: group, total: r1(sum) });
      group = [];
      sum = 0;
    };
    for (const c of cuts) {
      if (group.length && r1(sum + c.seconds) > 15) flush();
      group.push(c);
      sum = r2(sum + c.seconds);
    }
    flush();
  }
  segNo = 1;
}

// —— 逐切生成字段 ——
const out = { source: '星火归途', promptLang: 'zh', params: { maxSegmentSeconds: 15, minCutSeconds: 2, maxCutSeconds: 5, maxOnScreen: 3, tolerance: 0.15 }, episodes: [] };

for (const ep of script.episodes) {
  const segsOfEp = segments.filter((s) => s.ep === ep.ep);
  const epOut = { ep: ep.ep, segments: [] };
  for (const seg of segsOfEp) {
    const cutsOut = seg.cuts.map((c, ci) => {
      const idx = ci;
      const size = idx % 3 === 0 ? 'wide' : idx % 3 === 1 ? 'medium' : 'close';
      const camera = idx % 4 === 0 ? 'Push In' : idx % 4 === 2 ? 'Tracking Shot' : 'Static Shot';
      const chars = [...new Set(c.items.filter((b) => b.speaker).map((b) => b.speaker))];
      const allNames = [...new Set(seg.cuts.flatMap((x) => x.items.map((b) => b.text).join('').match(/沈星河|韩铎|陆怀远|周烈|林小满|苏晴/g) ?? []))];
      const frame = `${SIZE_ZH[size]}，${clean(c.items.map((b) => b.text).join(''))}`;
      const actionText = genericText(c.items.filter((b) => !b.speaker).map((b) => b.text).join('') || c.items.map((b) => b.text).join(''));
      const lines = c.items.filter((b) => b.speaker);
      const speakerDesc = lines.length ? GENERIC[charName(lines[0].speaker, ep)] ?? '一名在场者' : '';
      const shot = lines.length
        ? `${CAMERA_ZH[camera]}，${actionText && !c.items.every((b) => b.speaker) ? actionText : '画面停在此前的机位'}，${speakerDesc}开口说话`
        : `${CAMERA_ZH[camera]}，${actionText}`;
      return {
        beats: c.beats,
        seconds: c.seconds,
        size,
        camera,
        characters: chars,
        props: (ep.scenes[seg.sceneIndex - 1].props ?? []),
        frame,
        shot,
        lens: size === 'close' ? '85mm 长焦，极浅景深' : size === 'medium' ? '50mm 标准，中浅景深' : '35mm 广角，中景深',
        cameraPosition: `${chars.length ? GENERIC[charName(chars[0], ep)] ?? '主体' : '空景'} + 平视正面`,
        composition: idx % 2 === 0 ? '三分法' : '中心构图',
        eyeline: chars.length ? '对方面部' : '画面主体',
        focus: size === 'close' ? '锁定人物面部' : '锁定人物与手中物件',
        stability: camera === 'Tracking Shot' ? 'slight-shake' : 'stable',
      };
    });

    // H3 中文提示词：对齐行按 cutStarts（每步 r1 累计）
    const marks = [];
    let t = 0;
    for (const c of cutsOut) { marks.push(r1(t)); t += c.seconds; }
    const align = cutsOut.length <= 1
      ? '目标视频在 0.00 秒处完全参照图 1（来自镜头 1）。'
      : '参考图与目标视频的对齐——' + cutsOut.map((c, i) => `图 ${i + 1}（来自镜头 ${i + 1}）对齐目标视频 ${marks[i].toFixed(2)} 秒处`).join('；') + '。';
    const lines = cutsOut.map((c, i) => {
      const head = i === 0 ? '[镜头 1] 画面从 <Picture 1> 开始：' : `[镜头 ${i + 1}] 于 ${fmtAt(marks[i])}，`;
      const dlg = seg.cuts[i].items.filter((b) => b.speaker);
      const dlgPart = dlg.length
        ? '，' + dlg.map((b) => `${GENERIC[charName(b.speaker, ep)] ?? '一名在场者'}说：<d>[Chinese] ${b.line}</d>`).join('；')
        : '';
      return head + c.shot + dlgPart;
    });
    const h3Prompt = `${align}\n\n整体视听描述：\n${lines.join('\n')}\n\n整体音景：${SEG_SOUND}\n\n非叙事配乐：${SEG_MUSIC}`;

    epOut.segments.push({
      id: seg.id,
      sceneIndex: seg.sceneIndex,
      sceneId: seg.sceneId,
      lighting: seg.lighting,
      blocking: `${GENERIC[charName(cutsOut[0].characters[0], ep)] ?? '主体'}位于画面中央偏右，环境占画面左侧三分之二，人物与背景设备相距约两步。`,
      soundscape: SEG_SOUND,
      music: SEG_MUSIC,
      h3Prompt,
      cuts: cutsOut,
    });
  }
  out.episodes.push(epOut);
}

function charName(id, ep) {
  const map = { C01: '沈星河', C02: '陆怀远', C03: '韩铎', C04: '沈砚秋', C05: '苏晴', C06: '林小满', C07: '周烈', C08: '值班调度', C09: '医生', C10: '外方代表', C11: '载荷专家' };
  return map[id] ?? '';
}

fs.writeFileSync(OUT_PATH, JSON.stringify(out, null, 2), 'utf8');
const total = out.episodes.reduce((a, e) => a + e.segments.reduce((b, s) => b + s.cuts.reduce((c, x) => c + x.seconds, 0), 0), 0);
console.log(`段=${out.episodes.reduce((a, e) => a + e.segments.length, 0)} 切=${out.episodes.reduce((a, e) => a + e.segments.reduce((b, s) => b + s.cuts.length, 0), 0)} 总秒=${r1(total)}`);
