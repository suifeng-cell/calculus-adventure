/**
 * 技能定义。三个技能分别绑定不同知识点的题库池。
 * damage / heal 都随玩家等级成长，见 BattleScene。
 */
export const SKILLS = {
  power: {
    id: 'power',
    name: '幂次斩',
    glyph: '⌁',
    color: 0x6fa8ff,
    colorHex: '#9dc4ff',
    topics: ['power', 'exp', 'log'],
    damage: 16,
    heal: 0,
    unlockLevel: 1,
    tagline: '把指数劈下来',
    desc: '针对幂、指、对数三类求导公式。命中后对敌人造成物理伤害，等级越高劈得越狠。',
    flavor: '刀锋所过之处，次数列队下落。',
  },
  trig: {
    id: 'trig',
    name: '三角爆破',
    glyph: '◭',
    color: 0xd97a4f,
    colorHex: '#f0a37a',
    topics: ['trig'],
    damage: 26,
    heal: 0,
    unlockLevel: 2,
    tagline: '三倍角冲击',
    desc: '针对三角函数求导。伤害最高，但三角公式的符号最容易记错，答错会被反噬。',
    flavor: '正弦与余弦在震荡中互相抵消。',
  },
  integral: {
    id: 'integral',
    name: '积分恢复',
    glyph: '∫',
    color: 0x64c17a,
    colorHex: '#8fe0a3',
    topics: ['integral', 'defint'],
    damage: 9,
    heal: 24,
    unlockLevel: 3,
    tagline: '把面积化为生命',
    desc: '针对不定积分与定积分。一边吸取面积之力回复自身，一边造成少量伤害。',
    flavor: '无穷小的累加，终将覆盖整片伤口。',
  },
};

export const SKILL_LIST = [SKILLS.power, SKILLS.trig, SKILLS.integral];

/** 玩家等级下的实际伤害 */
export function skillDamage(skill, level) {
  return Math.round(skill.damage + (level - 1) * 3);
}

/** 玩家等级下的实际治疗量 */
export function skillHeal(skill, level) {
  return Math.round(skill.heal + (level - 1) * 4);
}
