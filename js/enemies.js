/* Naija Ops - Boko Haram Insurgent AI & Articulated Tactical Models */
(function () {
  'use strict';

  const { Mat4, MathUtils, rayIntersectAABB, rayIntersectSphere } = window.NO;

  const ARCHETYPES = {
    rifleman: {
      label: 'INSURGENT RIFLEMAN',
      hp: 95,
      speed: 1.25,
      damage: 8,
      burstLen: 3,
      fireInterval: 0.14,
      cooldown: 1.5,
      range: 48,
      accuracy: 0.085,
      shirt: [0.28, 0.30, 0.22],
      pants: [0.22, 0.22, 0.20],
      vest: [0.40, 0.34, 0.22],
      headgear: [0.14, 0.14, 0.15],
      scale: 1.0,
      score: 100
    },
    flanker: {
      label: 'INSURGENT RUSHER',
      hp: 75,
      speed: 1.75,
      damage: 7,
      burstLen: 4,
      fireInterval: 0.11,
      cooldown: 1.15,
      range: 36,
      accuracy: 0.10,
      shirt: [0.20, 0.20, 0.21],
      pants: [0.16, 0.16, 0.18],
      vest: [0.36, 0.22, 0.18],
      headgear: [0.48, 0.18, 0.14],
      scale: 0.98,
      score: 125
    },
    heavy: {
      label: 'HEAVY GUNNER',
      hp: 205,
      speed: 0.95,
      damage: 10,
      burstLen: 5,
      fireInterval: 0.12,
      cooldown: 1.75,
      range: 52,
      accuracy: 0.095,
      shirt: [0.24, 0.25, 0.22],
      pants: [0.18, 0.19, 0.17],
      vest: [0.22, 0.24, 0.20],
      headgear: [0.20, 0.22, 0.20],
      scale: 1.14,
      score: 220
    },
    marksman: {
      label: 'BALCONY MARKSMAN',
      hp: 85,
      speed: 0.0,
      damage: 16,
      burstLen: 1,
      fireInterval: 0.3,
      cooldown: 2.2,
      range: 78,
      accuracy: 0.038,
      shirt: [0.32, 0.28, 0.22],
      pants: [0.20, 0.20, 0.18],
      vest: [0.34, 0.30, 0.22],
      headgear: [0.26, 0.24, 0.20],
      scale: 1.0,
      score: 180
    },
    commander: {
      label: 'INSURGENT COMMANDER',
      hp: 340,
      speed: 1.15,
      damage: 12,
      burstLen: 5,
      fireInterval: 0.11,
      cooldown: 1.45,
      range: 62,
      accuracy: 0.068,
      shirt: [0.18, 0.19, 0.17],
      pants: [0.14, 0.15, 0.14],
      vest: [0.58, 0.28, 0.14],
      headgear: [0.15, 0.16, 0.15],
      scale: 1.22,
      score: 500
    }
  };

  class Enemy {
    constructor(spawn, sectorIdx, id) {
      const a = ARCHETYPES[spawn.type] || ARCHETYPES.rifleman;
      this.id = id;
      this.type = spawn.type;
      this.sector = sectorIdx;
      this.arch = a;
      this.x = spawn.x;
      this.y = spawn.y || 0;
      this.z = spawn.z;
      this.baseX = spawn.x;
      this.baseZ = spawn.z;
      this.yaw = 0; // faces +Z initially (toward player)
      this.hp = a.hp;
      this.maxHp = a.hp;
      this.alive = true;
      this.looted = false;
      this.deathTimer = 0;
      this.hitFlash = 0;
      this.stagger = 0;
      this.walkPhase = Math.random() * Math.PI * 2;
      this.state = 'idle'; // idle | combat | strafe
      this.holdStance = false;
      this.stanceTimer = MathUtils.rand(0.8, 2.0);
      this.strafeDir = Math.random() < 0.5 ? -1 : 1;
      this.strafeTimer = MathUtils.rand(1.2, 2.8);
      this.fireTimer = MathUtils.rand(0.7, 1.8);
      this.burstRemaining = 0;
      this.burstStepTimer = 0;
      this.muzzleTimer = 0;
      this.alerted = false;
      this.moving = false;
      this.lastSeenTimer = 0;
      this.grenadeTimer = MathUtils.rand(6.5, 12.5);
      // Cover-seeking & suppression state
      this.suppressed = 0;
      this.coverTarget = null;
      this.coverTimer = 0;
      this.inCover = false;
      this.peekTimer = 0;
      this.crouchAmount = spawn.ambush ? 0.85 : 0;
      // Optional close-quarters ambush behavior (pop out from behind kiosks/Danfos!)
      this.ambushState = spawn.ambush ? 'waiting' : null; // null | waiting | popping
      this.ambushPopX = spawn.ambushPopX ?? spawn.x;
      this.ambushPopZ = spawn.ambushPopZ ?? spawn.z;
      this.ambushTriggerDist = spawn.triggerDist ?? 16.0;
      this.rootMat = Mat4.create();
    }

    suppress(amount = 0.85) {
      if (!this.alive) return;
      this.suppressed = Math.min(1.8, this.suppressed + amount);
      this.alerted = true;
      if (this.ambushState === 'waiting') this.ambushState = 'popping';
    }

    _findNearestCover(playerPos, colliders) {
      let best = null;
      let bestScore = Infinity;
      for (let i = 0; i < colliders.length; i++) {
        const c = colliders[i];
        if (!c.active || !c.isCover || c.bulletPass) continue;
        if (c.maxY < 0.85 || c.maxY > 2.6 || c.minY > 0.4) continue;
        const cx = (c.minX + c.maxX) * 0.5;
        const cz = (c.minZ + c.maxZ) * 0.5;
        const dEnemy = Math.hypot(cx - this.x, cz - this.z);
        if (dEnemy > 11.5 || dEnemy < 0.4) continue;
        // Skip cover that is further from enemy than the player is
        const dPlayer = Math.hypot(playerPos.x - cx, playerPos.z - cz);
        if (dPlayer < 3.6) continue;
        // Stand on the side of the collider opposite the player
        const px = cx - playerPos.x;
        const pz = cz - playerPos.z;
        const plen = Math.max(0.01, Math.hypot(px, pz));
        const ox = px / plen;
        const oz = pz / plen;
        const halfX = (c.maxX - c.minX) * 0.5;
        const halfZ = (c.maxZ - c.minZ) * 0.5;
        const push = Math.abs(ox) * halfX + Math.abs(oz) * halfZ + 0.68;
        const sx = MathUtils.clamp(cx + ox * push, -10.4, 10.4);
        const sz = MathUtils.clamp(cz + oz * push, -106, 16);
        if (this._collides(sx, sz, colliders)) continue;
        // Confirm this spot genuinely breaks line of sight to the player when ducking behind cover
        const checkEye = this.y + 0.92 * this.arch.scale;
        const dx = playerPos.x - sx, dy = playerPos.y - checkEye, dz = playerPos.z - sz;
        const dist = Math.hypot(dx, dy, dz);
        const t = rayIntersectAABB(sx, checkEye, sz, dx / dist, dy / dist, dz / dist, c, dist - 0.5);
        if (!(t > 0.1 && t < dist - 0.5)) continue;
        const score = dEnemy + Math.abs(sz - this.z) * 0.25;
        if (score < bestScore) {
          bestScore = score;
          best = { x: sx, z: sz, collider: c };
        }
      }
      return best;
    }

    hasLineOfSight(px, py, pz, colliders) {
      const sx = this.x, sy = this.y + 1.5 * this.arch.scale, sz = this.z;
      const dx = px - sx, dy = py - sy, dz = pz - sz;
      const dist = Math.hypot(dx, dy, dz);
      if (dist < 0.5) return true;
      const inv = 1 / dist;
      const rx = dx * inv, ry = dy * inv, rz = dz * inv;
      for (let i = 0; i < colliders.length; i++) {
        const c = colliders[i];
        if (!c.active || c.bulletPass) continue;
        const t = rayIntersectAABB(sx, sy, sz, rx, ry, rz, c, dist - 0.5);
        if (t > 0.35 && t < dist - 0.5) return false;
      }
      return true;
    }

    hitTest(ox, oy, oz, dx, dy, dz, maxDist) {
      if (!this.alive) return null;
      const s = this.arch.scale;
      const crouchDrop = this.crouchAmount * 0.42 * s;
      // Head sphere (generous headshot feel, drops when ducking behind cover!)
      const headY = this.y + 1.58 * s - crouchDrop;
      const th = rayIntersectSphere(ox, oy, oz, dx, dy, dz, this.x, headY, this.z, 0.28 * s);
      if (th > 0 && th < maxDist) {
        return { t: th, headshot: true, enemy: this };
      }
      // Body / legs box + torso locational hit test
      const torsoBox = {
        minX: this.x - 0.40 * s, maxX: this.x + 0.40 * s,
        minY: this.y + Math.max(0.28, 0.68 - this.crouchAmount * 0.28) * s, maxY: this.y + 1.48 * s - crouchDrop,
        minZ: this.z - 0.40 * s, maxZ: this.z + 0.40 * s
      };
      const tt = rayIntersectAABB(ox, oy, oz, dx, dy, dz, torsoBox, maxDist);
      if (tt > 0 && tt < maxDist) {
        return { t: tt, headshot: false, zone: 'torso', enemy: this };
      }
      const legBox = {
        minX: this.x - 0.34 * s, maxX: this.x + 0.34 * s,
        minY: this.y, maxY: this.y + Math.max(0.32, 0.68 - this.crouchAmount * 0.25) * s,
        minZ: this.z - 0.34 * s, maxZ: this.z + 0.34 * s
      };
      const tl = rayIntersectAABB(ox, oy, oz, dx, dy, dz, legBox, maxDist);
      if (tl > 0 && tl < maxDist) {
        return { t: tl, headshot: false, zone: 'legs', enemy: this };
      }
      return null;
    }

    takeDamage(dmg, headshot) {
      if (!this.alive) return false;
      // A headshot is always a one-hit kill
      if (headshot) this.hp = 0; else this.hp -= dmg;
      this.hitFlash = 0.14;
      this.alerted = true;
      if (this.ambushState === 'waiting') this.ambushState = 'popping';
      this.suppressed = Math.min(1.8, this.suppressed + 1.15);
      this.stagger = headshot ? 0.22 : 0.10;
      if (this.hp <= 0) {
        this.hp = 0;
        this.alive = false;
        this.deathTimer = 0.001;
        this.crouchAmount = 0;
        return true; // killed
      }
      return false;
    }

    update(dt, playerPos, colliders, onShoot, activeSector, onThrowGrenade) {
      this.hitFlash = Math.max(0, this.hitFlash - dt);
      this.muzzleTimer = Math.max(0, this.muzzleTimer - dt);
      this.stagger = Math.max(0, this.stagger - dt);
      this.suppressed = Math.max(0, this.suppressed - dt * 0.65);

      if (!this.alive) {
        this.deathTimer = Math.min(2.0, this.deathTimer + dt);
        return;
      }

      const dx = playerPos.x - this.x;
      const dz = playerPos.z - this.z;
      const dist = Math.hypot(dx, dz);
      const targetYaw = Math.atan2(dx, dz);
      this.yaw = MathUtils.lerp(this.yaw, targetYaw, 1 - Math.exp(-8 * dt));

      // Ambushers stay tucked behind market kiosks/Danfos until the player steps close or triggers them
      if (this.ambushState === 'waiting') {
        this.crouchAmount = MathUtils.damp(this.crouchAmount, 0.85, 9, dt);
        if (this.alerted || (this.sector <= activeSector && dist <= this.ambushTriggerDist)) {
          this.ambushState = 'popping';
          this.alerted = true;
          this.fireTimer = 0.25; // Brief reaction window for crisp SMG-45 counters!
        } else {
          this.moving = false;
          return;
        }
      }

      if (this.ambushState === 'popping') {
        const pdx = this.ambushPopX - this.x;
        const pdz = this.ambushPopZ - this.z;
        const pdist = Math.hypot(pdx, pdz);
        if (pdist > 0.45) {
          this.crouchAmount = MathUtils.damp(this.crouchAmount, 0, 12, dt);
          const step = Math.max(2.1, this.arch.speed * 1.48) * dt;
          const nx = MathUtils.clamp(this.x + (pdx / pdist) * step, -10.8, 10.8);
          const nz = MathUtils.clamp(this.z + (pdz / pdist) * step, -108, 18);
          if (!this._collides(nx, this.z, colliders)) this.x = nx;
          if (!this._collides(this.x, nz, colliders)) this.z = nz;
          this.moving = true;
          this.walkPhase += dt * 7.2;
          return;
        }
        this.ambushState = null;
      }

      // Wake up when player enters sector/range OR walks directly into line of sight (prevents frozen enemies behind a missed cache!)
      const checkRange = this.sector <= activeSector ? (this.arch.range + 10) : 34;
      if (dist < checkRange) {
        const los = this.hasLineOfSight(playerPos.x, playerPos.y, playerPos.z, colliders);
        if (los && (this.sector <= activeSector ? dist < this.arch.range : dist < 32)) {
          this.alerted = true;
          this.lastSeenTimer = 0;
        } else {
          this.lastSeenTimer += dt;
        }
      }

      this.moving = false;
      if (!this.alerted || this.stagger > 0) {
        this.crouchAmount = MathUtils.damp(this.crouchAmount, 0, 8, dt);
        return;
      }

      const los = dist < this.arch.range && this.hasLineOfSight(playerPos.x, playerPos.y, playerPos.z, colliders);
      const canSeekCover = this.arch.speed > 0.1 && this.type !== 'marksman' && this.type !== 'commander';

      // When suppressed / taking fire, seek nearest barrier or vehicle cover to duck behind!
      if (canSeekCover && this.suppressed > 0.35 && !this.coverTarget && !this.inCover) {
        const found = this._findNearestCover(playerPos, colliders);
        if (found) {
          this.coverTarget = found;
          this.coverTimer = MathUtils.rand(2.4, 3.8);
          this.burstRemaining = 0;
        }
      }

      let wantCrouch = false;
      if (this.coverTarget) {
        const cdx = this.coverTarget.x - this.x;
        const cdz = this.coverTarget.z - this.z;
        const cdist = Math.hypot(cdx, cdz);
        if (cdist > 0.55) {
          const step = this.arch.speed * 1.38 * dt;
          const nx = MathUtils.clamp(this.x + (cdx / cdist) * step, -10.8, 10.8);
          const nz = MathUtils.clamp(this.z + (cdz / cdist) * step, -108, 18);
          if (!this._collides(nx, this.z, colliders)) this.x = nx;
          if (!this._collides(this.x, nz, colliders)) this.z = nz;
          this.moving = true;
          this.walkPhase += dt * 6.4;
          this.coverTimer -= dt * 0.45;
          if (this.coverTimer <= 0) this.coverTarget = null;
        } else {
          this.inCover = true;
          this.coverTarget = null;
          this.coverTimer = MathUtils.rand(1.3, 2.3);
          this.peekTimer = 0;
        }
      } else if (this.inCover) {
        this.coverTimer -= dt;
        if (this.suppressed > 0.28 || this.coverTimer > 0) {
          // Duck low behind cover while suppressed or waiting to peek
          wantCrouch = true;
          this.burstRemaining = 0;
        } else if (this.peekTimer <= 0) {
          // Stand up briefly to peek and return fire
          this.peekTimer = MathUtils.rand(1.5, 2.4);
          this.holdStance = true;
        } else {
          this.peekTimer -= dt;
          if (this.peekTimer <= 0 || this.suppressed > 0.4) {
            if (this.suppressed > 0.4) {
              this.coverTimer = MathUtils.rand(1.1, 1.9);
            } else {
              this.inCover = false;
            }
          }
        }
      }

      // Smoothly animate crouch posture
      this.crouchAmount = MathUtils.damp(this.crouchAmount, wantCrouch ? 1 : 0, 9, dt);

      // Movement AI (marksmen stay perched; infantry plant their feet to aim & take tactical pauses)
      this.stanceTimer -= dt;
      if (this.stanceTimer <= 0) {
        this.holdStance = !this.holdStance;
        this.stanceTimer = this.holdStance ? MathUtils.rand(0.9, 1.9) : MathUtils.rand(1.4, 2.5);
      }
      const plantToAim = this.burstRemaining > 0 || (los && this.holdStance) || this.inCover || !!this.coverTarget;

      if (this.arch.speed > 0.1 && !plantToAim) {
        this.strafeTimer -= dt;
        if (this.strafeTimer <= 0) {
          this.strafeDir = -this.strafeDir;
          this.strafeTimer = MathUtils.rand(2.0, 3.8);
        }

        let mvX = 0, mvZ = 0;
        const dirX = dx / Math.max(0.01, dist);
        const dirZ = dz / Math.max(0.01, dist);
        const perpX = -dirZ, perpZ = dirX;

        if (!los || dist > (this.type === 'flanker' ? 12 : 22)) {
          mvX += dirX * 0.72;
          mvZ += dirZ * 0.72;
        } else if (dist < 7.5 && this.type !== 'flanker') {
          mvX -= dirX * 0.45;
          mvZ -= dirZ * 0.45;
        }
        mvX += perpX * this.strafeDir * 0.45;
        mvZ += perpZ * this.strafeDir * 0.45;

        const ml = Math.hypot(mvX, mvZ);
        if (ml > 0.1) {
          mvX /= ml; mvZ /= ml;
          const step = this.arch.speed * dt;
          const nx = MathUtils.clamp(this.x + mvX * step, -10.8, 10.8);
          const nz = MathUtils.clamp(this.z + mvZ * step, -108, 18);
          if (!this._collides(nx, this.z, colliders)) this.x = nx;
          if (!this._collides(this.x, nz, colliders)) this.z = nz;
          this.moving = true;
          this.walkPhase += dt * (this.type === 'flanker' ? 5.6 : 4.2);
        }
      }

      // Tactical enemy grenade throw (3-second fuse gives player time to sprint clear)
      if (onThrowGrenade && !wantCrouch && this.type !== 'marksman' && los && dist >= 8.0 && dist <= 34.0) {
        this.grenadeTimer -= dt;
        if (this.grenadeTimer <= 0) {
          this.grenadeTimer = MathUtils.rand(10.5, 16.5);
          onThrowGrenade(this, playerPos);
        }
      }

      // Shooting AI (cancel burst cleanly if player hides behind cover or enemy ducks into cover!)
      if (wantCrouch) {
        this.burstRemaining = 0;
      } else if (this.burstRemaining > 0) {
        if (!los) {
          this.burstRemaining = 0;
          this.fireTimer = MathUtils.rand(0.5, 1.1);
        } else {
          this.burstStepTimer -= dt;
          if (this.burstStepTimer <= 0) {
            this.burstRemaining--;
            this.burstStepTimer = this.arch.fireInterval;
            this.muzzleTimer = 0.06;
            onShoot(this, playerPos);
          }
        }
      } else if (los) {
        this.fireTimer -= dt;
        if (this.fireTimer <= 0) {
          this.burstRemaining = this.arch.burstLen;
          this.burstStepTimer = 0.02;
          this.fireTimer = this.arch.cooldown + MathUtils.rand(0.15, 0.9);
        }
      }
    }

    _collides(x, z, colliders) {
      const r = 0.42;
      for (let i = 0; i < colliders.length; i++) {
        const c = colliders[i];
        if (!c.active || c.maxY < 0.8 || c.minY > 1.8) continue;
        if (x + r > c.minX && x - r < c.maxX && z + r > c.minZ && z - r < c.maxZ) return true;
      }
      return false;
    }

    appendRenderItems(dynamicItems, decals) {
      const s = this.arch.scale;
      const a = this.arch;
      const fall = this.alive ? 0 : Math.min(1, this.deathTimer * 2.8);
      const fallAngle = fall * fall * (Math.PI * 0.48);

      Mat4.identity(this.rootMat);
      Mat4.translate(this.rootMat, this.rootMat, this.x, this.y, this.z);
      Mat4.rotateY(this.rootMat, this.rootMat, this.yaw);
      if (fall > 0) {
        Mat4.translate(this.rootMat, this.rootMat, 0, 0.14 * fall, 0);
        Mat4.rotateX(this.rootMat, this.rootMat, -fallAngle);
      } else {
        if (this.crouchAmount > 0.02) {
          Mat4.translate(this.rootMat, this.rootMat, 0, -0.34 * this.crouchAmount * s, 0);
          Mat4.rotateX(this.rootMat, this.rootMat, 0.22 * this.crouchAmount);
        }
        if (this.stagger > 0) {
          Mat4.rotateX(this.rootMat, this.rootMat, -this.stagger * 0.7);
        }
      }
      if (s !== 1.0) Mat4.scale(this.rootMat, this.rootMat, s, s, s);

      const flash = this.hitFlash > 0;
      const tint = (c) => flash ? [Math.min(1.8, c[0] + 0.95), Math.min(1.5, c[1] + 0.45), c[2] * 0.6] : c;

      const addP = (opts) => {
        const lm = Mat4.create();
        Mat4.fromTRS(lm, opts.x || 0, opts.y || 0, opts.z || 0, opts.rx || 0, opts.ry || 0, opts.rz || 0, opts.sx ?? 1, opts.sy ?? 1, opts.sz ?? 1);
        const wm = Mat4.create();
        Mat4.multiply(wm, this.rootMat, lm);
        dynamicItems.push({
          model: wm,
          mesh: opts.mesh || 'box',
          tex: opts.tex || 'camo',
          color: opts.emissive ? opts.color : tint(opts.color),
          emissive: opts.emissive || (flash ? [0.45, 0.15, 0.06] : [0, 0, 0]),
          rough: opts.rough ?? 0.85,
          metal: opts.metal ?? 0.12,
          bump: 0.28,
          castShadow: this.alive
        });
      };

      const swing = this.moving ? Math.sin(this.walkPhase) * 0.42 : 0;
      const skin = [0.34, 0.24, 0.16];
      const models = window.NO.models || {};
      const appendGLB = window.NO.appendGLB;

      // Spreading dark-crimson blood pool & splatter beneath dead enemies
      if (!this.alive) {
        const spread = MathUtils.clamp((this.deathTimer - 0.12) / 1.4, 0, 1);
        if (spread > 0.02) {
          const ease = 1 - (1 - spread) * (1 - spread);
          const bx = this.x - Math.sin(this.yaw) * 0.42 * s;
          const bz = this.z - Math.cos(this.yaw) * 0.42 * s;
          const poolMain = Mat4.create();
          Mat4.fromTRS(poolMain, bx, this.y + 0.036, bz, 0, this.yaw + 0.4, 0, (0.55 + ease * 0.72) * s, 0.012, (0.48 + ease * 0.85) * s);
          dynamicItems.push({ model: poolMain, mesh: 'cylLow', tex: 'white', color: [0.30, 0.018, 0.016], rough: 0.20, metal: 0.05, castShadow: false });
          const poolSide = Mat4.create();
          Mat4.fromTRS(poolSide, bx + Math.cos(this.yaw) * 0.28 * s, this.y + 0.035, bz - Math.sin(this.yaw) * 0.24 * s, 0, this.yaw - 0.7, 0, (0.34 + ease * 0.46) * s, 0.011, (0.28 + ease * 0.36) * s);
          dynamicItems.push({ model: poolSide, mesh: 'cylLow', tex: 'white', color: [0.22, 0.012, 0.012], rough: 0.18, metal: 0.04, castShadow: false });
          const poolHead = Mat4.create();
          const hx = this.x - Math.sin(this.yaw) * 1.12 * s;
          const hz = this.z - Math.cos(this.yaw) * 1.12 * s;
          Mat4.fromTRS(poolHead, hx, this.y + 0.037, hz, 0, this.yaw, 0, (0.22 + ease * 0.32) * s, 0.012, (0.22 + ease * 0.30) * s);
          dynamicItems.push({ model: poolHead, mesh: 'cylLow', tex: 'white', color: [0.38, 0.022, 0.020], rough: 0.16, metal: 0.06, castShadow: false });
        }
      }

      // Use real 3D soldier.glb model for Boko Haram insurgents when loaded!
      if (models.soldier && appendGLB) {
        const sm = models.soldier;
        const hScale = 1.78 / Math.max(0.1, sm.size[1]);
        const bobY = this.moving ? Math.abs(Math.sin(this.walkPhase)) * 0.055 : 0;
        const swayZ = this.moving ? Math.sin(this.walkPhase) * 0.045 : 0;
        const local = Mat4.create();
        // soldier.glb faces -Z after skinning, so rotate PI around Y to face +Z toward player
        Mat4.fromTRS(local, 0, bobY, 0, 0, Math.PI, swayZ, hScale, hScale, hScale);
        Mat4.translate(local, local, -sm.center[0], -sm.min[1], -sm.center[2]);
        const world = Mat4.create();
        Mat4.multiply(world, this.rootMat, local);

        let archTint = [1, 1, 1];
        if (this.type === 'commander') archTint = [1.18, 0.88, 0.72];
        else if (this.type === 'flanker') archTint = [0.92, 0.92, 0.96];
        else if (this.type === 'heavy') archTint = [0.85, 0.92, 0.84];
        if (!this.alive) archTint = [archTint[0] * 1.04, archTint[1] * 0.64, archTint[2] * 0.58];
        if (flash) archTint = [1.85, 1.15, 0.75];

        appendGLB(sm, world, dynamicItems, {
          castShadow: this.alive,
          tint: archTint,
          emissive: flash ? [0.45, 0.14, 0.05] : [0, 0, 0],
          rough: 0.78,
          metal: 0.12
        });
        // Visible blood stain soaked across fallen soldier's torso
        if (!this.alive) {
          addP({
            mesh: 'sphere', tex: 'white',
            x: 0.03, y: 1.06, z: 0.12,
            sx: 0.36, sy: 0.28, sz: 0.20,
            color: [0.34, 0.018, 0.016],
            rough: 0.22, metal: 0.05
          });
        }

        // Rifle held across chest while alive, or resting on ground while unlooted (disappears once collected!)
        if (models.rifle && !this.looted) {
          const rm = Mat4.create();
          const rModel = models.rifle;
          const rsc = 0.82 / Math.max(0.01, rModel.size[0]);
          if (this.alive) {
            Mat4.fromTRS(rm, 0.08, 1.06, 0.34, 0, -Math.PI * 0.5, 0, rsc, rsc, rsc);
          } else {
            // Position dropped rifle cleanly resting on asphalt beside fallen body (world upright!)
            const rWorld = Mat4.create();
            Mat4.fromTRS(rWorld, this.x + Math.sin(this.yaw + 0.7) * 0.55, this.y + 0.08, this.z + Math.cos(this.yaw + 0.7) * 0.55, Math.PI * 0.5, this.yaw + 0.4, 0, rsc, rsc, rsc);
            appendGLB(rModel, rWorld, dynamicItems, { castShadow: false, rough: 0.38, metal: 0.80, emissive: [0.14, 0.12, 0.05] });
          }
          if (this.alive) {
            const rWorld = Mat4.create();
            Mat4.multiply(rWorld, this.rootMat, rm);
            appendGLB(rModel, rWorld, dynamicItems, { castShadow: true, rough: 0.44, metal: 0.72 });
          }
        }

        if (this.muzzleTimer > 0 && this.alive) {
          addP({
            mesh: 'sphere', tex: 'white',
            x: 0.08, y: 1.08, z: 0.82,
            sx: 0.28, sy: 0.28, sz: 0.28,
            color: [1.0, 0.85, 0.42],
            emissive: [3.2, 1.8, 0.5]
          });
        }

        if (this.alive) {
          const dm = Mat4.create();
          Mat4.fromTRS(dm, this.x, this.y + 0.03, this.z, 0, 0, 0, 1.15 * s, 1, 1.15 * s);
          decals.push({ model: dm, alpha: 0.58 });
        }
        return;
      }

      // Legs & Laced Combat Boots
      addP({ x: -0.14, y: 0.38, z: swing * 0.2, rx: swing, sx: 0.19, sy: 0.72, sz: 0.21, tex: 'camo', color: a.pants });
      addP({ x: 0.14, y: 0.38, z: -swing * 0.2, rx: -swing, sx: 0.19, sy: 0.72, sz: 0.21, tex: 'camo', color: a.pants });
      addP({ x: -0.14, y: 0.08, z: swing * 0.2 + 0.05, sx: 0.20, sy: 0.16, sz: 0.28, tex: 'steel', color: [0.34, 0.28, 0.20] });
      addP({ x: 0.14, y: 0.08, z: -swing * 0.2 + 0.05, sx: 0.20, sy: 0.16, sz: 0.28, tex: 'steel', color: [0.34, 0.28, 0.20] });

      // Long Olive/Charcoal/Camo Field Tunic (characteristic insurgent silhouette, generic gear)
      addP({ x: 0, y: 0.84, z: 0, sx: 0.49, sy: 0.56, sz: 0.30, tex: 'camo', color: a.shirt });
      addP({ x: 0, y: 1.12, z: 0, sx: 0.47, sy: 0.56, sz: 0.27, tex: 'camo', color: a.shirt });
      // Tactical Chest Rig / Webbing Harness + Mag Pouches
      addP({ x: 0, y: 1.12, z: 0.02, sx: 0.50, sy: 0.40, sz: 0.31, tex: 'sandbag', color: a.vest });
      for (const px of [-0.14, 0, 0.14]) {
        addP({ x: px, y: 1.02, z: 0.19, sx: 0.10, sy: 0.18, sz: 0.08, tex: 'steel', color: [0.22, 0.22, 0.16] });
      }
      if (this.type === 'heavy' || this.type === 'commander') {
        addP({ x: -0.30, y: 1.26, z: 0, sx: 0.15, sy: 0.22, sz: 0.28, tex: 'steel', color: a.vest });
        addP({ x: 0.30, y: 1.26, z: 0, sx: 0.15, sy: 0.22, sz: 0.28, tex: 'steel', color: a.vest });
      }

      // Head + Full Cloth Wrap / Balaclava / Headscarf (no religious markings)
      addP({ mesh: 'sphere', x: 0, y: 1.54, z: 0, sx: 0.27, sy: 0.30, sz: 0.27, tex: 'white', color: skin });
      // Lower face wrap
      addP({ mesh: 'box', x: 0, y: 1.48, z: 0.02, sx: 0.27, sy: 0.16, sz: 0.26, tex: 'sandbag', color: a.headgear });
      // Upper cloth wrap / turban-style tactical scarf or balaclava
      addP({ mesh: 'sphere', x: 0, y: 1.63, z: -0.01, sx: 0.32, sy: 0.20, sz: 0.32, tex: 'sandbag', color: this.type === 'rifleman' ? [0.78, 0.76, 0.70] : a.headgear });
      // Trailing scarf tail behind neck
      addP({ mesh: 'box', x: 0.06, y: 1.42, z: -0.15, rx: 0.22, sx: 0.14, sy: 0.28, sz: 0.05, tex: 'sandbag', color: a.headgear });

      // Arms aiming AK-pattern rifle forward (+Z)
      addP({ x: -0.26, y: 1.16, z: 0.18, rx: -1.15, ry: 0.22, sx: 0.14, sy: 0.48, sz: 0.14, tex: 'camo', color: a.shirt });
      addP({ x: 0.26, y: 1.16, z: 0.18, rx: -1.25, ry: -0.15, sx: 0.14, sy: 0.48, sz: 0.14, tex: 'camo', color: a.shirt });

      // Detailed Assault Rifle (disappears from dead body once looted!)
      if (!this.looted) {
        if (window.NO.models && window.NO.models.rifle && window.NO.appendGLB) {
          const rm = Mat4.create();
          const rModel = window.NO.models.rifle;
          const rsc = 0.88 / Math.max(0.01, rModel.size[0]);
          Mat4.fromTRS(rm, 0.10, 1.16, 0.44, 0, -Math.PI * 0.5, 0, rsc, rsc, rsc);
          const wm = Mat4.create();
          Mat4.multiply(wm, this.rootMat, rm);
          window.NO.appendGLB(rModel, wm, dynamicItems, { castShadow: this.alive, rough: 0.44, metal: 0.72, emissive: this.alive ? [0, 0, 0] : [0.14, 0.12, 0.05] });
        } else {
          addP({ x: 0.10, y: 1.18, z: 0.48, sx: 0.058, sy: 0.076, sz: 0.84, tex: 'gunmetal', color: [0.22, 0.23, 0.24], rough: 0.42, metal: 0.78 });
          addP({ x: 0.10, y: 1.16, z: 0.20, sx: 0.055, sy: 0.088, sz: 0.26, tex: 'wood', color: [0.64, 0.38, 0.20] });
          addP({ x: 0.10, y: 1.16, z: 0.64, sx: 0.062, sy: 0.062, sz: 0.24, tex: 'wood', color: [0.64, 0.38, 0.20] });
          addP({ x: 0.10, y: 1.03, z: 0.50, rx: 0.28, sx: 0.042, sy: 0.20, sz: 0.075, tex: 'gunmetal', color: [0.16, 0.17, 0.18] });
        }
      }

      // Bright telegraphing muzzle flash when firing!
      if (this.muzzleTimer > 0 && this.alive) {
        addP({
          mesh: 'sphere', tex: 'white',
          x: 0.10, y: 1.20, z: 0.96,
          sx: 0.28, sy: 0.28, sz: 0.28,
          color: [1.0, 0.85, 0.42],
          emissive: [3.2, 1.8, 0.5]
        });
      }

      // Ground contact shadow
      if (this.alive) {
        const dm = Mat4.create();
        Mat4.fromTRS(dm, this.x, this.y + 0.03, this.z, 0, 0, 0, 1.15 * s, 1, 1.15 * s);
        decals.push({ model: dm, alpha: 0.58 });
      }
    }
  }

  window.NO = window.NO || {};
  window.NO.Enemy = Enemy;
  window.NO.ARCHETYPES = ARCHETYPES;
})();
