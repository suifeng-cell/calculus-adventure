/**
 * 地图对象可达性校验
 *
 * 检查三件事：
 * 1. 宝箱 / 可交互物 / NPC 所在的格子必须是可走格（不能在墙里）
 * 2. 从该区域出生点做 BFS，必须真能走到（不能是被树围死的孤岛）
 * 3. 同一格不能同时放两个对象（避免图标重叠、只能触发一个）
 *
 * 用法：node tools/check-map-objects.mjs    退出码 0 = 全部合格
 */
import { getArea, isBlockedChar, AREA_IDS } from '../src/data/areas.js';
import { CHESTS } from '../src/data/chests.js';
import { OBJECTS } from '../src/data/objects.js';

function reachable(area) {
  const { rows, width: W, height: H, spawn } = area;
  const seen = new Set([`${spawn.x},${spawn.y}`]);
  const queue = [[spawn.x, spawn.y]];
  while (queue.length) {
    const [x, y] = queue.shift();
    for (const [dx, dy] of [
      [1, 0],
      [-1, 0],
      [0, 1],
      [0, -1],
    ]) {
      const nx = x + dx;
      const ny = y + dy;
      if (nx < 0 || ny < 0 || nx >= W || ny >= H) continue;
      const key = `${nx},${ny}`;
      if (seen.has(key)) continue;
      if (isBlockedChar(rows[ny][nx])) continue;
      seen.add(key);
      queue.push([nx, ny]);
    }
  }
  return seen;
}

const problems = [];
const summary = [];

const occupied = new Map(); // `${area}:${x},${y}` → 对象名

function checkItem(areaId, x, y, label, kind) {
  const area = getArea(areaId);
  if (!area) {
    problems.push(`${label}：区域 ${areaId} 不存在`);
    return;
  }
  if (x < 0 || y < 0 || x >= area.width || y >= area.height) {
    problems.push(`${label}：坐标 (${x},${y}) 超出 ${areaId} 地图范围`);
    return;
  }
  const ch = area.rows[y][x];
  if (isBlockedChar(ch)) {
    problems.push(`${label}：坐标 (${x},${y}) 是障碍格 '${ch}'`);
    return;
  }
  const seen = reachable(area);
  if (!seen.has(`${x},${y}`)) {
    problems.push(`${label}：坐标 (${x},${y}) 从出生点走不到（被围死）`);
    return;
  }
  const key = `${areaId}:${x},${y}`;
  if (occupied.has(key)) {
    problems.push(`${label}：坐标 (${x},${y}) 已被「${occupied.get(key)}」占用`);
    return;
  }
  occupied.set(key, label);
  summary.push(`${kind} ${label} @ ${areaId}(${x},${y}) '${ch}' ✓`);
}

// 宝箱
for (const c of CHESTS) checkItem(c.area, c.x, c.y, c.id, '宝箱');

// 可交互物
for (const o of OBJECTS) checkItem(o.area, o.x, o.y, o.id, '对象');

// NPC
for (const id of AREA_IDS) {
  const area = getArea(id);
  for (const n of area.npcs) checkItem(id, n.x, n.y, `npc:${n.id}`, 'NPC');
}

// 宝箱与怪物 / 传送点不应重叠
for (const id of AREA_IDS) {
  const area = getArea(id);
  for (const m of area.monsters) {
    const key = `${id}:${m.x},${m.y}`;
    if (occupied.has(key)) problems.push(`怪物 ${m.type} 与「${occupied.get(key)}」重叠在 ${id}(${m.x},${m.y})`);
  }
  for (const p of area.portals) {
    const key = `${id}:${p.x},${p.y}`;
    if (occupied.has(key)) problems.push(`传送点 → ${p.to} 与「${occupied.get(key)}」重叠在 ${id}(${p.x},${p.y})`);
  }
  for (const n of area.npcs) {
    const key = `${id}:${n.x},${n.y}`;
    // NPC 自己已登记过，跳过自身
    if (occupied.get(key) !== `npc:${n.id}`) {
      if (occupied.has(key)) problems.push(`NPC ${n.id} 与「${occupied.get(key)}」重叠`);
    }
  }
}

console.log(`检查 ${CHESTS.length} 个宝箱、${OBJECTS.length} 个交互物、${AREA_IDS.length} 张地图的 NPC…`);
if (problems.length) {
  console.log(`\n✗ 发现 ${problems.length} 个问题：`);
  for (const p of problems) console.log('  ' + p);
  process.exit(1);
}
console.log(`\n✓ 全部合格`);
for (const s of summary) console.log('  ' + s);

// 分布在哪些区域
const areasUsed = new Set(CHESTS.map((c) => c.area));
console.log(`\n宝箱分布区域：${[...areasUsed].join(', ')}（共 ${areasUsed.size} 个区域）`);
const hiddenCount = CHESTS.filter((c) => c.hidden).length;
console.log(`需要探索/绕路的宝箱：${hiddenCount} 个`);
