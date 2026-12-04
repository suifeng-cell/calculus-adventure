/**
 * 区域与地图生成。
 *
 * 地图是字符网格，字符含义：
 *   .  草地      ,  花      #  树(阻挡)    =  小路
 *   ~  水(阻挡)  r  石头(阻挡)  s  石地     W  石墙(阻挡)
 *   H  房屋(阻挡) D 门(阻挡)     P  传送点
 *
 * 地图用固定种子生成，保证每次进游戏地形一致（存档才说得通）；
 * 生成后会做一次可达性检查，把挡路的树清掉，避免出现走不到的区域。
 */

const BLOCKED = new Set(['#', '~', 'r', 'W', 'H', 'D']);

export function isBlockedChar(ch) {
  return BLOCKED.has(ch);
}

function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function hashSeed(str) {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

class Grid {
  constructor(w, h, fill) {
    this.w = w;
    this.h = h;
    this.cells = [];
    for (let y = 0; y < h; y++) {
      this.cells.push(new Array(w).fill(fill));
    }
  }
  get(x, y) {
    if (x < 0 || y < 0 || x >= this.w || y >= this.h) return '#';
    return this.cells[y][x];
  }
  set(x, y, ch) {
    if (x < 0 || y < 0 || x >= this.w || y >= this.h) return;
    this.cells[y][x] = ch;
  }
  fillRect(x0, y0, w, h, ch) {
    for (let y = y0; y < y0 + h; y++) {
      for (let x = x0; x < x0 + w; x++) this.set(x, y, ch);
    }
  }
  rows() {
    return this.cells.map((r) => r.join(''));
  }
}

/** 从 (x0,y0) 到 (x1,y1) 挖一条 L 形小路 */
function carvePath(g, x0, y0, x1, y1, ch = '=') {
  let x = x0;
  let y = y0;
  while (x !== x1) {
    g.set(x, y, ch);
    x += Math.sign(x1 - x);
  }
  while (y !== y1) {
    g.set(x, y, ch);
    y += Math.sign(y1 - y);
  }
  g.set(x1, y1, ch);
}

// ─────────────────────────── 村庄 ───────────────────────────
function buildVillage() {
  const W = 24;
  const H = 16;
  const g = new Grid(W, H, '.');
  const rnd = mulberry32(hashSeed('village'));

  // 外圈树墙
  for (let x = 0; x < W; x++) {
    g.set(x, 0, '#');
    g.set(x, H - 1, '#');
  }
  for (let y = 0; y < H; y++) {
    g.set(0, y, '#');
    g.set(W - 1, y, '#');
  }

  // 主路：横贯东西
  carvePath(g, 2, 9, W - 2, 9);
  // 房子前的小分支
  carvePath(g, 6, 9, 6, 7);

  // 两间屋子
  const house = (hx, hy) => {
    g.fillRect(hx, hy, 4, 3, 'H');
    g.set(hx + 1, hy + 2, 'D');
  };
  house(4, 4);
  house(14, 4);

  // 花与石头点缀
  for (let y = 1; y < H - 1; y++) {
    for (let x = 1; x < W - 1; x++) {
      if (g.get(x, y) !== '.') continue;
      const r = rnd();
      if (r < 0.04) g.set(x, y, ',');
      else if (r < 0.06) g.set(x, y, 'r');
    }
  }

  // 水池
  g.fillRect(17, 11, 4, 3, '~');

  // 传送点（右）
  g.set(W - 2, 9, 'P');

  return {
    id: 'village',
    name: '初始村庄',
    subtitle: '冒险开始的地方',
    theme: 'village',
    grid: g,
    spawn: { x: 3, y: 9 },
    portals: [{ x: W - 2, y: 9, to: 'forest', label: '前往 导数森林' }],
    npcs: [{ x: 9, y: 9, id: 'scholar' }],
    // 奶娃：四个区域都会出现（新手区这只血少、攻击低）
    monsters: [{ x: 17, y: 12, type: 'baby' }],
  };
}

// ─────────────────────────── 导数森林 ───────────────────────────
function buildForest() {
  const W = 30;
  const H = 20;
  const g = new Grid(W, H, '.');
  const rnd = mulberry32(hashSeed('forest'));

  for (let x = 0; x < W; x++) {
    g.set(x, 0, '#');
    g.set(x, H - 1, '#');
  }
  for (let y = 0; y < H; y++) {
    g.set(0, y, '#');
    g.set(W - 1, y, '#');
  }

  // 主干道：左右贯穿，中间起伏
  carvePath(g, 1, 10, 8, 10);
  carvePath(g, 8, 10, 8, 6);
  carvePath(g, 8, 6, 15, 6);
  carvePath(g, 15, 6, 15, 13);
  carvePath(g, 15, 13, 22, 13);
  carvePath(g, 22, 13, 22, 8);
  carvePath(g, 22, 8, W - 2, 8);

  // 林间空地（供怪物驻守）
  const clearings = [
    { x: 5, y: 4 },
    { x: 12, y: 15 },
    { x: 19, y: 3 },
    { x: 26, y: 15 },
  ];
  for (const c of clearings) {
    for (let dy = -2; dy <= 2; dy++) {
      for (let dx = -2; dx <= 2; dx++) {
        const nx = c.x + dx;
        const ny = c.y + dy;
        if (nx <= 0 || ny <= 0 || nx >= W - 1 || ny >= H - 1) continue;
        if (Math.abs(dx) === 2 || Math.abs(dy) === 2) {
          if (rnd() < 0.45) g.set(nx, ny, '#');
        } else {
          g.set(nx, ny, '.');
        }
      }
    }
  }

  // 树木密度
  for (let y = 1; y < H - 1; y++) {
    for (let x = 1; x < W - 1; x++) {
      if (g.get(x, y) !== '.') continue;
      const r = rnd();
      if (r < 0.18) g.set(x, y, '#');
      else if (r < 0.22) g.set(x, y, ',');
      else if (r < 0.24) g.set(x, y, 'r');
    }
  }

  // 出入口
  g.set(1, 10, 'P');
  g.set(W - 2, 8, 'P');

  // 怪物布置（贴着空地中心）
  const monsters = [
    { x: 5, y: 4, type: 'slime' },
    { x: 12, y: 15, type: 'slime' },
    { x: 19, y: 3, type: 'wolf' },
    { x: 26, y: 15, type: 'wolf' },
    { x: 15, y: 10, type: 'slime' },
    { x: 22, y: 6, type: 'wolf' },
    { x: 9, y: 12, type: 'baby' },
  ];
  for (const m of monsters) g.set(m.x, m.y, '.');

  return {
    id: 'forest',
    name: '导数森林',
    subtitle: '公式在树影间流动',
    theme: 'forest',
    grid: g,
    spawn: { x: 2, y: 10 },
    portals: [
      { x: 1, y: 10, to: 'village', label: '返回 初始村庄' },
      { x: W - 2, y: 8, to: 'ruins', label: '前往 积分遗迹', need: '在导数森林击败 4 只怪物' },
    ],
    npcs: [{ x: 8, y: 8, id: 'traveler' }],
    monsters,
  };
}

// ─────────────────────────── 积分遗迹 ───────────────────────────
function buildRuins() {
  const W = 26;
  const H = 18;
  const g = new Grid(W, H, 's');
  const rnd = mulberry32(hashSeed('ruins'));

  // 外墙
  for (let x = 0; x < W; x++) {
    g.set(x, 0, 'W');
    g.set(x, H - 1, 'W');
  }
  for (let y = 0; y < H; y++) {
    g.set(0, y, 'W');
    g.set(W - 1, y, 'W');
  }

  // 内部隔墙，留出通道
  const wall = (x0, y0, w, h) => g.fillRect(x0, y0, w, h, 'W');
  wall(6, 3, 1, 5);
  wall(6, 11, 1, 4);
  wall(13, 2, 1, 6);
  wall(13, 11, 1, 5);
  wall(19, 4, 1, 4);
  wall(19, 10, 1, 4);
  wall(3, 8, 4, 1);
  wall(16, 8, 3, 1);

  // 散落碎石（不阻挡，纯装饰用草地/石头区分）
  for (let y = 1; y < H - 1; y++) {
    for (let x = 1; x < W - 1; x++) {
      if (g.get(x, y) !== 's') continue;
      if (rnd() < 0.05) g.set(x, y, 'r');
    }
  }

  // 再挖通几条走廊，确保连通
  carvePath(g, 1, 9, W - 2, 9, 's');
  carvePath(g, 10, 1, 10, H - 2, 's');
  carvePath(g, 23, 1, 23, H - 2, 's');

  g.set(1, 9, 'P');
  g.set(W - 2, 9, 'P');

  const monsters = [
    { x: 5, y: 5, type: 'ghost' },
    { x: 16, y: 4, type: 'ghost' },
    { x: 5, y: 13, type: 'golem' },
    { x: 16, y: 13, type: 'golem' },
    { x: 23, y: 5, type: 'ghost' },
    { x: 12, y: 8, type: 'boss' },
    { x: 20, y: 12, type: 'baby' },
  ];
  for (const m of monsters) {
    g.set(m.x, m.y, 's');
    // 清出周围一格，避免被墙包住
    for (let dy = -1; dy <= 1; dy++) {
      for (let dx = -1; dx <= 1; dx++) {
        if (g.get(m.x + dx, m.y + dy) === 'r') g.set(m.x + dx, m.y + dy, 's');
      }
    }
  }

  return {
    id: 'ruins',
    name: '积分遗迹',
    subtitle: '面积的归宿',
    theme: 'ruins',
    grid: g,
    spawn: { x: 2, y: 9 },
    portals: [
      { x: 1, y: 9, to: 'forest', label: '返回 导数森林' },
      { x: W - 2, y: 9, to: 'mountains', label: '前往 极限山脉', need: '击败遗迹深处的微积分之主' },
    ],
    npcs: [{ x: 9, y: 9, id: 'stele' }],
    monsters,
  };
}

// ─────────────────────────── 极限山脉 ───────────────────────────
function buildMountains() {
  const W = 26;
  const H = 18;
  const g = new Grid(W, H, 's');
  const rnd = mulberry32(hashSeed('mountains'));

  for (let x = 0; x < W; x++) {
    g.set(x, 0, 'W');
    g.set(x, H - 1, 'W');
  }
  for (let y = 0; y < H; y++) {
    g.set(0, y, 'W');
    g.set(W - 1, y, 'W');
  }

  // 岩壁：留出缺口形成峡谷
  const wall = (x, y0, len) => {
    for (let y = y0; y < y0 + len; y++) g.set(x, y, 'r');
  };
  wall(6, 1, 6);
  wall(6, 10, 7);
  wall(12, 1, 8);
  wall(12, 12, 5);
  wall(18, 1, 5);
  wall(18, 9, 8);

  // 碎石点缀
  for (let y = 1; y < H - 1; y++) {
    for (let x = 1; x < W - 1; x++) {
      if (g.get(x, y) !== 's') continue;
      if (rnd() < 0.06) g.set(x, y, 'r');
    }
  }

  // 主通道与纵向连接
  carvePath(g, 1, 9, W - 2, 9, 's');
  carvePath(g, 9, 9, 9, 3, 's');
  carvePath(g, 15, 9, 15, 14, 's');
  carvePath(g, 21, 9, 21, 4, 's');

  g.set(1, 9, 'P'); // 回积分遗迹

  const monsters = [
    { x: 4, y: 4, type: 'bat' },
    { x: 9, y: 3, type: 'bat' },
    { x: 15, y: 14, type: 'wraith' },
    { x: 21, y: 4, type: 'bat' },
    { x: 16, y: 6, type: 'wraith' },
    { x: 23, y: 9, type: 'stonelord' },
    { x: 11, y: 12, type: 'baby' },
  ];
  for (const m of monsters) {
    for (let dy = -1; dy <= 1; dy++) {
      for (let dx = -1; dx <= 1; dx++) {
        if (g.get(m.x + dx, m.y + dy) === 'r') g.set(m.x + dx, m.y + dy, 's');
      }
    }
  }

  return {
    id: 'mountains',
    name: '极限山脉',
    subtitle: '趋近，但不抵达',
    theme: 'mountains',
    grid: g,
    spawn: { x: 2, y: 9 },
    portals: [{ x: 1, y: 9, to: 'ruins', label: '返回 积分遗迹' }],
    npcs: [{ x: 20, y: 2, id: 'mountaineer' }],
    monsters,
  };
}

const BUILDERS = {
  village: buildVillage,
  forest: buildForest,
  ruins: buildRuins,
  mountains: buildMountains,
};

/** BFS 可达性修复：把走不到的传送点/怪物/ NPC 与出生点之间清出一条直线通道 */
function ensureReachable(area) {
  const { grid, spawn } = area;
  const W = grid.w;
  const H = grid.h;

  const bfs = () => {
    const seen = new Set();
    const q = [[spawn.x, spawn.y]];
    seen.add(`${spawn.x},${spawn.y}`);
    while (q.length) {
      const [x, y] = q.shift();
      for (const [dx, dy] of [
        [1, 0],
        [-1, 0],
        [0, 1],
        [0, -1],
      ]) {
        const nx = x + dx;
        const ny = y + dy;
        const k = `${nx},${ny}`;
        if (nx < 0 || ny < 0 || nx >= W || ny >= H || seen.has(k)) continue;
        if (isBlockedChar(grid.get(nx, ny))) continue;
        seen.add(k);
        q.push([nx, ny]);
      }
    }
    return seen;
  };

  const targets = [
    ...area.portals.map((p) => ({ x: p.x, y: p.y })),
    ...area.monsters.map((m) => ({ x: m.x, y: m.y })),
    ...area.npcs.map((n) => ({ x: n.x, y: n.y })),
  ];

  let seen = bfs();
  let repaired = 0;
  for (const t of targets) {
    if (seen.has(`${t.x},${t.y}`)) continue;
    // 直线清障
    let x = spawn.x;
    let y = spawn.y;
    while (x !== t.x) {
      x += Math.sign(t.x - x);
      if (isBlockedChar(grid.get(x, y))) {
        grid.set(x, y, '.');
        repaired++;
      }
    }
    while (y !== t.y) {
      y += Math.sign(t.y - y);
      if (isBlockedChar(grid.get(x, y))) {
        grid.set(x, y, '.');
        repaired++;
      }
    }
    seen = bfs();
  }
  return repaired;
}

const CACHE = {};

export function getArea(id) {
  if (!CACHE[id]) {
    const builder = BUILDERS[id];
    if (!builder) throw new Error(`未知区域：${id}`);
    const area = builder();
    ensureReachable(area);
    area.rows = area.grid.rows();
    area.width = area.grid.w;
    area.height = area.grid.h;
    // 出生点保证可站立
    if (isBlockedChar(area.rows[area.spawn.y][area.spawn.x])) {
      area.rows[area.spawn.y] = area.rows[area.spawn.y].substring(0, area.spawn.x) + '.' + area.rows[area.spawn.y].substring(area.spawn.x + 1);
    }
    CACHE[id] = area;
  }
  return CACHE[id];
}

export const AREA_IDS = ['village', 'forest', 'ruins', 'mountains'];

export const AREA_LABEL = {
  village: '初始村庄',
  forest: '导数森林',
  ruins: '积分遗迹',
  mountains: '极限山脉',
};
