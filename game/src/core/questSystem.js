import { QUESTS, QUEST_BY_ID } from '../data/quests.js';
import { GameState } from './state.js';

/**
 * 支线任务状态机
 *
 * 状态：none（未接取）→ active（已接取 / 进行中）→ done（已完成）
 * 「目标达成」和「已交付」分开：
 *   进度满了只是 ready，必须回去找 NPC 交付才发奖，
 *   这样 NPC 反馈是真实的，也避免战斗中突然弹奖励。
 */
export const QuestSystem = {
  isAvailable(id) {
    return GameState.questState(id) === 'none';
  },
  isActive(id) {
    return GameState.questState(id) === 'active';
  },
  isDone(id) {
    return GameState.questState(id) === 'done';
  },

  accept(id) {
    const q = QUEST_BY_ID[id];
    if (!q || !this.isAvailable(id)) return false;
    GameState.setQuest(id, 'active', 0);
    GameState.save();
    return true;
  },

  /** 目标是否达成（active 且进度够） */
  isReady(id) {
    const q = QUEST_BY_ID[id];
    if (!q || !this.isActive(id)) return false;
    return GameState.questProgress(id) >= q.goal.count;
  },

  /**
   * 真实游戏事件推进进度。
   * 返回被推进的任务 id 数组。
   */
  emit(type, payload = {}) {
    const changed = [];
    for (const q of QUESTS) {
      if (!this.isActive(q.id)) continue;
      if (this.isReady(q.id)) continue;
      const g = q.goal;
      if (g.type !== type) continue;
      if (type === 'kill' && g.area && g.area !== payload.area) continue;
      if (type === 'answer') {
        const okTopic = g.topic && (g.topic === payload.topic || (g.also || []).includes(payload.topic));
        if (!okTopic) continue;
      }
      if ((type === 'chest' || type === 'item') && g.target !== payload.id) continue;

      const cur = GameState.questProgress(q.id);
      GameState.setQuest(q.id, 'active', Math.min(g.count, cur + 1));
      changed.push(q.id);
    }
    if (changed.length) GameState.save();
    return changed;
  },

  /** 交付：发奖并标记完成，重复调用不会二次发奖 */
  turnIn(id) {
    const q = QUEST_BY_ID[id];
    if (!q || !this.isReady(id)) return null;
    GameState.setQuest(id, 'done', q.goal.count);
    const got = GameState.grantRewards(q.rewards);
    GameState.save();
    return got;
  },

  /** 当前进行中（含可交付）的任务快照，供任务面板显示 */
  activeQuests() {
    return QUESTS.filter((q) => this.isActive(q.id)).map((q) => ({
      id: q.id,
      name: q.name,
      area: q.area,
      goalText: q.goalText,
      progress: GameState.questProgress(q.id),
      count: q.goal.count,
      ready: this.isReady(q.id),
    }));
  },

  /** 面板用：所有任务 + 状态 */
  allQuests() {
    return QUESTS.map((q) => ({
      id: q.id,
      name: q.name,
      area: q.area,
      goalText: q.goalText,
      state: GameState.questState(q.id),
      progress: GameState.questProgress(q.id),
      count: q.goal.count,
      ready: this.isReady(q.id),
    }));
  },
};

export default QuestSystem;
