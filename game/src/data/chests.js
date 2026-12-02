/**
 * 隐藏宝箱定义
 *
 * 每个宝箱有独立 id、区域、格子坐标、奖励与说明。
 * 坐标必须是可走格子（'.' ',' '=' 's' 'P'），并且能从出生点走到 ——
 * 由 tools/check-map-objects.mjs 自动校验，避免宝箱卡在墙里或够不到。
 *
 * hidden = true 的宝箱放在角落/绕路处，需要玩家主动探索。
 */
export const CHESTS = [
  {
    id: 'chest-village-yard',
    area: 'village',
    x: 21,
    y: 2,
    name: '旧屋后的木箱',
    hint: '村庄东边那栋房子的背后',
    rewards: { gold: 40, xp: 20 },
  },
  {
    id: 'chest-village-pond',
    area: 'village',
    x: 20,
    y: 14,
    name: '池塘边的铁匣',
    hint: '村庄西南角的水塘边',
    rewards: { gold: 25, potion: 1 },
  },
  {
    id: 'chest-forest-north',
    area: 'forest',
    x: 1,
    y: 1,
    name: '林间空地的箱子',
    hint: '森林最北端的角落，得从主路绕上去',
    rewards: { xp: 45, fragments: 1 },
    hidden: true,
  },
  {
    id: 'chest-forest-east',
    area: 'forest',
    x: 26,
    y: 1,
    name: '树丛深处的手提箱',
    hint: '森林东北角，被一圈树挡住',
    rewards: { gold: 70, potion: 1 },
    hidden: true,
  },
  {
    id: 'chest-ruins-corner',
    area: 'ruins',
    x: 23,
    y: 15,
    name: '遗迹角落的石匣',
    hint: '遗迹右下角，要绕过石墙',
    rewards: { charm: 1, xp: 60 },
    hidden: true,
  },
  {
    id: 'chest-mountains-north',
    area: 'mountains',
    x: 1,
    y: 1,
    name: '山脊上的木箱',
    hint: '山脉最北端，岩壁的缺口后面',
    rewards: { gold: 90, fragments: 2 },
  },
  {
    id: 'chest-mountains-deep',
    area: 'mountains',
    x: 24,
    y: 16,
    name: '深处的研究箱',
    hint: '山脉最深处，极限石像的附近',
    rewards: { charm: 1, gold: 150, xp: 80 },
    hidden: true,
  },
];

export function chestsIn(areaId) {
  return CHESTS.filter((c) => c.area === areaId);
}

export function chestById(id) {
  return CHESTS.find((c) => c.id === id) || null;
}

export const TOTAL_CHESTS = CHESTS.length;
