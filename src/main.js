import Phaser from 'phaser';

// 星际狙击 v1.1 — 扫掠碰撞版
const W = 480, H = 720;

// 不用物理引擎：Container 的 body 在此环境不可靠，
// 改为手动移动 + 距离碰撞，逻辑简单且可验证。
class GameScene extends Phaser.Scene {
  constructor() { super('game'); }

  create() {
    this.score = 0;
    this.lives = 3;
    this.level = 1;
    this.fireDelay = 240;
    this.lastFire = 0;
    this.over = false;

    // 星空
    this.stars = [];
    for (let i = 0; i < 90; i++) {
      const s = this.add.circle(
        Math.random() * W, Math.random() * H,
        Math.random() * 1.6 + 0.4, 0xffffff, Math.random() * 0.7 + 0.3
      );
      s.sp = Math.random() * 1.8 + 0.5;
      this.stars.push(s);
    }

    // 玩家
    this.player = this.add.container(W / 2, H - 90).setDepth(5);
    const body = this.add.triangle(0, 0, 0, 22, 16, -18, -16, -18, 0x4fc3ff);
    const glow = this.add.triangle(0, 0, 0, 14, 9, -10, -9, -10, 0xffffff, 0.35);
    this.flame = this.add.triangle(0, 20, 0, 14, 7, 0, -7, 0, 0xffb347);
    this.player.add([body, glow, this.flame]);

    this.bullets = [];
    this.enemies = [];
    this.powerups = [];

    this.hud = this.add.text(14, 12, '', {
      fontSize: '17px', color: '#9fd8ff', fontFamily: 'monospace'
    }).setDepth(10);
    this.updateHud();

    this.cursors = this.input.keyboard.createCursorKeys();
    this.input.on('pointermove', (p) => {
      if (this.over) return;
      this.player.x = Phaser.Math.Clamp(p.x, 24, W - 24);
    });

    this.spawnTimer = this.time.addEvent({
      delay: 900 - this.level * 40,
      loop: true,
      callback: this.spawnEnemy,
      callbackScope: this
    });
  }

  updateHud() {
    this.hud.setText(`分数 ${this.score}   生命 ${'♥'.repeat(Math.max(0, this.lives))}   等级 ${this.level}`);
  }

  fire() {
    const now = this.time.now;
    if (now - this.lastFire < this.fireDelay) return;
    this.lastFire = now;
    const b = this.add.rectangle(this.player.x, this.player.y - 26, 4, 14, 0x7fe7ff).setDepth(4);
    b.vy = -620;
    b.prevY = b.y;
    this.bullets.push(b);
  }

  spawnEnemy() {
    if (this.over) return;
    const x = Phaser.Math.Between(26, W - 26);
    const e = this.add.container(x, -30).setDepth(3);
    const hull = this.add.circle(0, 0, 15, 0xff5c7a);
    const eye = this.add.circle(0, 3, 5, 0x33000a);
    e.add([hull, eye]);
    e.hp = this.level >= 3 ? 2 : 1;
    e.vx = Phaser.Math.Between(-40, 40);
    e.vy = 90 + this.level * 18;
    e.r = 15;
    this.enemies.push(e);
  }

  spawnPower(x, y) {
    const p = this.add.star(x, y, 5, 6, 12, 0xffd166).setDepth(4);
    p.vy = 90;
    p.r = 12;
    this.powerups.push(p);
  }

  burst(x, y, color) {
    for (let i = 0; i < 9; i++) {
      const p = this.add.circle(x, y, Phaser.Math.Between(2, 4), color).setDepth(6);
      this.tweens.add({
        targets: p,
        x: x + Phaser.Math.Between(-55, 55),
        y: y + Phaser.Math.Between(-55, 55),
        alpha: 0, scale: 0.2, duration: 420,
        onComplete: () => p.destroy()
      });
    }
  }

  gameOver() {
    this.over = true;
    if (this.spawnTimer) this.spawnTimer.remove();

    this.add.rectangle(W / 2, H / 2, W, 200, 0x000000, 0.75).setDepth(20);
    this.add.text(W / 2, H / 2 - 56, '游戏结束', {
      fontSize: '34px', color: '#ff5c7a', fontFamily: 'monospace'
    }).setOrigin(0.5).setDepth(21);
    this.add.text(W / 2, H / 2 - 6, `最终得分 ${this.score}　等级 ${this.level}`, {
      fontSize: '18px', color: '#9fd8ff', fontFamily: 'monospace'
    }).setOrigin(0.5).setDepth(21);
    this.add.text(W / 2, H / 2 + 52, '点击重新开始', {
      fontSize: '17px', color: '#ffd166', fontFamily: 'monospace'
    }).setOrigin(0.5).setDepth(21);

    this.input.once('pointerdown', () => this.scene.restart());
  }

  update(time, delta) {
    if (this.over) return;
    const dt = delta / 16.67;

    // 星空
    for (const s of this.stars) {
      s.y += s.sp * dt;
      if (s.y > H) { s.y = 0; s.x = Math.random() * W; }
    }

    // 玩家
    const sp = 5 * dt;
    if (this.cursors.left.isDown) this.player.x -= sp;
    if (this.cursors.right.isDown) this.player.x += sp;
    this.player.x = Phaser.Math.Clamp(this.player.x, 24, W - 24);
    this.flame.setScale(1, 0.7 + Math.random() * 0.6);

    // 自动开火
    this.fire();

    // 子弹
    for (let i = this.bullets.length - 1; i >= 0; i--) {
      const b = this.bullets[i];
      b.prevY = b.y;
      b.y += b.vy * dt;
      if (b.y < -20) { b.destroy(); this.bullets.splice(i, 1); }
    }

    // 敌机移动
    for (let i = this.enemies.length - 1; i >= 0; i--) {
      const e = this.enemies[i];
      e.y += e.vy * dt;
      e.x = Phaser.Math.Clamp(e.x + e.vx * dt, 20, W - 20);

      // 子弹命中
      let killed = false;
      for (let j = this.bullets.length - 1; j >= 0; j--) {
        const b = this.bullets[j];
        const lo = Math.min(b.prevY, b.y) - 20;
        const hi = Math.max(b.prevY, b.y) + 20;
        const crossed = e.y >= lo && e.y <= hi;
        if (crossed && Math.abs(b.x - e.x) < 16) {
          b.destroy(); this.bullets.splice(j, 1);
          e.hp -= 1;
          if (e.hp <= 0) {
            this.burst(e.x, e.y, 0xff5c7a);
            e.destroy(); this.enemies.splice(i, 1);
            this.score += 10;
            killed = true;
            if (this.score % 100 === 0) {
              this.level += 1;
              if (this.spawnTimer) this.spawnTimer.delay = Math.max(320, 900 - this.level * 40);
              this.fireDelay = Math.max(110, 240 - this.level * 12);
              this.spawnPower(e.x, Math.max(40, e.y));
            }
          } else {
            e.setAlpha(0.55);
            this.time.delayedCall(90, () => e.active && e.setAlpha(1));
          }
          this.updateHud();
          break;
        }
      }
      if (killed) continue;

      // 撞到玩家
      if (Math.abs(e.x - this.player.x) < 26 && Math.abs(e.y - this.player.y) < 26) {
        this.burst(e.x, e.y, 0xff5c7a);
        e.destroy(); this.enemies.splice(i, 1);
        this.lives -= 1;
        this.updateHud();
        this.cameras.main.shake(120, 0.008);
        this.tweens.add({ targets: this.player, alpha: 0.2, yoyo: true, repeat: 4,
          duration: 70, onComplete: () => this.player.setAlpha(1) });
        if (this.lives <= 0) { this.gameOver(); return; }
        continue;
      }

      // 出界
      if (e.y > H + 40) { e.destroy(); this.enemies.splice(i, 1); }
    }

    // 道具
    for (let i = this.powerups.length - 1; i >= 0; i--) {
      const p = this.powerups[i];
      p.y += p.vy * dt;
      if (Math.abs(p.x - this.player.x) < 30 && Math.abs(p.y - this.player.y) < 30) {
        p.destroy(); this.powerups.splice(i, 1);
        if (this.lives < 5) this.lives += 1; else this.score += 50;
        this.updateHud();
        continue;
      }
      if (p.y > H + 40) { p.destroy(); this.powerups.splice(i, 1); }
    }
  }
}

const game = new Phaser.Game({
  type: Phaser.AUTO,
  width: W,
  height: H,
  parent: 'app',
  backgroundColor: '#05070f',
  scale: { mode: Phaser.Scale.FIT, autoCenter: Phaser.Scale.CENTER_BOTH },
  scene: [GameScene]
});

window.__GAME__ = game;
