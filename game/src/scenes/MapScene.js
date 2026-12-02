import Phaser from 'phaser';
import { TILE, PX, TEX, tileTextureFor } from '../core/art.js';
import { isBlockedChar, getArea } from '../data/areas.js';
import { MONSTERS } from '../data/monsters.js';
import { GameState } from '../core/state.js';
import { Runtime } from '../core/runtime.js';
import { COLORS, FONT, toast, fitSize } from '../core/ui.js';
import { sfx } from '../core/audio.js';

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
    this.busy = false;
    this.dialogue = null;
    this.touchDir = { x: 0, y: 0 };
    this.portalCooldown = 700;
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
      if (def.isBoss && GameState.data.flags.ruinsBossDefeated) continue;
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
      const key = n.id === 'scholar' ? 'npc_scholar' : n.id === 'stele' ? 'npc_stele' : 'npc_traveler';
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

    // 提示 NPC 头顶的小标记
    for (const n of this.npcs) {
      const mark = this.add
        .text(n.x, n.y - ts - 6, '!', {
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
    // 取「横向 15 格」与「纵向铺满整张地图」两者中更大的缩放，
    // 竖屏时地图比视口矮才不会露出边界外的黑边
    const zoom = Phaser.Math.Clamp(
      Math.max(this.scale.width / (15 * this.ts), this.scale.height / worldH),
      1,
      1.9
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
    if (this.portalCooldown > 0) this.portalCooldown -= delta;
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
        if (!n.talked) {
          n.talked = true;
          if (n.mark) n.mark.setVisible(false);
          this.talkTo(n);
          return;
        }
      } else if (!nowIn) {
        n.inRange = false;
      }
    }

    // 按 E 跟身边的 NPC 说话
    if (Phaser.Input.Keyboard.JustDown(this.keyE)) {
      const near = this.npcs.find((n) => Math.hypot(px - n.x, py - n.y) < 90);
      if (near) {
        this.talkTo(near);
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

  // ─────────────────────────── 交互 ───────────────────────────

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
    this.cameras.main.fadeOut(180, 0, 0, 0);
    this.cameras.main.once('camerafadeoutcomplete', () => {
      this.scene.start('Map', { areaId: p.to });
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
    }

    this.showDialogue(lines, () => {
      this.busy = false;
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
