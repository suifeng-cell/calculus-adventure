/**
 * 会话级运行时状态（不进存档）
 *
 * 解决两个问题：
 * 1. 打完一场仗要回到原来的位置，而不是被弹回地图出生点
 * 2. 刚打赢的怪物要留在原地消失，而不是立刻复活在原地等你再打
 *
 * 规则：离开区域再进来，怪物会重生（方便刷题），但战斗返回不会。
 */
export const Runtime = {
  /** 战斗前记录的位置：{ areaId, x, y } */
  returnPos: null,

  /** 各区域已击败的怪物下标 */
  defeated: {},

  setReturn(areaId, x, y) {
    this.returnPos = { areaId, x, y };
  },

  takeReturn(areaId) {
    if (this.returnPos && this.returnPos.areaId === areaId) {
      const pos = this.returnPos;
      this.returnPos = null;
      return pos;
    }
    return null;
  },

  markDefeated(areaId, index) {
    if (index == null || index < 0) return;
    const list = this.defeated[areaId] || (this.defeated[areaId] = []);
    if (!list.includes(index)) list.push(index);
  },

  isDefeated(areaId, index) {
    return (this.defeated[areaId] || []).includes(index);
  },

  /** 重新进入区域时怪物全部复活 */
  resetArea(areaId) {
    this.defeated[areaId] = [];
  },

  clearAll() {
    this.returnPos = null;
    this.defeated = {};
  },
};

export default Runtime;
