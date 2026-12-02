/**
 * 地图上的可交互对象（不是宝箱，但读一次有内容）
 *
 * kind:
 *   scroll —— 数学卷轴，捡起后进入收藏，并推进「失落的卷轴」支线
 *   log    —— 研究日志 / 笔记，读一次给经验与知识点提示
 *
 * 每个对象同样有独立 id，读/拿状态存档保存，不能重复领取。
 */
export const OBJECTS = [
  {
    id: 'obj-scroll-forest',
    area: 'forest',
    x: 14,
    y: 17,
    kind: 'scroll',
    name: '数学卷轴',
    text: '卷轴上写着：\n「导数是变化率，积分是累加。」\n「(xⁿ)′ = n·xⁿ⁻¹；∫xⁿdx = xⁿ⁺¹/(n+1) + C（n ≠ −1）。」',
    rewards: { xp: 30 },
  },
  {
    id: 'obj-log-ruins',
    area: 'ruins',
    x: 13,
    y: 1,
    kind: 'log',
    name: '研究日志',
    text: '残页上是一段笔迹：\n「定积分 = 上限处的原函数 − 下限处的原函数。」\n「别把 e⁰ 当成 0，它等于 1。」',
    rewards: { xp: 25 },
  },
  {
    id: 'obj-log-mountains',
    area: 'mountains',
    x: 15,
    y: 15,
    kind: 'log',
    name: '登山者笔记',
    text: '石缝里夹着一张纸：\n「反三角函数求导，分母里是 1−x² 开根；\n反正切的分母是 1+x²，别记反。」\n「复合函数，内层导数一定要乘上。」',
    rewards: { xp: 35 },
  },
];

export function objectsIn(areaId) {
  return OBJECTS.filter((o) => o.area === areaId);
}

export function objectById(id) {
  return OBJECTS.find((o) => o.id === id) || null;
}

export const TOTAL_OBJECTS = OBJECTS.length;
