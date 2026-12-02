/**
 * 程序化像素美术。
 *
 * 所有贴图都在运行时用 Graphics 逐像素绘制，再 generateTexture 成贴图，
 * 不引入任何外部图片素材，也不用渐变 —— 保持低分辨率、硬边缘的像素观感。
 */

export const TILE = 16;
export const PX = 2; // 屏幕上 1 像素 = 2 个画布像素

const C = {
  ink: 0x14182e,
  inkSoft: 0x232a4a,
  hair: 0x5f3a22,
  hairDark: 0x452a18,
  skin: 0xf2c9a0,
  skinDark: 0xd9a877,
  cloth: 0x4a7fd4,
  clothLight: 0x7fb0f0,
  clothDark: 0x2f5aa0,
  pants: 0x2b3a66,
  boot: 0x33241a,
  eye: 0x1a1a2e,
  grass: 0x4f8f52,
  grassDark: 0x437a46,
  grassLight: 0x5ba05e,
  flower: 0xe8c15a,
  path: 0x9c7f57,
  pathDark: 0x866a47,
  water: 0x2f5f9e,
  waterLight: 0x4a82c4,
  tree: 0x2f6b3a,
  treeDark: 0x25532e,
  treeLight: 0x3d8449,
  stone: 0x6f7390,
  stoneDark: 0x5a5e7a,
  stoneLight: 0x8b90ad,
  floor: 0x54587a,
  floorDark: 0x484c6c,
  wall: 0x6a6e90,
  wallDark: 0x565a7a,
  wood: 0x7a5636,
  woodDark: 0x5e4028,
  door: 0x4a3524,
  portal: 0x6fa8ff,
  portalDark: 0x2f5aa0,
  slime: 0x5fb86b,
  slimeDark: 0x3f8f4b,
  slimeLight: 0x8fe08f,
  wolf: 0x8a7f9e,
  wolfDark: 0x655c7a,
  ghost: 0xa9b8e8,
  ghostDark: 0x7d8ec4,
  golem: 0x9a8163,
  golemDark: 0x7a654b,
  boss: 0xb84a5a,
  bossDark: 0x8a2f3f,
  gold: 0xe8c15a,
  robe: 0x6b5aa0,
  robeLight: 0x8a77c4,
  white: 0xf2f4ff,
};

function draw(g, key, w, h, fn) {
  g.clear();
  fn(g);
  g.generateTexture(key, w, h);
}

const rect = (g, color, x, y, w = 1, h = 1) => {
  g.fillStyle(color, 1);
  g.fillRect(x, y, w, h);
};

// ─────────────────────────── 地形 ───────────────────────────

function tileGrass(g, variant = 0) {
  rect(g, C.grass, 0, 0, TILE, TILE);
  // 杂色草叶
  const seeds = variant === 0
    ? [[2, 3], [7, 1], [11, 6], [4, 10], [13, 12], [8, 13]]
    : [[5, 2], [1, 7], [9, 9], [12, 3], [3, 13], [14, 8]];
  for (const [x, y] of seeds) {
    rect(g, C.grassDark, x, y, 2, 1);
  }
  for (const [x, y] of seeds.slice(0, 3)) {
    rect(g, C.grassLight, x, y + 1, 1, 1);
  }
}

function tileFlower(g) {
  tileGrass(g, 1);
  const flowers = [[3, 4], [11, 8], [6, 12]];
  for (const [x, y] of flowers) {
    rect(g, C.flower, x, y, 2, 2);
    rect(g, 0xf0e0a0, x, y, 1, 1);
  }
}

function tilePath(g) {
  rect(g, C.path, 0, 0, TILE, TILE);
  const dots = [[1, 2], [6, 5], [11, 1], [3, 9], [13, 7], [8, 12], [4, 14]];
  for (const [x, y] of dots) rect(g, C.pathDark, x, y, 2, 1);
  rect(g, 0xb09670, 9, 4, 1, 1);
}

function tileWater(g) {
  rect(g, C.water, 0, 0, TILE, TILE);
  for (let y = 2; y < TILE; y += 5) {
    rect(g, C.waterLight, 2, y, 6, 1);
    rect(g, C.waterLight, 9, y + 2, 5, 1);
  }
}

function tileTree(g) {
  // 草地底 + 深色阴影
  rect(g, C.grass, 0, 0, TILE, TILE);
  rect(g, C.grassDark, 2, 13, 12, 2);
  // 树干
  rect(g, C.woodDark, 7, 10, 2, 5);
  // 树冠（分层硬边）
  rect(g, C.treeDark, 3, 3, 10, 8);
  rect(g, C.tree, 2, 4, 12, 6);
  rect(g, C.tree, 4, 2, 8, 2);
  rect(g, C.treeLight, 4, 4, 4, 3);
  rect(g, C.treeLight, 9, 3, 3, 2);
  rect(g, C.treeDark, 2, 9, 12, 2);
}

function tileRock(g) {
  rect(g, C.grass, 0, 0, TILE, TILE);
  rect(g, C.stoneDark, 3, 6, 10, 7);
  rect(g, C.stone, 4, 5, 8, 7);
  rect(g, C.stoneLight, 5, 6, 3, 2);
  rect(g, C.stoneDark, 9, 9, 3, 2);
}

function tileFloor(g) {
  rect(g, C.floor, 0, 0, TILE, TILE);
  rect(g, C.floorDark, 0, 7, TILE, 1);
  rect(g, C.floorDark, 7, 0, 1, 7);
  rect(g, C.floorDark, 11, 8, 1, 8);
  rect(g, 0x60648a, 1, 1, 3, 3);
}

function tileWall(g) {
  rect(g, C.wallDark, 0, 0, TILE, TILE);
  // 砖块
  rect(g, C.wall, 1, 1, 6, 5);
  rect(g, C.wall, 9, 1, 6, 5);
  rect(g, C.wall, 1, 8, 4, 6);
  rect(g, C.wall, 6, 8, 9, 6);
  rect(g, C.stoneLight, 1, 1, 6, 1);
  rect(g, C.stoneLight, 9, 1, 6, 1);
  rect(g, C.stoneLight, 1, 8, 4, 1);
}

function tileHouse(g) {
  rect(g, C.woodDark, 0, 0, TILE, TILE);
  rect(g, C.wood, 1, 1, 14, 14);
  for (let y = 4; y < 15; y += 4) rect(g, C.woodDark, 1, y, 14, 1);
  rect(g, 0x8a6442, 3, 2, 9, 1);
}

function tileHouseRoof(g) {
  rect(g, 0x4a2f1e, 0, 0, TILE, TILE);
  rect(g, 0x6b4529, 1, 4, 14, 12);
  // 瓦片横纹
  for (let y = 5; y < 16; y += 3) rect(g, 0x4a2f1e, 1, y, 14, 1);
  rect(g, 0x8a5c3a, 1, 4, 14, 1);
  rect(g, 0x2f1d12, 1, 0, 14, 3);
}

function tileDoor(g) {
  rect(g, C.woodDark, 0, 0, TILE, TILE);
  rect(g, C.door, 2, 2, 12, 14);
  rect(g, C.wood, 3, 3, 10, 12);
  rect(g, C.woodDark, 3, 9, 10, 1);
  rect(g, 0xe8c15a, 11, 8, 1, 2);
}

function tilePortal(g, frame) {
  rect(g, C.grassDark, 0, 0, TILE, TILE);
  const inset = frame === 0 ? 2 : 3;
  rect(g, C.portalDark, inset, inset, TILE - inset * 2, TILE - inset * 2);
  rect(g, C.portal, inset + 1, inset + 1, TILE - inset * 2 - 2, TILE - inset * 2 - 2);
  if (frame === 0) {
    rect(g, C.white, 5, 5, 6, 1);
    rect(g, C.white, 7, 4, 2, 8);
  } else {
    rect(g, C.white, 4, 7, 8, 2);
    rect(g, C.white, 7, 4, 2, 8);
  }
}

// ─────────────────────────── 角色 ───────────────────────────

function drawHero(g, dir, frame) {
  g.clear();
  const cx = 8;
  // 影子
  rect(g, 0x2a2f4a, cx - 4, 14, 8, 1);

  // 腿（行走时交替）
  const legOffset = frame === 0 ? 0 : 1;
  rect(g, C.pants, cx - 3, 11 - legOffset, 2, 4);
  rect(g, C.pants, cx + 1, 11 - (1 - legOffset), 2, 4);
  rect(g, C.boot, cx - 4, 14 - legOffset, 3, 1);
  rect(g, C.boot, cx + 1, 14 - (1 - legOffset), 3, 1);

  // 身体
  rect(g, C.ink, cx - 4, 6, 8, 6);
  rect(g, C.cloth, cx - 3, 7, 6, 5);
  rect(g, C.clothLight, cx - 3, 7, 6, 1);
  rect(g, C.clothDark, cx - 3, 10, 6, 1);

  // 头
  rect(g, C.ink, cx - 4, 1, 8, 6);
  rect(g, C.skin, cx - 3, 2, 6, 4);

  if (dir === 'up') {
    // 背面：整块头发
    rect(g, C.hair, cx - 4, 1, 8, 5);
    rect(g, C.hairDark, cx - 4, 4, 8, 2);
  } else {
    // 正面 / 侧面：头发 + 眼睛
    rect(g, C.hair, cx - 4, 0, 8, 3);
    rect(g, C.hairDark, cx - 4, 2, 3, 1);
    rect(g, C.hairDark, cx + 1, 2, 3, 1);
    if (dir === 'side') {
      rect(g, C.eye, cx + 1, 3, 1, 2);
      rect(g, C.skinDark, cx + 3, 4, 1, 1);
    } else {
      rect(g, C.eye, cx - 2, 3, 1, 2);
      rect(g, C.eye, cx + 1, 3, 1, 2);
      rect(g, C.skinDark, cx, 5, 2, 1);
    }
  }

  // 手臂
  if (dir !== 'up') {
    rect(g, C.clothLight, cx - 4, 7, 1, 4);
    rect(g, C.clothLight, cx + 3, 7, 1, 4);
  }

  // 围巾（能力标识）
  rect(g, C.gold, cx - 3, 6, 6, 1);
}

function drawSlime(g, frame) {
  g.clear();
  const squash = frame === 0 ? 0 : 1;
  rect(g, 0x2a2f4a, 2, 14, 12, 1);
  // 身体
  rect(g, C.slimeDark, 2, 8 - squash, 12, 7 + squash);
  rect(g, C.slime, 3, 7 - squash, 10, 7 + squash);
  rect(g, C.slimeLight, 4, 7 - squash, 5, 2);
  // 眼睛
  rect(g, C.eye, 5, 9, 2, 2);
  rect(g, C.eye, 9, 9, 2, 2);
  rect(g, C.white, 5, 9, 1, 1);
  rect(g, C.white, 9, 9, 1, 1);
  // 嘴
  rect(g, C.slimeDark, 7, 12, 2, 1);
  // 身上的公式刻痕
  rect(g, 0xd8f0d0, 3, 11, 3, 1);
}

function drawWolf(g, frame) {
  g.clear();
  rect(g, 0x2a2f4a, 1, 14, 14, 1);
  // 身体
  rect(g, C.wolfDark, 2, 7, 10, 6);
  rect(g, C.wolf, 3, 7, 8, 5);
  // 头
  rect(g, C.wolfDark, 9, 4, 6, 6);
  rect(g, C.wolf, 10, 5, 4, 4);
  // 耳朵
  rect(g, C.wolfDark, 10, 2, 2, 3);
  rect(g, C.wolfDark, 13, 2, 2, 3);
  // 眼睛
  rect(g, 0xf0d585, 11, 6, 1, 1);
  rect(g, 0xf0d585, 13, 6, 1, 1);
  // 尾巴
  rect(g, C.wolfDark, 0, 5 + (frame ? 1 : 0), 3, 2);
  // 腿
  rect(g, C.wolfDark, 3, 12, 2, 2 + (frame ? 1 : 0));
  rect(g, C.wolfDark, 8, 12, 2, 2 + (frame ? 0 : 1));
}

function drawGhost(g, frame) {
  g.clear();
  const bob = frame === 0 ? 0 : 1;
  // 幽灵下摆做成波浪
  rect(g, C.ghostDark, 3, 4 + bob, 10, 8);
  rect(g, C.ghost, 4, 4 + bob, 8, 7);
  rect(g, C.ghostDark, 4, 12 + bob, 2, 1);
  rect(g, C.ghostDark, 8, 12 + bob, 2, 1);
  rect(g, C.ghostDark, 11, 12 + bob, 1, 1);
  // 眼睛（空洞）
  rect(g, C.ink, 6, 7 + bob, 2, 3);
  rect(g, C.ink, 10, 7 + bob, 2, 3);
  rect(g, 0xdfe6ff, 6, 7 + bob, 1, 1);
  rect(g, 0xdfe6ff, 10, 7 + bob, 1, 1);
  // 身上的积分号
  rect(g, 0xdfe6ff, 8, 10 + bob, 1, 2);
}

function drawGolem(g, frame) {
  g.clear();
  rect(g, 0x2a2f4a, 1, 14, 14, 1);
  const lift = frame ? 1 : 0;
  // 躯干
  rect(g, C.golemDark, 3, 4, 10, 9);
  rect(g, C.golem, 4, 5, 8, 7);
  // 头部（低矮，像石块）
  rect(g, C.golemDark, 4, 1, 8, 4);
  rect(g, C.golem, 5, 2, 6, 2);
  // 眼睛
  rect(g, 0xe8a04a, 6, 3, 1, 1);
  rect(g, 0xe8a04a, 9, 3, 1, 1);
  // 手臂
  rect(g, C.golemDark, 1, 6 - lift, 2, 5);
  rect(g, C.golemDark, 13, 6 + lift, 2, 5);
  // 裂纹
  rect(g, 0x6a563f, 6, 8, 1, 3);
  rect(g, 0x6a563f, 9, 6, 1, 2);
}

function drawBoss(g, frame) {
  g.clear();
  const S = 24;
  const lift = frame ? 1 : 0;
  rect(g, 0x2a2f4a, 3, 21, 18, 2);
  // 披风
  rect(g, C.bossDark, 3, 6, 18, 15);
  rect(g, C.boss, 4, 7, 16, 13);
  // 身体
  rect(g, C.ink, 7, 9, 10, 11);
  rect(g, C.bossDark, 8, 10, 8, 9);
  // 头
  rect(g, C.ink, 6, 2, 12, 8);
  rect(g, C.boss, 7, 3, 10, 6);
  // 角
  rect(g, C.white, 4, 0, 3, 5);
  rect(g, C.white, 17, 0, 3, 5);
  rect(g, C.ink, 3, 0, 2, 3);
  rect(g, C.ink, 19, 0, 2, 3);
  // 眼睛
  rect(g, 0xffe08a, 9, 5, 2, 2);
  rect(g, 0xffe08a, 13, 5, 2, 2);
  // 嘴
  rect(g, C.ink, 10, 8, 4, 1);
  // 手中符号
  rect(g, 0xffe08a, 11, 13 - lift, 2, 4);
  rect(g, 0xffe08a, 9, 14 - lift, 6, 1);
}

function drawNpc(g, kind) {
  g.clear();
  const cx = 8;
  rect(g, 0x2a2f4a, cx - 4, 14, 8, 1);
  // 长袍
  rect(g, C.ink, cx - 4, 6, 8, 9);
  const robe = kind === 'enemy' ? 0x8a4a5a : C.robe;
  rect(g, robe, cx - 3, 7, 6, 7);
  rect(g, C.robeLight, cx - 3, 7, 6, 1);
  // 头
  rect(g, C.ink, cx - 4, 1, 8, 6);
  rect(g, C.skin, cx - 3, 2, 6, 4);
  rect(g, C.hair, cx - 4, 0, 8, 2);
  rect(g, C.eye, cx - 2, 3, 1, 1);
  rect(g, C.eye, cx + 1, 3, 1, 1);
  if (kind === 'scholar') {
    // 尖顶帽
    rect(g, C.robeLight, cx - 5, 0, 10, 1);
    rect(g, C.robe, cx - 3, -2, 6, 2);
    rect(g, C.robeLight, cx - 2, -3, 4, 1);
  }
  if (kind === 'stele') {
    // 石碑：整体改成石头
    g.clear();
    rect(g, 0x2a2f4a, cx - 4, 14, 8, 1);
    rect(g, C.stoneDark, cx - 4, 2, 8, 13);
    rect(g, C.stone, cx - 3, 3, 6, 11);
    rect(g, C.stoneLight, cx - 3, 3, 6, 1);
    rect(g, 0xdfe6ff, cx - 2, 6, 1, 4);
    rect(g, 0xdfe6ff, cx - 1, 5, 3, 1);
  }
}

// ─────────────────────────── 导出 ───────────────────────────

export const TEX = {
  grass: ['tile_grass_0', 'tile_grass_1'],
  flower: 'tile_flower',
  path: 'tile_path',
  water: 'tile_water',
  tree: 'tile_tree',
  rock: 'tile_rock',
  floor: 'tile_floor',
  wall: 'tile_wall',
  house: 'tile_house',
  houseRoof: 'tile_house_roof',
  door: 'tile_door',
  portal: ['tile_portal_0', 'tile_portal_1'],
};

export const CHAR_TEX = {
  heroDown: ['hero_down_0', 'hero_down_1'],
  heroUp: ['hero_up_0', 'hero_up_1'],
  heroSide: ['hero_side_0', 'hero_side_1'],
};

export function createAllTextures(scene) {
  const g = scene.make.graphics({ x: 0, y: 0, add: false });

  // 地形
  draw(g, TEX.grass[0], TILE, TILE, (gg) => tileGrass(gg, 0));
  draw(g, TEX.grass[1], TILE, TILE, (gg) => tileGrass(gg, 1));
  draw(g, TEX.flower, TILE, TILE, tileFlower);
  draw(g, TEX.path, TILE, TILE, tilePath);
  draw(g, TEX.water, TILE, TILE, tileWater);
  draw(g, TEX.tree, TILE, TILE, tileTree);
  draw(g, TEX.rock, TILE, TILE, tileRock);
  draw(g, TEX.floor, TILE, TILE, tileFloor);
  draw(g, TEX.wall, TILE, TILE, tileWall);
  draw(g, TEX.house, TILE, TILE, tileHouse);
  draw(g, TEX.houseRoof, TILE, TILE, tileHouseRoof);
  draw(g, TEX.door, TILE, TILE, tileDoor);
  draw(g, TEX.portal[0], TILE, TILE, (gg) => tilePortal(gg, 0));
  draw(g, TEX.portal[1], TILE, TILE, (gg) => tilePortal(gg, 1));

  // 主角
  for (const dir of ['down', 'up', 'side']) {
    for (let f = 0; f < 2; f++) {
      const key = `hero_${dir}_${f}`;
      draw(g, key, TILE, TILE, (gg) => drawHero(gg, dir, f));
    }
  }

  // 怪物
  for (let f = 0; f < 2; f++) {
    draw(g, `slime_${f}`, TILE, TILE, (gg) => drawSlime(gg, f));
    draw(g, `wolf_${f}`, TILE, TILE, (gg) => drawWolf(gg, f));
    draw(g, `ghost_${f}`, TILE, TILE, (gg) => drawGhost(gg, f));
    draw(g, `golem_${f}`, TILE, TILE, (gg) => drawGolem(gg, f));
    draw(g, `boss_${f}`, 24, 24, (gg) => drawBoss(gg, f));
  }

  // NPC
  draw(g, 'npc_scholar', TILE, TILE, (gg) => drawNpc(gg, 'scholar'));
  draw(g, 'npc_traveler', TILE, TILE, (gg) => drawNpc(gg, 'traveler'));
  draw(g, 'npc_stele', TILE, TILE, (gg) => drawNpc(gg, 'stele'));

  g.destroy();
}

/** 地图字符 → 贴图 key */
export function tileTextureFor(ch, x, y) {
  switch (ch) {
    case '#':
      return TEX.tree;
    case ',':
      return TEX.flower;
    case '=':
      return TEX.path;
    case '~':
      return TEX.water;
    case 'r':
      return TEX.rock;
    case 's':
      return TEX.floor;
    case 'W':
      return TEX.wall;
    case 'H':
      return TEX.house;
    case 'D':
      return TEX.door;
    case 'P':
      return TEX.portal[(x + y) % 2];
    default:
      return TEX.grass[(x * 3 + y) % 2];
  }
}
