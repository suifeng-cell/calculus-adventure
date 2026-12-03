import Phaser from 'phaser';
import { TILE, PX, TEX, tileTextureFor } from '../core/art.js';
import { isBlockedChar, getArea } from '../data/areas.js';
import { MONSTERS } from '../data/monsters.js';
import { GameState } from '../core/state.js';
import { Runtime } from '../core/runtime.js';
import { QuestSystem } from '../core/questSystem.js';
import { chestsIn } from '../data/chests.js';
import { objectsIn } from '../data/objects.js';
import { questsByGiver } from '../data/quests.js';
import { COLORS, FONT, toast, fitSize } from '../core/ui.js';
import { sfx } from '../core/audio.js';

/** NPC 贴图 key */
const NPC_TEX = {
  scholar: 'npc_scholar',
  traveler: 'npc_traveler',
  stele: 'npc_stele',
  mountaineer: 'npc_mountaineer',
};

/** NPC 显示名，用于任务对话落款 */
const NPC_LABEL = {
  scholar: '老学者 · 黎曼',
  traveler: '迷路的旅人',
  stele: '古老石碑',
  mountaineer: '登山者 · 阿岚',
};

/** 把奖励对象转成一行中文，供对话里预告 */
function rewardText(r) {
  const parts = [];
  if (r.gold) parts.push(`金币 +${r.gold}`);
  if (r.xp) parts.push(`经验 +${r.xp}`);
  if (r.fragments) parts.push(`公式残页 +${r.fragments}`);
  if (r.potion) parts.push(`回复药水 +${r.potion}`);
  if (r.charm) parts.push(`复活符 +${r.charm}`);
  return parts.join('　');
}

export default class MapScene extends Phaser.Scene {
  constructor() {
    super('Map');
  }

  init(data) {
    this.areaId = (data && data.areaId) || GameState.data.area || 'village';
    if (!GameState.isUnlocked(this.areaId)) this.areaId = 'village';
    this.fromBattle = !!(data && data.fromBattle);
  }

  create() {
    // 保险：任何路径下都不允许「通关页」留在地图上盖着。
    // 之前如果结束画面的按钮没点中、或被异常路径打断，Ending 会一直保持 active，
    // 之后回到地图仍然被它遮住，看起来就像「又通关了一次」。
    const game = this.scene.manager;
    if (game && this.scene.isActive('Ending')) this.scene.stop('Ending');
    if (game && this.scene.isActive('GameOver')) this.scene.stop('GameOver');
    this.busy = false;
    this.dialogue = null;
    this.touchDir = { x: 0, y: 0 };
    this.portalCooldown = 700;
    this.talkCooldown = 0;
    this.area = getArea(this.areaId);
    this.rows = this.area.rows;
    this.ts = TILE * PX;
    this.isTouch = this.sys.game.device.input.touch;

    // 从战斗回来：站回原位；从传送点进来：怪物重生
    this.returnPos = Runtime.takeReturn(this.areaId);
    if (!this.fromBattle && !this.returnPos) Runtime.resetArea(this.areaId);

    this.buildWorld();
    this.buildPlayer();
    this.buildEntities();
    this.setupCamera();
    this.setupInput();

    this.scene.launch('Hud');

    GameState.data.area = this.areaId;
    GameState.save();

    // 防止跨场景的同一次点击穿透到新场景按钮
    this.input.enabled = false;
    this.time.delayedCall(220, () => {
      this.input.enabled = true;
    });

    this.scale.on('resize', this.onResize, this);
    this.events.once('shutdown', () => {
      this.scale.off('resize', this.onResize, this);
      this.scene.stop('Hud');
    });

    // 入场提示（走 Hud 场景，避免被主相机 zoom 放大）
    this.time.delayedCall(140, () => {
      this.hudToast(`${this.area.name}\n${this.area.subtitle}`, {
        size: fitSize(this, 22, 15, 26),
        color: COLORS.accentText,
        duration: 2000,
      });
    });
  }

  hudToast(str, opts = {}) {
    const hud = this.scene.get('Hud');
    if (hud && hud.scene.isActive() && typeof hud.showToast === 'function') {
      hud.showToast(str, opts);
      return;
    }
    toast(this, str, opts);
  }

  // ─────────────────────────── 世界 ───────────────────────────

  buildWorld() {
    const ts = this.ts;
    for (let y = 0; y < this.area.height; y++) {
      const row = this.rows[y];
      for (let x = 0; x < this.area.width; x++) {
        const ch = row[x];
        // 房屋顶部用屋脊贴图，其余用木墙，避免出现一整片重复的窗
        const key =
          ch === 'H' && (y === 0 || this.rows[y - 1][x] !== 'H')
            ? TEX.houseRoof
            : tileTextureFor(ch, x, y, this.area.theme);
        const img = this.add
          .image(x * ts + ts / 2, y * ts + ts / 2, key)
          .setScale(PX)
          .setDepth(-10);
        if (ch === 'P') {
          this.tweens.add({
            targets: img,
            scaleX: PX * 1.06,
            scaleY: PX * 1.06,
            duration: 700,
            yoyo: true,
            repeat: -1,
            ease: 'Sine.easeInOut',
          });
        }
      }
    }
  }

  buildPlayer() {
    const ts = this.ts;
    const sp = this.area.spawn;
    // 从战斗返回时站回原位，避免每次打完都被弹回出生点
    const px = this.returnPos ? this.returnPos.x : sp.x * ts + ts / 2;
    const py = this.returnPos ? this.returnPos.y : (sp.y + 1) * ts - 2;
    this.player = this.add
      .image(px, py, 'hero_down_0')
      .setOrigin(0.5, 1)
      .setScale(PX)
      .setDepth(py);
    this.facing = 'down';
    this.walkFrame = 0;
    this.walkTimer = 0;
    this.speed = 150;
  }

  buildEntities() {
    const ts = this.ts;
    this.monsters = [];
    this.npcs = [];

    for (const [index, m] of this.area.monsters.entries()) {
      const def = MONSTERS[m.type];
      if (!def) continue;
      // Boss 只在自己所在区域已被击败后才隐藏。
      // 之前写成「任何 Boss 只要遗迹 Boss 打赢过就跳过」，
      // 而极限山脉必须先打赢遗迹 Boss 才解锁，导致山脉 Boss 永远不出现、无法通关。
      if (def.isBoss) {
        if (this.areaId === 'ruins' && GameState.data.flags.ruinsBossDefeated) continue;
        if (this.areaId === 'mountains' && GameState.data.flags.mountainsCleared) continue;
      }
      // 本次进入区域已经打赢的怪不再出现
      if (Runtime.isDefeated(this.areaId, index)) continue;
      const x = m.x * ts + ts / 2;
      const y = (m.y + 1) * ts - 2;
      const scale = def.isBoss ? PX * 1.6 : PX;
      const spr = this.add.image(x, y, `${def.art}_0`).setOrigin(0.5, 1).setScale(scale).setDepth(y);
      this.tweens.add({
        targets: spr,
        y: y - 4,
        duration: 900 + Math.random() * 300,
        yoyo: true,
        repeat: -1,
        ease: 'Sine.easeInOut',
      });
      this.monsters.push({ def, spr, x, y, data: m, index, engaged: false });
    }

    for (const n of this.area.npcs) {
      const x = n.x * ts + ts / 2;
      const y = (n.y + 1) * ts - 2;
      const key = NPC_TEX[n.id] || 'npc_traveler';
      const spr = this.add.image(x, y, key).setOrigin(0.5, 1).setScale(PX).setDepth(y);
      // 点 NPC 也能对话（手机端主要靠这个）
      spr.setInteractive({ useHandCursor: true, pixelPerfect: false });
      this.tweens.add({
        targets: spr,
        y: y - 2,
        duration: 1400,
        yoyo: true,
        repeat: -1,
        ease: 'Sine.easeInOut',
      });
      const npc = { id: n.id, spr, x, y, inRange: false, talked: false };
      spr.on('pointerup', () => {
        if (this.dialogue || this.busy) return;
        if (Math.hypot(this.player.x - npc.x, this.player.y - npc.y) < 90) this.talkTo(npc);
      });
      this.npcs.push(npc);
    }

    // 提示 NPC 头顶的小标记（内容由任务状态决定，见 refreshQuestMarks）
    for (const n of this.npcs) {
      const mark = this.add
        .text(n.x, n.y - ts - 6, '', {
          fontFamily: FONT,
          fontSize: '16px',
          color: '#f0d585',
          fontStyle: 'bold',
        })
        .setOrigin(0.5)
        .setDepth(n.y + 1);
      this.tweens.add({ targets: mark, y: mark.y - 4, duration: 700, yoyo: true, repeat: -1 });
      n.mark = mark;
    }
    this.refreshQuestMarks();

    this.buildInteractables(ts);
  }

  /**
   * NPC 头顶标记完全由任务状态决定：
   *   未接取 → 「!」   进行中且已达成 → 「?」   进行中未达成 / 已完成 → 不显示
   *
   * 之前标记是「建 NPC 时就挂上 !，第一次对话后隐藏」，
   * 战斗结束地图重建、talked 被重置，感叹号就又冒出来了 —— 那是 bug，不是设计。
   */
  refreshQuestMarks() {
    for (const n of this.npcs || []) {
      if (!n.mark) continue;
      const q = questsByGiver(n.id)[0];
      let sym = '';
      let color = '#f0d585';
      if (q) {
        const st = GameState.questState(q.id);
        if (st === 'none') {
          sym = '!';
        } else if (st === 'active' && QuestSystem.isReady(q.id)) {
          sym = '?';
          color = '#8ef0a8';
        }
      }
      n.mark.setText(sym).setColor(color).setVisible(!!sym);
    }
  }

  /** 宝箱与可读对象（v3.1） */
  buildInteractables(ts) {
    this.chests = [];
    this.objects = [];

    for (const c of chestsIn(this.areaId)) {
      const x = c.x * ts + ts / 2;
      const y = (c.y + 1) * ts - 2;
      const opened = GameState.hasChest(c.id);
      const spr = this.add
        .image(x, y, opened ? 'chest_open' : 'chest_closed')
        .setOrigin(0.5, 1)
        .setScale(PX)
        .setDepth(y);
      spr.setInteractive({ useHandCursor: true, pixelPerfect: false });
      const node = { kind: 'chest', def: c, spr, x, y, opened, inRange: false };
      if (!opened) {
        this.tweens.add({ targets: spr, y: y - 3, duration: 1100, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
      } else {
        spr.setAlpha(0.55);
      }
      spr.on('pointerup', () => {
        if (this.dialogue || this.busy) return;
        if (Math.hypot(this.player.x - node.x, this.player.y - node.y) < 112) this.interactWith(node);
        else this.hudToast('离得太远了，走近一点', { size: 14, color: COLORS.textDim, duration: 1200 });
      });
      this.chests.push(node);
    }

    for (const o of objectsIn(this.areaId)) {
      const x = o.x * ts + ts / 2;
      const y = (o.y + 1) * ts - 2;
      const done = GameState.hasObject(o.id);
      const key = o.kind === 'scroll' ? 'obj_scroll' : 'obj_log';
      const spr = this.add
        .image(x, y, key)
        .setOrigin(0.5, 1)
        .setScale(PX)
        .setDepth(y)
        .setAlpha(done ? 0.45 : 1);
      spr.setInteractive({ useHandCursor: true, pixelPerfect: false });
      const node = { kind: 'object', def: o, spr, x, y, done, inRange: false };
      if (!done) {
        this.tweens.add({ targets: spr, y: y - 3, duration: 1300, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
      }
      spr.on('pointerup', () => {
        if (this.dialogue || this.busy) return;
        if (Math.hypot(this.player.x - node.x, this.player.y - node.y) < 112) this.interactWith(node);
      });
      this.objects.push(node);
    }
  }

  setupCamera() {
    const cam = this.cameras.main;
    cam.setBounds(0, 0, this.area.width * this.ts, this.area.height * this.ts);
    cam.setBackgroundColor(0x0b0e20);
    cam.startFollow(this.player, true, 0.16, 0.16);
    this.applyZoom();
  }

  applyZoom() {
    const cam = this.cameras.main;
    const worldH = this.area.height * this.ts;
    const worldW = this.area.width * this.ts;
    // 缩放取两者较大值：
    //   横向 —— 至少能看到 15 格宽
    //   纵向 —— 让地图高度约为屏高的 1/0.86（留出约 14% 的余量）
    //
    // 早先纵向用的是「屏高 / 地图总高」，结果是整张地图高度刚好等于屏幕高度，
    // 竖屏下上下方向就没有任何可滚动空间，镜头只跟着横向走，看起来很奇怪。
    // 现在纵向略微放大，上下也会跟随；因为缩放仍大于「屏高/地图高」，
    // 所以地图边缘不会露出黑边。
    const zoom = Phaser.Math.Clamp(
      Math.max(this.scale.width / (15 * this.ts), this.scale.height / (worldH * 0.86)),
      1,
      2.1
    );
    cam.setZoom(zoom);
    cam.setBounds(0, 0, worldW, worldH, true, true);
    this.zoom = zoom;
    this.speed = 150 / Math.max(1, zoom * 0.75);
  }

  setupInput() {
    const kb = this.input.keyboard;
    this.cursors = kb.createCursorKeys();
    this.wasd = kb.addKeys('W,A,S,D');
    this.keyE = kb.addKey('E');
    this.keySpace = kb.addKey('SPACE');

    kb.on('keydown-ESC', () => this.openPause());
    kb.on('keydown-M', () => this.openPanel('skills'));

    // 多指触控（方向键 + 其它按钮同时按）
    this.input.addPointer(2);
  }

  onResize() {
    // 相机视口不会自动跟随 RESIZE 模式，必须手动同步，否则横竖屏切换后底部会留黑边
    this.cameras.resize(this.scale.width, this.scale.height);
    this.applyZoom();
  }
  // ─────────────────────────── 每帧 ───────────────────────────

  update(time, delta) {
    // 单帧异常不再让整个游戏停住：Phaser 的主循环一旦抛错就不会再排下一帧，
    // 玩家看到的就是「画面还在，按什么都没反应」——也就是「卡住」。
    try {
      this.step(time, delta);
    } catch (e) {
      console.error('[Map] update 异常已捕获，游戏继续运行', e);
      this.busy = false;
      this.dialogue = null;
    }
  }

  step(time, delta) {
    if (this.portalCooldown > 0) this.portalCooldown -= delta;
    if (this.talkCooldown > 0) this.talkCooldown -= delta;

    // 黑屏兜底：相机淡入淡出卡住时（alpha 接近 1 且长时间不动），强制清掉特效
    {
      const cam = this.cameras.main;
      const fe = cam.fadeEffect;
      if (fe && fe.isRunning && fe.alpha > 0.9) {
        this.fadeStuckMs = (this.fadeStuckMs || 0) + delta;
        if (this.fadeStuckMs > 1500) {
          console.warn('[Map] 相机淡入淡出卡住，已重置特效');
          cam.resetFX();
          cam.setAlpha(1);
          this.fadeStuckMs = 0;
        }
      } else {
        this.fadeStuckMs = 0;
      }
    }
    // 看门狗：任何意外让 busy 卡住（对话/开箱/传送被打断），
    // 超过 6 秒且没有对话、没有暂停面板，就强制解锁，避免整个地图动不了。
    if (this.busy && !this.dialogue) {
      this.busyMs = (this.busyMs || 0) + delta;
      const panelOpen =
        this.scene.isActive('Panel') || this.scene.isActive('Shop') || this.scene.isActive('Pause');
      if (this.busyMs > 2500 && !panelOpen) {
        console.warn('[Map] busy 卡住，已自动解锁');
        this.busy = false;
        this.busyMs = 0;
      }
    } else {
      this.busyMs = 0;
    }
    if (this.busy || this.dialogue) return;
    const dt = delta / 1000;

    let ix = 0;
    let iy = 0;
    if (this.cursors.left.isDown || this.wasd.A.isDown) ix -= 1;
    if (this.cursors.right.isDown || this.wasd.D.isDown) ix += 1;
    if (this.cursors.up.isDown || this.wasd.W.isDown) iy -= 1;
    if (this.cursors.down.isDown || this.wasd.S.isDown) iy += 1;
    if (ix === 0 && iy === 0) {
      ix = this.touchDir.x;
      iy = this.touchDir.y;
    }

    if (ix !== 0 || iy !== 0) {
      const len = Math.hypot(ix, iy) || 1;
      const vx = (ix / len) * this.speed * dt;
      const vy = (iy / len) * this.speed * dt;

      // 分轴移动，撞墙时只停一个方向
      if (!this.collidesAt(this.player.x + vx, this.player.y)) this.player.x += vx;
      if (!this.collidesAt(this.player.x, this.player.y + vy)) this.player.y += vy;

      this.player.setDepth(this.player.y);
      this.setFacing(ix, iy);

      this.walkTimer += delta;
      if (this.walkTimer > 150) {
        this.walkTimer = 0;
        this.walkFrame ^= 1;
        const key =
          this.facing === 'up'
            ? `hero_up_${this.walkFrame}`
            : this.facing === 'side'
            ? `hero_side_${this.walkFrame}`
            : `hero_down_${this.walkFrame}`;
        this.player.setTexture(key);
        this.player.setFlipX(this.facing === 'left');
      }
    } else {
      this.walkTimer = 0;
      if (this.walkFrame !== 0) {
        this.walkFrame = 0;
        const key =
          this.facing === 'up' ? 'hero_up_0' : this.facing === 'side' ? 'hero_side_0' : 'hero_down_0';
        this.player.setTexture(key);
      }
    }

    this.checkTriggers();
  }

  setFacing(ix, iy) {
    if (Math.abs(ix) > Math.abs(iy)) {
      this.facing = ix > 0 ? 'right' : 'left';
    } else if (iy !== 0) {
      this.facing = iy > 0 ? 'down' : 'up';
    }
  }

  collidesAt(x, y) {
    const halfW = 7;
    const footH = 13;
    const pts = [
      [x - halfW, y - 2],
      [x + halfW, y - 2],
      [x - halfW, y - footH],
      [x + halfW, y - footH],
    ];
    for (const [px, py] of pts) {
      const tx = Math.floor(px / this.ts);
      const ty = Math.floor(py / this.ts);
      if (tx < 0 || ty < 0 || ty >= this.area.height || tx >= this.area.width) return true;
      if (isBlockedChar(this.rows[ty][tx])) return true;
    }
    return false;
  }

  checkTriggers() {
    const px = this.player.x;
    const py = this.player.y;

    for (const m of this.monsters) {
      if (m.engaged) continue;
      if (Math.hypot(px - m.x, py - m.y) < 30) {
        m.engaged = true;
        this.startBattle(m);
        return;
      }
    }

    for (const n of this.npcs) {
      const dist = Math.hypot(px - n.x, py - n.y);
      const nowIn = dist < 48;
      // 边缘触发：进入范围只触发一次，站着不动不会反复弹对话
      if (nowIn && !n.inRange) {
        n.inRange = true;
        if (!n.talked && this.talkCooldown <= 0) {
          n.talked = true;
          this.talkTo(n);
          return;
        }
      } else if (!nowIn) {
        n.inRange = false;
      }
    }

    // 近处可交互物（宝箱 / 卷轴）优先，其次是 NPC
    const near = this.nearestInteractable();
    this.updatePrompt(near);

    if (Phaser.Input.Keyboard.JustDown(this.keyE)) {
      if (near) {
        this.interactWith(near.node);
        return;
      }
      const npc = this.npcs.find((n) => Math.hypot(px - n.x, py - n.y) < 90);
      if (npc) {
        this.talkTo(npc);
        return;
      }
    }

    if (this.portalCooldown > 0) return;
    for (const p of this.area.portals) {
      const wx = p.x * this.ts + this.ts / 2;
      const wy = (p.y + 1) * this.ts;
      if (Math.hypot(px - wx, py - wy) < 26) {
        this.usePortal(p);
        return;
      }
    }
  }

  /** 距离玩家最近的可交互物（40px 内） */
  nearestInteractable() {
    const px = this.player.x;
    const py = this.player.y;
    let best = null;
    let bestD = 56;
    for (const node of [...(this.chests || []), ...(this.objects || [])]) {
      const d = Math.hypot(px - node.x, py - node.y);
      if (d < bestD) {
        bestD = d;
        best = { node, dist: d };
      }
    }
    return best;
  }

  /** 头顶交互提示：走近才出现 */
  updatePrompt(near) {
    if (!this.prompt) {
      this.prompt = this.add
        .text(0, 0, '', {
          fontFamily: FONT,
          fontSize: '11px',
          color: '#ffe8a8',
          backgroundColor: '#101733',
          padding: { x: 5, y: 3 },
        })
        .setOrigin(0.5, 1)
        .setDepth(999999)
        .setVisible(false);
    }
    if (!near || this.busy || this.dialogue) {
      this.prompt.setVisible(false);
      return;
    }
    const { node } = near;
    let label;
    if (node.kind === 'chest') label = node.opened ? '已开启' : 'E / 点击  开箱';
    else label = node.done ? 'E / 点击  再看一眼' : 'E / 点击  查看';
    this.prompt
      .setText(label)
      .setPosition(node.x, node.y - 30)
      .setAlpha(node.opened && node.kind === 'chest' ? 0.6 : 1)
      .setVisible(true);
  }

  // ─────────────────────────── 交互 ───────────────────────────

  interactWith(node) {
    if (this.dialogue) return;
    // busy 超过 1.2 秒还没释放，说明上一个动画回调丢了（异常路径），
    // 这里直接放行，避免「走到宝箱前点不动、按 E 也没反应」。
    if (this.busy) {
      if ((this.busyMs || 0) > 1200) {
        this.busy = false;
        this.busyMs = 0;
      } else {
        return;
      }
    }
    if (node.kind === 'chest') this.openChestNode(node);
    else this.readObjectNode(node);
  }

  openChestNode(node) {
    const c = node.def;
    // 已开过：只提示，绝不再发奖
    if (node.opened || GameState.hasChest(c.id)) {
      node.opened = true;
      this.hudToast(`「${c.name}」已经空了`, { size: 15, color: COLORS.textDim, duration: 1500 });
      return;
    }
    // 先落盘再发奖，避免中途刷新导致重复领取
    if (!GameState.openChest(c.id)) return;
    node.opened = true;

    sfx.confirm();
    this.cameras.main.flash(160, 90, 80, 40);
    node.spr.setTexture('chest_open');
    node.spr.setAlpha(0.55);
    this.tweens.add({ targets: node.spr, scaleX: PX * 1.15, scaleY: PX * 0.9, duration: 110, yoyo: true });

    const got = GameState.grantRewards(c.rewards);
    GameState.save();
    QuestSystem.emit('chest', { id: c.id });
    this.refreshQuestMarks();

    this.busy = true;
    this.hudToast(`打开「${c.name}」\n${got.join('　')}`, {
      size: fitSize(this, 16, 12, 18),
      color: COLORS.goldText,
      duration: 2400,
    });
    this.time.delayedCall(600, () => {
      this.busy = false;
    });
  }

  readObjectNode(node) {
    const o = node.def;
    const first = !node.done && !GameState.hasObject(o.id);
    if (first) {
      GameState.markObject(o.id);
      node.done = true;
      node.spr.setAlpha(0.45);
      const got = GameState.grantRewards(o.rewards);
      if (o.kind === 'scroll') QuestSystem.emit('item', { id: o.id });
      GameState.save();
      this.refreshQuestMarks();
      this.hudToast(got.length ? `获得 ${got.join('　')}` : '记下了', {
        size: 15,
        color: COLORS.goodText,
        duration: 1600,
      });
      sfx.confirm();
    }
    const lines = o.text.split('\n').map((t) => ({ who: o.name, text: t }));
    this.showDialogue(lines, () => {
      this.busy = false;
    });
  }

  startBattle(m) {
    this.busy = true;
    // 记住战斗位置与怪物下标：赢了回到原地，这只怪也不再出现
    Runtime.setReturn(this.areaId, this.player.x, this.player.y);
    sfx.encounter();
    this.cameras.main.flash(180, 30, 40, 80);
    this.cameras.main.shake(180, 0.006);
    this.time.delayedCall(220, () => {
      this.scene.start('Battle', {
        monsterId: m.def.id,
        areaId: this.areaId,
        monsterIndex: m.index,
      });
    });
  }

  usePortal(p) {
    if (!GameState.isUnlocked(p.to)) {
      this.busy = true;
      const need = p.need || '继续推进主线';
      this.hudToast(`「${p.label}」暂时过不去\n开启条件：${need}`, {
        size: fitSize(this, 17, 13, 19),
        color: COLORS.badText,
        duration: 3200,
      });
      this.time.delayedCall(900, () => {
        this.busy = false;
      });
      return;
    }
    this.busy = true;
    sfx.confirm();
    // 故意不用 fadeOut / fadeIn：淡出回调（camerafadeoutcomplete）一旦丢失，
    // 相机就永久停在全黑，表现为「黑屏且动不了」。改用一次短闪 + 定时切换。
    this.cameras.main.flash(140, 18, 26, 54);
    const fromArea = this.areaId;
    this.time.delayedCall(150, () => this.switchArea(p.to));
    // 兜底：定时切换万一没执行（场景被打断），2 秒后自动解锁，绝不把玩家锁死
    this.time.delayedCall(2000, () => {
      if (this.busy && this.areaId === fromArea) this.busy = false;
    });
  }

  /**
   * 原地切换区域。
   *
   * 不用 scene.restart() / scene.start(自己)：那会重新 launch Hud、重建整个场景，
   * 实测会让场景停在「RUNNING 但 update 不再被调用」的僵死状态
   * （人物走不动、宝箱点不开）。这里只重建世界与实体，场景实例本身不动。
   */
  switchArea(to) {
    // 清掉残留的淡入/淡出特效，否则会有黑幕叠在画面上（黑屏就死在这）
    this.cameras.main.resetFX();
    this.cameras.main.setAlpha(1);
    this.areaId = to;
    GameState.data.area = to;
    GameState.save();
    Runtime.resetArea(to);

    // 清掉旧地图与实体（Hud 是独立场景，不受影响）
    this.children.removeAll(true);
    this.prompt = null;
    this.dialogue = null;

    this.area = getArea(to);
    this.rows = this.area.rows;
    this.returnPos = null;
    this.portalCooldown = 700;
    this.talkCooldown = 0;

    this.buildWorld();
    this.buildPlayer();
    this.buildEntities();
    this.setupCamera();
    this.applyZoom();

    this.cameras.main.flash(160, 18, 26, 54);
    this.busy = false;

    this.scene.get('Hud')?.refresh?.();
    this.time.delayedCall(200, () => {
      this.hudToast(`${this.area.name}\n${this.area.subtitle}`, {
        size: fitSize(this, 22, 15, 26),
        color: COLORS.accentText,
        duration: 2000,
      });
    });
  }

  talkTo(n) {
    this.busy = true;
    const d = GameState.data;
    let lines = [];

    if (n.id === 'scholar') {
      if (!d.quest.talkedScholar) {
        lines = [
          { who: '老学者 · 黎曼', text: '你终于来了。这片大陆的怪物，都是由"没记牢的公式"变成的。' },
          { who: '老学者 · 黎曼', text: '它们不怕刀，只怕你答对题。答对，你的技能才算真的落在它们身上。' },
          { who: '老学者 · 黎曼', text: '往东走是导数森林。击败 3 只怪物，回来找我，我教你「三角爆破」。' },
        ];
        d.quest.talkedScholar = true;
      } else if (d.quest.forestKills >= 3 && !d.quest.scholarReward) {
        d.quest.scholarReward = true;
        d.skills.trig = true;
        d.gold += 30;
        lines = [
          { who: '老学者 · 黎曼', text: `你已经解决了 ${d.quest.forestKills} 只。不错，公式开始听你的话了。` },
          { who: '老学者 · 黎曼', text: '这是「三角爆破」。三角函数求导的符号最容易记错，用它之前先想清楚负号。' },
          { who: '老学者 · 黎曼', text: '（获得 30 金币，解锁技能：三角爆破）' },
        ];
        sfx.levelup();
      } else if (!d.unlocked.ruins) {
        lines = [
          { who: '老学者 · 黎曼', text: '积分遗迹还封着。在森林里再解决几只，封印会自己松动。' },
          { who: '老学者 · 黎曼', text: `目前战果：${d.quest.forestKills} 只。再努把力。` },
        ];
      } else {
        lines = [
          { who: '老学者 · 黎曼', text: '遗迹开了。那里的怪物会逼你写完整的答案 —— 漏掉积分常数 C，它就会笑你。' },
          { who: '老学者 · 黎曼', text: '去吧。记住，答错不是丢脸，是它反击的唯一机会。' },
        ];
      }
    } else if (n.id === 'traveler') {
      if (!d.quest.metTraveler) {
        d.quest.metTraveler = true;
        lines = [
          { who: '迷路的旅人', text: '别看我这样，我以前是数学系的。' },
          { who: '迷路的旅人', text: '(xⁿ)′ = n·xⁿ⁻¹，指数要往下掉一个；积分反过来，指数往上加一个再除。' },
          { who: '迷路的旅人', text: '还有，∫(1/x)dx 不是 x⁰/0 —— 那是 ln|x|。我当年就栽在这。' },
        ];
      } else {
        lines = [{ who: '迷路的旅人', text: '树影里的公式会动，但规则不会变。' }];
      }
    } else if (n.id === 'stele') {
      lines = [
        { who: '古老石碑', text: '此处刻着一句话：面积，是无穷小累加的形状。' },
        { who: '古老石碑', text: '深处的守卫以定积分为身。它要求你算准上下限之间的差，一步都不能错。' },
        { who: '古老石碑', text: '（提示：定积分题先找原函数，再代入上限减下限）' },
      ];
    } else if (n.id === 'mountaineer') {
      lines = [{ who: '登山者 · 阿岚', text: '往上就是山脊了。风大，站稳。' }];
    }

    // ── 支线任务：接取 / 进度 / 交付，全部挂在真实事件上 ──
    const quest = questsByGiver(n.id)[0];
    let afterTalk = null;
    if (quest) {
      const st = GameState.questState(quest.id);
      const who = NPC_LABEL[n.id] || 'NPC';

      if (st === 'none') {
        lines = lines.concat(quest.dialogue.offer);
        afterTalk = () => {
          if (QuestSystem.accept(quest.id)) {
            this.hudToast(`接取支线：${quest.name}\n${quest.goalText}`, {
              size: fitSize(this, 16, 12, 18),
              color: COLORS.accentText,
              duration: 2600,
            });
            sfx.levelup();
          }
        };
      } else if (st === 'active') {
        if (QuestSystem.isReady(quest.id)) {
          lines = lines
            .concat(quest.dialogue.ready)
            .concat([{ who, text: `（任务完成　${rewardText(quest.rewards)}）` }]);
          afterTalk = () => {
            const got = QuestSystem.turnIn(quest.id);
            if (!got) return;
            this.hudToast(`支线完成：${quest.name}\n${got.join('　')}`, {
              size: fitSize(this, 16, 12, 18),
              color: COLORS.goldText,
              duration: 2600,
            });
            sfx.levelup();
          };
        } else {
          const p = GameState.questProgress(quest.id);
          lines = lines
            .concat(quest.dialogue.progress)
            .concat([{ who, text: `（进度 ${p}/${quest.goal.count}　${quest.goalText}）` }]);
        }
      } else if (st === 'done') {
        lines = lines.concat(quest.dialogue.done);
      }
    }

    this.showDialogue(lines, () => {
      this.busy = false;
      // 对话刚结束：短时间内别被同一个 NPC 再弹一次，避免「关不掉的对话」
      this.talkCooldown = 900;
      if (afterTalk) afterTalk();
      // 任务状态可能刚变（接取 / 交付），标记要跟着更新
      this.refreshQuestMarks();
      GameState.save();
    });
  }

  /**
   * 对话框交给 Hud 场景渲染。
   * 主相机带 zoom，同一场景里的 UI 会被一起放大偏移，只有无缩放的场景才稳定。
   */
  showDialogue(lines, onDone) {
    const hud = this.scene.get('Hud');
    if (!hud || !hud.scene.isActive() || typeof hud.showDialogue !== 'function') {
      onDone && onDone();
      return;
    }
    this.busy = true;
    this.dialogue = true;
    hud.showDialogue(lines, () => {
      this.dialogue = null;
      onDone && onDone();
    });
  }

  /**
   * 脱困：把玩家放回出生点，并清掉一切可能卡住的状态。
   * 暂停菜单里的「我卡住了」按钮会调用它。
   */
  escape() {
    try {
      this.destroyQuiz?.();
    } catch {}
    this.cameras.main.resetFX();
    this.cameras.main.setAlpha(1);
    this.busy = false;
    this.dialogue = null;
    this.talkCooldown = 600;
    this.portalCooldown = 900;
    if (this.scene.get('Hud')?.dlg) {
      const hud = this.scene.get('Hud');
      hud.dlg = null;
      if (hud.dlgRoot) {
        hud.dlgRoot.destroy(true);
        hud.dlgRoot = null;
      }
    }
    const sp = this.area.spawn;
    this.player.x = sp.x * this.ts + this.ts / 2;
    this.player.y = (sp.y + 1) * this.ts - 2;
    this.player.setDepth(this.player.y);
    this.cameras.main.centerOn(this.player.x, this.player.y);
    GameState.save();
    this.hudToast('已回到本区域出生点', { size: 16, color: COLORS.goodText, duration: 1800 });
  }
  openPause() {
    if (this.busy || this.dialogue) return;
    this.scene.pause();
    this.scene.pause('Hud');
    this.scene.launch('Pause', { from: ['Map', 'Hud'] });
  }

  openPanel(mode) {
    if (this.busy || this.dialogue) return;
    this.scene.pause();
    this.scene.pause('Hud');
    this.scene.launch('Panel', { mode, from: ['Map', 'Hud'] });
  }
}
