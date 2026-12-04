/**
 * 程序化像素美术 v2
 *
 * 和 v1 的区别：
 * v1 是手工摆方块，形状硬、没有明暗；
 * v2 改成「先把形状光栅化到 16×16 像素网格，再自动描边 + 双色明暗」，
 * 角色有轮廓、有光源方向（左上亮右下暗），体型是圆头 + 梯形躯干。
 *
 * 依旧是纯代码绘制，不引入任何外部图片。
 */

export const TILE = 16;
export const PX = 2;

const C = {
  ink: 0x171b2e,
  hair: 0x4a3524,
  hairHi: 0x6b4f35,
  skin: 0xf6d2b0,
  skinShade: 0xdcae87,
  eye: 0x212840,
  cloth: 0x3f6fc4,
  clothHi: 0x6295e4,
  clothShade: 0x2c519a,
  belt: 0x6b4a2e,
  beltHi: 0x8a6442,
  pants: 0x2b3a66,
  boot: 0x33241a,
  gold: 0xe8c15a,
  white: 0xf2f4ff,

  grass: 0x4f8f52,
  grassHi: 0x63a866,
  grassShade: 0x3f7444,
  grassDark: 0x35603a,
  path: 0xa8895d,
  pathHi: 0xc0a077,
  pathShade: 0x8a6d47,
  water: 0x2f5f9e,
  waterHi: 0x4a86c8,
  waterFoam: 0x9dc4ef,
  tree: 0x2f6b3a,
  treeHi2: 0x469151,
  treeShade: 0x25532e,
  trunk: 0x5e4028,
  trunkHi: 0x7a5636,
  stone: 0x6f7390,
  stoneHi: 0x8b90ad,
  stoneShade: 0x565a7a,
  floor: 0x54587a,
  floorHi: 0x6a6f95,
  floorShade: 0x44486a,
  wall: 0x6a6e90,
  wallHi: 0x8489ad,
  wallShade: 0x52567a,
  wood: 0x7a5636,
  woodHi: 0x966c46,
  woodShade: 0x5b3f26,
  roof: 0x6b3b32,
  roofHi: 0x8a4f42,
  roofShade: 0x51291f,
  portal: 0x6fa8ff,
  portalHi: 0xa8ccff,
  portalShade: 0x2f5aa0,
  slime: 0x5fb86b,
  slimeHi: 0x8fe08f,
  slimeShade: 0x3f8f4b,
  wolf: 0x8a7f9e,
  wolfHi: 0xa89dbb,
  wolfShade: 0x655c7a,
  ghost: 0xa9b8e8,
  ghostHi: 0xd0dcf5,
  ghostShade: 0x7d8ec4,
  golem: 0x9a8163,
  golemHi: 0xb59a78,
  golemShade: 0x7a654b,
  boss: 0xb84a5a,
  bossHi: 0xd46a78,
  bossShade: 0x8a2f3f,
  robe: 0x6b5aa0,
  robeHi: 0x8a77c4,
  robeShade: 0x4f4279,
};

// ─────────────────────────── 像素画布 ───────────────────────────

class Pix {
  constructor(w, h) {
    this.w = w;
    this.h = h;
    this.px = new Array(w * h).fill(0);
  }
  idx(x, y) {
    return y * this.w + x;
  }
  inside(x, y) {
    return x >= 0 && y >= 0 && x < this.w && y < this.h;
  }
  set(x, y, color) {
    if (!this.inside(x, y)) return;
    this.px[this.idx(x, y)] = color;
  }
  get(x, y) {
    if (!this.inside(x, y)) return 0;
    return this.px[this.idx(x, y)];
  }
  rect(x, y, w, h, color) {
    for (let dy = 0; dy < h; dy++) for (let dx = 0; dx < w; dx++) this.set(x + dx, y + dy, color);
  }
  /** 竖向渐变矩形：上半 colorTop，下半 colorBottom */
  rectGrad(x, y, w, h, colorTop, colorBottom) {
    for (let dy = 0; dy < h; dy++) {
      const c = dy < h / 2 ? colorTop : colorBottom;
      for (let dx = 0; dx < w; dx++) this.set(x + dx, y + dy, c);
    }
  }
  ellipse(cx, cy, rx, ry, color) {
    for (let y = Math.floor(cy - ry); y <= Math.ceil(cy + ry); y++) {
      for (let x = Math.floor(cx - rx); x <= Math.ceil(cx + rx); x++) {
        const nx = (x - cx) / rx;
        const ny = (y - cy) / ry;
        if (nx * nx + ny * ny <= 1.02) this.set(x, y, color);
      }
    }
  }
  /** 圆顶：只画上半椭圆，用于史莱姆、大头 */
  dome(cx, cy, rx, ry, color) {
    for (let y = Math.floor(cy - ry); y <= cy; y++) {
      for (let x = Math.floor(cx - rx); x <= Math.ceil(cx + rx); x++) {
        const nx = (x - cx) / rx;
        const ny = (y - cy) / ry;
        if (nx * nx + ny * ny <= 1.02) this.set(x, y, color);
      }
    }
  }
  /** 把与透明像素相邻的边缘像素染成描边色 */
  outline(color) {
    const marks = [];
    for (let y = 0; y < this.h; y++) {
      for (let x = 0; x < this.w; x++) {
        if (this.get(x, y) !== 0) continue;
        const near =
          this.get(x - 1, y) ||
          this.get(x + 1, y) ||
          this.get(x, y - 1) ||
          this.get(x, y + 1);
        if (near && near !== color) marks.push([x, y]);
      }
    }
    for (const [x, y] of marks) this.set(x, y, color);
  }
  line(x0, y0, x1, y1, color) {
    let dx = Math.abs(x1 - x0);
    let dy = Math.abs(y1 - y0);
    let sx = x0 < x1 ? 1 : -1;
    let sy = y0 < y1 ? 1 : -1;
    let err = dx - dy;
    for (;;) {
      this.set(x0, y0, color);
      if (x0 === x1 && y0 === y1) break;
      const e2 = 2 * err;
      if (e2 > -dy) {
        err -= dy;
        x0 += sx;
      }
      if (e2 < dx) {
        err += dx;
        y0 += sy;
      }
    }
  }
  toTexture(g, key) {
    g.clear();
    for (let y = 0; y < this.h; y++) {
      for (let x = 0; x < this.w; x++) {
        const c = this.px[this.idx(x, y)];
        if (!c) continue;
        g.fillStyle(c, 1);
        g.fillRect(x, y, 1, 1);
      }
    }
    g.generateTexture(key, this.w, this.h);
  }
}

// ─────────────────────────── 主角 ───────────────────────────

function drawHero(dir, frame) {
  const p = new Pix(16, 16);
  const stepA = frame === 1 ? 1 : 0;

  // 影子
  p.ellipse(8, 14.5, 4, 1, 0x2a2f4a);

  // 腿 + 靴
  p.rect(5, 11, 2, 3 - stepA, C.pants);
  p.rect(9, 11, 2, 3 - (1 - stepA), C.pants);
  p.rect(5, 13 - stepA, 2, 1, C.boot);
  p.rect(9, 13 - (1 - stepA), 2, 1, C.boot);
  p.rect(4, 14 - stepA, 3, 1, C.boot);
  p.rect(9, 14 - (1 - stepA), 3, 1, C.boot);

  // 躯干（梯形：肩膀宽、下摆略收）
  p.rect(4, 8, 8, 4, C.cloth);
  p.rect(5, 7, 6, 1, C.cloth);
  p.rect(4, 11, 8, 1, C.clothShade);
  // 领口
  p.rect(6, 7, 4, 1, C.clothHi);
  // 腰带
  p.rect(4, 10, 8, 1, C.belt);
  p.rect(7, 10, 2, 1, C.gold);
  // 手臂
  p.rect(3, 8, 1, 3, C.cloth);
  p.rect(12, 8, 1, 3, C.clothShade);

  // 头
  p.ellipse(8, 5, 4.2, 4, C.skin);
  p.rect(4, 6, 8, 1, C.skinShade);

  if (dir === 'up') {
    p.ellipse(8, 4.2, 4.2, 3.6, C.hair);
    p.rect(4, 5, 8, 2, C.hair);
    p.rect(5, 4, 3, 1, C.hairHi);
  } else {
    // 头发：顶部帽子状 + 两侧鬓角
    p.ellipse(8, 3.6, 4.3, 3.4, C.hair);
    p.rect(4, 2, 8, 2, C.hair);
    p.rect(4, 3, 1, 3, C.hair);
    p.rect(11, 3, 1, 3, C.hair);
    p.rect(5, 2, 3, 1, C.hairHi);
    p.rect(9, 3, 2, 1, C.hairHi);
    if (dir === 'side') {
      p.set(10, 5, C.eye);
      p.set(11, 5, C.eye);
      p.set(12, 6, C.skinShade);
    } else {
      p.set(6, 5, C.eye);
      p.set(10, 5, C.eye);
      p.set(7, 7, C.skinShade);
      p.set(8, 7, C.skinShade);
      p.set(9, 7, C.skinShade);
    }
  }

  p.outline(C.ink);
  return p;
}

// ─────────────────────────── 怪物 ───────────────────────────

function drawSlime(frame) {
  const p = new Pix(16, 16);
  const squash = frame === 1 ? 1 : 0;
  p.ellipse(8, 14.5, 5, 1, 0x2a2f4a);
  // 身体：圆顶 + 底部
  p.dome(8, 12 + squash, 6, 6 - squash, C.slime);
  p.rect(2, 12 + squash, 12, 2, C.slime);
  // 高光
  p.ellipse(5.5, 8 + squash, 2, 1.4, C.slimeHi);
  p.set(4, 7 + squash, C.slimeHi);
  // 底部阴影
  p.rect(3, 13 + squash, 10, 1, C.slimeShade);
  // 眼睛
  p.rect(5, 9 + squash, 2, 2, C.ink);
  p.rect(9, 9 + squash, 2, 2, C.ink);
  p.set(5, 9 + squash, C.white);
  p.set(9, 9 + squash, C.white);
  // 嘴
  p.rect(7, 12 + squash, 2, 1, C.slimeShade);
  p.outline(C.ink);
  return p;
}

/**
 * 奶娃：照着参考形象画的——黄色梨形身体、没有脖子、头顶两只大绿眼、
 * 宽嘴、一大片白肚子、棕色手套，一只手举起来打招呼。
 * 两帧：抬手 / 落手，看起来像在扑腾。
 */
function drawBaby(frame) {
  const p = new Pix(16, 16);
  const up = frame === 1 ? 0 : 1; // 1 = 抬手那帧
  const Y = 0xf2cf3c;      // 主体黄
  const YH = 0xfbe27a;     // 高光
  const YS = 0xd2ad28;     // 暗部
  const BELLY = 0xf7efdb;  // 白肚子
  const EYE = 0x74b83f;    // 眼白偏绿
  const EYE_D = 0x2f4f1c;  // 瞳孔
  const GLOVE = 0x6b4a2f;  // 棕色手套
  const MOUTH = 0x9a7020;

  // 地面影子
  p.ellipse(8, 15, 4.4, 0.8, 0x2a2f4a);

  // 头：方中带圆，留一行额头在眼睛上方
  p.rect(5, 3, 6, 1, Y); // 顶上那行
  p.rect(4, 4, 8, 4, Y); // 脸（含额头）
  p.rect(5, 8, 6, 1, Y); // 下颌

  // 身体：往下越来越宽（梨形），和头连成一体
  p.rect(5, 9, 6, 1, Y);
  p.ellipse(8, 12, 5, 3, Y);

  // 右侧暗部与头顶高光
  p.rect(11, 10, 1, 3, YS);

  // 白肚子
  p.ellipse(8, 12.5, 3.2, 2.2, BELLY);

  // 两只大绿眼：贴在额下一格，中间留一格
  p.rect(5, 5, 2, 2, EYE);
  p.rect(9, 5, 2, 2, EYE);
  p.set(5, 5, EYE_D);
  p.set(9, 5, EYE_D);

  // 宽嘴：眼睛下方一条横线
  p.rect(6, 8, 4, 1, MOUTH);

  // 举起的左手（棕色手套，连着一小截手臂）
  if (up) {
    p.rect(2, 6, 2, 2, Y);
    p.rect(1, 5, 2, 2, GLOVE);
  } else {
    p.rect(2, 9, 2, 2, Y);
    p.rect(1, 9, 2, 2, GLOVE);
  }

  // 右手（贴着肚子）
  p.rect(12, 10, 1, 2, Y);
  p.set(12, 11, GLOVE);

  // 粗腿
  p.rect(4, 14, 3, 1, YS);
  p.rect(9, 14, 3, 1, YS);

  p.outline(C.ink);
  return p;
}

function drawWolf(frame) {
  const p = new Pix(16, 16);
  const bob = frame === 1 ? 1 : 0;
  p.ellipse(8, 14.5, 6, 1, 0x2a2f4a);
  // 身体
  p.ellipse(6, 9, 4.5, 3, C.wolf);
  p.rect(2, 8, 8, 3, C.wolf);
  // 背脊高光
  p.rect(3, 6, 6, 1, C.wolfHi);
  // 尾巴
  p.rect(0, 6 + bob, 2, 2, C.wolfShade);
  p.rect(0, 5 + bob, 1, 1, C.wolfShade);
  // 头
  p.ellipse(11.5, 6, 3.4, 3, C.wolf);
  // 耳朵
  p.rect(9, 1, 2, 3, C.wolfShade);
  p.rect(13, 1, 2, 3, C.wolfShade);
  p.set(10, 2, C.wolf);
  p.set(13, 2, C.wolf);
  // 口鼻
  p.rect(12, 7, 3, 2, C.wolf);
  p.rect(13, 8, 2, 1, C.wolfShade);
  // 眼睛
  p.rect(10, 5, 1, 1, 0xf0d585);
  p.rect(13, 5, 1, 1, 0xf0d585);
  // 腿
  p.rect(3, 11, 2, 2 + bob, C.wolfShade);
  p.rect(8, 11, 2, 2 + (1 - bob), C.wolfShade);
  p.outline(C.ink);
  return p;
}

function drawGhost(frame) {
  const p = new Pix(16, 16);
  const bob = frame === 1 ? 1 : 0;
  // 身体：圆顶 + 波浪下摆
  p.dome(8, 7 + bob, 5, 5, C.ghost);
  p.rect(3, 7 + bob, 10, 5, C.ghost);
  p.rect(3, 12 + bob, 2, 2, C.ghost);
  p.rect(6, 12 + bob, 2, 2, C.ghost);
  p.rect(9, 12 + bob, 2, 2, C.ghost);
  p.rect(11, 12 + bob, 2, 1, C.ghost);
  // 高光
  p.ellipse(6, 5 + bob, 2, 1.6, C.ghostHi);
  // 底部阴影
  p.rect(4, 10 + bob, 8, 1, C.ghostShade);
  // 眼睛（空洞）
  p.rect(5, 7 + bob, 2, 3, C.ink);
  p.rect(9, 7 + bob, 2, 3, C.ink);
  p.set(5, 7 + bob, C.ghostHi);
  p.set(9, 7 + bob, C.ghostHi);
  // 身上的积分号
  p.set(8, 11 + bob, C.ghostHi);
  p.set(8, 12 + bob, C.ghostHi);
  p.set(7, 10 + bob, C.ghostHi);
  p.outline(0x2a3352);
  return p;
}

function drawGolem(frame) {
  const p = new Pix(16, 16);
  const lift = frame === 1 ? 1 : 0;
  p.ellipse(8, 14.5, 6, 1, 0x2a2f4a);
  // 躯干：石块
  p.rect(3, 5, 10, 8, C.golem);
  p.rect(4, 4, 8, 1, C.golem);
  // 头（低矮）
  p.rect(5, 1, 6, 3, C.golem);
  p.rect(6, 0, 4, 1, C.golemShade);
  // 明暗
  p.rect(3, 5, 1, 8, C.golemHi);
  p.rect(12, 5, 1, 8, C.golemShade);
  p.rect(3, 12, 10, 1, C.golemShade);
  // 眼睛
  p.rect(6, 2, 1, 1, 0xffb347);
  p.rect(9, 2, 1, 1, 0xffb347);
  // 手臂
  p.rect(1, 6 - lift, 2, 4, C.golemShade);
  p.rect(13, 6 + lift, 2, 4, C.golemShade);
  // 裂纹
  p.set(6, 7, 0x5f4b34);
  p.set(7, 8, 0x5f4b34);
  p.set(9, 6, 0x5f4b34);
  p.set(10, 9, 0x5f4b34);
  p.outline(C.ink);
  return p;
}

function drawBoss(frame) {
  const S = 24;
  const p = new Pix(S, S);
  const lift = frame === 1 ? 1 : 0;
  p.ellipse(12, 22, 8, 1.6, 0x2a2f4a);
  // 披风
  p.rect(3, 8, 18, 13, C.bossShade);
  p.rect(4, 9, 16, 11, C.boss);
  // 身体
  p.rect(7, 10, 10, 10, C.bossShade);
  // 头
  p.ellipse(12, 6, 6, 5, C.boss);
  p.ellipse(12, 4, 6, 3, C.bossHi);
  // 角
  p.rect(4, 0, 2, 6, C.white);
  p.rect(18, 0, 2, 6, C.white);
  p.rect(3, 0, 1, 3, C.ink);
  p.rect(20, 0, 1, 3, C.ink);
  // 眼睛
  p.rect(9, 5, 2, 2, 0xffe08a);
  p.rect(13, 5, 2, 2, 0xffe08a);
  p.set(9, 5, C.white);
  p.set(13, 5, C.white);
  // 嘴
  p.rect(10, 9, 4, 1, C.ink);
  // 胸前符号
  p.rect(11, 13 - lift, 2, 5, 0xffe08a);
  p.rect(9, 14 - lift, 6, 1, 0xffe08a);
  // 手臂
  p.rect(4, 11, 3, 6, C.bossShade);
  p.rect(17, 11, 3, 6, C.bossShade);
  p.outline(C.ink);
  return p;
}

function drawBat(frame) {
  const p = new Pix(16, 16);
  const flap = frame === 1 ? 1 : 0;
  p.ellipse(8, 15, 4, 1, 0x2a2f4a);
  // 翅膀
  p.rect(0, 4 + flap, 5, 3, 0x4a3f6b);
  p.rect(1, 3 + flap, 3, 1, 0x4a3f6b);
  p.rect(11, 4 + flap, 5, 3, 0x4a3f6b);
  p.rect(12, 3 + flap, 3, 1, 0x4a3f6b);
  p.set(2, 6 + flap, 0x7a6ba8);
  p.set(13, 6 + flap, 0x7a6ba8);
  // 身体
  p.ellipse(8, 9, 3, 4, 0x5a4a7d);
  p.ellipse(8, 7, 3, 3, 0x7a6ba8);
  // 耳朵
  p.rect(5, 2, 1, 2, 0x4a3f6b);
  p.rect(10, 2, 1, 2, 0x4a3f6b);
  // 眼睛
  p.rect(6, 7, 1, 1, 0xff6b6b);
  p.rect(9, 7, 1, 1, 0xff6b6b);
  // 牙
  p.set(7, 11, C.white);
  p.set(8, 11, C.white);
  p.outline(C.ink);
  return p;
}

function drawWraith(frame) {
  const p = new Pix(16, 16);
  const bob = frame === 1 ? 1 : 0;
  // 破碎下摆
  p.dome(8, 7 + bob, 5, 5, 0x3a3352);
  p.rect(3, 7 + bob, 10, 5, 0x3a3352);
  p.rect(3, 12 + bob, 2, 2, 0x3a3352);
  p.rect(6, 13 + bob, 2, 1, 0x3a3352);
  p.rect(10, 12 + bob, 2, 2, 0x3a3352);
  // 内层
  p.ellipse(8, 8 + bob, 3.5, 4, 0x584f7a);
  p.ellipse(7, 6 + bob, 2, 1.6, 0x7a6ba8);
  // 兜帽
  p.ellipse(8, 4 + bob, 4.2, 3.4, 0x2a2440);
  p.rect(4, 4 + bob, 8, 1, 0x2a2440);
  // 眼睛
  p.rect(6, 5 + bob, 2, 1, 0xff6b6b);
  p.rect(9, 5 + bob, 2, 1, 0xff6b6b);
  p.outline(0x14182e);
  return p;
}

function drawStoneLord(frame) {
  const S = 20;
  const p = new Pix(S, S);
  const lift = frame === 1 ? 1 : 0;
  p.ellipse(10, 18.5, 7, 1.6, 0x2a2f4a);
  // 身躯
  p.rect(4, 6, 12, 10, 0x6b6480);
  p.rect(5, 5, 10, 1, 0x6b6480);
  // 头
  p.rect(6, 1, 8, 4, 0x6b6480);
  p.rect(7, 0, 6, 1, 0x544e68);
  // 明暗
  p.rect(4, 6, 1, 10, 0x8a83a3);
  p.rect(15, 6, 1, 10, 0x544e68);
  p.rect(4, 15, 12, 1, 0x544e68);
  // 眼睛
  p.rect(7, 2, 2, 1, 0xffd782);
  p.rect(11, 2, 2, 1, 0xffd782);
  // 手臂
  p.rect(1, 7 - lift, 3, 6, 0x544e68);
  p.rect(16, 7 + lift, 3, 6, 0x544e68);
  // 胸前裂纹
  p.line(9, 8, 10, 13, 0x3d3850);
  p.line(12, 9, 11, 12, 0x3d3850);
  p.outline(C.ink);
  return p;
}

// ─────────────────────────── 宝箱与可交互物 ───────────────────────────

function drawChest(open) {
  const p = new Pix(16, 16);
  p.ellipse(8, 15, 7, 1.4, 0x2a2f4a);
  // 箱体
  p.rect(2, 8, 12, 6, C.wood);
  p.rect(2, 8, 12, 1, C.woodHi);
  p.rect(2, 13, 12, 1, C.woodShade);
  // 金属包边
  p.rect(4, 8, 2, 6, 0x8a7a5a);
  p.rect(10, 8, 2, 6, 0x8a7a5a);
  p.rect(2, 11, 12, 1, 0x6f6248);
  // 锁扣
  p.rect(7, 9, 2, 2, C.gold);
  p.set(8, 9, 0xfff0b0);

  if (open) {
    p.rect(2, 2, 12, 3, C.woodShade);
    p.rect(2, 2, 12, 1, C.woodHi);
    p.rect(4, 2, 2, 3, 0x8a7a5a);
    p.rect(10, 2, 2, 3, 0x8a7a5a);
    p.rect(3, 6, 10, 2, 0xffe08a);
    p.rect(4, 5, 8, 1, 0xfff3c4);
  } else {
    p.rect(2, 5, 12, 3, C.wood);
    p.rect(2, 5, 12, 1, C.woodHi);
    p.rect(4, 5, 2, 3, 0x8a7a5a);
    p.rect(10, 5, 2, 3, 0x8a7a5a);
    p.rect(7, 4, 2, 1, C.gold);
  }
  p.outline(C.ink);
  return p;
}

function drawScroll() {
  const p = new Pix(16, 16);
  p.ellipse(8, 15, 5, 1.2, 0x2a2f4a);
  p.rect(3, 4, 10, 9, 0xf2e3bf);
  p.rect(3, 4, 10, 1, 0xfff6dc);
  p.rect(2, 3, 2, 11, C.wood);
  p.rect(12, 3, 2, 11, C.wood);
  p.rect(2, 3, 2, 1, C.woodHi);
  p.rect(12, 3, 2, 1, C.woodHi);
  p.rect(5, 6, 6, 1, 0x8a7a5a);
  p.rect(5, 8, 5, 1, 0x8a7a5a);
  p.rect(5, 10, 6, 1, 0x8a7a5a);
  p.rect(7, 11, 2, 3, 0xb84a5a);
  p.outline(C.ink);
  return p;
}

function drawLog() {
  const p = new Pix(16, 16);
  p.ellipse(8, 15, 6, 1.2, 0x2a2f4a);
  p.rect(3, 6, 10, 8, 0xe8dcc0);
  p.rect(3, 6, 10, 1, 0xfff6dc);
  p.rect(4, 9, 8, 1, 0xa89a80);
  p.rect(4, 11, 7, 1, 0xa89a80);
  p.rect(2, 4, 12, 3, 0x5b6fa8);
  p.rect(2, 4, 12, 1, 0x7d92cc);
  p.rect(6, 3, 4, 1, 0x5b6fa8);
  p.outline(C.ink);
  return p;
}

function drawMountaineer() {
  const p = new Pix(16, 16);
  p.ellipse(8, 14.5, 4, 1, 0x2a2f4a);
  p.rect(5, 11, 2, 3, 0x4a3a2a);
  p.rect(9, 11, 2, 3, 0x4a3a2a);
  p.rect(2, 7, 4, 5, 0x7a5636);
  p.rect(2, 7, 4, 1, 0x966c46);
  p.rect(3, 9, 2, 1, 0xc9a06a);
  p.rect(5, 7, 7, 5, 0x2f6b52);
  p.rect(5, 7, 7, 1, 0x469151);
  p.rect(5, 11, 7, 1, 0x25533e);
  p.ellipse(8, 4.6, 3.8, 3.4, C.skin);
  p.rect(4, 1, 9, 2, 0x8a6a3a);
  p.rect(3, 2, 11, 1, 0xa8844a);
  p.set(6, 5, C.eye);
  p.set(10, 5, C.eye);
  p.rect(13, 6, 1, 8, 0x966c46);
  p.outline(C.ink);
  return p;
}

// ─────────────────────────── NPC ───────────────────────────

function drawNpc(kind) {
  const p = new Pix(16, 16);
  p.ellipse(8, 14.5, 4, 1, 0x2a2f4a);

  if (kind === 'stele') {
    p.rect(4, 2, 8, 12, C.stone);
    p.rect(5, 1, 6, 1, C.stoneHi);
    p.rect(4, 2, 1, 12, C.stoneHi);
    p.rect(11, 2, 1, 12, C.stoneShade);
    p.rect(4, 13, 8, 1, C.stoneShade);
    // 刻痕
    p.rect(6, 5, 1, 4, 0xdfe6ff);
    p.rect(7, 4, 3, 1, 0xdfe6ff);
    p.rect(6, 9, 4, 1, 0xdfe6ff);
    p.outline(C.ink);
    return p;
  }

  // 长袍
  p.rect(4, 7, 8, 7, C.robe);
  p.rect(3, 12, 10, 2, C.robe);
  p.rect(4, 7, 8, 1, C.robeHi);
  p.rect(4, 12, 10, 1, C.robeShade);
  // 头
  p.ellipse(8, 5, 4, 3.6, C.skin);
  p.ellipse(8, 3.4, 4, 3, C.hair);
  p.set(6, 5, C.eye);
  p.set(10, 5, C.eye);
  // 胡须
  p.rect(6, 7, 4, 1, C.white);

  if (kind === 'scholar') {
    // 尖顶帽
    p.rect(4, 0, 8, 2, C.robeShade);
    p.rect(6, -1 + 1, 4, 1, C.robeShade);
    p.rect(7, 0, 2, 1, C.robeHi);
  }
  p.outline(C.ink);
  return p;
}

// ─────────────────────────── 地形 ───────────────────────────

function hash(x, y) {
  let h = x * 374761393 + y * 668265263;
  h = (h ^ (h >> 13)) * 1274126177;
  return ((h ^ (h >> 16)) >>> 0) / 4294967296;
}

function tileGrass(variant) {
  const p = new Pix(16, 16);
  p.rect(0, 0, 16, 16, C.grass);
  for (let y = 0; y < 16; y++) {
    for (let x = 0; x < 16; x++) {
      const r = hash(x + variant * 31, y + variant * 17);
      if (r > 0.82) p.set(x, y, C.grassShade);
      else if (r > 0.72) p.set(x, y, C.grassHi);
    }
  }
  // 草叶
  const tufts = variant === 0 ? [[3, 5], [11, 9], [7, 13]] : variant === 1 ? [[5, 3], [13, 12], [2, 11]] : [[9, 4], [4, 8], [12, 6]];
  for (const [x, y] of tufts) {
    p.set(x, y, C.grassDark);
    p.set(x, y - 1, C.grassHi);
    p.set(x + 1, y, C.grassDark);
  }
  return p;
}

function tilePath() {
  const p = new Pix(16, 16);
  p.rect(0, 0, 16, 16, C.path);
  for (let y = 0; y < 16; y++) {
    for (let x = 0; x < 16; x++) {
      const r = hash(x + 7, y + 13);
      if (r > 0.88) p.set(x, y, C.pathShade);
      else if (r > 0.8) p.set(x, y, C.pathHi);
    }
  }
  // 小石子
  p.set(3, 4, C.pathShade);
  p.set(4, 4, C.pathShade);
  p.set(11, 9, C.pathShade);
  p.set(7, 12, C.pathShade);
  // 上边缘阴影，让路面有厚度
  p.rect(0, 0, 16, 1, C.pathShade);
  return p;
}

function tileTree(variant) {
  const p = new Pix(16, 16);
  p.rect(0, 0, 16, 16, C.grass);
  // 草地细节
  for (let x = 0; x < 16; x++) if (hash(x, variant + 3) > 0.6) p.set(x, 15, C.grassShade);
  // 影子
  p.ellipse(8, 14, 5, 1.5, C.grassDark);
  // 树干
  p.rect(7, 9, 2, 5, C.trunk);
  p.rect(7, 9, 1, 5, C.trunkHi);
  // 树冠：三层，越上越亮
  p.ellipse(8, 7, 6, 5, C.treeShade);
  p.ellipse(7.5, 6, 5.5, 4.5, C.tree);
  p.ellipse(6.5, 4.5, 4, 3, C.treeHi2);
  // 点缀
  p.set(4, 6, C.treeShade);
  p.set(11, 8, C.treeShade);
  p.set(9, 3, C.treeHi2);
  if (variant === 1) {
    p.set(5, 9, C.treeShade);
    p.set(10, 6, C.treeHi2);
  }
  p.outline(0x1d3f26);
  return p;
}

function tileBush() {
  const p = new Pix(16, 16);
  p.rect(0, 0, 16, 16, C.grass);
  p.ellipse(8, 12, 4.5, 2, C.grassDark);
  p.ellipse(7, 10.5, 4, 3.2, C.tree);
  p.ellipse(6, 9.5, 2.5, 2, C.grassHi);
  p.set(10, 11, C.grassDark);
  p.outline(0x1d3f26);
  return p;
}

function baseFill(p, base) {
  if (base === 'stone') {
    p.rect(0, 0, 16, 16, C.floor);
    for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) {
      const r = hash(x + 11, y + 3);
      if (r > 0.88) p.set(x, y, C.floorShade);
      else if (r > 0.8) p.set(x, y, C.floorHi);
    }
    p.rect(0, 7, 16, 1, C.floorShade);
    p.rect(11, 8, 1, 8, C.floorShade);
  } else {
    p.rect(0, 0, 16, 16, C.grass);
    for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) {
      if (hash(x, y) > 0.85) p.set(x, y, C.grassShade);
    }
  }
}

function tileRock(base) {
  const p = new Pix(16, 16);
  baseFill(p, base);
  if (base !== 'stone') p.ellipse(8, 13, 4.5, 1.6, C.grassDark);
  p.ellipse(8, 10, 4.5, 3.5, C.stone);
  p.ellipse(7, 9, 3, 2.4, C.stoneHi);
  p.rect(5, 12, 6, 1, C.stoneShade);
  p.set(10, 8, C.stoneShade);
  p.outline(0x2f3348);
  return p;
}

function tileFlower() {
  const p = tileGrass(1);
  const spots = [[3, 4], [11, 8], [7, 12], [13, 3]];
  for (const [x, y] of spots) {
    p.set(x, y, C.white);
    p.set(x + 1, y, C.gold);
    p.set(x, y + 1, C.gold);
  }
  return p;
}

function tileWater() {
  const p = new Pix(16, 16);
  p.rect(0, 0, 16, 16, C.water);
  for (let y = 0; y < 16; y++) {
    for (let x = 0; x < 16; x++) {
      if (hash(x, y) > 0.9) p.set(x, y, C.waterHi);
    }
  }
  // 波纹
  p.rect(2, 4, 5, 1, C.waterHi);
  p.rect(9, 8, 5, 1, C.waterHi);
  p.rect(4, 12, 4, 1, C.waterHi);
  // 顶部浪花
  p.rect(0, 0, 16, 1, C.waterFoam);
  return p;
}

function tileFloor() {
  const p = new Pix(16, 16);
  p.rect(0, 0, 16, 16, C.floor);
  for (let y = 0; y < 16; y++) {
    for (let x = 0; x < 16; x++) {
      const r = hash(x + 3, y + 5);
      if (r > 0.88) p.set(x, y, C.floorShade);
      else if (r > 0.8) p.set(x, y, C.floorHi);
    }
  }
  // 砖缝
  p.rect(0, 7, 16, 1, C.floorShade);
  p.rect(7, 0, 1, 7, C.floorShade);
  p.rect(11, 8, 1, 8, C.floorShade);
  return p;
}

function tileWall() {
  const p = new Pix(16, 16);
  p.rect(0, 0, 16, 16, C.wallShade);
  const bricks = [
    [1, 1, 6, 5],
    [9, 1, 6, 5],
    [1, 8, 4, 6],
    [7, 8, 8, 6],
  ];
  for (const [x, y, w, h] of bricks) {
    p.rect(x, y, w, h, C.wall);
    p.rect(x, y, w, 1, C.wallHi);
  }
  // 苔藓
  for (let x = 0; x < 16; x++) if (hash(x, 99) > 0.7) p.set(x, 14, 0x4c6e4a);
  p.outline(C.ink);
  return p;
}

function tileHouse() {
  const p = new Pix(16, 16);
  p.rect(0, 0, 16, 16, C.wood);
  // 木板横纹
  for (let y = 2; y < 16; y += 4) p.rect(0, y, 16, 1, C.woodShade);
  p.rect(0, 0, 16, 1, C.woodHi);
  // 窗
  p.rect(4, 5, 5, 4, C.woodShade);
  p.rect(5, 6, 3, 2, 0xf0d890);
  p.set(5, 6, C.white);
  return p;
}

function tileHouseRoof() {
  const p = new Pix(16, 16);
  p.rect(0, 0, 16, 16, C.roof);
  // 瓦片
  for (let y = 3; y < 16; y += 3) {
    p.rect(0, y, 16, 1, C.roofShade);
    for (let x = (y % 2) * 3; x < 16; x += 6) p.rect(x, y + 1, 1, 2, C.roofShade);
  }
  p.rect(0, 3, 16, 2, C.roofHi);
  p.rect(0, 0, 16, 3, C.roofShade);
  p.outline(C.ink);
  return p;
}

function tileDoor() {
  const p = new Pix(16, 16);
  p.rect(0, 0, 16, 16, C.woodShade);
  p.rect(2, 1, 12, 15, C.wood);
  p.rect(2, 1, 12, 1, C.woodHi);
  p.rect(2, 8, 12, 1, C.woodShade);
  p.rect(11, 7, 1, 2, C.gold);
  p.outline(C.ink);
  return p;
}

function tileFence() {
  const p = new Pix(16, 16);
  p.rect(0, 0, 16, 16, C.grass);
  p.rect(0, 6, 16, 2, C.wood);
  p.rect(0, 6, 16, 1, C.woodHi);
  p.rect(2, 3, 2, 9, C.wood);
  p.rect(11, 3, 2, 9, C.wood);
  p.outline(C.ink);
  return p;
}

function tileSign() {
  const p = new Pix(16, 16);
  p.rect(0, 0, 16, 16, C.grass);
  p.rect(7, 8, 2, 7, C.trunk);
  p.rect(1, 3, 14, 6, C.wood);
  p.rect(1, 3, 14, 1, C.woodHi);
  p.rect(1, 8, 14, 1, C.woodShade);
  p.rect(4, 5, 8, 1, C.woodShade);
  p.rect(4, 6, 5, 1, C.woodShade);
  p.outline(C.ink);
  return p;
}

function tilePortal(frame) {
  const p = new Pix(16, 16);
  p.rect(0, 0, 16, 16, C.grass);
  const inset = frame === 0 ? 2 : 3;
  p.rect(inset, inset, 16 - inset * 2, 16 - inset * 2, C.portalShade);
  p.rect(inset + 1, inset + 1, 16 - inset * 2 - 2, 16 - inset * 2 - 2, C.portal);
  p.rect(inset + 2, inset + 2, 16 - inset * 2 - 4, 3, C.portalHi);
  if (frame === 0) {
    p.rect(5, 6, 6, 1, C.white);
    p.rect(7, 4, 2, 9, C.white);
  } else {
    p.rect(4, 7, 8, 2, C.white);
    p.rect(7, 5, 2, 7, C.white);
  }
  p.outline(C.ink);
  return p;
}

// ─────────────────────────── 导出 ───────────────────────────

export const TEX = {
  grass: ['tile_grass_0', 'tile_grass_1', 'tile_grass_2'],
  flower: 'tile_flower',
  path: 'tile_path',
  water: 'tile_water',
  tree: ['tile_tree_0', 'tile_tree_1'],
  bush: 'tile_bush',
  rock: 'tile_rock',
  floor: 'tile_floor',
  wall: 'tile_wall',
  house: 'tile_house',
  houseRoof: 'tile_house_roof',
  door: 'tile_door',
  fence: 'tile_fence',
  sign: 'tile_sign',
  portal: ['tile_portal_0', 'tile_portal_1'],
};

export function createAllTextures(scene) {
  const g = scene.make.graphics({ x: 0, y: 0, add: false });

  // 地形
  for (let v = 0; v < 3; v++) tileGrass(v).toTexture(g, TEX.grass[v]);
  tileFlower().toTexture(g, TEX.flower);
  tilePath().toTexture(g, TEX.path);
  tileWater().toTexture(g, TEX.water);
  for (let v = 0; v < 2; v++) tileTree(v).toTexture(g, TEX.tree[v]);
  tileBush().toTexture(g, TEX.bush);
  tileRock('grass').toTexture(g, 'tile_rock_grass');
  tileRock('stone').toTexture(g, 'tile_rock_stone');
  tileFloor().toTexture(g, TEX.floor);
  tileWall().toTexture(g, TEX.wall);
  tileHouse().toTexture(g, TEX.house);
  tileHouseRoof().toTexture(g, TEX.houseRoof);
  tileDoor().toTexture(g, TEX.door);
  tileFence().toTexture(g, TEX.fence);
  tileSign().toTexture(g, TEX.sign);
  for (let v = 0; v < 2; v++) tilePortal(v).toTexture(g, TEX.portal[v]);

  // 角色
  for (const dir of ['down', 'up', 'side']) {
    for (let f = 0; f < 2; f++) drawHero(dir, f).toTexture(g, `hero_${dir}_${f}`);
  }
  for (let f = 0; f < 2; f++) {
    drawSlime(f).toTexture(g, `slime_${f}`);
    drawWolf(f).toTexture(g, `wolf_${f}`);
    drawGhost(f).toTexture(g, `ghost_${f}`);
    drawGolem(f).toTexture(g, `golem_${f}`);
    drawBoss(f).toTexture(g, `boss_${f}`);
    drawBat(f).toTexture(g, `bat_${f}`);
    drawWraith(f).toTexture(g, `wraith_${f}`);
    drawStoneLord(f).toTexture(g, `stonelord_${f}`);
    drawBaby(f).toTexture(g, `baby_${f}`);
  }
  drawNpc('scholar').toTexture(g, 'npc_scholar');
  drawNpc('traveler').toTexture(g, 'npc_traveler');
  drawNpc('stele').toTexture(g, 'npc_stele');
  drawMountaineer().toTexture(g, 'npc_mountaineer');

  // 宝箱与可交互物（v3.1）
  drawChest(false).toTexture(g, 'chest_closed');
  drawChest(true).toTexture(g, 'chest_open');
  drawScroll().toTexture(g, 'obj_scroll');
  drawLog().toTexture(g, 'obj_log');

  g.destroy();
}

/** 地图字符 → 贴图 key（带一点确定性变化，避免整片草地一模一样） */
export function tileTextureFor(ch, x, y, theme) {
  const stone = theme === 'ruins' || theme === 'mountains';
  switch (ch) {
    case '#':
      return TEX.tree[(x * 3 + y) % 2];
    case ',':
      return TEX.flower;
    case '=':
      return TEX.path;
    case '~':
      return TEX.water;
    case 'r':
      return stone ? 'tile_rock_stone' : 'tile_rock_grass';
    case 's':
      return TEX.floor;
    case 'W':
      return TEX.wall;
    case 'H':
      return TEX.house;
    case 'D':
      return TEX.door;
    case 'b':
      return TEX.bush;
    case 'f':
      return TEX.fence;
    case 'g':
      return TEX.sign;
    case 'P':
      return TEX.portal[(x + y) % 2];
    default:
      return TEX.grass[(x * 7 + y * 3) % 3];
  }
}
