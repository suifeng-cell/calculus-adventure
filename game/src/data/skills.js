/**
 * 技能定义 v3.1
 *
 * 和 v3.0 的差别：技能重新和知识点挂钩了，但**不是硬绑定**。
 * 每个技能有自己的 topicBias（偏好权重），抽题时优先给对应题型，
 * 其余题型仍会混进来，避免刷同一类题刷到麻木。
 *
 *   幂次斩   → 偏幂函数求导
 *   三角爆破 → 偏三角函数求导
 *   积分恢复 → 偏积分（含定积分）
 *   屏障     → 不偏科，全题库平均
 */
export const SKILLS = {
  power: {
    id: 'power',
    name: '幂次斩',
    glyph: '⚔',
    color: 0x6fa8ff,
    colorHex: '#9dc4ff',
    damage: 16,
    heal: 0,
    shield: 0,
    cooldown: 0,
    unlockLevel: 1,
    tagline: '稳定输出，约九成考幂函数求导',
    desc: '最基础的攻击。伤害中等但没有冷却，任何时候都能用。出题偏幂函数求导，适合稳扎稳打。',
    flavor: '指数往下一级，刀锋也是。',
    topics: ['power'],
    topicBias: { power: 3 },
  },
  trig: {
    id: 'trig',
    name: '三角爆破',
    glyph: '✹',
    color: 0xd97a4f,
    colorHex: '#f0a37a',
    damage: 34,
    heal: 0,
    shield: 0,
    cooldown: 2,
    unlockLevel: 2,
    tagline: '高伤，约九成考三角函数求导',
    desc: '伤害最高的一击，用完后要冷却 2 回合。出题偏三角函数求导——负号和系数最容易错，值得练。',
    flavor: '正弦与余弦在震荡中相消。',
    topics: ['trig'],
    topicBias: { trig: 3 },
  },
  integral: {
    id: 'integral',
    name: '积分恢复',
    glyph: '✚',
    color: 0x64c17a,
    colorHex: '#8fe0a3',
    damage: 9,
    heal: 30,
    shield: 0,
    cooldown: 2,
    unlockLevel: 3,
    tagline: '回血，约九成考积分题',
    desc: '回复自身生命并造成少量伤害。出题偏积分与定积分，答错了正好复习常数 C 和上下限。',
    flavor: '把散落的力气重新收拢。',
    topics: ['integral'],
    topicBias: { integral: 3, defint: 2 },
  },
  ward: {
    id: 'ward',
    name: '屏障',
    glyph: '◈',
    color: 0x8a77c4,
    colorHex: '#b9a6ee',
    damage: 0,
    heal: 0,
    shield: 26,
    cooldown: 3,
    unlockLevel: 5,
    tagline: '加护盾，不偏科',
    desc: '不造成伤害，而是在身前织一层护盾，抵挡之后的反击。出题不偏科，全题库平均——当作全面复习。',
    flavor: '推演之前，先护住自己。',
    topics: [],
    topicBias: {},
  },
};

export const SKILL_LIST = [SKILLS.power, SKILLS.trig, SKILLS.integral, SKILLS.ward];

/** 玩家等级下的实际伤害（不含永久强化） */
export function skillDamage(skill, level) {
  return Math.round((skill.damage || 0) + (skill.damage ? (level - 1) * 3 : 0));
}

/** 玩家等级下的实际治疗量（不含永久强化） */
export function skillHeal(skill, level) {
  return Math.round((skill.heal || 0) + (skill.heal ? (level - 1) * 4 : 0));
}

/** 玩家等级下的护盾量 */
export function skillShield(skill, level) {
  return Math.round((skill.shield || 0) + (skill.shield ? (level - 1) * 2 : 0));
}
