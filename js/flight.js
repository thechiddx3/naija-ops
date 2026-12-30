/* Naija Ops - Act V: Flight to Sambisa Forest (Dodging Firejet Bullets) */
(function () {
  'use strict';

  const { Mat4, MathUtils } = window.NO;

  const FLIGHT_DURATION = 52.0; // seconds from Lagos airspace to Sambisa Forest approach
  const PLAYER_MAX_X = 11.5;
  const PLAYER_MIN_Y = 5.5;
  const PLAYER_MAX_Y = 18.0;

  class FlightSequence {
    constructor(renderer, audio) {
      this.renderer = renderer;
      this.audio = audio;
      this.reset();
    }

    reset() {
      this.active = false;
      this.elapsed = 0;
      this.px = 0;
      this.py = 10.5;
      this.vx = 0;
      this.vy = 0;
      this.bank = 0;
      this.pitch = 0;
      this.rollTimer = 0;
      this.rollCooldown = 0;
      this.hull = 100;
      this.invuln = 0;
      this.fireCooldown = 0;
      this.scroll = 0;
      this.jetSpawnTimer = 1.4;
      this.kills = 0;
      this.scoreBonus = 0;
      this.hostileJets = [];
      this.enemyBullets = [];
      this.playerBullets = [];
      this.scenery = [];
      this._buildScenery();
    }

    _buildScenery() {
      this.scenery = [];
      // Rolling Nigerian savanna / Sahel patches & sunlit clouds scrolling beneath
      for (let i = 0; i < 44; i++) {
        const isCloud = i % 3 === 0;
        this.scenery.push({
          kind: isCloud ? 'cloud' : 'terrain',
          x: (Math.random() - 0.5) * (isCloud ? 88 : 110),
          y: isCloud ? (24 + Math.random() * 14) : 0.08,
          z: -i * 6.5 - Math.random() * 4,
          sx: isCloud ? (8 + Math.random() * 10) : (6 + Math.random() * 14),
          sy: isCloud ? (1.8 + Math.random() * 1.4) : (0.15),
          sz: isCloud ? (6 + Math.random() * 8) : (6 + Math.random() * 12),
          shade: Math.random()
        });
      }
    }

    start() {
      this.reset();
      this.active = true;
    }

    _spawnExplosion(x, y, z, audioDist = 6, count = 18) {
      this.audio.playExplosion(audioDist);
      for (let p = 0; p < count; p++) {
        this.renderer.spawnParticle({
          x, y, z,
          vx: (Math.random() - 0.5) * 16, vy: (Math.random() - 0.5) * 11, vz: (Math.random() - 0.5) * 14,
          size: 1.8 + Math.random() * 1.6, grow: 2.8, life: 0.65 + Math.random() * 0.25,
          r: 1.0, g: 0.48 + Math.random() * 0.36, b: 0.14, a: 0.95, additive: true
        });
      }
      for (let s = 0; s < Math.ceil(count * 0.5); s++) {
        this.renderer.spawnParticle({
          x: x + (Math.random() - 0.5) * 2.2, y: y + (Math.random() - 0.5) * 1.5, z: z + (Math.random() - 0.5) * 2.0,
          vx: (Math.random() - 0.5) * 8, vy: 1.5 + Math.random() * 5, vz: (Math.random() - 0.5) * 8,
          size: 2.2 + Math.random() * 1.5, grow: 2.2, life: 1.1 + Math.random() * 0.5,
          r: 0.14, g: 0.14, b: 0.15, a: 0.7
        });
      }
    }

    _appendJet(items, x, y, z, bank, pitch, roll, isEnemy) {
      const root = Mat4.create();
      Mat4.fromTRS(root, x, y, z, pitch, isEnemy ? Math.PI : 0, bank + roll, 1, 1, 1);

      const pushPart = (opts) => {
        const lm = Mat4.create();
        Mat4.fromTRS(lm, opts.x || 0, opts.y || 0, opts.z || 0, opts.rx || 0, opts.ry || 0, opts.rz || 0, opts.sx ?? 1, opts.sy ?? 1, opts.sz ?? 1);
        const wm = Mat4.create();
        Mat4.multiply(wm, root, lm);
        items.push({
          model: wm,
          mesh: opts.mesh || 'box',
          tex: opts.tex || 'steel',
          color: opts.color,
          emissive: opts.emissive || [0, 0, 0],
          rough: opts.rough ?? 0.35,
          metal: opts.metal ?? 0.72,
          castShadow: false
        });
      };

      const flameCol = isEnemy ? [1.0, 0.32, 0.12] : [1.0, 0.68, 0.24];
      const flameEm = isEnemy ? [3.0, 0.85, 0.2] : [3.2, 1.75, 0.45];
      const flicker = 0.85 + Math.random() * 0.45;

      // Use real 3D figher_jet.glb model when loaded!
      const jetModel = window.NO.models && window.NO.models.fighterJet;
      if (jetModel && window.NO.appendGLB) {
        const lenSrc = Math.max(jetModel.size[0], jetModel.size[2], 0.01);
        const alongX = jetModel.size[0] > jetModel.size[2] * 1.05;
        const targetLen = isEnemy ? 6.2 : 6.8;
        const sc = targetLen / lenSrc;
        const jm = Mat4.create();
        // Align longest axis along Z (facing -Z away from chase camera)
        Mat4.fromTRS(jm, 0, 0, 0, 0, alongX ? Math.PI * 0.5 : 0, 0, sc, sc, sc);
        Mat4.translate(jm, jm, -jetModel.center[0], -jetModel.center[1], -jetModel.center[2]);
        const jw = Mat4.create();
        Mat4.multiply(jw, root, jm);
        window.NO.appendGLB(jetModel, jw, items, {
          castShadow: false,
          tint: isEnemy ? [0.72, 0.36, 0.32] : [1.0, 1.04, 1.0],
          emissive: isEnemy ? [0.16, 0.03, 0.02] : [0.02, 0.04, 0.02],
          rough: 0.42,
          metal: 0.65
        });
        // Sleek twin afterburners tucked tightly into the rear exhaust nozzles
        for (const ex of [-0.22, 0.22]) {
          pushPart({ mesh: 'cylLow', tex: 'white', color: flameCol, emissive: flameEm, x: ex, y: 0.02, z: targetLen * 0.44, rx: Math.PI * 0.5, sx: 0.15, sy: 0.58 * flicker, sz: 0.15, rough: 0.1, metal: 0 });
        }
        return;
      }

      const bodyCol = isEnemy ? [0.22, 0.22, 0.24] : [0.20, 0.38, 0.24];
      const trimCol = isEnemy ? [0.78, 0.16, 0.12] : [0.92, 0.94, 0.92];

      // Sleek fuselage & nose cone pointing -Z
      pushPart({ mesh: 'box', color: bodyCol, x: 0, y: 0, z: 0, sx: 0.92, sy: 0.62, sz: 4.4 });
      pushPart({ mesh: 'cylLow', color: trimCol, x: 0, y: -0.02, z: -2.8, rx: Math.PI * 0.5, sx: 0.62, sy: 1.5, sz: 0.52 });
      // Tinted cockpit canopy
      pushPart({ mesh: 'sphere', tex: 'white', color: [0.12, 0.24, 0.32], x: 0, y: 0.36, z: -1.15, sx: 0.62, sy: 0.44, sz: 1.55, rough: 0.14, metal: 0.9 });
      // Swept main delta wings + trim tips
      pushPart({ mesh: 'box', color: bodyCol, x: -1.75, y: -0.04, z: 0.45, ry: 0.36, sx: 2.9, sy: 0.11, sz: 1.55 });
      pushPart({ mesh: 'box', color: bodyCol, x: 1.75, y: -0.04, z: 0.45, ry: -0.36, sx: 2.9, sy: 0.11, sz: 1.55 });
      pushPart({ mesh: 'box', color: trimCol, x: -2.95, y: -0.03, z: 0.92, ry: 0.36, sx: 0.55, sy: 0.12, sz: 0.85 });
      pushPart({ mesh: 'box', color: trimCol, x: 2.95, y: -0.03, z: 0.92, ry: -0.36, sx: 0.55, sy: 0.12, sz: 0.85 });
      // Twin canted tail stabilizers
      pushPart({ mesh: 'box', color: trimCol, x: -0.58, y: 0.62, z: 1.65, rz: 0.3, sx: 0.12, sy: 1.05, sz: 1.05 });
      pushPart({ mesh: 'box', color: trimCol, x: 0.58, y: 0.62, z: 1.65, rz: -0.3, sx: 0.12, sy: 1.05, sz: 1.05 });
      // Twin afterburners
      for (const ex of [-0.30, 0.30]) {
        pushPart({ mesh: 'cylLow', tex: 'white', color: flameCol, emissive: flameEm, x: ex, y: -0.02, z: 2.55, rx: Math.PI * 0.5, sx: 0.28, sy: 0.85 * flicker, sz: 0.28, rough: 0.1, metal: 0 });
      }
    }

    update(dt, input) {
      if (!this.active) return { status: 'idle' };

      this.elapsed += dt;
      this.scroll += dt * 78;
      this.invuln = Math.max(0, this.invuln - dt);
      this.rollCooldown = Math.max(0, this.rollCooldown - dt);
      this.fireCooldown = Math.max(0, this.fireCooldown - dt);

      const progress = MathUtils.clamp(this.elapsed / FLIGHT_DURATION, 0, 1);

      // Barrel-roll dodge (gives brief i-frames + snappy dodge feel!)
      if (input.dodge && this.rollCooldown <= 0 && this.rollTimer <= 0) {
        this.rollTimer = 0.48;
        this.rollCooldown = 1.65;
        this.invuln = Math.max(this.invuln, 0.48);
        this.audio.playBulletWhiz(0);
      }
      if (this.rollTimer > 0) this.rollTimer = Math.max(0, this.rollTimer - dt);

      // Responsive flight steering (WASD / Arrows / Left Stick)
      const moveSpeed = 16.5;
      const targetVx = input.mx * moveSpeed;
      const targetVy = input.my * (moveSpeed * 0.78);
      this.vx = MathUtils.damp(this.vx, targetVx, 9, dt);
      this.vy = MathUtils.damp(this.vy, targetVy, 9, dt);
      this.px = MathUtils.clamp(this.px + this.vx * dt, -PLAYER_MAX_X, PLAYER_MAX_X);
      this.py = MathUtils.clamp(this.py + this.vy * dt, PLAYER_MIN_Y, PLAYER_MAX_Y);
      this.bank = MathUtils.damp(this.bank, -input.mx * 0.55, 8, dt);
      this.pitch = MathUtils.damp(this.pitch, input.my * 0.25, 8, dt);

      // Player wing autocannon
      if (input.fire && this.fireCooldown <= 0) {
        this.fireCooldown = 0.14;
        for (const side of [-1.2, 1.2]) {
          this.playerBullets.push({ x: this.px + side, y: this.py - 0.1, z: -2.6, vz: -125 });
        }
        this.audio.playEnemyShot(18, 0);
      }

      // Spawn incoming hostile Firejet waves (escalates as player nears Sambisa Forest!)
      this.jetSpawnTimer -= dt;
      if (this.jetSpawnTimer <= 0 && this.elapsed < FLIGHT_DURATION - 4.0) {
        const wave = progress > 0.5 ? 2 : 1;
        this.jetSpawnTimer = progress > 0.55 ? 2.5 : 3.2;
        for (let i = 0; i < wave; i++) {
          const laneX = MathUtils.clamp((Math.random() - 0.5) * 20 + (i === 1 ? (i * 6 - 3) : 0), -10.5, 10.5);
          const laneY = MathUtils.rand(7.0, 16.5);
          this.hostileJets.push({
            x: laneX,
            y: laneY,
            z: -120 - i * 18,
            baseX: laneX,
            phase: Math.random() * Math.PI * 2,
            hp: 40,
            fireTimer: MathUtils.rand(0.45, 1.05),
            speed: 28 + progress * 10
          });
        }
      }

      // Update scrolling terrain & clouds
      for (const sc of this.scenery) {
        sc.z += dt * (sc.kind === 'cloud' ? 42 : 78);
        if (sc.z > 28) {
          sc.z = -240 - Math.random() * 40;
          sc.x = (Math.random() - 0.5) * (sc.kind === 'cloud' ? 92 : 110);
        }
      }

      // Update hostile Firejets & their incoming cannon bursts
      let hitThisFrame = false;
      for (let i = this.hostileJets.length - 1; i >= 0; i--) {
        const j = this.hostileJets[i];
        j.z += j.speed * dt;
        j.phase += dt * 1.9;
        j.x = MathUtils.clamp(j.baseX + Math.sin(j.phase) * 3.4, -11.5, 11.5);
        j.fireTimer -= dt;
        if (j.fireTimer <= 0 && j.z > -95 && j.z < -12) {
          j.fireTimer = MathUtils.rand(0.65, 1.15);
          // Aim glowing crimson bullet burst near player's lane (clearly telegraphed & dodgeable!)
          const dx = this.px - j.x;
          const dy = this.py - j.y;
          const dz = 0 - j.z;
          const d = Math.max(1, Math.hypot(dx, dy, dz));
          const spd = 62;
          this.enemyBullets.push({
            x: j.x, y: j.y, z: j.z + 2.2,
            vx: (dx / d) * spd + (Math.random() - 0.5) * 3.2,
            vy: (dy / d) * spd + (Math.random() - 0.5) * 2.2,
            vz: (dz / d) * spd
          });
        }
        // Jet flyby past player or collision
        if (j.z > 14) {
          this.hostileJets.splice(i, 1);
          continue;
        }
        if (this.invuln <= 0 && Math.abs(j.z) < 2.6 && Math.hypot(j.x - this.px, j.y - this.py) < 2.6) {
          this.hull = Math.max(0, this.hull - 20);
          this.invuln = 0.55;
          hitThisFrame = true;
          this._spawnExplosion((j.x + this.px) * 0.5, (j.y + this.py) * 0.5, 0, 2, 22);
          this.hostileJets.splice(i, 1);
        }
      }

      // Update enemy glowing tracer bullets (check dodge!)
      for (let i = this.enemyBullets.length - 1; i >= 0; i--) {
        const b = this.enemyBullets[i];
        b.x += b.vx * dt;
        b.y += b.vy * dt;
        b.z += b.vz * dt;
        if (b.z > 12) {
          this.enemyBullets.splice(i, 1);
          continue;
        }
        if (this.invuln <= 0 && Math.abs(b.z) < 1.9 && Math.hypot(b.x - this.px, b.y - this.py) < 1.65) {
          this.hull = Math.max(0, this.hull - 11);
          this.invuln = 0.28;
          hitThisFrame = true;
          if (this.audio.playJetHit) this.audio.playJetHit();
          else this.audio.playPlayerDamage();
          this.enemyBullets.splice(i, 1);
        }
      }

      // Update player autocannon bullets vs hostile Firejets
      for (let i = this.playerBullets.length - 1; i >= 0; i--) {
        const b = this.playerBullets[i];
        b.z += b.vz * dt;
        if (b.z < -150) { this.playerBullets.splice(i, 1); continue; }
        let hit = false;
        for (let k = this.hostileJets.length - 1; k >= 0; k--) {
          const j = this.hostileJets[k];
          if (Math.abs(b.z - j.z) < 3.6 && Math.hypot(b.x - j.x, b.y - j.y) < 3.0) {
            j.hp -= 20;
            hit = true;
            this.audio.playHitMarker(false);
            if (j.hp <= 0) {
              this.kills++;
              this.scoreBonus += 300;
              this._spawnExplosion(j.x, j.y, j.z, Math.max(4, Math.abs(j.z) * 0.22), 18);
              this.hostileJets.splice(k, 1);
            }
            break;
          }
        }
        if (hit) this.playerBullets.splice(i, 1);
      }

      this.renderer.updateParticles(dt);

      if (this.hull <= 0) {
        this._spawnExplosion(this.px, this.py, 0, 1, 28);
        this.active = false;
        return { status: 'defeat', progress, hull: 0, hit: true, kills: this.kills, scoreBonus: this.scoreBonus };
      }
      if (this.elapsed >= FLIGHT_DURATION) {
        this.active = false;
        this.scoreBonus += 1200;
        return { status: 'victory', progress: 1, hull: this.hull, hit: false, kills: this.kills, scoreBonus: this.scoreBonus };
      }
      return {
        status: 'playing',
        progress,
        hull: this.hull,
        hit: hitThisFrame,
        rollReady: this.rollCooldown <= 0,
        kills: this.kills,
        scoreBonus: this.scoreBonus
      };
    }

    render(time) {
      const staticItems = [];
      const dynamicItems = [];
      const progress = MathUtils.clamp(this.elapsed / FLIGHT_DURATION, 0, 1);
      const camX = this.px * 0.58;
      const camY = this.py + 3.4;
      const camZ = 12.2;

      // Seamless curved sky dome using skybox_skydays_3.glb's painted sky texture (zero box corners or floor edges!)
      const skyModel = window.NO.models && window.NO.models.flightSkybox;
      const skyTex = skyModel && skyModel.parts && skyModel.parts[0] && skyModel.parts[0].customTex;
      if (skyTex) {
        const sm = Mat4.create();
        // buildSphere has radius 0.5, so scale 420 -> radius 210m (inside far=240, encompasses jets at z=-120!)
        Mat4.fromTRS(sm, camX, camY - 4, camZ, 0, Math.PI * 0.5 + this.elapsed * 0.008, 0, 420, 420, 420);
        staticItems.push({
          model: sm,
          mesh: 'sphere',
          customTex: skyTex,
          color: [1.0, 1.0, 1.0],
          uvX: 1, uvY: 1,
          unlit: true,
          doubleSided: true,
          castShadow: false,
          noShadowRecv: true
        });
      } else if (skyModel && window.NO.appendGLB) {
        const skyDiam = Math.max(skyModel.size[0], skyModel.size[1], skyModel.size[2], 0.01);
        const skyScale = 220 / skyDiam;
        const sm = Mat4.create();
        Mat4.fromTRS(sm, camX, camY - 10, camZ, 0, 0, 0, skyScale, skyScale, skyScale);
        Mat4.translate(sm, sm, -skyModel.center[0], -skyModel.center[1], -skyModel.center[2]);
        window.NO.appendGLB(skyModel, sm, staticItems, {
          unlit: true, castShadow: false, noShadowRecv: true, doubleSided: true,
          tint: [1.0, 1.0, 1.0], emissive: [0, 0, 0], bump: 0.0
        });
      }

      // Clean pure skybox_skydays_3.glb background (no distracting flat terrain squares)

      // Render player jet (Captain Bassey — NAF Interceptor)
      const rollAngle = this.rollTimer > 0 ? ((0.48 - this.rollTimer) / 0.48) * Math.PI * 2 : 0;
      this._appendJet(dynamicItems, this.px, this.py, 0, this.bank, this.pitch, rollAngle, false);

      // Render hostile Firejets
      for (const j of this.hostileJets) {
        this._appendJet(dynamicItems, j.x, j.y, j.z, Math.cos(j.phase) * -0.35, 0, 0, true);
      }

      // Render sleek glowing crimson hostile Firejet tracers & amber player autocannon rounds
      for (const b of this.enemyBullets) {
        const bm = Mat4.create();
        Mat4.fromTRS(bm, b.x, b.y, b.z, 0, 0, 0, 0.22, 0.22, 1.55);
        dynamicItems.push({ model: bm, mesh: 'sphere', tex: 'white', color: [1.0, 0.22, 0.14], emissive: [3.6, 0.72, 0.28], rough: 0.1, castShadow: false });
      }
      for (const b of this.playerBullets) {
        const bm = Mat4.create();
        Mat4.fromTRS(bm, b.x, b.y, b.z, 0, 0, 0, 0.22, 0.22, 2.6);
        dynamicItems.push({ model: bm, mesh: 'box', tex: 'white', color: [1.0, 0.86, 0.38], emissive: [3.2, 2.4, 0.75], rough: 0.1, castShadow: false });
      }

      // Dramatic chase camera slightly behind and above Captain Bassey's fighter jet
      this.renderer.render({
        camPos: [camX, camY, camZ],
        camYaw: -this.px * 0.012,
        camPitch: -0.14,
        fov: 1.08,
        vmFov: 0.9,
        staticItems,
        dynamicItems,
        decals: [],
        lightShafts: [],
        lights: [],
        weaponItems: null,
        muzzleFlash: null,
        weaponLight: null,
        skipSSAO: true,
        time
      });
    }
  }

  window.NO = window.NO || {};
  window.NO.FlightSequence = FlightSequence;
})();