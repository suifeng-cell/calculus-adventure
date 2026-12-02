/**
 * 试玩辅助（仅开发模式）。
 *
 * 这个模块只会在 `import.meta.env.DEV` 为真时被动态引入；
 * Vite 在生产构建里会把那条分支整个删掉，因此本文件不会进入产物，
 * 正式发布的游戏里不存在任何调试入口。
 */
import { GameState } from './state.js';

export function applyDevUnlock(targetLevel = 3) {
  const d = GameState.data;
  d.level = targetLevel;
  d.maxHp = 100 + (targetLevel - 1) * 12;
  d.hp = d.maxHp;
  d.gold = 120;
  d.fragments = 6;
  d.skills = { power: true, trig: true, integral: true };
  d.unlocked = { village: true, forest: true, ruins: true };
  d.quest.forestKills = Math.max(d.quest.forestKills, 4);
  d.area = 'village';
  GameState.save();
  return d;
}
