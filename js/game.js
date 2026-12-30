/* Naija Ops - Main Game Controller & Loop */
(function () {
  'use strict';

  const {
    MathUtils, Mat4, Renderer, SoundEngine, buildLevel,
    WeaponSystem, WEAPONS, Enemy, rayIntersectAABB, rayIntersectSphere, projectToScreen
  } = window.NO;

  const GRAVITY = 21.0;
  const PLAYER_EYE = 1.66;
  const CROUCH_EYE = 0.90;
  const PLAYER_RADIUS = 0.46;

  // Title camera frames the bright Lagos Mainland Danfo Market, umbrellas, telecom mast & insurgents!
  const TITLE_CAM = { x: 1.15, y: 1.66, z: 12.2, yaw: 0.04, pitch: 0.025 };

  class NaijaOpsGame {
    constructor() {
      this.canvas = document.getElementById('gameCanvas');
      this.renderer = new Renderer(this.canvas);
      this.audio = new SoundEngine();
      this.level = buildLevel();
      this.weapon = new WeaponSystem();
      this.enemies = [];
      this.grenadesActive = [];
      this.shells = []; // Spinning ejected brass shell casings

      // UI refs
      this.ui = {
        titleScreen: document.getElementById('titleScreen'),
        hud: document.getElementById('hud'),
        pauseScreen: document.getElementById('pauseScreen'),
        endScreen: document.getElementById('endScreen'),
        endTitle: document.getElementById('endTitle'),
        endSubtitle: document.getElementById('endSubtitle'),
        endStats: document.getElementById('endStats'),
        deployBtn: document.getElementById('deployBtn'),
        deployTitle: document.getElementById('deployTitle'),
        deploySub: document.getElementById('deploySub'),
        deployArrow: document.getElementById('deployArrow'),
        continueBtn: document.getElementById('continueBtn'),
        saveInfo: document.getElementById('saveInfo'),
        titleAudioBtn: document.getElementById('titleAudioBtn'),
        modalAudioTitle: document.getElementById('modalAudioTitle'),
        controlsAudioSub: document.getElementById('controlsAudioSub'),
        sectorSelectBtn: document.getElementById('sectorSelectBtn'),
        sectorModal: document.getElementById('sectorModal'),
        closeSectorBtn: document.getElementById('closeSectorBtn'),
        controlsBtn: document.getElementById('controlsBtn'),
        controlsModal: document.getElementById('controlsModal'),
        closeControlsBtn: document.getElementById('closeControlsBtn'),
        briefingOverlay: document.getElementById('briefingOverlay'),
        briefingOkBtn: document.getElementById('briefingOkBtn'),
        storyIntroOverlay: document.getElementById('storyIntroOverlay'),
        storyBody: document.getElementById('storyBody'),
        storyContinueBtn: document.getElementById('storyContinueBtn'),
        storyBtnLabel: document.getElementById('storyBtnLabel'),
        brKicker: document.getElementById('brKicker'),
        brTitle: document.getElementById('brTitle'),
        brText: document.getElementById('brText'),
        sectorRows: Array.from(document.querySelectorAll('.sector-row')),
        secStats: [
          document.getElementById('secStat0'),
          document.getElementById('secStat1'),
          document.getElementById('secStat2'),
          document.getElementById('secStat3'),
          document.getElementById('secStat4'),
          document.getElementById('secStat5')
        ],
        flightHud: document.getElementById('flightHud'),
        flightPct: document.getElementById('flightPct'),
        flightFill: document.getElementById('flightFill'),
        flightKills: document.getElementById('flightKills'),
        flightScore: document.getElementById('flightScore'),
        flightRollState: document.getElementById('flightRollState'),
        flightHullFill: document.getElementById('flightHullFill'),
        flightHullVal: document.getElementById('flightHullVal'),
        armorVal: document.getElementById('armorVal'),
        armorPlates: document.getElementById('armorPlates'),
        stanceLabel: document.getElementById('stanceLabel'),
        fragPips: document.getElementById('fragPips'),
        compassBearing: document.getElementById('compassBearing'),
        compassCard: document.getElementById('compassCard'),
        replayLabel: document.getElementById('replayLabel'),
        healthBox: document.getElementById('healthBox'),
        resumeBtn: document.getElementById('resumeBtn'),
        restartBtn: document.getElementById('restartBtn'),
        replayBtn: document.getElementById('replayBtn'),
        shareScoreBtn: document.getElementById('shareScoreBtn'),
        shareScoreTitle: document.getElementById('shareScoreTitle'),
        shareScoreSub: document.getElementById('shareScoreSub'),
        shareScoreArrow: document.getElementById('shareScoreArrow'),
        hpFill: document.getElementById('hpFill'),
        hpVal: document.getElementById('hpVal'),
        armorFill: document.getElementById('armorFill'),
        ammoMag: document.getElementById('ammoMag'),
        ammoRes: document.getElementById('ammoRes'),
        weaponName: document.getElementById('weaponName'),
        weaponMode: document.getElementById('weaponMode'),
        grenadeCount: document.getElementById('grenadeCount'),
        sectorLabel: document.getElementById('sectorLabel'),
        objText: document.getElementById('objText'),
        scoreVal: document.getElementById('scoreVal'),
        killsVal: document.getElementById('killsVal'),
        crosshair: document.getElementById('crosshair'),
        hitMarker: document.getElementById('hitMarker'),
        damageVignette: document.getElementById('damageVignette'),
        damageArc: document.getElementById('damageArc'),
        killFeed: document.getElementById('killFeed'),
        radioBanner: document.getElementById('radioBanner'),
        interactPrompt: document.getElementById('interactPrompt'),
        objectiveMarker: document.getElementById('objectiveMarker'),
        enemyMarkers: document.getElementById('enemyMarkers'),
        civilianMarkers: document.getElementById('civilianMarkers'),
        grenadeMarkers: document.getElementById('grenadeMarkers'),
        suppressionVignette: document.getElementById('suppressionVignette'),
        pickupFlash: document.getElementById('pickupFlash'),
        compassTape: document.getElementById('compassTape'),
        weaponSlots: Array.from(document.querySelectorAll('.w-slot')),
        muteIndicator: document.getElementById('muteIndicator'),
        titlePadBadge: document.getElementById('titlePadBadge'),
        hudPadBadge: document.getElementById('hudPadBadge'),
        hudPadSep: document.getElementById('hudPadSep')
      };

      // Native Browser Gamepad API (PS5 DualSense / Xbox)
      this.gp = window.NO.GamepadInput
        ? new window.NO.GamepadInput((connected, label) => this._onGamepadStatus(connected, label))
        : null;
      this.gpState = { connected: false, moveX: 0, moveY: 0, lookX: 0, lookY: 0, ads: false, fire: false, sprint: false };
      this.gpLabel = '';
      this.gpActiveMoving = false;

      // Game State
      this.mode = 'title'; // title | story | briefing | playing | flight | paused | victory | defeat
      this.act = 1; // 1-3 exterior | 4 interior | 5 maiduguri flight
      this.time = 0;
      this.sector = 0;
      this.flight = window.NO.FlightSequence ? new window.NO.FlightSequence(this.renderer, this.audio) : null;
      this.score = 0;
      this.kills = 0;
      this.headshots = 0;
      this.shotsFired = 0;
      this.shotsHit = 0;
      this.startTime = 0;

      // Player State
      this.player = {
        x: TITLE_CAM.x, y: 0, z: TITLE_CAM.z,
        vy: 0, eye: PLAYER_EYE,
        yaw: TITLE_CAM.yaw, pitch: TITLE_CAM.pitch,
        hp: 100, armor: 50,
        grounded: true,
        crouching: false,
        sprinting: false,
        stepTimer: 0,
        lastDamageTime: 0
      };

      // Input
      this.keys = {};
      this.mouseDown = false;
      this.rightDown = false;
      this.draggingLook = false;
      this.lastMouseX = 0;
      this.lastMouseY = 0;
      this.pointerLocked = false;

      // Feedback timers
      this.screenShake = 0;
      this.hitMarkerTimer = 0;
      this.hitMarkerHead = false;
      this.damageFlash = 0;
      this.damageDirAngle = 0;
      this.suppression = 0;
      this.pickupFlashTimer = 0;
      this.friendlyWarnCooldown = 0;
      this.radioTimer = 0;
      this.smokeTimer = 0;
      this.fireSmokeTimer = 0;
      this.nextEnemyId = 1;
      this.activeObjectives = [];
      this.feedItems = [];
      this.enemyMarkerPool = [];
      this.civilianMarkerPool = [];
      this.grenadeMarkerPool = [];
      this.enemyGrenadeCooldown = 4.0;
      this.pickups = [];
      this._storyState = null;
      this._seedLevelPickups();

      // Populate initial enemies so title scene feels alive and authentic!
      this.glbProps = [];
      this._spawnAllSectors();
      this._bindEvents();
      this._loadUserAssets();
      if (window.__shaderErrors && window.__shaderErrors.length) {
        const d = document.createElement('div');
        d.style.cssText = 'position:fixed;bottom:8px;left:8px;right:8px;background:rgba(140,20,10,0.92);color:#fff;font:12px monospace;padding:10px;z-index:999;white-space:pre-wrap;max-height:180px;overflow:auto;';
        d.textContent = 'WebGL2 Shader Error:\n' + window.__shaderErrors.join('\n\n');
        document.body.appendChild(d);
      }
      this._lastFrame = performance.now();
      this._loop(this._lastFrame);
    }

    async _loadUserAssets() {
      window.NO.models = window.NO.models || {};
      const loadGLB = window.NO.loadGLB;
      if (!loadGLB) return;

      if (location.protocol === 'file:') {
        const note = document.createElement('div');
        note.style.cssText = 'position:fixed;bottom:8px;left:50%;transform:translateX(-50%);background:rgba(14,18,20,0.86);color:#f2c144;border:1px solid rgba(240,106,42,0.55);font:11px sans-serif;padding:5px 12px;z-index:50;letter-spacing:0.06em;';
        note.textContent = 'Open http://127.0.0.1:8123/ to load your real 3D .glb weapons, cars & .wav audio (browsers block fetch on file://)';
        document.body.appendChild(note);
        return;
      }

      const phase1 = [
        ['smgShooter', 'assets/decoded/smg_shooter.glb'],
        ['defaultShooter', 'assets/decoded/default_shooter.glb'],
        ['soldier', 'assets/decoded/soldier.glb'],
        ['rifle', 'assets/Assault Rifle by Quaternius - Bgvuu4CUMV.glb'],
        ['danfo', 'assets/decoded/danfo-bus.glb'],
        ['kiosk', 'assets/decoded/kiosk_wooden.glb'],
        ['barrel', 'assets/decoded/red_drum_barrel.glb'],
        ['hilux', 'assets/decoded/toyota_hilux_1983.glb'],
        ['armored', 'assets/decoded/armored-car.glb'],
        ['corolla', 'assets/toyota_corola.glb'],
        ['ae86', 'assets/toyota_corolla_ae86_trueno.glb'],
        ['police', 'assets/decoded/police_car.glb'],
        ['container', 'assets/decoded/container.glb'],
        ['grenade', 'assets/decoded/grenade.glb'],
        ['heli', 'assets/bell_huey_helicopter.glb'],
        ['civilian', 'assets/decoded/young_black_man_character.glb']
      ];
      const phase2 = [
        ['fighterJet', 'assets/decoded/figher_jet.glb'],
        ['flightSkybox', 'assets/skybox_skydays_3.glb'],
        ['oldHut', 'assets/decoded/old_hut.glb'],
        ['forestTree', 'assets/decoded/tree.glb'],
        ['tallBush', 'assets/decoded/tall_bush.glb'],
        ['forestRock', 'assets/decoded/rock.glb'],
        ['watchTower', 'assets/decoded/tower.glb']
      ];

      const loaderEl = document.getElementById('assetLoader');
      const loaderTxt = document.getElementById('assetLoaderText');
      const loaderFill = document.getElementById('assetLoaderFill');
      const total = phase1.length + phase2.length;
      let loadedCount = 0;
      const updateBar = (pctLabel) => {
        const pct = Math.min(100, Math.round((loadedCount / total) * 100));
        if (loaderFill) loaderFill.style.width = `${pct}%`;
        if (loaderTxt) loaderTxt.textContent = pctLabel ? `${pctLabel} ${pct}%` : `LOADING ASSETS ${pct}%`;
      };

      const loadOne = async ([key, url], rebuildOnLoad) => {
        try {
          window.NO.models[key] = await loadGLB(url, this.renderer);
          console.log('[Naija Ops] Loaded GLB:', key, window.NO.models[key].size);
          if (rebuildOnLoad && this.level && !this.level.isInterior && !this.level.isHutInterior) {
            this._rebuildGLBProps();
          }
        } catch (err) {
          console.warn('[Naija Ops] Skipped GLB:', key, err.message);
        } finally {
          loadedCount++;
          updateBar();
        }
      };

      // Phase 1: stream Lagos street weapons, soldiers & vehicles FIRST, rendering each as it arrives!
      await Promise.all(phase1.map(entry => loadOne(entry, true)));
      this._rebuildGLBProps();

      // Phase 2: preload Acts V–VI (big hut/tree/jet models) in background without delaying Lagos!
      updateBar('READY · PRELOADING');
      await Promise.all(phase2.map(entry => loadOne(entry, !!this.level?.isSambisa)));
      if (loaderEl) loaderEl.classList.add('done');

      const allEntries = phase1.concat(phase2);
      const failed = allEntries.filter(([k]) => !window.NO.models[k]).map(([k]) => k);
      if (failed.length) {
        const n = document.createElement('div');
        n.style.cssText = 'position:fixed;bottom:8px;left:8px;background:rgba(120,30,10,0.9);color:#fff;font:11px monospace;padding:6px 10px;z-index:60;';
        n.textContent = 'Models failed to load: ' + failed.join(', ') + ' (see console)';
        document.body.appendChild(n);
        setTimeout(() => n.remove(), 12000);
      }
      this._rebuildGLBProps();
    }

    _rebuildGLBProps() {
      this.glbProps = [];
      const models = window.NO.models || {};
      const appendGLB = window.NO.appendGLB;
      if (!appendGLB) return;
      const lvl = this.level;
      if (!lvl._glbCollided) lvl._glbCollided = new Set();

      // Place a model: length axis auto-aligned to +Z, centered on x/z, sitting on the ground.
      const placeProp = (model, x, z, ry, targetLen, collide = true, opts = {}) => {
        if (!model) return;
        const lengthAlongX = model.size[0] > model.size[2] * 1.05;
        const lenSrc = Math.max(model.size[0], model.size[2], 0.01);
        const wSrc = Math.min(model.size[0], model.size[2]);
        const sc = targetLen / lenSrc;
        const rot = ry + (lengthAlongX ? Math.PI * 0.5 : 0);
        const m = Mat4.create();
        Mat4.fromTRS(m, x, 0, z, 0, rot, 0, sc, sc, sc);
        Mat4.translate(m, m, -model.center[0], -model.min[1], -model.center[2]);
        appendGLB(model, m, this.glbProps, Object.assign({ castShadow: true }, opts));
        const key = `${x.toFixed(1)},${z.toFixed(1)},${targetLen.toFixed(1)}`;
        if (collide && !lvl._glbCollided.has(key)) {
          lvl._glbCollided.add(key);
          // Use tighter core footprint (0.76) so angled vehicle/heli AABB corners don't block bullets!
          const core = opts.colliderScale ?? 0.76;
          const halfL = (opts.colliderLen || targetLen) * 0.5 * core;
          const halfW = (opts.colliderW || (wSrc * sc)) * 0.5 * core;
          const ex = Math.abs(Math.cos(ry)) * halfW + Math.abs(Math.sin(ry)) * halfL;
          const ez = Math.abs(Math.cos(ry)) * halfL + Math.abs(Math.sin(ry)) * halfW;
          lvl.colliders.push({
            minX: x - ex, maxX: x + ex, minY: 0, maxY: (opts.colliderH || model.size[1] * sc) * 0.88,
            minZ: z - ez, maxZ: z + ez, isCover: true, active: true, tag: null,
            bulletPass: !!opts.bulletPass
          });
          // Add rich under-chassis contact shadow decal so every GLB vehicle/container sits grounded on the road!
          const dm = Mat4.create();
          Mat4.fromTRS(dm, x, 0.032, z, 0, ry, 0, wSrc * sc * 1.38, 1, targetLen * 1.24);
          lvl.decals.push({ model: dm, alpha: 0.92 });
        } else if (!lvl._glbCollided.has(key) && (model === models.danfo || model === models.hilux)) {
          lvl._glbCollided.add(key);
          // Ensure heavy radial contact shadows under Danfo buses & Toyota Hilux pickups (once per level build)!
          const dm = Mat4.create();
          Mat4.fromTRS(dm, x, 0.032, z, 0, ry, 0, wSrc * sc * 1.42, 1, targetLen * 1.28);
          lvl.decals.push({ model: dm, alpha: 0.94 });
        }
      };

      // Populate 100% real GLB vehicles & fire drums (zero procedural non-GLB vehicles or barrels!)
      if (models.danfo && lvl.slots) {
        for (const s of lvl.slots.danfo) {
          placeProp(models.danfo, s.x, s.z, s.ry, 4.7, false, s.silver ? { tint: [0.62, 0.68, 0.72] } : {});
        }
      }
      if (models.hilux && lvl.slots) {
        for (const s of lvl.slots.technical) placeProp(models.hilux, s.x, s.z, s.ry, 5.0, false);
      }

      // Real kiosk_wooden.glb roadside market kiosks (Act I CQB ambush cover!)
      if (models.kiosk && lvl.slots && lvl.slots.kiosks) {
        const kModel = models.kiosk;
        const kLen = Math.max(kModel.size[0], kModel.size[2], 0.01);
        const kAlongZ = kModel.size[2] > kModel.size[0] * 1.05;
        const ksc = 2.35 / kLen;
        for (const ks of lvl.slots.kiosks) {
          const km = Mat4.create();
          const krot = (ks.ry || 0) + (kAlongZ ? Math.PI * 0.5 : 0);
          Mat4.fromTRS(km, ks.x, 0, ks.z, 0, krot, 0, ksc, ksc, ksc);
          Mat4.translate(km, km, -kModel.center[0], -kModel.min[1], -kModel.center[2]);
          appendGLB(kModel, km, this.glbProps, { castShadow: true, rough: 0.84 });
        }
      }

      // Real red_drum_barrel.glb for all burning roadside fire drums (soot-charred finish)
      if (models.barrel && lvl.slots && lvl.slots.fireDrums) {
        const bModel = models.barrel;
        const bsc = 1.04 / Math.max(0.01, bModel.size[1]);
        for (const fd of lvl.slots.fireDrums) {
          const bm = Mat4.create();
          Mat4.fromTRS(bm, fd.x, 0, fd.z, 0, fd.ry || 0, 0, bsc, bsc, bsc);
          Mat4.translate(bm, bm, -bModel.center[0], -bModel.min[1], -bModel.center[2]);
          appendGLB(bModel, bm, this.glbProps, { castShadow: true, tint: [0.44, 0.38, 0.36], rough: 0.85 });
        }
      }

      // Real old_hut.glb forest hideout (Act VI Sambisa Forest Governor Rescue!)
      if (models.oldHut && lvl.slots && lvl.slots.huts) {
        const hModel = models.oldHut;
        const hLen = Math.max(hModel.size[0], hModel.size[2], 0.01);
        const hAlongZ = hModel.size[2] > hModel.size[0] * 1.05;
        for (const hs of lvl.slots.huts) {
          const hsc = (hs.targetW || 11.4) / hLen;
          const hm = Mat4.create();
          const hrot = (hs.ry || 0) + (hAlongZ ? Math.PI * 0.5 : 0);
          Mat4.fromTRS(hm, hs.x, 0, hs.z, 0, hrot, 0, hsc, hsc, hsc);
          Mat4.translate(hm, hm, -hModel.center[0], -hModel.min[1], -hModel.center[2]);
          appendGLB(hModel, hm, this.glbProps, { castShadow: true, doubleSided: true, rough: 0.90 });
        }
      }

      // Real Sambisa Forest GLB props (tree.glb, tall_bush.glb, rock.glb, tower.glb)
      if (models.forestTree && lvl.slots && lvl.slots.trees) {
        const tModel = models.forestTree;
        const tH = Math.max(tModel.size[1], 0.01);
        for (const tr of lvl.slots.trees) {
          const tsc = tr.h / tH;
          const tm = Mat4.create();
          Mat4.fromTRS(tm, tr.x, 0, tr.z, 0, tr.ry || 0, 0, tsc, tsc, tsc);
          Mat4.translate(tm, tm, -tModel.center[0], -tModel.min[1], -tModel.center[2]);
          appendGLB(tModel, tm, this.glbProps, { castShadow: true, doubleSided: true, rough: 0.92 });
        }
      }
      if (models.tallBush && lvl.slots && lvl.slots.bushes) {
        const bModel = models.tallBush;
        const bH = Math.max(bModel.size[1], 0.01);
        for (const bu of lvl.slots.bushes) {
          const bsc = bu.h / bH;
          const bm = Mat4.create();
          Mat4.fromTRS(bm, bu.x, 0, bu.z, 0, bu.ry || 0, 0, bsc, bsc, bsc);
          Mat4.translate(bm, bm, -bModel.center[0], -bModel.min[1], -bModel.center[2]);
          appendGLB(bModel, bm, this.glbProps, { castShadow: true, doubleSided: true, rough: 0.92 });
        }
      }
      if (models.forestRock && lvl.slots && lvl.slots.rocks) {
        const rModel = models.forestRock;
        const rW = Math.max(rModel.size[0], rModel.size[2], 0.01);
        for (const rk of lvl.slots.rocks) {
          const rsc = rk.w / rW;
          const rm = Mat4.create();
          Mat4.fromTRS(rm, rk.x, 0, rk.z, 0, rk.ry || 0, 0, rsc, rsc, rsc);
          Mat4.translate(rm, rm, -rModel.center[0], -rModel.min[1], -rModel.center[2]);
          appendGLB(rModel, rm, this.glbProps, { castShadow: true, rough: 0.92 });
        }
      }
      if (models.watchTower && lvl.slots && lvl.slots.towers) {
        const wModel = models.watchTower;
        const wH = Math.max(wModel.size[1], 0.01);
        for (const tw of lvl.slots.towers) {
          const wsc = tw.h / wH;
          const wm = Mat4.create();
          Mat4.fromTRS(wm, tw.x, 0, tw.z, 0, tw.ry || 0, 0, wsc, wsc, wsc);
          Mat4.translate(wm, wm, -wModel.center[0], -wModel.min[1], -wModel.center[2]);
          appendGLB(wModel, wm, this.glbProps, { castShadow: true, rough: 0.88 });
        }
      }
      // Sambisa Forest vehicles: ONLY armored car + helicopter!
      if (models.armored && lvl.slots && lvl.slots.armored) {
        for (const ar of lvl.slots.armored) placeProp(models.armored, ar.x, ar.z, ar.ry, 5.6, true);
      }
      if (models.heli && lvl.slots && lvl.slots.helis) {
        for (const hl of lvl.slots.helis) {
          placeProp(models.heli, hl.x, hl.z, hl.ry, 11.0, true, {
            colliderW: 2.2, colliderLen: 4.8, colliderH: 2.2, bulletPass: true
          });
        }
      }

      // Real textured Toyotas parked along the corridor (including overpass slots!)
      if (models.corolla && !lvl.isSambisa) {
        placeProp(models.corolla, -4.6, 5.4, 0.34, 4.4);
        placeProp(models.corolla, 4.8, -24.0, -0.22, 4.4);
        placeProp(models.corolla, -6.7, -32.2, 0.28, 4.4);
        placeProp(models.corolla, -5.8, -51.5, -0.35, 4.4);
        placeProp(models.corolla, -6.2, -76.5, 0.28, 4.4);
      }
      if (models.ae86 && !lvl.isSambisa) {
        placeProp(models.ae86, 4.0, 7.4, -0.25, 4.25);
        placeProp(models.ae86, 5.2, -16.8, -0.35, 4.25);
        placeProp(models.ae86, -4.8, -60.5, 0.18, 4.25);
        placeProp(models.ae86, 6.8, -68.5, 0.45, 4.25);
      }
      if (models.hilux && !lvl.isSambisa) {
        placeProp(models.hilux, -8.2, 8.5, 0.5, 5.0);
        placeProp(models.hilux, 6.2, -33.2, 0.08, 5.0);
        placeProp(models.hilux, 9.5, -39.0, 0.05, 5.0);
        placeProp(models.hilux, -9.4, -57.0, -0.05, 5.0);
        placeProp(models.hilux, 8.6, -88.0, 0.2, 5.0);
      }
      // Police patrol cars at roadblocks & Government House gate
      if (models.police && !lvl.isSambisa) {
        placeProp(models.police, -9.3, -19.0, 0.2, 4.9);
        placeProp(models.police, -7.6, -28.0, 0.55, 4.9);
        placeProp(models.police, -2.0, -50.0, 0.3, 4.9);
        placeProp(models.police, 9.0, -74.0, -0.1, 4.9);
        placeProp(models.police, -6.8, -95.0, 0.25, 4.9);
      }
      // Armored vehicles (including hero armored vehicle under Ikorodu Rd Overpass!)
      if (models.armored && !lvl.isSambisa) {
        placeProp(models.armored, 9.3, -13.5, 0.05, 5.6);
        placeProp(models.armored, -2.6, -38.5, 0.58, 5.8);
        placeProp(models.armored, 9.2, -30.0, -0.06, 5.6);
        placeProp(models.armored, -9.2, -41.0, 0.05, 5.6);
        placeProp(models.armored, 8.8, -62.0, 0.12, 5.6);
        placeProp(models.armored, 2.5, -66.0, -0.25, 5.6);
        placeProp(models.armored, -9.0, -86.0, -0.05, 5.6);
      }
      // Extraction helicopter waiting at the Government House gate
      // (tight core collider with bulletPass so tail boom/rotors never eat bullets aimed at nearby enemies!)
      if (models.heli && !lvl.isSambisa) {
        placeProp(models.heli, 7.6, -95.8, 0.35, 11.0, true, {
          colliderW: 2.2, colliderLen: 4.8, colliderH: 2.2, bulletPass: true
        });
      }
      // 20ft ISO Shipping Containers (roadside Lagos cargo & tactical roadblock cover!)
      if (models.container && !lvl.isSambisa) {
        placeProp(models.container, -9.5, -14.5, 0.05, 6.3, true);
        placeProp(models.container, 7.8, -50.5, -0.14, 6.3, true);
        placeProp(models.container, -8.4, -69.5, 0.16, 6.3, true);
        placeProp(models.container, 8.8, -79.5, -0.08, 6.3, true);
      }
      lvl._glbApplied = true;
    }

    _spawnAllSectors() {
      this.enemies = [];
      this.level.sectorSpawns.forEach((group, sIdx) => {
        group.forEach(sp => {
          this.enemies.push(new Enemy(sp, sIdx, this.nextEnemyId++));
        });
      });
    }

    _bindEvents() {
      window.addEventListener('resize', () => this.renderer.resize());

      this.ui.deployBtn.addEventListener('click', () => { this.clearSave(); this._deployWithBriefing(null); });
      this.ui.continueBtn.addEventListener('click', () => this._deployWithBriefing(this.loadSave()));
      if (this.ui.sectorSelectBtn) {
        this.ui.sectorSelectBtn.addEventListener('click', () => {
          this.audio.init();
          this.ui.sectorModal.classList.remove('hidden');
        });
      }
      if (this.ui.closeSectorBtn) {
        this.ui.closeSectorBtn.addEventListener('click', () => this.ui.sectorModal.classList.add('hidden'));
      }
      this.ui.sectorRows.forEach(btn => {
        btn.addEventListener('click', () => {
          const sec = parseInt(btn.dataset.sector, 10) || 0;
          this.ui.sectorModal.classList.add('hidden');
          if (sec === 4) {
            this._startAct4Interior(true);
            return;
          }
          if (sec === 5) {
            this._startAct5Flight();
            return;
          }
          if (sec === 6) {
            this._startAct6Sambisa(true);
            return;
          }
          const fakeSave = { sector: sec, score: 0, kills: 0, headshots: 0, hp: 100, armor: 50, grenades: 3, weapon: 0 };
          this._deployWithBriefing(sec === 0 ? null : fakeSave);
        });
      });
      if (this.ui.controlsBtn) {
        this.ui.controlsBtn.addEventListener('click', () => {
          this.audio.init();
          this.ui.controlsModal.classList.remove('hidden');
        });
      }
      if (this.ui.closeControlsBtn) {
        this.ui.closeControlsBtn.addEventListener('click', () => this.ui.controlsModal.classList.add('hidden'));
      }
      if (this.ui.titleAudioBtn) {
        this.ui.titleAudioBtn.addEventListener('click', () => { this.audio.init(); this._toggleMute(); });
      }
      if (this.ui.storyContinueBtn) {
        this.ui.storyContinueBtn.addEventListener('click', () => this._advanceStoryIntro());
      }
      if (this.ui.briefingOkBtn) {
        this.ui.briefingOkBtn.addEventListener('click', () => this._confirmBriefing());
      }
      this.ui.resumeBtn.addEventListener('click', () => this.resume());
      this.ui.restartBtn.addEventListener('click', () => { this.clearSave(); this._deployWithBriefing(null); });
      this.ui.replayBtn.addEventListener('click', () => this._deployWithBriefing(this.loadSave()));
      if (this.ui.shareScoreBtn) {
        this.ui.shareScoreBtn.addEventListener('click', () => this._shareScore());
      }
      this._refreshMenu();

      window.addEventListener('keydown', (e) => {
        const k = e.code;
        if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(k)) e.preventDefault();
        this.keys[k] = true;

        if (this.mode === 'playing') {
          if (k === 'KeyR') this.weapon.startReload(this.audio);
          if (k === 'Digit1') this.weapon.switchTo(0);
          if (k === 'Digit2') this.weapon.switchTo(1);
          if (k === 'KeyG') this.throwGrenade();
          if (k === 'KeyE') this.tryInteract();
          if (k === 'KeyC') this.player.crouching = !this.player.crouching;
          if (k === 'KeyM') this._toggleMute();
          if (k === 'Escape') this.pause();
        } else if (this.mode === 'story') {
          if (k === 'Enter' || k === 'Space' || k === 'Escape') this._advanceStoryIntro();
        } else if (this.mode === 'briefing') {
          if (k === 'Enter' || k === 'Space' || k === 'Escape') this._confirmBriefing();
        } else if (this.mode === 'flight') {
          if (k === 'Escape') this.pause();
          if (k === 'KeyM') this._toggleMute();
        } else if (this.mode === 'paused') {
          if (k === 'Escape') this.resume();
        } else if (this.mode === 'title') {
          if (k === 'Escape') {
            if (this.ui.sectorModal) this.ui.sectorModal.classList.add('hidden');
            if (this.ui.controlsModal) this.ui.controlsModal.classList.add('hidden');
          } else if (k === 'KeyM') {
            this._toggleMute();
          }
        } else if (k === 'KeyM') {
          this._toggleMute();
        }
      });

      window.addEventListener('keyup', (e) => {
        this.keys[e.code] = false;
      });

      this.canvas.addEventListener('mousedown', (e) => {
        this.audio.init();
        if (this.mode !== 'playing') return;
        if (e.button === 0) {
          this.mouseDown = true;
          if (!this.pointerLocked) {
            this._requestPointerLock();
            this.draggingLook = true;
            this.lastMouseX = e.clientX;
            this.lastMouseY = e.clientY;
          }
          // Immediate shot on click
          this._attemptShot();
        } else if (e.button === 2) {
          this.rightDown = true;
        }
      });

      window.addEventListener('mouseup', (e) => {
        if (e.button === 0) {
          this.mouseDown = false;
          this.draggingLook = false;
        } else if (e.button === 2) {
          this.rightDown = false;
        }
      });

      window.addEventListener('contextmenu', (e) => {
        if (this.mode === 'playing') e.preventDefault();
      });

      window.addEventListener('wheel', (e) => {
        if (this.mode !== 'playing') return;
        const dir = e.deltaY > 0 ? 1 : -1;
        const next = (this.weapon.activeIdx + dir + WEAPONS.length) % WEAPONS.length;
        this.weapon.switchTo(next);
      }, { passive: true });

      window.addEventListener('mousemove', (e) => {
        if (this.mode !== 'playing') return;
        const sens = this.weapon.ads > 0.5 ? 0.0014 : 0.0024;
        if (this.pointerLocked) {
          this.player.yaw -= e.movementX * sens;
          this.player.pitch = MathUtils.clamp(this.player.pitch - e.movementY * sens, -1.28, 1.28);
          this.weapon.addLookSway(e.movementX, e.movementY);
        } else if (this.draggingLook) {
          const dx = e.clientX - this.lastMouseX;
          const dy = e.clientY - this.lastMouseY;
          this.lastMouseX = e.clientX;
          this.lastMouseY = e.clientY;
          this.player.yaw -= dx * sens * 1.3;
          this.player.pitch = MathUtils.clamp(this.player.pitch - dy * sens * 1.3, -1.28, 1.28);
          this.weapon.addLookSway(dx, dy);
        }
      });

      document.addEventListener('pointerlockchange', () => {
        this.pointerLocked = document.pointerLockElement === this.canvas;
      });
    }

    _requestPointerLock() {
      try {
        if (this.canvas.requestPointerLock) {
          const res = this.canvas.requestPointerLock();
          if (res && res.catch) res.catch(() => { });
        }
      } catch (_) { }
    }

    _onGamepadStatus(connected, label) {
      this.gpLabel = connected ? (label || '') : '';
      if (this.ui.titlePadBadge) {
        this.ui.titlePadBadge.classList.toggle('hidden', !connected);
        if (connected) this.ui.titlePadBadge.textContent = label + ' READY';
      }
      if (this.ui.hudPadBadge && this.ui.hudPadSep) {
        this.ui.hudPadBadge.classList.toggle('hidden', !connected);
        this.ui.hudPadSep.classList.toggle('hidden', !connected);
        const b = this.ui.hudPadBadge.querySelector('b');
        if (b && connected) b.textContent = label;
      }
      if (connected && this.mode === 'playing') {
        this._showRadio(`${label} CONTROLLER CONNECTED`, true);
      }
    }

    _toggleMute() {
      const m = this.audio.toggleMute();
      const txt = m ? 'AUDIO OFF [M]' : 'AUDIO ON [M]';
      this.ui.muteIndicator.textContent = txt;
      if (this.ui.modalAudioTitle) this.ui.modalAudioTitle.textContent = m ? 'AUDIO: MUTED' : 'AUDIO: ENABLED';
      if (this.ui.controlsAudioSub) this.ui.controlsAudioSub.textContent = `Keyboard · DualSense / Xbox · Audio ${m ? 'OFF' : 'ON'}`;
    }

    // ---------- Save / Continue ----------
    loadSave() {
      try {
        const raw = localStorage.getItem('naijaops_save_v1');
        return raw ? JSON.parse(raw) : null;
      } catch (_) { return null; }
    }

    clearSave() {
      try { localStorage.removeItem('naijaops_save_v1'); } catch (_) { }
      this._refreshMenu();
    }

    _saveProgress() {
      try {
        const savedSector = this.act >= 4 ? this.act : this.sector;
        localStorage.setItem('naijaops_save_v1', JSON.stringify({
          sector: savedSector, score: this.score, kills: this.kills, headshots: this.headshots,
          hp: Math.max(60, this.player.hp), armor: this.player.armor,
          ammo: this.weapon.ammo.map(a => ({ mag: a.mag, reserve: a.reserve })),
          grenades: this.weapon.grenades, weapon: this.weapon.activeIdx,
          savedAt: Date.now()
        }));
      } catch (_) { }
      this._refreshMenu();
    }

    _refreshMenu() {
      const s = this.loadSave();
      const shortNames = ['Ojuelegba Underbridge', 'Ikorodu Rd Express', 'Alausa Secretariat', 'Enter Govt House', 'Govt House Interior', 'Sambisa Flight', 'Sambisa Forest Rescue'];
      if (s) {
        const secIdx = Math.min(6, s.sector);
        const pts = Number(s.score || 0).toLocaleString();
        const romanActs = ['I', 'II', 'III', 'III', 'IV', 'V', 'VI'];
        const actLabel = romanActs[secIdx] || 'I';
        this.ui.continueBtn.classList.remove('hidden');
        this.ui.saveInfo.textContent = `ACT ${actLabel}: ${shortNames[secIdx]} · ${pts} PTS`;
        if (this.ui.deployTitle) this.ui.deployTitle.textContent = 'NEW OPERATION';
        if (this.ui.deploySub) this.ui.deploySub.textContent = 'Clear saved checkpoint & start at ACT I';
        if (this.ui.deployArrow) this.ui.deployArrow.textContent = '→';
        this.ui.sectorRows.forEach((row, i) => {
          const rowSec = parseInt(row.dataset.sector, 10) || 0;
          row.classList.toggle('cleared', rowSec < s.sector);
          row.classList.toggle('active', rowSec === s.sector || (s.sector === 3 && rowSec === 2));
          if (this.ui.secStats[i]) {
            this.ui.secStats[i].textContent = rowSec < s.sector ? 'CLEARED' : ((rowSec === s.sector || (s.sector === 3 && rowSec === 2)) ? 'ACTIVE' : 'READY');
          }
        });
      } else {
        this.ui.continueBtn.classList.add('hidden');
        if (this.ui.deployTitle) this.ui.deployTitle.textContent = 'NEW OPERATION';
        if (this.ui.deploySub) this.ui.deploySub.textContent = 'Begin at ACT I — Ojuelegba Underbridge';
        if (this.ui.deployArrow) this.ui.deployArrow.textContent = '→';
        this.ui.sectorRows.forEach((row, i) => {
          row.classList.remove('cleared');
          row.classList.toggle('active', i === 0);
          if (this.ui.secStats[i]) this.ui.secStats[i].textContent = i === 0 ? 'START' : 'READY';
        });
      }
      if (this.ui.replayLabel) {
        this.ui.replayLabel.textContent = s ? 'CONTINUE FROM CHECKPOINT' : 'DEPLOY AGAIN';
      }
    }

    _deployWithBriefing(save) {
      this.audio.init();
      const sec = save ? save.sector : 0;
      if (sec === 4) {
        this._startAct4Interior(false);
        return;
      }
      if (sec === 5) {
        this._startAct5Flight();
        return;
      }
      if (sec === 6) {
        this._startAct6Sambisa(false);
        return;
      }
      if (sec === 0 && this.ui.storyIntroOverlay && this.ui.storyBody) {
        this._startStoryIntro(save);
        return;
      }
      this._showBriefingForSector(Math.min(2, sec), save);
    }

    _startStoryIntro(save, customConfig = null) {
      this.ui.titleScreen.classList.add('hidden');
      this.ui.pauseScreen.classList.add('hidden');
      this.ui.endScreen.classList.add('hidden');
      if (this.ui.flightHud) this.ui.flightHud.classList.add('hidden');
      if (this.ui.sectorModal) this.ui.sectorModal.classList.add('hidden');
      if (this.ui.controlsModal) this.ui.controlsModal.classList.add('hidden');
      if (this.ui.briefingOverlay) this.ui.briefingOverlay.classList.add('hidden');

      const lines = customConfig ? customConfig.lines : [
        { cls: 'story-lead', text: 'In July 2047, Boko Haram insurgents have overrun the Northeast, breached the North Central corridor through Ilorin, and swept through Ibadan' },
        { cls: '', text: 'Their armed columns are now pushing across Lagos Mainland toward the Lagos State Government House at Alausa.' },
        { cls: 'story-lead', text: 'With the rest of the battalion cut off, Captain Bassey is the last soldier left to dismantle their forces, rescue trapped civilians, and restore peace.' }
      ];
      this.ui.storyBody.innerHTML = lines.map(l => `<p class="${l.cls}"></p>`).join('');
      const els = Array.from(this.ui.storyBody.querySelectorAll('p'));
      this._storyState = {
        save,
        nextAction: customConfig ? customConfig.nextAction : 'briefing0',
        lines,
        els,
        lineIdx: 0,
        charIdx: 0,
        accum: 0,
        done: false
      };
      if (this.ui.storyBtnLabel) this.ui.storyBtnLabel.textContent = 'SKIP';
      this.ui.storyIntroOverlay.classList.remove('hidden');
      this.audio.playRadioBeep(true);
      this.mode = 'story';
      if (this.ui.storyContinueBtn) this.ui.storyContinueBtn.focus();
    }

    _advanceStoryIntro() {
      if (this.mode !== 'story' || !this._storyState) return;
      const st = this._storyState;
      if (!st.done) {
        st.lines.forEach((l, i) => { st.els[i].textContent = l.text; });
        st.done = true;
        if (this.ui.storyBtnLabel) this.ui.storyBtnLabel.textContent = 'CONTINUE';
        return;
      }
      const save = st.save;
      const action = st.nextAction;
      this._storyState = null;
      this.ui.storyIntroOverlay.classList.add('hidden');
      if (action === 'act5') {
        this._startAct5Flight();
      } else if (action === 'act6') {
        this._startAct6Sambisa(false);
      } else {
        this._showBriefingForSector(0, save);
      }
    }

    _showMaiduguriTwist() {
      if (document.exitPointerLock) document.exitPointerLock();
      this.mouseDown = false;
      this.rightDown = false;
      this.ui.hud.classList.add('hidden');
      this._startStoryIntro(null, {
        nextAction: 'act5',
        lines: [
          { cls: 'story-lead', text: 'Chamber clear. Every insurgent inside the Lagos State Government House is down.' },
          { cls: '', text: 'Captain Bassey reaches the Executive Desk—the Governor is gone. Intel left behind confirms he was already airlifted north to Sambisa Forest as a hostage.' },
          { cls: 'story-lead', text: 'Act V: Scramble the standby NAF interceptor from Alausa. Dodge hostile Firejet cannon fire and break through to Sambisa Forest!' }
        ]
      });
    }

    _startAct4Interior(fresh = false) {
      this.audio.init();
      document.body.classList.remove('title-active');
      if (this.ui.flightHud) this.ui.flightHud.classList.add('hidden');
      this.level = window.NO.buildInteriorLevel ? window.NO.buildInteriorLevel() : buildLevel();
      this.glbProps = [];
      this.act = 4;
      this.sector = 0;
      this.grenadesActive = [];
      this.shells = [];
      this.renderer.particles.length = 0;
      this.renderer.tracers.length = 0;
      this.player.x = 0;
      this.player.y = 0;
      this.player.z = 10.2;
      this.player.vy = 0;
      this.player.eye = PLAYER_EYE;
      this.player.yaw = 0;
      this.player.pitch = 0;
      this.player.crouching = false;
      if (fresh) {
        this.score = 0; this.kills = 0; this.headshots = 0; this.shotsFired = 0; this.shotsHit = 0;
        this.startTime = this.time;
        this.player.hp = 100; this.player.armor = 50;
        this.weapon.reset();
      } else {
        this.weapon.refillAmmo();
        this.player.hp = Math.min(100, this.player.hp + 25);
        this.player.armor = Math.min(100, this.player.armor + 20);
      }
      this._seedLevelPickups();
      this._spawnAllSectors();
      this.mode = 'playing';
      this.ui.titleScreen.classList.add('hidden');
      this.ui.pauseScreen.classList.add('hidden');
      this.ui.endScreen.classList.add('hidden');
      this.ui.hud.classList.remove('hidden');
      this._saveProgress();
      this._showRadio('ACT IV — BREACH THE GOVERNMENT HOUSE! CLEAR ALL 16 HOSTILES & FIND THE GOVERNOR', true);
      this._requestPointerLock();
    }

    _showSambisaDrop() {
      if (document.exitPointerLock) document.exitPointerLock();
      this.mouseDown = false;
      this.rightDown = false;
      if (this.ui.flightHud) this.ui.flightHud.classList.add('hidden');
      this._startStoryIntro(null, {
        nextAction: 'act6',
        lines: [
          { cls: 'story-lead', text: 'Captain Bassey punches through the Firejet ambush and drops into Sambisa Forest.' },
          { cls: '', text: 'Thermal recon locates the Boko Haram woodland hideout—the Lagos State Governor is being held alive inside the main hut.' },
          { cls: 'story-lead', text: 'Act VI (Final): Clear every insurgent outside and inside the hut, then rescue the Governor!' }
        ]
      });
    }

    _startAct6Sambisa(fresh = false) {
      this.audio.init();
      document.body.classList.remove('title-active');
      if (this.ui.flightHud) this.ui.flightHud.classList.add('hidden');
      this.level = window.NO.buildSambisaLevel ? window.NO.buildSambisaLevel() : buildLevel();
      this._rebuildGLBProps();
      this.act = 6;
      this.sector = 0;
      this.grenadesActive = [];
      this.shells = [];
      this.renderer.particles.length = 0;
      this.renderer.tracers.length = 0;
      this.player.x = 0;
      this.player.y = 0;
      this.player.z = 9.5;
      this.player.vy = 0;
      this.player.eye = PLAYER_EYE;
      this.player.yaw = 0;
      this.player.pitch = 0;
      this.player.crouching = false;
      if (fresh) {
        this.score = 0; this.kills = 0; this.headshots = 0; this.shotsFired = 0; this.shotsHit = 0;
        this.startTime = this.time;
        this.player.hp = 100; this.player.armor = 50;
        this.weapon.reset();
      } else {
        this.weapon.refillAmmo();
        this.player.hp = Math.min(100, this.player.hp + 30);
        this.player.armor = Math.min(100, this.player.armor + 25);
      }
      this._seedLevelPickups();
      this._spawnAllSectors();
      this.mode = 'playing';
      this.ui.titleScreen.classList.add('hidden');
      this.ui.pauseScreen.classList.add('hidden');
      this.ui.endScreen.classList.add('hidden');
      this.ui.hud.classList.remove('hidden');
      this._saveProgress();
      this._showRadio('ACT VI — SAMBISA FOREST: CLEAR ALL 14 INSURGENTS OUTSIDE & INSIDE THE HUT!', true);
      this._requestPointerLock();
    }

    _startHutInterior() {
      this.audio.init();
      document.body.classList.remove('title-active');
      if (this.ui.flightHud) this.ui.flightHud.classList.add('hidden');
      this.level = window.NO.buildHutInteriorLevel ? window.NO.buildHutInteriorLevel() : buildLevel();
      this.glbProps = [];
      this.act = 7;
      this.sector = 0;
      this.grenadesActive = [];
      this.shells = [];
      this.renderer.particles.length = 0;
      this.renderer.tracers.length = 0;
      this.player.x = 0;
      this.player.y = 0;
      this.player.z = 3.8;
      this.player.vy = 0;
      this.player.eye = PLAYER_EYE;
      this.player.yaw = 0;
      this.player.pitch = 0;
      this.player.crouching = false;
      this.weapon.refillAmmo();
      this.player.hp = Math.min(100, this.player.hp + 25);
      this.player.armor = Math.min(100, this.player.armor + 20);
      this._seedLevelPickups();
      this._spawnAllSectors();
      this.mode = 'playing';
      this.ui.titleScreen.classList.add('hidden');
      this.ui.pauseScreen.classList.add('hidden');
      this.ui.endScreen.classList.add('hidden');
      this.ui.hud.classList.remove('hidden');
      this._showRadio('INSIDE THE HUT — TAKE DOWN BOTH GUARDS & FREE THE GOVERNOR!', true);
      this._requestPointerLock();
    }

    _startAct5Flight() {
      this.audio.init();
      document.body.classList.remove('title-active');
      if (document.exitPointerLock) document.exitPointerLock();
      this.mouseDown = false;
      this.rightDown = false;
      this.act = 5;
      this.sector = 5;
      this.mode = 'flight';
      this.renderer.particles.length = 0;
      this.renderer.tracers.length = 0;
      if (this.flight) this.flight.start();
      this.ui.titleScreen.classList.add('hidden');
      this.ui.pauseScreen.classList.add('hidden');
      this.ui.endScreen.classList.add('hidden');
      this.ui.hud.classList.add('hidden');
      if (this.ui.flightHud) this.ui.flightHud.classList.remove('hidden');
      this._saveProgress();
    }

    _showBriefingForSector(sec, save) {
      const briefings = [
        {
          title: 'ACT I — OJUELEGBA UNDERBRIDGE',
          text: 'Hostile insurgent columns are pushing from Ojuelegba Underbridge onto Funsho Williams Avenue (Western Ave), feeding into Ikorodu Road Express toward Alausa Secretariat. Clear the vanguard and push north.'
        },
        {
          title: 'ACT II — IKORODU RD EXPRESS',
          text: 'Insurgent units have fortified the Ikorodu Road Express overpass connecting Western Ave to Obafemi Awolowo Way with weapons caches, balcony marksmen, and a trapped civilian. Neutralize the roadblock, sabotage or detonate both ammo caches, and rescue the civilian.'
        },
        {
          title: 'ACT III — ALAUSA SECRETARIAT',
          text: 'Final perimeter off Obafemi Awolowo Way. A heavy insurgent force and Commander squad are assaulting the Alausa Secretariat / Lagos State Government House gate. Eliminate all hostiles, rescue the trapped staff member (avoid friendly fire), and reach extraction.'
        }
      ];
      const info = briefings[sec];
      if (!this.ui.briefingOverlay) {
        this.startOperation(save);
        return;
      }
      this.ui.titleScreen.classList.add('hidden');
      this.ui.pauseScreen.classList.add('hidden');
      this.ui.endScreen.classList.add('hidden');
      if (this.ui.sectorModal) this.ui.sectorModal.classList.add('hidden');
      if (this.ui.controlsModal) this.ui.controlsModal.classList.add('hidden');

      this.ui.brKicker.textContent = info.kicker;
      this.ui.brTitle.textContent = info.title;
      this.ui.brText.textContent = info.text;

      // Restart CSS progress bar cleanly
      const bar = this.ui.briefingOverlay.querySelector('.br-bar i');
      if (bar) {
        bar.style.animation = 'none';
        void bar.offsetWidth;
        bar.style.animation = '';
      }

      this.ui.briefingOverlay.classList.remove('hidden', 'fade');
      this.audio.playRadioBeep(true);

      this.startOperation(save, true);
      this.mode = 'briefing';
      if (this.ui.briefingOkBtn) this.ui.briefingOkBtn.focus();
    }

    _confirmBriefing() {
      if (this.mode !== 'briefing') return;
      this.mode = 'playing';
      this.ui.briefingOverlay.classList.add('hidden');
      this.ui.briefingOverlay.classList.remove('fade');
      this._requestPointerLock();
    }

    _applySave(s) {
      this.sector = s.sector;
      this.score = s.score || 0;
      this.kills = s.kills || 0;
      this.headshots = s.headshots || 0;
      this.player.hp = s.hp || 100;
      this.player.armor = s.armor ?? 100;
      if (s.ammo) s.ammo.forEach((a, i) => { if (this.weapon.ammo[i]) { this.weapon.ammo[i].mag = a.mag; this.weapon.ammo[i].reserve = a.reserve; } });
      this.weapon.grenades = s.grenades ?? 3;
      this.weapon.activeIdx = Math.min(WEAPONS.length - 1, s.weapon || 0);
      this.enemies = this.enemies.filter(e => e.sector >= s.sector);
      if (s.sector >= 2) {
        for (const ca of this.level.caches) {
          ca.alive = false; ca.collider.active = false;
          ca.crates.forEach(c => Mat4.scale(c.model, c.model, 0.001, 0.001, 0.001));
          Mat4.scale(ca.beacon.model, ca.beacon.model, 0.001, 0.001, 0.001);
          ca.light.intensity = 0;
        }
        for (const civ of (this.level.civilians || [])) {
          if (civ.sector < s.sector) {
            civ.rescued = true;
            civ.safeTimer = 10;
          }
        }
      }
      const starts = [12.2, -22, -62, -84];
      this.player.z = starts[Math.min(3, s.sector)];
      this.player.x = 0;
      this.player.yaw = 0;
    }

    startOperation(save = null, fromBriefing = false) {
      this.audio.init();
      document.body.classList.remove('title-active');
      this.level = buildLevel();
      if (window.NO.models && Object.keys(window.NO.models).length) this._rebuildGLBProps();
      this.weapon.reset();
      this.renderer.particles.length = 0;
      this.renderer.tracers.length = 0;
      this.grenadesActive = [];
      this.feedItems = [];
      this.ui.killFeed.innerHTML = '';

      this.player.x = TITLE_CAM.x;
      this.player.y = 0;
      this.player.z = TITLE_CAM.z;
      this.player.vy = 0;
      this.player.eye = PLAYER_EYE;
      this.player.yaw = TITLE_CAM.yaw;
      this.player.pitch = TITLE_CAM.pitch;
      this.player.hp = 100;
      this.player.armor = 50;
      this.player.crouching = false;
      this.player.grounded = true;

      this.act = 1;
      this.sector = 0;
      this.score = 0;
      if (this.ui.flightHud) this.ui.flightHud.classList.add('hidden');
      this.kills = 0;
      this.headshots = 0;
      this.shotsFired = 0;
      this.shotsHit = 0;
      this.startTime = this.time;
      this.screenShake = 0;
      this.damageFlash = 0;
      this.suppression = 0;
      this.pickupFlashTimer = 0;
      this.hitMarkerTimer = 0;
      this._seedLevelPickups();

      this._spawnAllSectors();
      if (save) this._applySave(save);

      this.mode = 'playing';
      this.ui.titleScreen.classList.add('hidden');
      this.ui.pauseScreen.classList.add('hidden');
      this.ui.endScreen.classList.add('hidden');
      this.ui.hud.classList.remove('hidden');

      if (!fromBriefing) {
        this._showRadio(save ? 'CHECKPOINT RESTORED — CONTINUE THE OPERATION' : 'STOP THE INSURGENCY — DEFEND LAGOS STATE GOVERNMENT HOUSE', true);
        this._requestPointerLock();
      }
    }

    pause() {
      if (this.mode !== 'playing' && this.mode !== 'flight') return;
      this._pausedFromMode = this.mode;
      this.mode = 'paused';
      this.mouseDown = false;
      this.rightDown = false;
      if (document.exitPointerLock) document.exitPointerLock();
      this.ui.pauseScreen.classList.remove('hidden');
    }

    resume() {
      if (this.mode !== 'paused') return;
      this.mode = this._pausedFromMode || 'playing';
      this.ui.pauseScreen.classList.add('hidden');
      if (this.mode === 'playing') this._requestPointerLock();
    }

    _endGame(victory, customTitle = null, customSubtitle = null) {
      this.mode = victory ? 'victory' : 'defeat';
      if (victory) this.clearSave(); else this._refreshMenu();
      this.mouseDown = false;
      this.rightDown = false;
      if (document.exitPointerLock) document.exitPointerLock();
      this.ui.hud.classList.add('hidden');
      if (this.ui.flightHud) this.ui.flightHud.classList.add('hidden');
      this.ui.endScreen.classList.remove('hidden');
      this.ui.endTitle.textContent = customTitle || (victory ? 'ACT CLEARED' : 'OPERATOR DOWN');
      this.ui.endTitle.className = victory ? 'end-title victory' : 'end-title defeat';
      this.ui.endSubtitle.textContent = customSubtitle || (victory
        ? 'Ojuelegba Underbridge → Ikorodu Rd Express → Alausa Secretariat cleared. Extraction chopper inbound.'
        : 'Insurgent forces overwhelmed your position along the Alausa corridor.');
      const acc = this.shotsFired > 0 ? Math.round((this.shotsHit / this.shotsFired) * 100) : 0;
      const elapsed = Math.floor(this.time - this.startTime);
      const mins = Math.floor(elapsed / 60);
      const secs = String(elapsed % 60).padStart(2, '0');
      const romanActs = ['I', 'II', 'III', 'III', 'IV', 'V', 'VI', 'VI'];
      const actReached = this.act >= 4 ? (romanActs[this.act] || 'VI') : (romanActs[Math.min(3, this.sector)] || 'I');
      this._lastShareText = victory
        ? `I cleared all 6 Acts of NAIJA OPS (Ojuelegba → Alausa → Sambisa Forest) — ${this.score.toLocaleString()} PTS, ${this.kills} Hostiles, ${this.headshots} Headshots (${acc}% acc) in ${mins}:${secs}. Play free in your browser (supports PS5 DualSense): https://naija-ops-nu.vercel.app`
        : `I fought to ACT ${actReached} in NAIJA OPS — ${this.score.toLocaleString()} PTS, ${this.kills} Hostiles, ${this.headshots} Headshots (${acc}% acc) before going down. Think you can rescue the Governor? https://naija-ops-nu.vercel.app`;
      if (this.ui.shareScoreTitle) this.ui.shareScoreTitle.textContent = 'SHARE SCORE';
      if (this.ui.shareScoreSub) this.ui.shareScoreSub.textContent = 'Copy result snippet for X / WhatsApp';
      if (this.ui.shareScoreArrow) this.ui.shareScoreArrow.textContent = '⧉';
      this.ui.endStats.innerHTML = `
        <div><span>SCORE</span><strong>${this.score}</strong></div>
        <div><span>HOSTILES</span><strong>${this.kills}</strong></div>
        <div><span>HEADSHOTS</span><strong>${this.headshots}</strong></div>
        <div><span>ACCURACY</span><strong>${acc}%</strong></div>
        <div><span>TIME</span><strong>${mins}:${secs}</strong></div>
      `;
      this.audio.playRadioBeep(victory);
    }

    _shareScore() {
      const text = this._lastShareText || 'Play NAIJA OPS free in your browser: https://naija-ops-nu.vercel.app';
      const showCopied = () => {
        if (this.ui.shareScoreTitle) this.ui.shareScoreTitle.textContent = 'COPIED TO CLIPBOARD';
        if (this.ui.shareScoreSub) this.ui.shareScoreSub.textContent = 'Ready to paste on X, WhatsApp, or Discord';
        if (this.ui.shareScoreArrow) this.ui.shareScoreArrow.textContent = '✓';
        this.audio.playRadioBeep(true);
        setTimeout(() => {
          if (this.ui.shareScoreTitle) this.ui.shareScoreTitle.textContent = 'SHARE SCORE';
          if (this.ui.shareScoreSub) this.ui.shareScoreSub.textContent = 'Copy result snippet for X / WhatsApp';
          if (this.ui.shareScoreArrow) this.ui.shareScoreArrow.textContent = '⧉';
        }, 2500);
      };
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(text).then(showCopied).catch(() => this._fallbackCopy(text, showCopied));
      } else {
        this._fallbackCopy(text, showCopied);
      }
    }

    _fallbackCopy(text, cb) {
      const ta = document.createElement('textarea');
      ta.value = text;
      ta.style.cssText = 'position:fixed;opacity:0;top:0;left:0;';
      document.body.appendChild(ta);
      ta.select();
      try { document.execCommand('copy'); } catch (_) { }
      ta.remove();
      cb();
    }

    _showRadio(msg, good = true) {
      this.ui.radioBanner.textContent = msg;
      this.ui.radioBanner.classList.add('show');
      this.radioTimer = 3.6;
      this.audio.playRadioBeep(good);
    }

    _addKillFeed(label, headshot, cls = '') {
      const el = document.createElement('div');
      el.className = 'feed-item' + (headshot ? ' headshot' : '') + (cls ? ' ' + cls : '');
      el.textContent = cls ? label : (headshot ? `◎ ${label} [HEADSHOT]` : `✕ ${label}`);
      this.ui.killFeed.prepend(el);
      while (this.ui.killFeed.children.length > 4) {
        this.ui.killFeed.lastElementChild.remove();
      }
      setTimeout(() => { el.classList.add('fade'); setTimeout(() => el.remove(), 400); }, 3200);
    }

    _seedLevelPickups() {
      this.pickups = (this.level.initialPickups || []).map(p => ({
        kind: p.kind, x: p.x, y: p.y || 0, z: p.z, phase: Math.random() * Math.PI * 2, taken: false
      }));
    }

    _maybeDropLoot(en) {
      if (en.y > 1.5) return; // Don't strand loot on inaccessible upper balconies
      const offX = (Math.random() - 0.5) * 0.8;
      const offZ = (Math.random() - 0.5) * 0.8;
      if (en.type === 'commander') {
        this.pickups.push({ kind: 'medkit', x: en.x - 0.55, y: 0, z: en.z + 0.35, phase: 0, taken: false });
        this.pickups.push({ kind: 'armor', x: en.x + 0.55, y: 0, z: en.z - 0.25, phase: 1.5, taken: false });
        return;
      }
      if (en.type === 'heavy') {
        if (Math.random() < 0.45) {
          this.pickups.push({ kind: 'armor', x: en.x + offX, y: 0, z: en.z + offZ, phase: Math.random() * 6, taken: false });
        }
        return;
      }
      const roll = Math.random();
      if (roll < 0.14) {
        this.pickups.push({ kind: 'armor', x: en.x + offX, y: 0, z: en.z + offZ, phase: Math.random() * 6, taken: false });
      } else if (roll < 0.26) {
        this.pickups.push({ kind: 'medkit', x: en.x + offX, y: 0, z: en.z + offZ, phase: Math.random() * 6, taken: false });
      }
    }

    _getCameraBasis() {
      const cp = Math.cos(this.player.pitch), sp = Math.sin(this.player.pitch);
      const cy = Math.cos(this.player.yaw), sy = Math.sin(this.player.yaw);
      return {
        fx: -sy * cp, fy: sp, fz: -cy * cp,
        rx: cy, ry: 0, rz: -sy
      };
    }

    _attemptShot() {
      const w = this.weapon.tryFire(this.audio);
      if (!w) return;

      const basis = this._getCameraBasis();
      const ox = this.player.x;
      const oy = this.player.y + this.player.eye;
      const oz = this.player.z;

      const spread = MathUtils.lerp(w.spreadHip, w.spreadADS, this.weapon.ads);
      let anyHit = false, anyHead = false;

      for (let p = 0; p < w.pellets; p++) {
        this.shotsFired++;
        const sx = (Math.random() - 0.5) * 2 * spread;
        const sy = (Math.random() - 0.5) * 2 * spread;
        let dx = basis.fx + basis.rx * sx;
        let dy = basis.fy + sy;
        let dz = basis.fz + basis.rz * sx;
        const len = Math.hypot(dx, dy, dz);
        dx /= len; dy /= len; dz /= len;

        // Find nearest hit among world colliders, barrels, caches, and enemies
        let bestT = w.range;
        let hitType = null;
        let hitObj = null;
        let headshot = false;
        let hitZone = 'torso';

        for (let i = 0; i < this.level.colliders.length; i++) {
          const c = this.level.colliders[i];
          if (!c.active || c.bulletPass) continue;
          const t = rayIntersectAABB(ox, oy, oz, dx, dy, dz, c, bestT);
          if (t > 0.25 && t < bestT) {
            bestT = t;
            hitType = c.tag || 'world';
            hitObj = c;
          }
        }

        for (let i = 0; i < this.enemies.length; i++) {
          const en = this.enemies[i];
          if (!en.alive) continue;
          const h = en.hitTest(ox, oy, oz, dx, dy, dz, bestT);
          if (h && h.t < bestT) {
            bestT = h.t;
            hitType = 'enemy';
            hitObj = en;
            headshot = h.headshot;
            hitZone = h.zone || 'torso';
          }
        }

        // Check direct hits against unrescued civilians (shooting a civilian fails the mission!)
        for (const civ of (this.level.civilians || [])) {
          if (civ.rescued) continue;
          const cyOff = civ.flinchTimer > 0 ? -0.35 : 0;
          const th = rayIntersectSphere(ox, oy, oz, dx, dy, dz, civ.x, civ.y + 1.56 + cyOff, civ.z, 0.25);
          const bodyBox = {
            minX: civ.x - 0.34, maxX: civ.x + 0.34,
            minY: Math.max(0, civ.y), maxY: civ.y + 1.46 + cyOff,
            minZ: civ.z - 0.34, maxZ: civ.z + 0.34
          };
          const tb = rayIntersectAABB(ox, oy, oz, dx, dy, dz, bodyBox, bestT);
          const tc = (th > 0 && th < bestT) ? th : ((tb > 0 && tb < bestT) ? tb : -1);
          if (tc > 0.25 && tc < bestT) {
            bestT = tc;
            hitType = 'civilian';
            hitObj = civ;
          }
        }

        const hx = ox + dx * bestT;
        const hy = oy + dy * bestT;
        const hz = oz + dz * bestT;

        // Suppress nearby enemies so rounds snapping past make them duck into cover!
        for (let i = 0; i < this.enemies.length; i++) {
          const en = this.enemies[i];
          if (!en.alive || en === hitObj) continue;
          const ex = en.x - ox, ey = (en.y + 1.3 * en.arch.scale) - oy, ez = en.z - oz;
          const proj = ex * dx + ey * dy + ez * dz;
          if (proj > 1.0 && proj < bestT + 0.6) {
            const perp = Math.hypot(ex - dx * proj, ey - dy * proj, ez - dz * proj);
            if (perp < 1.85) en.suppress(0.55);
          }
        }
        // Friendly-fire safety: shooting near a civilian makes them flinch & warns operator
        if (this.friendlyWarnCooldown <= 0) {
          for (const civ of (this.level.civilians || [])) {
            if (civ.rescued) continue;
            const cx = civ.x - ox, cy = (civ.y + 1.2) - oy, cz = civ.z - oz;
            const proj = cx * dx + cy * dy + cz * dz;
            if (proj > 0.8 && proj < bestT + 0.4) {
              const perp = Math.hypot(cx - dx * proj, cy - dy * proj, cz - dz * proj);
              if (perp < 0.72) {
                civ.flinchTimer = 1.1;
                this.friendlyWarnCooldown = 3.0;
                this._showRadio('HOLD FIRE — CIVILIAN IN LINE OF FIRE!', false);
                break;
              }
            }
          }
        }

        // Spawn crisp thin tracer (sleek realistic bullet streak)
        this.renderer.spawnTracer(
          ox + basis.rx * 0.18 + basis.fx * 0.7,
          oy - 0.12 + basis.fy * 0.7,
          oz + basis.rz * 0.18 + basis.fz * 0.7,
          hx, hy, hz,
          1.0, 0.84, 0.48,
          w.id === 'smg' ? 0.008 : 0.011,
          0.055
        );

        if (hitType === 'civilian') {
          this.audio.playPlayerDamage();
          this.damageFlash = 0.85;
          this._endGame(
            false,
            'MISSION FAILED',
            `Civilian casualty (${hitObj.name}). Do not fire on unarmed Lagos civilians.`
          );
          return;
        } else if (hitType === 'enemy') {
          this.shotsHit++;
          anyHit = true;
          if (headshot) anyHead = true;
          const zoneMult = headshot ? w.headMult : (hitZone === 'legs' ? 0.72 : 1.0);
          const dmg = w.damage * zoneMult;
          const killed = hitObj.takeDamage(dmg, headshot);
          // Hit blood/dust burst (richer crimson mist on kills)
          const bloodCount = headshot ? 11 : 6;
          for (let k = 0; k < bloodCount; k++) {
            this.renderer.spawnParticle({
              x: hx, y: hy, z: hz,
              vx: (Math.random() - 0.5) * 3.8, vy: 0.4 + Math.random() * 2.4, vz: (Math.random() - 0.5) * 3.8,
              size: headshot ? 0.26 : 0.20, grow: 0.45, life: 0.36 + Math.random() * 0.16,
              r: 0.58 + Math.random() * 0.22, g: 0.04, b: 0.03, a: 0.90,
              gravity: -9.5
            });
          }
          if (killed) {
            this.kills++;
            if (headshot) this.headshots++;
            this.score += hitObj.arch.score + (headshot ? 50 : 0);
            this._addKillFeed(hitObj.arch.label, headshot);
            this._maybeDropLoot(hitObj);
            this._checkProgression();
          }
        } else if (hitType === 'barrel') {
          const b = this.level.barrels.find(bb => bb.alive && bb.collider === hitObj);
          if (b) {
            b.hp -= w.damage;
            this._spawnImpactSparks(hx, hy, hz, 1.0, 0.6, 0.2);
            if (b.hp <= 0) this._detonateBarrel(b);
          }
        } else if (hitType === 'cache') {
          const ca = this.level.caches.find(cc => cc.alive && cc.collider === hitObj);
          if (ca) {
            ca.hp -= w.damage * 0.7;
            this._spawnImpactSparks(hx, hy, hz, 1.0, 0.7, 0.3);
            if (ca.hp <= 0) this._destroyCache(ca);
          }
        } else if (hitType === 'world') {
          this._spawnImpactSparks(hx, hy, hz, 0.72, 0.64, 0.52);
          if (Math.random() < 0.22) this.audio.playRicochet();
        }
      }

      if (anyHit) {
        this.hitMarkerTimer = anyHead ? 0.22 : 0.14;
        this.hitMarkerHead = anyHead;
        this.audio.playHitMarker(anyHead);
      }

      // Eject spinning brass shell casing + muzzle smoke puff for realistic gunplay!
      {
        this.shells.push({
          x: ox + basis.rx * 0.28 + basis.fx * 0.42,
          y: oy - 0.14 + basis.fy * 0.35,
          z: oz + basis.rz * 0.28 + basis.fz * 0.42,
          vx: basis.rx * (2.2 + Math.random() * 1.1) + (Math.random() - 0.5) * 0.5,
          vy: 1.9 + Math.random() * 0.9,
          vz: basis.rz * (2.2 + Math.random() * 1.1) + (Math.random() - 0.5) * 0.5,
          rot: Math.random() * 6,
          life: 0,
          isShotgun: false
        });
        if (this.shells.length > 36) this.shells.shift();
      }
      this.renderer.spawnParticle({
        x: ox + basis.rx * 0.20 + basis.fx * 0.95,
        y: oy - 0.12 + basis.fy * 0.95,
        z: oz + basis.rz * 0.20 + basis.fz * 0.95,
        vx: basis.fx * 0.7 + (Math.random() - 0.5) * 0.4,
        vy: 0.45 + Math.random() * 0.3,
        vz: basis.fz * 0.7 + (Math.random() - 0.5) * 0.4,
        size: w.id === 'rifle' ? 0.34 : 0.26, grow: 0.75, life: 0.42,
        r: 0.76, g: 0.76, b: 0.74, a: 0.28
      });

      // Apply recoil to view camera + subtle controller haptic kick
      this.player.pitch = MathUtils.clamp(this.player.pitch + w.recoilPitch * (this.weapon.ads > 0.5 ? 0.65 : 1.0), -1.28, 1.28);
      this.player.yaw += (Math.random() - 0.5) * w.recoilYaw;
      this.screenShake = Math.min(0.28, this.screenShake + (w.id === 'rifle' ? 0.05 : 0.032));
      if (this.gp && this.gpState.connected) {
        this.gp.rumble(w.id === 'carbine' ? 0.35 : 0.22, w.id === 'carbine' ? 0.45 : 0.25, 65);
      }
    }

    _spawnImpactSparks(x, y, z, r, g, b) {
      for (let i = 0; i < 4; i++) {
        this.renderer.spawnParticle({
          x, y, z,
          vx: (Math.random() - 0.5) * 2.8, vy: Math.random() * 2.2 + 0.5, vz: (Math.random() - 0.5) * 2.8,
          size: 0.22 + Math.random() * 0.2, grow: 0.9, life: 0.34,
          r, g, b, a: 0.62, gravity: -4.5
        });
      }
      this.renderer.spawnParticle({
        x, y, z, vx: 0, vy: 0, vz: 0,
        size: 0.32, grow: 0.2, life: 0.08,
        r: 1.0, g: 0.85, b: 0.5, a: 0.9, additive: true
      });
    }

    _explode(x, y, z, radius = 7.5, maxDmg = 175) {
      const distToPlayer = Math.hypot(this.player.x - x, this.player.z - z);
      this.audio.playExplosion(distToPlayer);
      this.screenShake = Math.min(0.55, this.screenShake + Math.max(0.1, 0.45 * (1 - distToPlayer / 35)));
      if (this.gp && this.gpState.connected) {
        const s = MathUtils.clamp(1 - distToPlayer / 32, 0.15, 1.0);
        this.gp.rumble(0.75 * s, 1.0 * s, 320);
      }

      // Fireball + rising smoke particles
      for (let i = 0; i < 18; i++) {
        const ang = Math.random() * Math.PI * 2;
        const spd = Math.random() * 4.5;
        this.renderer.spawnParticle({
          x, y: y + 0.4, z,
          vx: Math.cos(ang) * spd, vy: 1.5 + Math.random() * 5.2, vz: Math.sin(ang) * spd,
          size: 1.2 + Math.random() * 1.4, grow: 2.2, life: 0.45 + Math.random() * 0.35,
          r: 1.0, g: 0.55 + Math.random() * 0.3, b: 0.14, a: 0.95, additive: true
        });
      }
      for (let i = 0; i < 14; i++) {
        this.renderer.spawnParticle({
          x: x + (Math.random() - 0.5) * 1.8, y: y + 0.6, z: z + (Math.random() - 0.5) * 1.8,
          vx: (Math.random() - 0.5) * 2.2, vy: 1.6 + Math.random() * 2.8, vz: (Math.random() - 0.5) * 2.2,
          size: 1.5 + Math.random() * 1.2, grow: 1.8, life: 1.4 + Math.random() * 0.9,
          r: 0.14, g: 0.14, b: 0.14, a: 0.72
        });
      }

      // Splash damage to enemies
      for (const en of this.enemies) {
        if (!en.alive) continue;
        const d = Math.hypot(en.x - x, en.z - z);
        if (d < radius) {
          const dmg = maxDmg * (1 - d / radius);
          const killed = en.takeDamage(dmg, false);
          if (killed) {
            this.kills++;
            this.score += en.arch.score + 40;
            this._addKillFeed(`${en.arch.label} [BLAST]`, false);
            this._maybeDropLoot(en);
          }
        }
      }
      // Chain barrels
      for (const b of this.level.barrels) {
        if (!b.alive) continue;
        if (Math.hypot(b.x - x, b.z - z) < radius * 0.8) {
          this._detonateBarrel(b);
        }
      }
      // Destroy nearby caches
      for (const ca of this.level.caches) {
        if (!ca.alive) continue;
        if (Math.hypot(ca.x - x, ca.z - z) < radius * 0.75) {
          this._destroyCache(ca);
        }
      }
      // Minor splash to player if too close
      if (distToPlayer < radius * 0.65) {
        const pd = 36 * (1 - distToPlayer / (radius * 0.65));
        this._damagePlayer(pd, x, z);
      }

      this._checkProgression();
    }

    _detonateBarrel(b) {
      if (!b.alive) return;
      b.alive = false;
      b.collider.active = false;
      this._explode(b.x, b.y, b.z, 7.2, 185);
    }

    _destroyCache(ca) {
      if (!ca.alive) return;
      ca.alive = false;
      ca.collider.active = false;
      ca.crates.forEach(c => Mat4.scale(c.model, c.model, 0.001, 0.001, 0.001));
      Mat4.scale(ca.beacon.model, ca.beacon.model, 0.001, 0.001, 0.001);
      ca.light.intensity = 0;
      this.score += 350;
      this._explode(ca.x, ca.y, ca.z, 8.2, 210);
      this._showRadio(`${ca.name} DESTROYED (+350)`, true);
    }

    throwGrenade() {
      if (this.weapon.grenades <= 0) return;
      this.weapon.grenades--;
      const b = this._getCameraBasis();
      this.grenadesActive.push({
        x: this.player.x + b.fx * 0.8,
        y: this.player.y + this.player.eye - 0.1,
        z: this.player.z + b.fz * 0.8,
        vx: b.fx * 15.5,
        vy: b.fy * 11.5 + 4.8,
        vz: b.fz * 15.5,
        fuse: 1.65
      });
      this.audio.playReload(2);
    }

    tryInteract() {
      // Allow breaching the Sambisa hut once outside enemies are cleared!
      if (this.act === 6 && this.enemies.filter(e => e.alive).length === 0) {
        const door = this.level.extraction;
        if (Math.hypot(this.player.x - door.x, this.player.z - door.z) < 6.0) {
          this._startHutInterior();
          return;
        }
      }
      for (const civ of (this.level.civilians || [])) {
        if (!civ.rescued && civ.sector <= this.sector && Math.hypot(this.player.x - civ.x, this.player.z - civ.z) < 3.8) {
          this._rescueCivilian(civ);
          return;
        }
      }
      for (const ca of this.level.caches) {
        if (!ca.alive) continue;
        if (Math.hypot(this.player.x - ca.x, this.player.z - ca.z) < 3.6) {
          this._destroyCache(ca);
          return;
        }
      }
    }

    _rescueCivilian(civ) {
      if (civ.rescued) return;
      if (civ.isGovernor) {
        const aliveLeft = this.enemies.filter(e => e.alive).length;
        if (aliveLeft > 0) {
          this._showRadio(`CANNOT FREE GOVERNOR YET — ${aliveLeft} INSURGENTS REMAIN!`, false);
          return;
        }
        civ.rescued = true;
        civ.safeTimer = 0.001;
        this.score += 1500;
        this.audio.playPickup('medkit');
        this._endGame(
          true,
          'MISSION ACCOMPLISHED',
          'Captain Bassey cleared Sambisa Forest and rescued the Lagos State Governor! Peace is restored across Nigeria.'
        );
        return;
      }
      civ.rescued = true;
      civ.safeTimer = 0.001;
      this.score += 400;
      this.player.armor = Math.min(100, this.player.armor + 15);
      this.weapon.grenades = Math.min(3, this.weapon.grenades + 1);
      this.audio.playPickup('medkit');
      this._addKillFeed(`+400 ${civ.name} RESCUED`, false, 'pickup');
      this._showRadio(`${civ.name} SECURED — ESCORT EN ROUTE (+400, +15 ARM)`, true);
      this._checkProgression();
    }

    _damagePlayer(dmg, fromX, fromZ) {
      if (this.mode !== 'playing') return;
      this.player.lastDamageTime = this.time;
      let rem = dmg;
      if (this.player.armor > 0) {
        const absorb = Math.min(this.player.armor, rem * 0.65);
        this.player.armor = Math.max(0, this.player.armor - absorb);
        rem -= absorb;
      }
      this.player.hp = Math.max(0, this.player.hp - rem);
      this.damageFlash = Math.min(1.0, this.damageFlash + 0.55);
      this.screenShake = Math.min(0.4, this.screenShake + 0.12);
      this.audio.playPlayerDamage();
      if (this.gp && this.gpState.connected) this.gp.rumble(0.5, 0.72, 140);

      // Calculate directional damage indicator angle relative to player facing
      const toX = fromX - this.player.x;
      const toZ = fromZ - this.player.z;
      const angWorld = Math.atan2(-toX, -toZ);
      this.damageDirAngle = MathUtils.wrapAngle(this.player.yaw - angWorld);

      if (this.player.hp <= 0) {
        this._endGame(false);
      }
    }

    _onEnemyShoot(en, playerPos) {
      const dist = Math.hypot(playerPos.x - en.x, playerPos.z - en.z);
      const b = this._getCameraBasis();
      const toX = en.x - playerPos.x, toZ = en.z - playerPos.z;
      const pan = (toX * b.rx + toZ * b.rz) / Math.max(1, dist);
      this.audio.playEnemyShot(dist, pan);

      const sx = en.x, sy = en.y + 1.25 * en.arch.scale, sz = en.z;
      const spread = en.arch.accuracy * dist;
      const tx = playerPos.x + (Math.random() - 0.5) * spread * 1.4;
      const ty = playerPos.y - 0.12 + (Math.random() - 0.5) * spread;
      const tz = playerPos.z + (Math.random() - 0.5) * spread * 1.4;

      // Raycast enemy shot against cover colliders — hiding behind walls/cars/barriers blocks bullets!
      let rdx = tx - sx, rdy = ty - sy, rdz = tz - sz;
      const rayLen = Math.max(0.05, Math.hypot(rdx, rdy, rdz));
      rdx /= rayLen; rdy /= rayLen; rdz /= rayLen;

      let hitT = rayLen;
      let blocked = false;
      for (let i = 0; i < this.level.colliders.length; i++) {
        const c = this.level.colliders[i];
        if (!c.active || c.bulletPass) continue;
        const t = rayIntersectAABB(sx, sy, sz, rdx, rdy, rdz, c, hitT);
        if (t > 0.35 && t < hitT) {
          hitT = t;
          blocked = true;
        }
      }

      const ex = sx + rdx * hitT;
      const ey = sy + rdy * hitT;
      const ez = sz + rdz * hitT;
      this.renderer.spawnTracer(sx, sy, sz, ex, ey, ez, 1.0, 0.56, 0.22, 0.014, 0.075);

      if (blocked) {
        // Bullet slammed into cover! Show sparks/dust impact, trigger suppression if close & deal ZERO damage.
        this._spawnImpactSparks(ex, ey, ez, 0.85, 0.72, 0.50);
        if (Math.random() < 0.3) this.audio.playRicochet();
        const coverDist = Math.hypot(ex - playerPos.x, ey - playerPos.y, ez - playerPos.z);
        if (coverDist < 3.4) {
          this.suppression = Math.min(1.0, this.suppression + 0.32);
          this.screenShake = Math.min(0.26, this.screenShake + 0.025);
          this.audio.playBulletWhiz(pan);
        }
        return;
      }

      // Also double-check direct line-of-sight to player's exact current eye height (crouching behind sandbags/barriers!)
      if (!en.hasLineOfSight(playerPos.x, playerPos.y, playerPos.z, this.level.colliders)) {
        return;
      }

      // Hit chance decreases with movement & crouching
      const moveDodge = (this.keys.KeyA || this.keys.KeyD || this.keys.KeyW || this.keys.KeyS || this.gpActiveMoving) ? 0.62 : 1.0;
      const crouchDodge = this.player.crouching ? 0.65 : 1.0;
      const hitChance = MathUtils.clamp((1 - dist / (en.arch.range * 1.35)) * 0.42 * moveDodge * crouchDodge, 0.06, 0.42);
      if (Math.random() < hitChance) {
        this._damagePlayer(en.arch.damage, en.x, en.z);
      } else {
        // Near miss — sharp supersonic crack & suppression tunnel vision!
        this.suppression = Math.min(1.0, this.suppression + 0.38);
        this.screenShake = Math.min(0.24, this.screenShake + 0.02);
        this.audio.playBulletWhiz(pan);
      }
    }

    _onEnemyThrowGrenade(en, playerPos) {
      if (this.enemyGrenadeCooldown > 0 || this.mode !== 'playing') return;
      this.enemyGrenadeCooldown = 5.5;
      const dx = playerPos.x - en.x;
      const dz = playerPos.z - en.z;
      const dist = Math.max(1, Math.hypot(dx, dz));
      // Lob arc aimed slightly short/random around player with a 3.0s fuse to run away!
      const flightT = MathUtils.clamp(dist / 13.5, 0.75, 1.35);
      this.grenadesActive.push({
        x: en.x,
        y: en.y + 1.55,
        z: en.z,
        vx: (dx + (Math.random() - 0.5) * 2.4) / flightT,
        vy: 6.2,
        vz: (dz + (Math.random() - 0.5) * 2.4) / flightT,
        fuse: 3.0,
        fromEnemy: true
      });
      this.audio.playReload(0);
      this._showRadio('INCOMING GRENADE — 3 SECONDS! MOVE!', false);
    }

    _checkProgression() {
      const aliveInSector = (s) => this.enemies.filter(e => e.sector === s && e.alive).length;
      if (this.act === 7) {
        if (aliveInSector(0) === 0) {
          this._showRadio('HUT CLEARED — APPROACH & FREE THE LAGOS STATE GOVERNOR!', true);
        }
        return;
      }
      if (this.act === 6) {
        if (aliveInSector(0) === 0) {
          this._showRadio('PERIMETER CLEAR — BREACH THE HUT DOOR TO REACH THE GOVERNOR!', true);
        }
        return;
      }
      if (this.act === 4) {
        if (aliveInSector(0) === 0) {
          this.score += 750;
          this._showMaiduguriTwist();
        }
        return;
      }
      const cachesAlive = this.level.caches.filter(c => c.alive).length;
      const civsLeft = (s) => (this.level.civilians || []).filter(c => c.sector === s && !c.rescued).length;

      let progressed = true;
      let changed = false;
      while (progressed) {
        progressed = false;
        if (this.sector === 0 && aliveInSector(0) === 0) {
          this.sector = 1;
          this.weapon.refillAmmo();
          this.player.armor = Math.min(100, this.player.armor + 15);
          this.player.hp = Math.min(100, this.player.hp + 10);
          this._showRadio('UNDERBRIDGE CLEARED — IKORODU RD EXPRESS: CLEAR HOSTILES, 2 CACHES & RESCUE CIVILIAN', true);
          progressed = true; changed = true;
        } else if (this.sector === 1 && aliveInSector(1) === 0 && cachesAlive === 0 && civsLeft(1) === 0) {
          this.sector = 2;
          this.weapon.refillAmmo();
          this.player.armor = Math.min(100, this.player.armor + 15);
          this.player.hp = Math.min(100, this.player.hp + 15);
          this._showRadio('IKORODU RD SECURED — PUSH UP OBAFEMI AWOLOWO WAY TO ALAUSA SECRETARIAT!', true);
          progressed = true; changed = true;
        } else if (this.sector === 2 && aliveInSector(2) === 0 && civsLeft(2) === 0) {
          this.sector = 3;
          this._showRadio('STATE HOUSE DEFENDED — REACH GREEN EXTRACTION ZONE', true);
          changed = true;
        }
      }
      if (changed) this._saveProgress();
    }

    _updatePlayer(dt) {
      const gp = this.gpState;

      // Right-stick aim / look (smooth sensitivity scaled down when ADS)
      if (gp.connected && (gp.lookX !== 0 || gp.lookY !== 0)) {
        const yawRate = this.weapon.ads > 0.5 ? 1.55 : 2.85;
        const pitchRate = this.weapon.ads > 0.5 ? 1.2 : 2.15;
        this.player.yaw -= gp.lookX * yawRate * dt;
        this.player.pitch = MathUtils.clamp(this.player.pitch - gp.lookY * pitchRate * dt, -1.28, 1.28);
        this.weapon.addLookSway(gp.lookX * 18, gp.lookY * 18);
      }

      // Movement input (Keyboard WASD + Gamepad Left Stick combined)
      let fwd = gp.connected ? gp.moveY : 0;
      let str = gp.connected ? gp.moveX : 0;
      if (this.keys.KeyW || this.keys.ArrowUp) fwd += 1;
      if (this.keys.KeyS || this.keys.ArrowDown) fwd -= 1;
      if (this.keys.KeyD || this.keys.ArrowRight) str += 1;
      if (this.keys.KeyA || this.keys.ArrowLeft) str -= 1;

      const mag = Math.hypot(fwd, str);
      if (mag > 1) { fwd /= mag; str /= mag; }
      const moving = mag > 0.08;
      this.gpActiveMoving = moving;

      const isADS = this.rightDown || (gp.connected && gp.ads);
      const wantSprint = (this.keys.ShiftLeft || this.keys.ShiftRight || (gp.connected && gp.sprint)) && fwd > 0.2 && !this.player.crouching && !isADS;
      this.player.sprinting = wantSprint && moving;

      let speed = this.player.crouching ? 3.2 : (this.player.sprinting ? 8.2 : (isADS ? 3.6 : 5.4));

      const sy = Math.sin(this.player.yaw), cy = Math.cos(this.player.yaw);
      const vx = (-sy * fwd + cy * str) * speed;
      const vz = (-cy * fwd - sy * str) * speed;

      // Separate-axis collision sliding against world colliders
      const nx = this.player.x + vx * dt;
      if (!this._playerCollides(nx, this.player.z)) this.player.x = nx;
      const nz = this.player.z + vz * dt;
      if (!this._playerCollides(this.player.x, nz)) this.player.z = nz;

      // Jump & gravity
      if (this.keys.Space && this.player.grounded) {
        this.player.vy = 7.4;
        this.player.grounded = false;
        this.player.crouching = false;
      }
      this.player.vy -= GRAVITY * dt;
      this.player.y += this.player.vy * dt;
      if (this.player.y <= 0) {
        this.player.y = 0;
        this.player.vy = 0;
        this.player.grounded = true;
      }

      // Smooth crouch eye height
      const targetEye = this.player.crouching ? CROUCH_EYE : PLAYER_EYE;
      this.player.eye = MathUtils.damp(this.player.eye, targetEye, 12, dt);

      // Footsteps
      if (moving && this.player.grounded) {
        this.player.stepTimer -= dt;
        if (this.player.stepTimer <= 0) {
          this.audio.playFootstep(this.player.sprinting);
          this.player.stepTimer = this.player.sprinting ? 0.30 : 0.46;
        }
      }

      // Very limited emergency recovery (only trickles up to 35 HP after 10s safe — rely on medkits!)
      if (this.time - this.player.lastDamageTime > 10.0 && this.player.hp < 35) {
        this.player.hp = Math.min(35, this.player.hp + dt * 2.0);
      }

      // Auto-advance weapon fire (Mouse LMB or Gamepad R2 trigger)
      const fireHeld = this.mouseDown || (gp.connected && gp.fire);
      if (gp.connected && gp.fireJustPressed && !this.weapon.current.auto) {
        this._attemptShot();
      } else if (fireHeld && this.weapon.current.auto) {
        this._attemptShot();
      }

      // Auto-breach Sambisa hut when stepping right up to the front door after clearing outside!
      if (this.act === 6 && this.enemies.filter(e => e.alive).length === 0) {
        const door = this.level.extraction;
        if (Math.hypot(this.player.x - door.x, this.player.z - door.z) < 3.8) {
          this._startHutInterior();
          return;
        }
      }

      // Check Government House breach trigger (advances from Act III → Act IV Interior!)
      if (this.act < 4 && this.sector === 3) {
        const ex = this.level.extraction;
        if (Math.hypot(this.player.x - ex.x, this.player.z - ex.z) < 4.8) {
          this.score += 600;
          this._startAct4Interior(false);
          return;
        }
      }

      // Walk over a downed enemy's dropped gun to take bullets; gun disappears from body once collected!
      for (const en of this.enemies) {
        if (en.alive || en.looted) continue;
        // Measure distance to either the dead body or its dropped rifle beside it
        const gx = en.x + Math.sin(en.yaw + 0.7) * 0.55;
        const gz = en.z + Math.cos(en.yaw + 0.7) * 0.55;
        const d = Math.min(
          Math.hypot(this.player.x - en.x, this.player.z - en.z),
          Math.hypot(this.player.x - gx, this.player.z - gz)
        );
        if (d < 2.6) {
          const w = this.weapon.current;
          const a = this.weapon.currentAmmo;
          const needsPrimary = a.reserve < w.reserveMax;
          const needsSecondary = WEAPONS.some((ww, idx) => idx !== this.weapon.activeIdx && this.weapon.ammo[idx].reserve < ww.reserveMax);
          if (needsPrimary || needsSecondary) {
            en.looted = true;
            let gained = 0;
            if (needsPrimary) {
              gained = Math.min(22, w.reserveMax - a.reserve);
              a.reserve += gained;
            }
            WEAPONS.forEach((ww, idx) => {
              if (idx !== this.weapon.activeIdx) {
                const aa = this.weapon.ammo[idx];
                if (aa.reserve < ww.reserveMax) {
                  const secGain = Math.min(10, ww.reserveMax - aa.reserve);
                  aa.reserve += secGain;
                  if (gained === 0) gained = secGain;
                }
              }
            });
            this.audio.playReload(1);
            this._addKillFeed(`+${gained} AMMO COLLECTED`, false);
          }
        }
      }

      // Walk over medkits (+20 HP) or armor plates (+18 ARM) to collect them when needed
      for (const pk of this.pickups) {
        if (pk.taken) continue;
        const d = Math.hypot(this.player.x - pk.x, this.player.z - pk.z);
        if (d < 2.25) {
          if (pk.kind === 'medkit' && this.player.hp < 100) {
            pk.taken = true;
            const gained = Math.round(Math.min(20, 100 - this.player.hp));
            this.player.hp = Math.min(100, this.player.hp + 20);
            this.audio.playPickup('medkit');
            this._triggerPickupFlash('medkit');
            this._addKillFeed(`+${gained} HP MEDKIT`, false, 'pickup');
          } else if (pk.kind === 'armor' && this.player.armor < 100) {
            pk.taken = true;
            const gained = Math.round(Math.min(18, 100 - this.player.armor));
            this.player.armor = Math.min(100, this.player.armor + 18);
            this.audio.playPickup('armor');
            this._triggerPickupFlash('armor');
            this._addKillFeed(`+${gained} ARMOR PLATE`, false, 'armor-up');
          }
        }
      }

      // Check proximity interact prompt (civilian rescue first, then ammo cache)
      let nearCiv = null;
      for (const civ of (this.level.civilians || [])) {
        if (!civ.rescued && civ.sector <= this.sector && Math.hypot(this.player.x - civ.x, this.player.z - civ.z) < 3.8) {
          nearCiv = civ;
          break;
        }
      }
      let nearCache = null;
      if (!nearCiv) {
        for (const ca of this.level.caches) {
          if (ca.alive && Math.hypot(this.player.x - ca.x, this.player.z - ca.z) < 3.6) {
            nearCache = ca;
            break;
          }
        }
      }
      const useKey = (this.gpState && this.gpState.connected)
        ? (/XBOX/i.test(this.gpLabel) ? '[A]' : '[✕]')
        : '[E]';
      const nearHutDoor = this.act === 6
        && this.enemies.filter(e => e.alive).length === 0
        && Math.hypot(this.player.x - this.level.extraction.x, this.player.z - this.level.extraction.z) < 6.0;
      if (nearHutDoor) {
        this.ui.interactPrompt.textContent = `${useKey} BREACH HUT INTERIOR`;
        this.ui.interactPrompt.classList.remove('hidden');
      } else if (nearCiv) {
        if (nearCiv.isGovernor) {
          const aliveLeft = this.enemies.filter(e => e.alive).length;
          this.ui.interactPrompt.textContent = aliveLeft > 0
            ? `ELIMINATE ALL HOSTILES TO FREE GOVERNOR (${aliveLeft} LEFT)`
            : `${useKey} RESCUE ${nearCiv.name}  (COMPLETE MISSION)`;
        } else {
          this.ui.interactPrompt.textContent = `${useKey} RESCUE ${nearCiv.name}  (+400 · +15 ARM)`;
        }
        this.ui.interactPrompt.classList.remove('hidden');
      } else if (nearCache) {
        this.ui.interactPrompt.textContent = `${useKey} SABOTAGE ${nearCache.name}  (OR SHOOT RED BARREL)`;
        this.ui.interactPrompt.classList.remove('hidden');
      } else {
        this.ui.interactPrompt.classList.add('hidden');
      }
    }

    _playerCollides(x, z) {
      const r = PLAYER_RADIUS;
      for (let i = 0; i < this.level.colliders.length; i++) {
        const c = this.level.colliders[i];
        if (!c.active || c.maxY < 0.35 || c.minY > 1.7) continue;
        if (x + r > c.minX && x - r < c.maxX && z + r > c.minZ && z - r < c.maxZ) return true;
      }
      return false;
    }

    _updateAmbientEffects(dt) {
      // Drifting low underpass dust/smoke wisps
      this.smokeTimer -= dt;
      if (this.smokeTimer <= 0) {
        this.smokeTimer = 0.24;
        const gs = this.level.groundSmoke[Math.floor(Math.random() * this.level.groundSmoke.length)];
        this.renderer.spawnParticle({
          x: gs.x + (Math.random() - 0.5) * 4.5,
          y: gs.y + Math.random() * 0.4,
          z: gs.z + (Math.random() - 0.5) * 4.5,
          vx: 0.35 + Math.random() * 0.35, vy: 0.14 + Math.random() * 0.18, vz: (Math.random() - 0.5) * 0.25,
          size: gs.s, grow: 0.65, life: 3.4 + Math.random() * 1.4,
          r: 0.42, g: 0.50, b: 0.52, a: 0.13
        });
      }

      // Burning drums fire + rising dark smoke
      this.fireSmokeTimer -= dt;
      if (this.fireSmokeTimer <= 0) {
        this.fireSmokeTimer = 0.12;
        for (const fp of this.level.firePoints) {
          this.renderer.spawnParticle({
            x: fp.x + (Math.random() - 0.5) * 0.26, y: fp.y, z: fp.z + (Math.random() - 0.5) * 0.26,
            vx: (Math.random() - 0.5) * 0.35, vy: 1.0 + Math.random() * 0.9, vz: (Math.random() - 0.5) * 0.35,
            size: 0.38 + Math.random() * 0.24, grow: 0.2, life: 0.48,
            r: 1.0, g: 0.5 + Math.random() * 0.28, b: 0.12, a: 0.82, additive: true
          });
          if (Math.random() < 0.55) {
            this.renderer.spawnParticle({
              x: fp.x + (Math.random() - 0.5) * 0.3, y: fp.y + 0.45, z: fp.z + (Math.random() - 0.5) * 0.3,
              vx: 0.2 + Math.random() * 0.3, vy: 1.15 + Math.random() * 0.6, vz: (Math.random() - 0.5) * 0.2,
              size: 0.65, grow: 0.95, life: 1.9,
              r: 0.12, g: 0.13, b: 0.14, a: 0.36
            });
          }
        }
        // Green extraction flare smoke once sector 3 active
        if (this.sector === 3) {
          const ex = this.level.extraction;
          this.renderer.spawnParticle({
            x: ex.x + (Math.random() - 0.5) * 0.6, y: 0.4, z: ex.z + (Math.random() - 0.5) * 0.6,
            vx: 0.3, vy: 2.2, vz: 0.1,
            size: 1.1, grow: 1.4, life: 2.2,
            r: 0.18, g: 0.92, b: 0.45, a: 0.45
          });
        }
      }

      // Active thrown grenades
      for (let i = this.grenadesActive.length - 1; i >= 0; i--) {
        const g = this.grenadesActive[i];
        g.fuse -= dt;
        g.vy -= GRAVITY * 0.82 * dt;
        g.x += g.vx * dt;
        g.y += g.vy * dt;
        g.z += g.vz * dt;
        if (g.y < 0.12) {
          g.y = 0.12;
          g.vy = -g.vy * 0.42;
          g.vx *= 0.65;
          g.vz *= 0.65;
        }
        if (g.fuse <= 0) {
          if (g.fromEnemy) {
            const distP = Math.hypot(this.player.x - g.x, this.player.z - g.z);
            this._explode(g.x, g.y, g.z, 6.8, 70);
            if (distP < 6.8 && this.mode === 'playing') {
              this._damagePlayer(52 * (1 - distP / 6.8), g.x, g.z);
            }
          } else {
            this._explode(g.x, g.y, g.z, 8.6, 210);
          }
          this.grenadesActive.splice(i, 1);
        }
      }

      // Flicker burning drum & streetlamp lights
      for (const l of this.level.dynamicLights) {
        if (l.flicker > 0) {
          l.intensity = l.baseIntensity * (1 - l.flicker * 0.5 + Math.random() * l.flicker);
        }
      }

      // Physics for ejected spinning brass shell casings
      for (let i = this.shells.length - 1; i >= 0; i--) {
        const sh = this.shells[i];
        sh.life += dt;
        if (sh.life > 1.8) { this.shells.splice(i, 1); continue; }
        sh.vy -= 14.5 * dt;
        sh.x += sh.vx * dt;
        sh.y += sh.vy * dt;
        sh.z += sh.vz * dt;
        sh.rot += dt * 16;
        if (sh.y < 0.03) {
          sh.y = 0.03;
          sh.vy = -sh.vy * 0.35;
          sh.vx *= 0.55;
          sh.vz *= 0.55;
        }
      }
    }

    _updateHUD(viewProj) {
      const w = this.weapon.current;
      const a = this.weapon.currentAmmo;
      const hpNum = Math.ceil(this.player.hp);
      const armNum = Math.ceil(this.player.armor);
      this.ui.hpVal.textContent = String(hpNum).padStart(3, '0');
      this.ui.armorVal.textContent = String(armNum).padStart(3, '0');
      this.ui.healthBox.classList.toggle('low', this.player.hp < 30);
      this.ui.healthBox.classList.toggle('mid', this.player.hp >= 30 && this.player.hp < 58);
      this.ui.hpFill.style.width = `${MathUtils.clamp(this.player.hp, 0, 100)}%`;

      // Update 4 discrete ballistic armor plate bars (25 pts each)
      if (this.ui.armorPlates) {
        const plates = this.ui.armorPlates.querySelectorAll('.plate i');
        for (let i = 0; i < plates.length; i++) {
          const pct = MathUtils.clamp((this.player.armor - i * 25) / 25, 0, 1) * 100;
          plates[i].style.width = `${pct}%`;
        }
      }
      if (this.ui.stanceLabel) {
        this.ui.stanceLabel.textContent = this.player.crouching
          ? 'CROUCH'
          : (this.player.sprinting ? 'SPRINT' : (this.weapon.ads > 0.5 ? 'AIMING' : 'STAND'));
      }

      this.ui.ammoMag.textContent = String(a.mag).padStart(2, '0');
      this.ui.ammoRes.textContent = String(a.reserve).padStart(3, '0');
      this.ui.weaponName.textContent = w.name;
      this.ui.weaponMode.textContent = this.weapon.reloading ? 'RELOADING...' : w.mode.replace('•', '·');
      this.ui.grenadeCount.textContent = this.weapon.grenades;
      if (this.ui.fragPips) {
        const pips = this.ui.fragPips.querySelectorAll('i');
        pips.forEach((p, idx) => p.classList.toggle('on', idx < this.weapon.grenades));
      }
      this.ui.scoreVal.textContent = String(this.score).padStart(4, '0');
      this.ui.killsVal.textContent = String(this.kills).padStart(2, '0');

      this.ui.weaponSlots.forEach((el, idx) => {
        el.classList.toggle('active', idx === this.weapon.activeIdx);
      });

      // Act & Objective text
      const sectorNames = [
        'ACT I · OJUELEGBA UNDERBRIDGE',
        'ACT II · IKORODU RD EXPRESS',
        'ACT III · ALAUSA SECRETARIAT',
        'ACT III · BREACH GOVT HOUSE'
      ];
      this.ui.sectorLabel.textContent = this.act === 7
        ? 'ACT VI · HUT INTERIOR FINALE'
        : (this.act === 6
          ? 'ACT VI · SAMBISA FOREST'
          : (this.act === 4 ? 'ACT IV · GOVT HOUSE INTERIOR' : sectorNames[Math.min(3, this.sector)]));

      const aliveCount = this.enemies.filter(e => e.sector === this.sector && e.alive).length;
      const totalCaches = this.level.caches.length;
      const cachesLeft = this.level.caches.filter(c => c.alive);
      const cachesDestroyed = totalCaches - cachesLeft.length;
      const civsInSec = (this.level.civilians || []).filter(c => c.sector === this.sector);
      const civsRescued = civsInSec.filter(c => c.rescued).length;
      if (this.act === 7) {
        this.ui.objText.textContent = aliveCount > 0
          ? `Hut Interior: Kill guards (${aliveCount} left)`
          : 'Free the Lagos State Governor!';
      } else if (this.act === 6) {
        this.ui.objText.textContent = aliveCount > 0
          ? `Sambisa: Clear compound (${aliveCount} left)`
          : 'Approach & breach the hut door!';
      } else if (this.act === 4) {
        this.ui.objText.textContent = `Clear State House & find Governor (${aliveCount} left)`;
      } else if (this.sector === 0) {
        this.ui.objText.textContent = `Neutralize insurgent vanguard (${aliveCount} left)`;
      } else if (this.sector === 1) {
        this.ui.objText.textContent = `Ikorodu Rd: ${aliveCount} left · Caches: ${cachesDestroyed}/${totalCaches} · Rescue: ${civsRescued}/${civsInSec.length}`;
      } else if (this.sector === 2) {
        this.ui.objText.textContent = `Govt House: ${aliveCount} left · Rescue: ${civsRescued}/${civsInSec.length}`;
      } else {
        this.ui.objText.textContent = `Enter Government House gate to find Governor`;
      }

      // Dynamic crosshair spread (crisp 4-tick white reticle for hip-fire; fades out at full ADS)
      const gap = 7 + (1 - this.weapon.ads) * 6 + this.weapon.recoilKick * 190 + (this.player.sprinting ? 12 : 0);
      this.ui.crosshair.style.setProperty('--gap', `${gap}px`);
      this.ui.crosshair.style.opacity = this.weapon.ads > 0.78 ? '0.08' : '0.94';

      // Hit marker
      if (this.hitMarkerTimer > 0) {
        this.ui.hitMarker.classList.add('show');
        this.ui.hitMarker.classList.toggle('headshot', this.hitMarkerHead);
      } else {
        this.ui.hitMarker.classList.remove('show');
      }

      // Damage vignette + directional arc + crisp suppression edge vignette (no muddy full-screen blur!)
      this.ui.damageVignette.style.opacity = MathUtils.clamp(this.damageFlash + (this.player.hp < 35 ? 0.35 : 0), 0, 0.85);
      if (this.ui.suppressionVignette) {
        this.ui.suppressionVignette.style.opacity = MathUtils.clamp(this.suppression * 0.72, 0, 0.72);
        this.ui.suppressionVignette.style.backdropFilter = 'none';
      }
      if (this.damageFlash > 0.08) {
        this.ui.damageArc.style.opacity = Math.min(1, this.damageFlash * 1.4);
        this.ui.damageArc.style.transform = `translate(-50%, -50%) rotate(${this.damageDirAngle}rad)`;
      } else {
        this.ui.damageArc.style.opacity = 0;
      }

      // Compass heading tape (removed from HUD if element absent)
      if (this.ui.compassTape) {
        const deg = ((-this.player.yaw * 180 / Math.PI) % 360 + 360) % 360;
        this.ui.compassTape.style.backgroundPositionX = `${-deg * 3 + 130}px`;
        if (this.ui.compassBearing) {
          const cards = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'];
          this.ui.compassBearing.textContent = `${String(Math.round(deg) % 360).padStart(3, '0')}°`;
          this.ui.compassCard.textContent = cards[Math.round(deg / 45) % 8];
        }
      }

      // Diegetic 3D Orange Diamond Objective Marker (signature reference image element!)
      const sw = window.innerWidth, sh = window.innerHeight;
      let target = null;
      const pendingCiv = (this.level.civilians || []).find(c => c.sector === this.sector && !c.rescued);
      if (this.act === 6 && this.enemies.filter(e => e.alive).length === 0) {
        target = { x: this.level.extraction.x, y: 2.2, z: this.level.extraction.z, label: 'BREACH HUT' };
      } else if (this.sector === 1 && cachesLeft.length > 0) {
        target = { x: cachesLeft[0].x, y: 2.3, z: cachesLeft[0].z, label: cachesLeft[0].name };
      } else if (this.sector === 3) {
        target = { x: this.level.extraction.x, y: 2.4, z: this.level.extraction.z, label: 'EXTRACT' };
      } else {
        const nextEnemy = this.enemies.find(e => e.sector === this.sector && e.alive);
        if (nextEnemy) target = { x: nextEnemy.x, y: nextEnemy.y + 2.35, z: nextEnemy.z, label: 'HOSTILE' };
        else if (pendingCiv) target = { x: pendingCiv.x, y: pendingCiv.y + 2.2, z: pendingCiv.z, label: 'RESCUE' };
      }

      if (target) {
        const proj = projectToScreen(target.x, target.y, target.z, viewProj, sw, sh);
        const dist = Math.round(Math.hypot(target.x - this.player.x, target.z - this.player.z));
        let mx = proj.x, my = proj.y;
        const pad = 64;
        if (proj.behind) {
          mx = sw - proj.x;
          my = sh - 148;
        }
        mx = MathUtils.clamp(mx, pad, sw - pad);
        my = MathUtils.clamp(my, 92, sh - 148);
        this.ui.objectiveMarker.style.display = 'flex';
        this.ui.objectiveMarker.style.left = `${mx}px`;
        this.ui.objectiveMarker.style.top = `${my}px`;
        this.ui.objectiveMarker.querySelector('.obj-dist').textContent = proj.behind ? `↓ ${dist}M` : `${dist}M`;
      } else {
        this.ui.objectiveMarker.style.display = 'none';
      }

      // Subtle small enemy threat chevrons for visible nearby alerted hostiles
      let poolIdx = 0;
      for (const en of this.enemies) {
        if (!en.alive || en.sector > this.sector) continue;
        const dist = Math.hypot(en.x - this.player.x, en.z - this.player.z);
        if (dist > 45 && en.type !== 'commander') continue;
        const proj = projectToScreen(en.x, en.y + 2.05 * en.arch.scale, en.z, viewProj, sw, sh);
        if (proj.behind || proj.x < 30 || proj.x > sw - 30 || proj.y < 30 || proj.y > sh - 30) continue;

        let el = this.enemyMarkerPool[poolIdx];
        if (!el) {
          el = document.createElement('div');
          el.className = 'enemy-tag';
          el.innerHTML = '<div class="enemy-hp"><i></i></div>';
          this.ui.enemyMarkers.appendChild(el);
          this.enemyMarkerPool.push(el);
        }
        el.style.display = 'block';
        el.style.left = `${proj.x}px`;
        el.style.top = `${proj.y}px`;
        el.classList.toggle('boss', en.type === 'commander');
        el.querySelector('i').style.width = `${Math.max(0, (en.hp / en.maxHp) * 100)}%`;
        poolIdx++;
      }
      for (let i = poolIdx; i < this.enemyMarkerPool.length; i++) {
        this.enemyMarkerPool[i].style.display = 'none';
      }

      // Projected green pulsing RESCUE diamonds above unrescued civilians
      if (this.ui.civilianMarkers) {
        let cIdx = 0;
        for (const civ of (this.level.civilians || [])) {
          if (civ.rescued || civ.sector > this.sector) continue;
          const proj = projectToScreen(civ.x, civ.y + 2.15, civ.z, viewProj, sw, sh);
          const dist = Math.round(Math.hypot(civ.x - this.player.x, civ.z - this.player.z));
          let el = this.civilianMarkerPool[cIdx];
          if (!el) {
            el = document.createElement('div');
            el.className = 'civ-marker';
            el.innerHTML = '<div class="civ-diamond"><span>+</span></div><div class="civ-dist">RESCUE</div>';
            this.ui.civilianMarkers.appendChild(el);
            this.civilianMarkerPool.push(el);
          }
          let cx = proj.x, cy = proj.y;
          if (proj.behind) { cx = sw - proj.x; cy = sh - 150; }
          cx = MathUtils.clamp(cx, 64, sw - 64);
          cy = MathUtils.clamp(cy, 96, sh - 148);
          el.style.display = 'flex';
          el.style.left = `${cx}px`;
          el.style.top = `${cy}px`;
          el.querySelector('.civ-dist').textContent = proj.behind ? `↓ RESCUE ${dist}M` : `RESCUE ${dist}M`;
          cIdx++;
        }
        for (let i = cIdx; i < this.civilianMarkerPool.length; i++) {
          this.civilianMarkerPool[i].style.display = 'none';
        }
      }

      // Projected red warning markers + 3s countdown for enemy-thrown grenades
      if (this.ui.grenadeMarkers) {
        let gIdx = 0;
        for (const g of this.grenadesActive) {
          if (!g.fromEnemy) continue;
          const dist = Math.hypot(g.x - this.player.x, g.z - this.player.z);
          if (dist > 22) continue;
          const proj = projectToScreen(g.x, g.y + 0.35, g.z, viewProj, sw, sh);
          let el = this.grenadeMarkerPool[gIdx];
          if (!el) {
            el = document.createElement('div');
            el.className = 'grenade-warn';
            el.innerHTML = '<div class="gw-diamond"><span>!</span></div><div class="gw-time">3.0s</div>';
            this.ui.grenadeMarkers.appendChild(el);
            this.grenadeMarkerPool.push(el);
          }
          let gx = proj.x, gy = proj.y;
          if (proj.behind) { gx = sw - proj.x; gy = sh - 150; }
          gx = MathUtils.clamp(gx, 60, sw - 60);
          gy = MathUtils.clamp(gy, 90, sh - 140);
          el.style.display = 'flex';
          el.style.left = `${gx}px`;
          el.style.top = `${gy}px`;
          el.querySelector('.gw-time').textContent = `${Math.max(0, g.fuse).toFixed(1)}s`;
          gIdx++;
        }
        for (let i = gIdx; i < this.grenadeMarkerPool.length; i++) {
          this.grenadeMarkerPool[i].style.display = 'none';
        }
      }
    }

    _triggerPickupFlash(kind) {
      if (!this.ui.pickupFlash) return;
      this.ui.pickupFlash.className = `pickup-flash ${kind}`;
      this.ui.pickupFlash.style.opacity = '1';
      this.pickupFlashTimer = 0.36;
    }

    _loop(now) {
      requestAnimationFrame((t) => this._loop(t));
      const dt = Math.min(0.05, (now - this._lastFrame) * 0.001);
      this._lastFrame = now;
      this.time += dt;

      this.hitMarkerTimer = Math.max(0, this.hitMarkerTimer - dt);
      this.enemyGrenadeCooldown = Math.max(0, (this.enemyGrenadeCooldown || 0) - dt);
      this.friendlyWarnCooldown = Math.max(0, (this.friendlyWarnCooldown || 0) - dt);
      this.damageFlash = MathUtils.damp(this.damageFlash, 0, 4.5, dt);
      this.suppression = MathUtils.damp(this.suppression, 0, 2.2, dt);
      this.screenShake = MathUtils.damp(this.screenShake, 0, 14, dt);
      if (this.pickupFlashTimer > 0) {
        this.pickupFlashTimer -= dt;
        if (this.pickupFlashTimer <= 0 && this.ui.pickupFlash) {
          this.ui.pickupFlash.style.opacity = '0';
        }
      }
      if (this.radioTimer > 0) {
        this.radioTimer -= dt;
        if (this.radioTimer <= 0) this.ui.radioBanner.classList.remove('show');
      }

      // Poll Browser Gamepad API (PS5 DualSense / Xbox)
      if (this.gp) {
        const gs = this.gp.poll();
        this.gpState = gs;
        if (gs.anyJustPressed) this.audio.init();
        if (gs.connected) {
          if (this.mode === 'playing') {
            if (gs.pauseJustPressed) this.pause();
            if (gs.reloadJustPressed) this.weapon.startReload(this.audio);
            if (gs.switchJustPressed) {
              this.weapon.switchTo((this.weapon.activeIdx + 1) % WEAPONS.length);
            }
            if (gs.crouchJustPressed) this.player.crouching = !this.player.crouching;
            if (gs.interactJustPressed) this.tryInteract();
            if (gs.grenadeJustPressed) this.throwGrenade();
          } else if (this.mode === 'story') {
            if (gs.interactJustPressed || gs.pauseJustPressed) {
              this._advanceStoryIntro();
            }
          } else if (this.mode === 'briefing') {
            if (gs.interactJustPressed || gs.pauseJustPressed) {
              this._confirmBriefing();
            }
          } else if (this.mode === 'flight') {
            if (gs.pauseJustPressed) this.pause();
          } else if (this.mode === 'paused') {
            if (gs.pauseJustPressed || gs.crouchJustPressed || gs.interactJustPressed) this.resume();
          } else if (this.mode === 'title') {
            if (gs.interactJustPressed || gs.pauseJustPressed) {
              const save = this.loadSave();
              this.startOperation(save || null);
            }
          } else if (this.mode === 'victory' || this.mode === 'defeat') {
            if (gs.interactJustPressed || gs.pauseJustPressed) {
              this.startOperation(this.loadSave());
            }
          }
        }
      }

      if (this.mode === 'flight' && this.flight) {
        const gs = this.gpState || { connected: false };
        const mx = MathUtils.clamp((this.keys.KeyD || this.keys.ArrowRight ? 1 : 0) - (this.keys.KeyA || this.keys.ArrowLeft ? 1 : 0) + (gs.connected ? gs.moveX : 0), -1, 1);
        const my = MathUtils.clamp((this.keys.KeyW || this.keys.ArrowUp ? 1 : 0) - (this.keys.KeyS || this.keys.ArrowDown ? 1 : 0) + (gs.connected ? gs.moveY : 0), -1, 1);
        const res = this.flight.update(dt, {
          mx, my,
          fire: !!(this.keys.Space || this.mouseDown || (gs.connected && gs.fire)),
          dodge: !!(this.keys.ShiftLeft || this.keys.ShiftRight || (gs.connected && gs.sprint))
        });
        if (res.hit) {
          this.screenShake = Math.min(0.42, this.screenShake + 0.25);
          if (this.gp && gs.connected) this.gp.rumble(0.7, 0.9, 220);
        }
        if (this.ui.flightPct) {
          const pct = Math.round(res.progress * 100);
          this.ui.flightPct.textContent = `${String(pct).padStart(2, '0')}%`;
          if (this.ui.flightFill) this.ui.flightFill.style.width = `${pct}%`;
          if (this.ui.flightKills) this.ui.flightKills.textContent = String(res.kills).padStart(2, '0');
          if (this.ui.flightScore) this.ui.flightScore.textContent = String(this.score + res.scoreBonus).padStart(4, '0');
          if (this.ui.flightHullVal) this.ui.flightHullVal.textContent = String(Math.ceil(res.hull)).padStart(3, '0');
          if (this.ui.flightHullFill) this.ui.flightHullFill.style.width = `${MathUtils.clamp(res.hull, 0, 100)}%`;
          if (this.ui.flightRollState) this.ui.flightRollState.textContent = res.rollReady ? 'ROLL READY' : 'RECHARGING';
        }
        this.flight.render(this.time);
        if (res.status === 'victory') {
          this.score += res.scoreBonus;
          this.kills += res.kills;
          this._showSambisaDrop();
        } else if (res.status === 'defeat') {
          this.score += res.scoreBonus;
          this._endGame(
            false,
            'INTERCEPTOR DOWN',
            'Hostile Firejets shot down Captain Bassey en route to Sambisa Forest.'
          );
        }
        return;
      }

      if (this.mode === 'playing') {
        this._updatePlayer(dt);
        this.weapon.update(
          dt,
          this.gpActiveMoving || !!(this.keys.KeyW || this.keys.KeyS || this.keys.KeyA || this.keys.KeyD),
          this.player.sprinting,
          this.rightDown || (this.gpState.connected && this.gpState.ads),
          this.audio
        );
        const pPos = { x: this.player.x, y: this.player.y + this.player.eye, z: this.player.z };
        for (const en of this.enemies) {
          en.update(dt, pPos, this.level.colliders, (e, p) => this._onEnemyShoot(e, p), this.sector, (e, p) => this._onEnemyThrowGrenade(e, p));
        }
      } else if (this.mode === 'story' && this._storyState && !this._storyState.done) {
        const st = this._storyState;
        st.accum += dt * 44;
        while (st.accum >= 1 && !st.done) {
          st.accum -= 1;
          const line = st.lines[st.lineIdx];
          st.charIdx++;
          if (st.charIdx > line.text.length) {
            st.els[st.lineIdx].textContent = line.text;
            st.lineIdx++;
            st.charIdx = 0;
            st.accum -= 10;
            if (st.lineIdx >= st.lines.length) {
              st.done = true;
              if (this.ui.storyBtnLabel) this.ui.storyBtnLabel.textContent = 'CONTINUE';
            }
          } else {
            st.els[st.lineIdx].innerHTML = line.text.slice(0, st.charIdx) + '<span class="story-cursor"></span>';
          }
        }
      } else if (this.mode === 'title' || this.mode === 'briefing') {
        this.weapon.update(dt, false, false, false, this.audio);
      }

      this._updateAmbientEffects(dt);
      this.renderer.updateParticles(dt);

      // Build dynamic render list (enemies + active grenades + shells + loaded GLB vehicles/props)
      const dynamicItems = this.glbProps.slice();
      // Patrol helicopter cruising over the street (outdoor Lagos corridor only)
      const heliM = !this.level.isInterior && !this.level.isSambisa && !this.level.isHutInterior && window.NO.models && window.NO.models.heli;
      if (heliM && window.NO.appendGLB) {
        const ph = this.time * 0.07;
        const hz = -48 + Math.sin(ph) * 88;
        const hx = Math.sin(ph * 2.3) * 7;
        const dirSign = Math.cos(ph) >= 0 ? -1 : 1;
        const hy = 24 + Math.sin(this.time * 0.9) * 0.6;
        const hm = Mat4.create();
        const hsc = 1.0;
        Mat4.fromTRS(hm, hx, hy, hz, Math.sin(this.time * 1.3) * 0.03, dirSign < 0 ? Math.PI : 0, Math.sin(this.time * 0.8) * 0.06, hsc, hsc, hsc);
        Mat4.translate(hm, hm, -heliM.center[0], -heliM.center[1], -heliM.center[2]);
        window.NO.appendGLB(heliM, hm, dynamicItems, { castShadow: false });
      }
      const dynamicDecals = this.level.decals.slice();
      // Render all intact explosive red drum barrels using red_drum_barrel.glb + heavy contact shadows!
      const barrelM = window.NO.models && window.NO.models.barrel;
      if (barrelM && window.NO.appendGLB) {
        const bsc = 1.04 / Math.max(0.01, barrelM.size[1]);
        for (const b of this.level.barrels) {
          if (!b.alive) continue;
          const bm = Mat4.create();
          Mat4.fromTRS(bm, b.x, 0, b.z, 0, b.ry || 0, 0, bsc, bsc, bsc);
          Mat4.translate(bm, bm, -barrelM.center[0], -barrelM.min[1], -barrelM.center[2]);
          window.NO.appendGLB(barrelM, bm, dynamicItems, { castShadow: true, emissive: [0.10, 0.015, 0.008] });
          const bdm = Mat4.create();
          Mat4.fromTRS(bdm, b.x, 0.032, b.z, 0, 0, 0, 1.48, 1, 1.48);
          dynamicDecals.push({ model: bdm, alpha: 0.90 });
        }
      }
      for (const en of this.enemies) {
        en.appendRenderItems(dynamicItems, dynamicDecals);
      }

      // Render trapped / rescued Lagos civilians using young_black_man_character.glb!
      const civM = window.NO.models && window.NO.models.civilian;
      for (const civ of (this.level.civilians || [])) {
        if (civ.rescued) {
          civ.safeTimer += dt;
          if (civ.safeTimer > 3.2) continue;
        }
        civ.flinchTimer = Math.max(0, (civ.flinchTimer || 0) - dt);
        const bob = civ.rescued ? Math.abs(Math.sin(this.time * 10)) * 0.06 : Math.sin(this.time * 2.4 + civ.x) * 0.015;
        const flinchY = civ.flinchTimer > 0 ? -0.35 : 0;
        const drawZ = civ.rescued ? civ.z - civ.safeTimer * 2.4 : civ.z;
        const faceYaw = civ.rescued
          ? Math.PI
          : Math.atan2(this.player.x - civ.x, this.player.z - civ.z);
        if (civM && window.NO.appendGLB) {
          const csc = 1.74 / Math.max(0.1, civM.size[1]);
          const cm = Mat4.create();
          Mat4.fromTRS(cm, civ.x, bob + flinchY, drawZ, 0, faceYaw, 0, csc, csc, csc);
          Mat4.translate(cm, cm, -civM.center[0], -civM.min[1], -civM.center[2]);
          window.NO.appendGLB(civM, cm, dynamicItems, {
            castShadow: true,
            emissive: civ.rescued ? [0.06, 0.22, 0.10] : [0.02, 0.08, 0.04],
            rough: 0.78
          });
        } else {
          const cm = Mat4.create();
          Mat4.fromTRS(cm, civ.x, 0.9 + bob + flinchY, drawZ, 0, faceYaw, 0, 0.45, 1.7, 0.35);
          dynamicItems.push({ model: cm, mesh: 'box', tex: 'white', color: [0.18, 0.68, 0.38], rough: 0.75 });
        }
        const cdm = Mat4.create();
        Mat4.fromTRS(cdm, civ.x, 0.032, drawZ, 0, 0, 0, 1.15, 1, 1.15);
        dynamicDecals.push({ model: cdm, alpha: 0.65 });
      }

      // Render bobbing tactical medkits (+HP) & ballistic armor plates (+ARM)
      for (const pk of this.pickups) {
        if (pk.taken) continue;
        const bob = 0.24 + Math.sin(this.time * 3.1 + pk.phase) * 0.055;
        const rot = this.time * 1.4 + pk.phase;
        if (pk.kind === 'medkit') {
          const bm = Mat4.create();
          Mat4.fromTRS(bm, pk.x, bob, pk.z, 0, rot, 0, 0.44, 0.22, 0.32);
          dynamicItems.push({ model: bm, mesh: 'box', tex: 'white', color: [0.95, 0.96, 0.95], emissive: [0.14, 0.28, 0.16], rough: 0.45, metal: 0.12, castShadow: true });
          const c1 = Mat4.create();
          Mat4.fromTRS(c1, pk.x, bob + 0.12, pk.z, 0, rot, 0, 0.20, 0.025, 0.065);
          dynamicItems.push({ model: c1, mesh: 'box', tex: 'white', color: [0.88, 0.16, 0.14], emissive: [0.65, 0.12, 0.10], rough: 0.3, castShadow: false });
          const c2 = Mat4.create();
          Mat4.fromTRS(c2, pk.x, bob + 0.12, pk.z, 0, rot, 0, 0.065, 0.025, 0.20);
          dynamicItems.push({ model: c2, mesh: 'box', tex: 'white', color: [0.88, 0.16, 0.14], emissive: [0.65, 0.12, 0.10], rough: 0.3, castShadow: false });
        } else {
          const pm = Mat4.create();
          Mat4.fromTRS(pm, pk.x, bob + 0.04, pk.z, 0.28, rot, 0, 0.34, 0.40, 0.075);
          dynamicItems.push({ model: pm, mesh: 'box', tex: 'steel', color: [0.42, 0.62, 0.78], emissive: [0.16, 0.28, 0.42], rough: 0.32, metal: 0.85, castShadow: true });
          const band = Mat4.create();
          Mat4.fromTRS(band, pk.x, bob + 0.04, pk.z, 0.28, rot, 0, 0.36, 0.09, 0.09);
          dynamicItems.push({ model: band, mesh: 'box', tex: 'white', color: [0.68, 0.88, 1.0], emissive: [0.35, 0.58, 0.78], rough: 0.25, metal: 0.4, castShadow: false });
        }
        const pdm = Mat4.create();
        Mat4.fromTRS(pdm, pk.x, 0.03, pk.z, 0, 0, 0, 0.75, 1, 0.75);
        dynamicDecals.push({ model: pdm, alpha: 0.55 });
      }
      for (const g of this.grenadesActive) {
        const gm = Mat4.create();
        const gModel = window.NO.models && window.NO.models.grenade;
        if (gModel && window.NO.appendGLB) {
          const gsc = 0.24 / Math.max(0.01, gModel.size[1]);
          Mat4.fromTRS(gm, g.x, g.y, g.z, this.time * 9, this.time * 6, 0, gsc, gsc, gsc);
          Mat4.translate(gm, gm, -gModel.center[0], -gModel.center[1], -gModel.center[2]);
          window.NO.appendGLB(gModel, gm, dynamicItems, {
            castShadow: false,
            tint: [0.78, 0.86, 0.72],
            emissive: [0, 0, 0],
            rough: 0.58,
            metal: 0.28
          });
        } else {
          Mat4.fromTRS(gm, g.x, g.y, g.z, this.time * 9, this.time * 6, 0, 0.14, 0.18, 0.14);
          dynamicItems.push({ model: gm, mesh: 'sphere', tex: 'steel', color: [0.22, 0.32, 0.18], emissive: [0, 0, 0], rough: 0.55, metal: 0.35 });
        }
      }
      for (const sh of this.shells) {
        const sm = Mat4.create();
        Mat4.fromTRS(sm, sh.x, sh.y, sh.z, sh.rot, sh.rot * 0.6, sh.rot * 0.4, sh.isShotgun ? 0.026 : 0.014, sh.isShotgun ? 0.068 : 0.044, sh.isShotgun ? 0.026 : 0.014);
        dynamicItems.push({ model: sm, mesh: 'cylLow', tex: 'white', color: sh.isShotgun ? [0.76, 0.16, 0.12] : [0.88, 0.72, 0.28], rough: 0.28, metal: 0.88, castShadow: false });
      }

      // Camera transform (cinematic slow pan & breathing DoF feel on title screen)
      let cx, cy, cz, cyaw, cpitch;
      if (this.mode === 'title' || this.mode === 'story') {
        cx = TITLE_CAM.x + Math.sin(this.time * 0.21) * 0.85 + Math.cos(this.time * 0.13) * 0.35;
        cy = TITLE_CAM.y + Math.sin(this.time * 0.42) * 0.08 + 0.06;
        cz = TITLE_CAM.z + Math.cos(this.time * 0.17) * 0.58;
        cyaw = TITLE_CAM.yaw + Math.sin(this.time * 0.16) * 0.085;
        cpitch = TITLE_CAM.pitch + Math.cos(this.time * 0.26) * 0.020;
      } else {
        const sx = (Math.random() - 0.5) * this.screenShake * 0.12;
        const sy = (Math.random() - 0.5) * this.screenShake * 0.12;
        cx = this.player.x + sx;
        cy = this.player.y + this.player.eye + sy;
        cz = this.player.z;
        cyaw = this.player.yaw;
        cpitch = this.player.pitch + sx * 0.4;
      }

      // Build first-person weapon viewmodel (hidden on title/home & story intro screens!)
      const showWeapon = this.mode !== 'title' && this.mode !== 'story';
      const vm = showWeapon
        ? this.weapon.buildViewModel(this.player.sprinting, this.time)
        : { weaponItems: null, muzzleFlash: null, weaponLight: null };

      // Sort nearest 8 dynamic point lights
      const activeLights = this.level.dynamicLights.filter(l => l.intensity > 0.05);
      activeLights.sort((a, b) => Math.hypot(a.x - cx, a.z - cz) - Math.hypot(b.x - cx, b.z - cz));

      const fov = MathUtils.lerp(1.12, 0.72, this.weapon.ads);
      const vmFov = MathUtils.lerp(0.94, 0.72, this.weapon.ads);
      this.renderer.render({
        camPos: [cx, cy, cz],
        camYaw: cyaw,
        camPitch: cpitch,
        fov,
        vmFov,
        staticItems: this.level.staticItems,
        dynamicItems,
        decals: dynamicDecals,
        lightShafts: this.level.lightShafts,
        lights: activeLights,
        weaponItems: vm.weaponItems,
        muzzleFlash: vm.muzzleFlash,
        weaponLight: vm.weaponLight,
        time: this.time
      });

      if (this.mode === 'playing') {
        this._updateHUD(this.renderer.viewProj);
      }
    }
  }

  window.addEventListener('DOMContentLoaded', () => {
    try {
      window.naijaOps = new NaijaOpsGame();
    } catch (err) {
      document.body.innerHTML = `<div style="color:#fff;font-family:monospace;padding:40px;background:#111;"><h2>WebGL2 Error</h2><p>${err.message}</p></div>`;
    }
  });
})();
