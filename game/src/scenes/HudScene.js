import Phaser from 'phaser';
import { COLORS, FONT, makeBar, makeButton, panel, fitSize, textStyle, toast } from '../core/ui.js';
import { GameState } from '../core/state.js';
import { AREA_LABEL } from '../data/areas.js';
import { sfx } from '../core/audio.js';

/**
 * 常驻 HUD。
 *
 * 单独一个 Scene 是为了避开主相机 zoom —— 地图相机有缩放，
 * 同一场景里 setScrollFactor(0) 的 UI 一样会被缩放，只有独立场景才不受影响。
 */
export default class HudScene extends Phaser.Scene {
  constructor() {
    super('Hud');
  }

  create() {
    this.map = this.scene.get('Map');
    this.isTouch = this.sys.game.device.input.touch;
    this.dlg = null;
    this.dlgRoot = null;
    this.build();
    this.scale.on('resize', this.onResize, this);
    this.events.once('shutdown', () => this.scale.off('resize', this.onResize, this));
    this.time.addEvent({ delay: 200, loop: true, callback: () => this.refresh() });

    // 兜底：对话打开时，场景级点击也能推进（不依赖遮罩命中）
    this.input.on('pointerdown', () => {
      if (this.dlg) this.stepDialogue();
    });

    this.input.keyboard?.on('keydown-E', () => {
      if (this.dlg) this.stepDialogue();
    });
    this.input.keyboard?.on('keydown-SPACE', () => {
      if (this.dlg) this.stepDialogue();
    });
  }

  showToast(str, opts = {}) {
    return toast(this, str, opts);
  }

  onResize() {
    this.cameras.resize(this.scale.width, this.scale.height);
    this.build();
    if (this.dlg) this.buildDialogue();
  }

  // ─────────────────────────── 对话 ───────────────────────────

  showDialogue(lines, onDone) {
    this.dlg = { lines, idx: 0, onDone };
    this.buildDialogue();
    this.stepDialogue();
  }

  buildDialogue() {
    if (this.dlgRoot) this.dlgRoot.destroy(true);
    const W = this.scale.width;
    const H = this.scale.height;
    const c = this.add.container(0, 0).setDepth(800);
    this.dlgRoot = c;

    const h = Math.min(168, H * 0.32);
    const w = Math.min(W - 20, 760);
    const x = (W - w) / 2;
    const y = H - h - 12;

    const veil = this.add.rectangle(0, 0, W, H, 0x05070f, 0.35).setOrigin(0).setInteractive();
    veil.on('pointerdown', () => this.stepDialogue());
    c.add(veil);
    c.add(panel(this, x, y, w, h, { fill: COLORS.panel, border: COLORS.border }));

    this.dlgName = this.add.text(x + 16, y + 12, '', {
      fontFamily: FONT,
      fontSize: '14px',
      color: '#f0d585',
      fontStyle: 'bold',
    });
    this.dlgBody = this.add.text(x + 16, y + 38, '', {
      fontFamily: FONT,
      fontSize: `${fitSize(this, 15, 12, 17)}px`,
      color: COLORS.text,
      lineSpacing: 7,
      wordWrap: { width: w - 32 },
    });
    c.add(this.dlgName);
    c.add(this.dlgBody);

    // 显式「继续」按钮：不依赖遮罩命中，手机端一定有反馈
    if (this.dlgBtn) {
      this.dlgBtn.destroy();
      this.dlgBtn = null;
    }
    this.dlgBtn = makeButton(this, {
      x: x + w - 46,
      y: y + h - 24,
      w: 72,
      h: 28,
      label: '继续 ▶',
      fontSize: 12,
      onClick: () => this.stepDialogue(),
    });
    c.add(this.dlgBtn.container);

    // 窗口尺寸变化会重建对话框，这里把当前这句重新填回去，
    // 否则重建后会出现一个空白对话框
    if (this.dlg.current) {
      this.dlgName.setText(this.dlg.current.who);
      this.dlgBody.setText(this.dlg.current.text);
    }

    const btn = makeButton(this, {
      x: x + w - 60,
      y: y + h - 28,
      w: 96,
      h: 36,
      label: '继续',
      fontSize: 14,
      onClick: () => this.stepDialogue(),
    });
    c.add(btn.container);
    c.add(btn.hit);
  }

  stepDialogue() {
    if (!this.dlg) return;
    // 防抖：遮罩与场景级监听可能同时触发同一次点击
    const now = Date.now();
    if (this.__lastStep && now - this.__lastStep < 90) return;
    this.__lastStep = now;
    if (this.dlg.idx >= this.dlg.lines.length) {
      this.endDialogue();
      return;
    }
    const line = this.dlg.lines[this.dlg.idx++];
    this.dlg.current = line;
    if (this.dlgName) this.dlgName.setText(line.who);
    if (this.dlgBody) this.dlgBody.setText(line.text);
    sfx.ui();
  }

  endDialogue() {
    const cb = this.dlg ? this.dlg.onDone : null;
    if (this.dlgBtn) {
      this.dlgBtn.destroy();
      this.dlgBtn = null;
    }
    if (this.dlgRoot) {
      this.dlgRoot.destroy(true);
      this.dlgRoot = null;
    }
    this.dlg = null;
    if (cb) cb();
  }

  build() {
    this.children.removeAll(true);
    const W = this.scale.width;
    const barH = 50;

    const g = this.add.graphics().setDepth(0);
    g.fillStyle(COLORS.bgDeep, 0.88);
    g.fillRect(0, 0, W, barH);
    g.lineStyle(2, COLORS.borderSoft, 1);
    g.lineBetween(0, barH, W, barH);

    this.lvText = this.add
      .text(12, 7, '', { fontFamily: FONT, fontSize: `${fitSize(this, 15, 12, 16)}px`, color: COLORS.text, fontStyle: 'bold' })
      .setDepth(1);

    this.hpBar = makeBar(this, {
      x: 62,
      y: 8,
      w: Math.min(180, W * 0.3),
      h: 13,
      fill: COLORS.good,
      showText: true,
      fontSize: 10,
    });
    this.hpBar.container.setDepth(1);

    this.areaText = this.add
      .text(W - 12, 7, '', {
        fontFamily: FONT,
        fontSize: `${fitSize(this, 14, 11, 15)}px`,
        color: COLORS.accentText,
      })
      .setOrigin(1, 0)
      .setDepth(1);

    this.goldText = this.add
      .text(W - 12, 27, '', { fontFamily: FONT, fontSize: '12px', color: COLORS.goldText })
      .setOrigin(1, 0)
      .setDepth(1);

    // 右上角功能按钮
    const size = 36;
    const top = barH + 8;
    const btns = [
      { label: '技', action: () => this.openPanel('skills') },
      { label: '包', action: () => this.openPanel('bag') },
      { label: '任', action: () => this.openPanel('quests') },
      { label: '商', action: () => this.openShop() },
      { label: 'Ⅱ', action: () => this.openPause() },
    ];
    btns.forEach((b, i) => {
      const btn = makeButton(this, {
        x: W - 10 - size / 2 - i * (size + 6),
        y: top + size / 2,
        w: size,
        h: size,
        label: b.label,
        fontSize: 14,
        onClick: b.action,
      });
      btn.container.setDepth(2);
      btn.hit.setDepth(2);
    });

    // 左下方向键（触屏），十字布局
    if (this.isTouch) {
      const pad = 50;
      const gap = 6;
      const cell = pad + gap;
      const H = this.scale.height;
      const gridW = cell * 3 - gap;
      const baseX = 14;
      const baseY = H - 14 - gridW;
      const at = (col, row) => ({ x: baseX + col * cell + pad / 2, y: baseY + row * cell + pad / 2 });
      const dirs = [
        { label: '▲', dx: 0, dy: -1, ...at(1, 0) },
        { label: '◀', dx: -1, dy: 0, ...at(0, 1) },
        { label: '▶', dx: 1, dy: 0, ...at(2, 1) },
        { label: '▼', dx: 0, dy: 1, ...at(1, 2) },
      ];
      for (const d of dirs) {
        const btn = makeButton(this, { x: d.x, y: d.y, w: pad, h: pad, label: d.label, fontSize: 16, onClick: () => {} });
        btn.container.setDepth(2);
        btn.hit.setDepth(2);
        const press = () => {
          if (this.map && this.map.touchDir) {
            this.map.touchDir.x = d.dx;
            this.map.touchDir.y = d.dy;
          }
        };
        const release = () => {
          if (this.map && this.map.touchDir && this.map.touchDir.x === d.dx && this.map.touchDir.y === d.dy) {
            this.map.touchDir.x = 0;
            this.map.touchDir.y = 0;
          }
        };
        btn.hit.on('pointerdown', press);
        btn.hit.on('pointerup', release);
        btn.hit.on('pointerout', release);
      }
    }

    this.refresh();
  }

  refresh() {
    const d = GameState.data;
    if (!this.lvText) return;
    this.lvText.setText(`Lv.${d.level}`);
    this.hpBar.setRatio(d.hp / d.maxHp);
    this.hpBar.setColor(d.hp / d.maxHp < 0.3 ? COLORS.bad : COLORS.good);
    this.hpBar.setText(`${d.hp}/${d.maxHp}`);
    const area = AREA_LABEL[d.area] || '初始村庄';
    this.areaText.setText(area);
    this.goldText.setText(`金币 ${d.gold}　残页 ${d.fragments}`);
  }

  openPause() {
    if (!this.map || !this.map.scene.isActive()) return;
    sfx.ui();
    this.scene.pause('Map');
    this.scene.pause();
    this.scene.launch('Pause', { from: ['Map', 'Hud'] });
  }

  openPanel(mode) {
    if (!this.map || !this.map.scene.isActive()) return;
    if (this.map.dialogue || this.map.busy) return;
    sfx.ui();
    this.scene.pause('Map');
    this.scene.pause();
    this.scene.launch('Panel', { mode, from: ['Map', 'Hud'] });
  }

  openShop() {
    if (!this.map || !this.map.scene.isActive()) return;
    if (this.map.dialogue || this.map.busy) return;
    sfx.ui();
    this.scene.pause('Map');
    this.scene.pause();
    this.scene.launch('Shop', { from: ['Map', 'Hud'] });
  }
}
