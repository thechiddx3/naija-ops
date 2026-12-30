/* Naija Ops - First-Person Tactical Weapon Viewmodel & 2-Gun Loadout
 * Uses default_shooter.glb (Slot 1) and smg_shooter.glb (Slot 2) with built-in 3D FPS arms/hands.
 */
(function () {
  'use strict';

  const { Mat4, MathUtils } = window.NO;

  const WEAPONS = [
    {
      id: 'carbine',
      modelKey: 'defaultShooter',
      name: 'M4A1 CARBINE',
      mode: 'AUTO · 5.56MM',
      magSize: 20,
      reserveStart: 40,
      reserveMax: 100,
      fireRate: 0.105,
      damage: 36,
      headMult: 3.0,
      spreadHip: 0.015,
      spreadADS: 0.0022,
      recoilPitch: 0.014,
      recoilYaw: 0.0055,
      reloadTime: 1.65,
      auto: true,
      pellets: 1,
      range: 155,
      sound: 'rifle',
      modelScale: 0.38,
      hipPos: [0.135, -0.242, -0.27],
      adsPos: [0.00, -0.1745, -0.155],
      muzzlePos: [0.00, 0.125, -0.53]
    },
    {
      id: 'smg',
      modelKey: 'smgShooter',
      name: 'SMG-45 TACTICAL',
      mode: 'AUTO · .45 ACP',
      magSize: 25,
      reserveStart: 50,
      reserveMax: 120,
      fireRate: 0.082,
      damage: 28,
      headMult: 3.0,
      spreadHip: 0.017,
      spreadADS: 0.003,
      recoilPitch: 0.010,
      recoilYaw: 0.0048,
      reloadTime: 1.45,
      auto: true,
      pellets: 1,
      range: 120,
      sound: 'suppressed',
      modelScale: 0.0095,
      hipPos: [0.135, -0.258, -0.24],
      adsPos: [0.00, -0.201, -0.150],
      muzzlePos: [0.00, 0.132, -0.47]
    }
  ];
  // Make SMG-45 Tactical the default weapon (Slot 1), M4A1 Carbine Slot 2
  WEAPONS.reverse();

  class WeaponSystem {
    constructor() {
      this.activeIdx = 0;
      this.ammo = WEAPONS.map(w => ({ mag: w.magSize, reserve: w.reserveStart ?? w.reserveMax }));
      this.fireCooldown = 0;
      this.reloading = false;
      this.reloadTimer = 0;
      this.reloadStage = 0;
      this.ads = 0;
      this.recoilKick = 0;
      this.recoilRot = 0;
      this.swayX = 0;
      this.swayY = 0;
      this.bobPhase = 0;
      this.bobAmt = 0;
      this.muzzleFlashTimer = 0;
      this.switchOffset = 0;
      this.grenades = 3;
      this.rootMat = Mat4.create();
    }

    reset() {
      this.activeIdx = 0;
      this.ammo = WEAPONS.map(w => ({ mag: w.magSize, reserve: w.reserveStart ?? w.reserveMax }));
      this.fireCooldown = 0;
      this.reloading = false;
      this.reloadTimer = 0;
      this.ads = 0;
      this.recoilKick = 0;
      this.recoilRot = 0;
      this.muzzleFlashTimer = 0;
      this.switchOffset = 0;
      this.grenades = 3;
    }

    get current() { return WEAPONS[this.activeIdx]; }
    get currentAmmo() { return this.ammo[this.activeIdx]; }

    switchTo(idx) {
      if (idx < 0 || idx >= WEAPONS.length || idx === this.activeIdx) return;
      this.activeIdx = idx;
      this.reloading = false;
      this.reloadTimer = 0;
      this.fireCooldown = 0.22;
      this.switchOffset = -0.24;
    }

    refillAmmo() {
      for (let i = 0; i < WEAPONS.length; i++) {
        this.ammo[i].reserve = Math.min(WEAPONS[i].reserveMax, this.ammo[i].reserve + WEAPONS[i].magSize);
      }
      this.grenades = Math.min(4, this.grenades + 1);
    }

    startReload(audio) {
      const w = this.current;
      const a = this.currentAmmo;
      if (this.reloading || a.mag >= w.magSize || a.reserve <= 0) return false;
      this.reloading = true;
      this.reloadTimer = 0;
      this.reloadStage = 0;
      audio.playReload(0);
      return true;
    }

    addLookSway(dx, dy) {
      this.swayX = MathUtils.clamp(this.swayX - dx * 0.00055, -0.042, 0.042);
      this.swayY = MathUtils.clamp(this.swayY + dy * 0.00055, -0.032, 0.032);
    }

    update(dt, moving, sprinting, wantADS, audio) {
      this.fireCooldown = Math.max(0, this.fireCooldown - dt);
      this.muzzleFlashTimer = Math.max(0, this.muzzleFlashTimer - dt);

      const targetADS = (wantADS && !sprinting && !this.reloading) ? 1 : 0;
      this.ads = MathUtils.damp(this.ads, targetADS, 14, dt);

      this.recoilKick = MathUtils.damp(this.recoilKick, 0, 16, dt);
      this.recoilRot = MathUtils.damp(this.recoilRot, 0, 14, dt);
      this.swayX = MathUtils.damp(this.swayX, 0, 9, dt);
      this.swayY = MathUtils.damp(this.swayY, 0, 9, dt);
      this.switchOffset = MathUtils.damp(this.switchOffset, 0, 11, dt);

      const bobTarget = moving ? (sprinting ? 1.50 : 0.82) : 0.08;
      this.bobAmt = MathUtils.damp(this.bobAmt, bobTarget, 8, dt);
      this.bobPhase += dt * (sprinting ? 11.2 : (moving ? 7.6 : 1.5));

      if (this.reloading) {
        this.reloadTimer += dt;
        const t = this.reloadTimer / this.current.reloadTime;
        if (t > 0.42 && this.reloadStage === 0) {
          this.reloadStage = 1;
          audio.playReload(1);
        } else if (t > 0.78 && this.reloadStage === 1) {
          this.reloadStage = 2;
          audio.playReload(2);
        }
        if (t >= 1.0) {
          const w = this.current;
          const a = this.currentAmmo;
          const need = w.magSize - a.mag;
          const take = Math.min(need, a.reserve);
          a.mag += take;
          a.reserve -= take;
          this.reloading = false;
          this.reloadTimer = 0;
        }
      }
    }

    tryFire(audio) {
      if (this.reloading || this.fireCooldown > 0) return null;
      const w = this.current;
      const a = this.currentAmmo;
      if (a.mag <= 0) {
        this.fireCooldown = 0.25;
        audio.playEmptyClick();
        this.startReload(audio);
        return null;
      }
      a.mag--;
      this.fireCooldown = w.fireRate;
      this.muzzleFlashTimer = 0.052;
      this.recoilKick = Math.min(0.065, this.recoilKick + (w.id === 'carbine' ? 0.030 : 0.024));
      this.recoilRot = Math.min(0.11, this.recoilRot + (w.id === 'carbine' ? 0.045 : 0.034));

      if (w.sound === 'suppressed') audio.playPistolShot();
      else audio.playShotgunBlast();

      if (a.mag === 0 && a.reserve > 0) {
        setTimeout(() => { if (this.currentAmmo.mag === 0 && !this.reloading) this.startReload(audio); }, 180);
      }
      return w;
    }

    buildViewModel(sprinting, time) {
      const items = [];
      const w = this.current;

      const bobScale = 1 - this.ads * 0.82;
      const bx = Math.sin(this.bobPhase) * 0.010 * this.bobAmt * bobScale;
      const by = Math.abs(Math.cos(this.bobPhase)) * 0.009 * this.bobAmt * bobScale;

      let reloadDip = 0, reloadRoll = 0;
      if (this.reloading) {
        const p = this.reloadTimer / w.reloadTime;
        const arc = Math.sin(Math.min(1, p * 1.15) * Math.PI);
        reloadDip = -0.15 * arc;
        reloadRoll = -0.42 * arc;
      }

      const sprintTilt = (sprinting && this.ads < 0.2) ? 0.30 : 0;
      const smoothADS = this.ads * this.ads * (3 - 2 * this.ads);
      const baseX = MathUtils.lerp(w.hipPos[0], w.adsPos[0], smoothADS) + bx + this.swayX * bobScale;
      const baseY = MathUtils.lerp(w.hipPos[1], w.adsPos[1], smoothADS) - by + this.swayY * bobScale + this.switchOffset + reloadDip - sprintTilt * 0.10;
      const baseZ = MathUtils.lerp(w.hipPos[2], w.adsPos[2], smoothADS) + this.recoilKick;

      Mat4.identity(this.rootMat);
      Mat4.translate(this.rootMat, this.rootMat, baseX, baseY, baseZ);
      // Smoothly straighten yaw to 0.000 on ADS so iron sights / optic align dead-center with crosshair
      Mat4.rotateY(this.rootMat, this.rootMat, MathUtils.lerp(0.06, 0.0, smoothADS) + sprintTilt * 0.55);
      Mat4.rotateX(this.rootMat, this.rootMat, this.recoilRot * MathUtils.lerp(1.0, 0.48, smoothADS) - sprintTilt * 0.18);
      Mat4.rotateZ(this.rootMat, this.rootMat, reloadRoll - sprintTilt * 0.30 + Math.sin(time * 1.1) * 0.003 * (1 - smoothADS));

      const glbModels = window.NO.models || {};
      const appendGLB = window.NO.appendGLB;
      const m = glbModels[w.modelKey];

      if (m && appendGLB) {
        const gm = Mat4.create();
        const sc = w.modelScale;
        // Both default_shooter.glb and smg_shooter.glb face +Z in model space; rotate PI around Y to aim down -Z
        Mat4.fromTRS(gm, 0, 0, 0, 0, Math.PI, 0, sc, sc, sc);
        const wm = Mat4.create();
        Mat4.multiply(wm, this.rootMat, gm);
        appendGLB(m, wm, items, { castShadow: false, noShadowRecv: true });
      }

      let muzzleFlash = null;
      let weaponLight = null;
      if (this.muzzleFlashTimer > 0) {
        const fm = Mat4.create();
        const lm = Mat4.create();
        const sz = w.id === 'carbine' ? 0.24 : 0.18;
        Mat4.fromTRS(lm, w.muzzlePos[0], w.muzzlePos[1], w.muzzlePos[2], 0, 0, Math.random() * Math.PI * 2, sz, sz, 1);
        Mat4.multiply(fm, this.rootMat, lm);
        muzzleFlash = { model: fm, alpha: (this.muzzleFlashTimer / 0.052) * 0.92 };
        weaponLight = {
          x: baseX + w.muzzlePos[0],
          y: baseY + w.muzzlePos[1],
          z: baseZ + w.muzzlePos[2] + 0.08,
          r: 1.0, g: 0.74, b: 0.34,
          intensity: 3.4,
          radius: 2.2
        };
      }

      return { weaponItems: items, muzzleFlash, weaponLight };
    }
  }

  window.NO = window.NO || {};
  window.NO.WeaponSystem = WeaponSystem;
  window.NO.WEAPONS = WEAPONS;
})();
