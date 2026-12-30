/* Naija Ops - Lagos Mainland Level Builder */
(function () {
  'use strict';

  const { Mat4 } = window.NO;

  function buildLevel() {
    const staticItems = [];
    const decals = [];
    const lightShafts = [];
    const colliders = [];     // Axis-aligned collision boxes for player/enemies/bullets
    const firePoints = [];    // Burning barrel positions
    const caches = [];        // Destructible/interactive ammo caches (Sector 2)
    const barrels = [];       // Standalone explosive red barrels
    const groundSmoke = [];   // Ambient drifting underpass haze positions
    const dynamicLights = []; // Static glowing lamps/fires
    const slots = { danfo: [], technical: [], fireDrums: [], kiosks: [] };
    const civilians = [];     // Trapped civilians to rescue (young_black_man_character.glb)
    const initialPickups = []; // Tactical medkits & armor plates placed behind cover

    function addPart(target, opts) {
      const m = Mat4.create();
      Mat4.fromTRS(
        m,
        opts.x || 0, opts.y || 0, opts.z || 0,
        opts.rx || 0, opts.ry || 0, opts.rz || 0,
        opts.sx ?? 1, opts.sy ?? 1, opts.sz ?? 1
      );
      const item = {
        model: m,
        mesh: opts.mesh || 'box',
        tex: opts.tex || 'white',
        color: opts.color || [1, 1, 1],
        emissive: opts.emissive || [0, 0, 0],
        rough: opts.rough ?? 0.8,
        metal: opts.metal ?? 0.08,
        bump: opts.bump ?? 0.35,
        uvX: opts.uvX || 1,
        uvY: opts.uvY || 1,
        castShadow: opts.castShadow !== false,
        noShadowRecv: !!opts.noShadowRecv,
        tag: opts.tag || null
      };
      target.push(item);
      return item;
    }

    function addLocalPart(parentMat, target, opts) {
      const local = Mat4.create();
      Mat4.fromTRS(
        local,
        opts.x || 0, opts.y || 0, opts.z || 0,
        opts.rx || 0, opts.ry || 0, opts.rz || 0,
        opts.sx ?? 1, opts.sy ?? 1, opts.sz ?? 1
      );
      const world = Mat4.create();
      Mat4.multiply(world, parentMat, local);
      const item = {
        model: world,
        mesh: opts.mesh || 'box',
        tex: opts.tex || 'white',
        color: opts.color || [1, 1, 1],
        emissive: opts.emissive || [0, 0, 0],
        rough: opts.rough ?? 0.8,
        metal: opts.metal ?? 0.08,
        bump: opts.bump ?? 0.35,
        uvX: opts.uvX || 1,
        uvY: opts.uvY || 1,
        castShadow: opts.castShadow !== false,
        noShadowRecv: !!opts.noShadowRecv,
        tag: opts.tag || null
      };
      target.push(item);
      return item;
    }

    function addCollider(cx, cy, cz, sx, sy, sz, isCover = false, tag = null, bulletPass = false) {
      colliders.push({
        minX: cx - sx * 0.5, maxX: cx + sx * 0.5,
        minY: cy - sy * 0.5, maxY: cy + sy * 0.5,
        minZ: cz - sz * 0.5, maxZ: cz + sz * 0.5,
        isCover,
        active: true,
        tag,
        bulletPass
      });
    }

    function addDecal(x, z, sx, sz, ry = 0, alpha = 0.62) {
      const m = Mat4.create();
      Mat4.fromTRS(m, x, 0.025, z, 0, ry, 0, sx, 1, sz);
      decals.push({ model: m, alpha });
    }

    function addShaft(x, y, z, w, h, rx = 0.25, ry = 0, rz = -0.35, r = 0.78, g = 0.88, b = 0.90, alpha = 0.16) {
      const m = Mat4.create();
      Mat4.fromTRS(m, x, y, z, rx, ry, rz, w, h, 1);
      lightShafts.push({ model: m, r, g, b, alpha });
    }

    // Helper: Wheel (tire + dusty hubcap)
    function addWheel(pm, x, y, z, rad, width, hubColor = [0.46, 0.38, 0.28]) {
      addLocalPart(pm, staticItems, {
        mesh: 'cyl', tex: 'tire',
        x, y, z, rz: Math.PI * 0.5,
        sx: rad * 2, sy: width, sz: rad * 2,
        rough: 0.92, metal: 0.04, bump: 0.6
      });
      addLocalPart(pm, staticItems, {
        mesh: 'cylLow', tex: 'steel', color: hubColor,
        x, y, z, rz: Math.PI * 0.5,
        sx: rad * 0.95, sy: width + 0.05, sz: rad * 0.95,
        rough: 0.65, metal: 0.45, bump: 0.2
      });
    }

    // =========================================================================
    // 1. ROAD, SIDEWALKS, YELLOW-BLACK LAGOS CURBS & STORM DRAIN
    // =========================================================================
    const roadLen = 148;
    const roadCenterZ = -44;
    addPart(staticItems, {
      mesh: 'plane', tex: 'road',
      x: 0, y: 0, z: roadCenterZ,
      sx: 24, sy: 1, sz: roadLen,
      uvX: 1, uvY: 8.5,
      rough: 0.82, metal: 0.08, bump: 0.55,
      castShadow: false
    });

    // Sidewalks left & right
    addPart(staticItems, {
      mesh: 'box', tex: 'concrete', color: [0.85, 0.80, 0.72],
      x: -15.5, y: 0.14, z: roadCenterZ,
      sx: 7, sy: 0.28, sz: roadLen,
      uvX: 2, uvY: 22, rough: 0.9, bump: 0.4, castShadow: false
    });
    addPart(staticItems, {
      mesh: 'box', tex: 'concrete', color: [0.85, 0.80, 0.72],
      x: 15.5, y: 0.14, z: roadCenterZ,
      sx: 7, sy: 0.28, sz: roadLen,
      uvX: 2, uvY: 22, rough: 0.9, bump: 0.4, castShadow: false
    });

    // Iconic Lagos Yellow/Black painted concrete curbs
    addPart(staticItems, {
      mesh: 'box', tex: 'curb',
      x: -12.05, y: 0.16, z: roadCenterZ,
      sx: 0.42, sy: 0.32, sz: roadLen,
      uvX: 24, uvY: 1, rough: 0.85, bump: 0.35
    });
    addPart(staticItems, {
      mesh: 'box', tex: 'curb',
      x: 12.05, y: 0.16, z: roadCenterZ,
      sx: 0.42, sy: 0.32, sz: roadLen,
      uvX: 24, uvY: 1, rough: 0.85, bump: 0.35
    });

    // Storm drain grate in lower-left foreground (matching reference shot)
    addPart(staticItems, {
      mesh: 'plane', tex: 'grate',
      x: -2.0, y: 0.018, z: 7.4,
      sx: 0.95, sy: 1, sz: 0.95,
      rough: 0.55, metal: 0.65, bump: 0.5, castShadow: false
    });

    // World boundary walls (block player/enemy movement, but let bullets & LOS pass to balconies!)
    addCollider(-12.8, 3, roadCenterZ, 1.4, 8, roadLen, false, 'boundary', true);
    addCollider(12.8, 3, roadCenterZ, 1.4, 8, roadLen, false, 'boundary', true);
    addCollider(0, 3, 24, 28, 8, 2, false, 'boundary', true);
    addCollider(0, 3, -114, 28, 8, 2, false, 'boundary', true);

    // =========================================================================
    // 2. LAGOS MAINLAND OVERPASS (SECTOR 2: IKORODU RD z = -29 to -60)
    //    Sector 1 opens onto bright, unmistakable Lagos Mainland Danfo Market!
    // =========================================================================
    function buildOverpass(zStart, zEnd, deckY, addSlats = true) {
      const len = zStart - zEnd;
      const cz = (zStart + zEnd) * 0.5;
      // Heavy transverse steel I-beams (with gaps letting shafts of sky light through!)
      for (let z = zStart; z >= zEnd; z -= 6.5) {
        addPart(staticItems, {
          mesh: 'box', tex: 'steel', color: [0.78, 0.80, 0.82],
          x: 0, y: deckY, z,
          sx: 27.6, sy: 0.92, sz: 0.62,
          uvX: 6, uvY: 1, rough: 0.65, metal: 0.65, bump: 0.5
        });
        // Lower flange
        addPart(staticItems, {
          mesh: 'box', tex: 'steel', color: [0.92, 0.90, 0.86],
          x: 0, y: deckY - 0.50, z,
          sx: 27.6, sy: 0.14, sz: 0.88,
          uvX: 6, uvY: 1, rough: 0.6, metal: 0.68
        });
      }

      // Longitudinal stringer girders (framing the center skylight gap)
      const xLines = [-10.5, -5.8, -1.6, 2.2, 6.2, 10.6];
      for (const gx of xLines) {
        addPart(staticItems, {
          mesh: 'box', tex: 'steel', color: [0.74, 0.76, 0.78],
          x: gx, y: deckY + 0.65, z: cz,
          sx: 0.48, sy: 0.95, sz: len + 2,
          uvX: 1, uvY: 8, rough: 0.68, metal: 0.62
        });
      }

      // Solid outer deck slabs (leaving slatted central light strip like reference image!)
      addPart(staticItems, {
        mesh: 'box', tex: 'concrete', color: [0.36, 0.36, 0.35],
        x: -7.8, y: deckY + 1.35, z: cz,
        sx: 12.2, sy: 0.55, sz: len + 2,
        uvX: 4, uvY: 8, rough: 0.92
      });
      addPart(staticItems, {
        mesh: 'box', tex: 'concrete', color: [0.36, 0.36, 0.35],
        x: 8.2, y: deckY + 1.35, z: cz,
        sx: 12.0, sy: 0.55, sz: len + 2,
        uvX: 4, uvY: 8, rough: 0.92
      });

      // Slatted metal grating strips across the center gap for dramatic shadows
      if (addSlats) {
        for (let z = zStart - 0.8; z >= zEnd + 0.8; z -= 1.6) {
          addPart(staticItems, {
            mesh: 'box', tex: 'steel', color: [0.42, 0.44, 0.46],
            x: 0.25, y: deckY + 1.32, z,
            sx: 4.4, sy: 0.14, sz: 0.44,
            rough: 0.7, metal: 0.6
          });
        }
        // Diagonal steel X-bracing under central gap (signature detail from reference!)
        for (let z = zStart - 3.2; z >= zEnd + 3.2; z -= 6.5) {
          addPart(staticItems, {
            mesh: 'box', tex: 'steel', color: [0.55, 0.57, 0.58],
            x: 0.3, y: deckY + 0.12, z,
            sx: 5.4, sy: 0.18, sz: 0.22,
            ry: 0.78, rough: 0.65, metal: 0.65
          });
          addPart(staticItems, {
            mesh: 'box', tex: 'steel', color: [0.55, 0.57, 0.58],
            x: 0.3, y: deckY + 0.12, z,
            sx: 5.4, sy: 0.18, sz: 0.22,
            ry: -0.78, rough: 0.65, metal: 0.65
          });
        }
      } else {
        addPart(staticItems, {
          mesh: 'box', tex: 'concrete', color: [0.36, 0.36, 0.35],
          x: 0.2, y: deckY + 1.35, z: cz,
          sx: 4.8, sy: 0.55, sz: len + 2,
          uvX: 2, uvY: 8, rough: 0.92
        });
      }

      // Massive concrete support columns along both sides
      for (let z = zStart - 1; z >= zEnd + 1; z -= 13) {
        for (const px of [-12.6, 12.6]) {
          addPart(staticItems, {
            mesh: 'box', tex: 'concrete', color: [0.76, 0.74, 0.68],
            x: px, y: deckY * 0.5, z,
            sx: 1.55, sy: deckY + 0.2, sz: 1.55,
            uvX: 1, uvY: 3, rough: 0.9, bump: 0.5
          });
          addPart(staticItems, {
            mesh: 'box', tex: 'curb',
            x: px, y: 0.6, z,
            sx: 1.66, sy: 1.1, sz: 1.66,
            uvX: 2, uvY: 1, rough: 0.85
          });
        }
      }

      // Overpass vertical side fascia beams
      addPart(staticItems, {
        mesh: 'box', tex: 'steel', color: [0.38, 0.42, 0.42],
        x: 0, y: deckY + 1.55, z: zStart + 0.6,
        sx: 27.6, sy: 1.85, sz: 0.5,
        uvX: 8, uvY: 1, rough: 0.72, metal: 0.55
      });
      addPart(staticItems, {
        mesh: 'box', tex: 'steel', color: [0.38, 0.42, 0.42],
        x: 0, y: deckY + 1.55, z: zEnd - 0.6,
        sx: 27.6, sy: 1.85, sz: 0.5,
        uvX: 8, uvY: 1, rough: 0.72, metal: 0.55
      });
    }

    // Move main steel girder overpass to Sector 2 (Ikorodu Rd) so Sector 1 opens
    // onto bright Lagos Mainland Danfo Market, blue roofs, umbrellas, and mast towers!
    buildOverpass(-29, -59, 6.4, true);

    // Lagos Mainland Market Entry Archway / Highway Sign at z = -15
    addPart(staticItems, { mesh: 'cylLow', tex: 'steel', color: [0.36, 0.38, 0.40], x: -12.3, y: 3.3, z: -15, sx: 0.32, sy: 6.6, sz: 0.32 });
    addPart(staticItems, { mesh: 'cylLow', tex: 'steel', color: [0.36, 0.38, 0.40], x: 12.3, y: 3.3, z: -15, sx: 0.32, sy: 6.6, sz: 0.32 });
    addPart(staticItems, { mesh: 'box', tex: 'steel', color: [0.34, 0.36, 0.38], x: 0, y: 6.3, z: -15, sx: 25.0, sy: 0.42, sz: 0.42 });
    addPart(staticItems, {
      mesh: 'box', tex: 'signOjuelegba',
      x: 0, y: 5.55, z: -14.7,
      sx: 8.4, sy: 1.85, sz: 0.16,
      rough: 0.5, metal: 0.3
    });
    // Overpass #2 entry sign leading toward Lagos State Govt House
    addPart(staticItems, {
      mesh: 'box', tex: 'signOshodi',
      x: 0, y: 5.4, z: -60.0,
      sx: 9.0, sy: 1.9, sz: 0.18,
      rough: 0.5, metal: 0.3
    });

    // Dramatic slanted volumetric light shafts under Ikorodu Rd Overpass
    addShaft(-0.6, 4.0, -36, 5.4, 9.4, 0.22, 0.12, -0.30, 0.90, 0.92, 0.86, 0.12);
    addShaft(-1.0, 4.1, -44, 6.2, 9.6, 0.20, 0.05, -0.25, 0.94, 0.88, 0.72, 0.13);
    addShaft(0.5, 4.1, -52, 6.8, 9.6, 0.18, -0.04, -0.22, 0.96, 0.86, 0.68, 0.13);

    // Subtle low dusty haze drifts
    groundSmoke.push(
      { x: -2.0, y: 0.45, z: -6.0, s: 2.0 },
      { x: 2.4, y: 0.45, z: -20.0, s: 2.2 },
      { x: -1.5, y: 0.55, z: -38.0, s: 2.8 },
      { x: 1.8, y: 0.55, z: -50.0, s: 2.6 },
      { x: -1.2, y: 0.55, z: -74.0, s: 2.6 },
      { x: 1.0, y: 0.55, z: -92.0, s: 2.5 }
    );

    // =========================================================================
    // =========================================================================
    // 3. VEHICLE SLOTS (100% rendered via real GLB models — zero procedural cars!)
    // =========================================================================
    function addVehicleSlot(list, x, z, ry, w, h, len, extra = {}) {
      list.push({ x, z, ry, ...extra });
      addDecal(x, z, w + 0.8, len + 1.0, ry, 0.90);
      // Tighter core collision footprint so angled cars/open truck beds don't eat shots over fenders or past edges
      const core = 0.74;
      const ex = (Math.abs(Math.cos(ry)) * w + Math.abs(Math.sin(ry)) * len) * core;
      const ez = (Math.abs(Math.cos(ry)) * len + Math.abs(Math.sin(ry)) * w) * core;
      addCollider(x, h * 0.5, z, ex, h, ez, true);
    }

    // Lagos Danfo Bus slots (rendered with danfo-bus.glb)
    addVehicleSlot(slots.danfo, -7.4, 3.8, 0.14, 2.2, 2.1, 4.7);
    addVehicleSlot(slots.danfo, -7.8, -3.5, 0.20, 2.2, 2.1, 4.7);
    addVehicleSlot(slots.danfo, -8.0, -10.8, 0.12, 2.2, 2.1, 4.7);
    addVehicleSlot(slots.danfo, 7.6, 2.2, -0.18, 2.2, 2.1, 4.7);
    addVehicleSlot(slots.danfo, 7.8, -6.2, -0.14, 2.2, 2.1, 4.7);
    addVehicleSlot(slots.danfo, 7.2, -19.5, -0.26, 2.2, 2.1, 4.7);
    addVehicleSlot(slots.danfo, -6.4, -22.5, 0.28, 2.2, 2.1, 4.7);
    addVehicleSlot(slots.danfo, 8.2, -45.0, -0.18, 2.2, 2.1, 4.7, { silver: true });
    addVehicleSlot(slots.danfo, -7.2, -64.5, 0.10, 2.2, 2.1, 4.7);
    addVehicleSlot(slots.danfo, 6.2, -84.0, -0.40, 2.2, 2.1, 4.7);

    // Hilux Pickup slots (lower hood/open-bed height so shots pass cleanly over the bed!)
    addVehicleSlot(slots.technical, 2.2, -13.0, -0.35, 2.0, 1.28, 4.8);
    addVehicleSlot(slots.technical, -3.4, -81.5, 0.38, 2.0, 1.28, 4.8);

    // Helper: Iconic Lagos Striped Market Umbrella & Produce Table
    function addMarketUmbrella(x, z, texName) {
      addPart(staticItems, { mesh: 'cylLow', tex: 'steel', color: [0.3, 0.3, 0.3], x, y: 1.25, z, sx: 0.08, sy: 2.5, sz: 0.08 });
      addPart(staticItems, { mesh: 'cylLow', tex: texName, x, y: 2.48, z, sx: 2.9, sy: 0.36, sz: 2.9, rough: 0.88, bump: 0.18 });
      addPart(staticItems, { mesh: 'box', tex: 'wood', x, y: 0.48, z, sx: 1.55, sy: 0.76, sz: 0.95, rough: 0.88 });
      addDecal(x, z, 2.8, 2.8, 0, 0.42);
    }
    addMarketUmbrella(-11.2, 5.0, 'umbrellaGreen');
    addMarketUmbrella(-11.2, -0.2, 'umbrellaRed');
    addMarketUmbrella(-11.2, -7.2, 'umbrellaBlue');
    addMarketUmbrella(-11.2, -17.5, 'umbrellaGreen');
    addMarketUmbrella(11.2, 4.2, 'umbrellaRed');
    addMarketUmbrella(11.2, -2.6, 'umbrellaBlue');
    addMarketUmbrella(11.2, -10.8, 'umbrellaGreen');
    addMarketUmbrella(11.2, -22.5, 'umbrellaRed');

    // Helper: Iconic Lagos Red/White Lattice Telecom Mast Tower!
    function addTelecomTower(x, z, h = 28) {
      const legs = [[-1.6, -1.6], [1.6, -1.6], [-1.6, 1.6], [1.6, 1.6]];
      for (const [lx, lz] of legs) {
        const segs = 5;
        for (let i = 0; i < segs; i++) {
          const t0 = i / segs, t1 = (i + 1) / segs;
          const s0 = 1 - t0 * 0.65, s1 = 1 - t1 * 0.65;
          const xm = x + lx * (s0 + s1) * 0.5;
          const zm = z + lz * (s0 + s1) * 0.5;
          const ym = (t0 + t1) * 0.5 * h;
          addPart(staticItems, {
            mesh: 'box', tex: 'white',
            color: i % 2 === 0 ? [0.76, 0.22, 0.18] : [0.88, 0.88, 0.86],
            x: xm, y: ym, z: zm,
            sx: 0.24, sy: h / segs + 0.1, sz: 0.24,
            rough: 0.55, metal: 0.6, castShadow: false
          });
        }
      }
      for (let i = 1; i <= 4; i++) {
        const t = i / 5, sc = (1 - t * 0.65) * 3.2;
        addPart(staticItems, { mesh: 'box', tex: 'steel', color: i % 2 === 0 ? [0.78, 0.26, 0.20] : [0.86, 0.86, 0.86], x, y: t * h, z, sx: sc, sy: 0.16, sz: sc, castShadow: false });
      }
      // Top microwave dish & red aviation warning beacon
      addPart(staticItems, { mesh: 'cylLow', tex: 'white', color: [0.92, 0.92, 0.92], x: x + 0.9, y: h * 0.82, z, rz: Math.PI * 0.5, sx: 1.4, sy: 0.3, sz: 1.4, castShadow: false });
      addPart(staticItems, { mesh: 'sphere', tex: 'white', color: [1, 0.2, 0.15], emissive: [2.8, 0.35, 0.2], x, y: h + 0.6, z, sx: 0.45, sy: 0.45, sz: 0.45, castShadow: false });
    }
    addTelecomTower(-17.8, -14.0, 29);
    addTelecomTower(19.5, -52.0, 32);

    // Helper: Tropical Lagos Palm Tree
    function addPalmTree(x, z, h = 7.8) {
      addPart(staticItems, { mesh: 'cylLow', tex: 'wood', color: [0.54, 0.42, 0.28], x, y: h * 0.5, z, sx: 0.42, sy: h, sz: 0.42, rough: 0.92 });
      for (let i = 0; i < 7; i++) {
        const ang = (i / 7) * Math.PI * 2;
        addPart(staticItems, {
          mesh: 'box', tex: 'camo', color: [0.18, 0.42, 0.18],
          x: x + Math.cos(ang) * 1.65, y: h - 0.15, z: z + Math.sin(ang) * 1.65,
          ry: -ang, rz: -0.32,
          sx: 3.6, sy: 0.12, sz: 0.68,
          rough: 0.85, castShadow: false
        });
      }
    }
    addPalmTree(-14.0, 1.5, 7.6);
    addPalmTree(14.2, -16.5, 8.2);
    addPalmTree(-13.8, -72.0, 8.6);
    addPalmTree(13.8, -72.0, 8.6);
    addPalmTree(-13.8, -88.0, 9.2);
    addPalmTree(13.8, -88.0, 9.2);
    addPalmTree(-13.8, -101.0, 9.0);
    addPalmTree(13.8, -101.0, 9.0);

    // =========================================================================
    // 6. LAGOS MAINLAND BUILDINGS, BALCONIES, WATER TANKS, SIGNS & FENCES
    // =========================================================================
    function addBuilding(x, z, w, h, d, texName, color, sideSign) {
      addPart(staticItems, {
        mesh: 'box', tex: texName, color,
        x, y: h * 0.5, z,
        sx: w, sy: h, sz: d,
        uvX: Math.max(1, Math.round(d / 11)), uvY: Math.max(1, Math.round(h / 10)),
        rough: 0.88, bump: 0.48
      });
      // Rooftop parapet trim
      addPart(staticItems, {
        mesh: 'box', tex: 'concrete', color: [0.42, 0.40, 0.36],
        x, y: h + 0.32, z,
        sx: w + 0.35, sy: 0.65, sz: d + 0.35,
        rough: 0.9
      });
      // Rooftop blue/green "Geepee"-style plastic water tanks (iconic Lagos detail!)
      if (Math.random() < 0.75) {
        addPart(staticItems, {
          mesh: 'cylLow', tex: 'white', color: Math.random() < 0.65 ? [0.10, 0.30, 0.58] : [0.12, 0.40, 0.24],
          x: x + sideSign * (w * 0.22), y: h + 1.5, z: z + (Math.random() - 0.5) * d * 0.4,
          sx: 1.55, sy: 1.85, sz: 1.55,
          rough: 0.45, metal: 0.1
        });
      }
      // Projecting concrete balconies facing the road
      const faceX = x + sideSign * (w * 0.5);
      for (let by = 4.2; by < h - 2.0; by += 3.8) {
        addPart(staticItems, {
          mesh: 'box', tex: 'concrete', color: [0.58, 0.54, 0.48],
          x: faceX + sideSign * 0.55, y: by, z,
          sx: 1.15, sy: 0.26, sz: d * 0.72,
          rough: 0.9
        });
        addPart(staticItems, {
          mesh: 'box', tex: 'steel', color: [0.22, 0.24, 0.24],
          x: faceX + sideSign * 1.05, y: by + 0.55, z,
          sx: 0.08, sy: 0.92, sz: d * 0.72,
          rough: 0.7, metal: 0.6
        });
      }
      // Ground-floor vibrant Lagos BLUE corrugated zinc awning!
      addPart(staticItems, {
        mesh: 'box', tex: 'zincBlue', color: [0.95, 0.96, 1.0],
        x: faceX + sideSign * 1.15, y: 3.15, z,
        sx: 2.4, sy: 0.16, sz: d * 0.90,
        rz: sideSign * -0.20, rough: 0.68, metal: 0.45
      });
    }

    // Left Side (x < -16) — Vibrant Lagos blue zinc market buildings + plaster facades!
    addBuilding(-21.5, 8.0, 11, 10, 18, 'buildingLagos', [1.0, 1.0, 1.0], 1);
    addBuilding(-21.5, -11.0, 11, 12, 18, 'buildingB', [0.98, 0.92, 0.80], 1);
    addBuilding(-22.0, -32.0, 12, 14, 20, 'buildingLagos', [0.96, 0.98, 1.0], 1);
    addBuilding(-22.0, -54.0, 12, 16, 20, 'buildingA', [0.94, 0.88, 0.82], 1);
    addBuilding(-22.0, -76.0, 12, 11, 20, 'buildingB', [0.98, 0.92, 0.82], 1);
    addBuilding(-22.0, -98.0, 12, 10, 20, 'buildingLagos', [0.95, 0.96, 0.98], 1);

    // Right Side (x > +16)
    addBuilding(21.5, 7.0, 11, 9, 18, 'buildingLagos', [1.0, 1.0, 1.0], -1);
    addBuilding(21.5, -13.0, 11, 11, 18, 'zincBlue', [0.95, 0.98, 1.0], -1);
    addBuilding(22.0, -35.0, 12, 15, 22, 'buildingB', [0.98, 0.92, 0.82], -1);
    addBuilding(22.0, -58.0, 12, 14, 22, 'buildingA', [0.94, 0.86, 0.78], -1);
    addBuilding(22.0, -82.0, 12, 12, 22, 'buildingB', [0.98, 0.92, 0.82], -1);
    addBuilding(22.0, -102.0, 12, 10, 20, 'buildingLagos', [0.95, 0.96, 0.98], -1);

    // =========================================================================
    // GRAND LAGOS STATE GOVERNMENT HOUSE (ALAUSA) — NORTH END OBJECTIVE!
    // =========================================================================
    // Main white/cream neoclassical Government House complex
    addPart(staticItems, {
      mesh: 'box', tex: 'govtHouse', color: [1.0, 0.98, 0.94],
      x: 0, y: 7.2, z: -120,
      sx: 38, sy: 14.4, sz: 10,
      rough: 0.72, metal: 0.08, bump: 0.25, castShadow: false
    });
    // Grand stepped pediment roof + green dome crest
    addPart(staticItems, {
      mesh: 'box', tex: 'concrete', color: [0.09, 0.44, 0.24],
      x: 0, y: 15.1, z: -119.5,
      sx: 39.2, sy: 1.4, sz: 10.6, rough: 0.65, castShadow: false
    });
    addPart(staticItems, {
      mesh: 'sphere', tex: 'white', color: [0.96, 0.94, 0.88],
      x: 0, y: 16.5, z: -119.5,
      sx: 9.0, sy: 5.5, sz: 9.0, rough: 0.55, castShadow: false
    });
    // Front classical white colonnade pillars
    for (const px of [-12, -8, -4, 0, 4, 8, 12]) {
      addPart(staticItems, {
        mesh: 'cylLow', tex: 'white', color: [0.95, 0.93, 0.88],
        x: px, y: 6.2, z: -114.2,
        sx: 0.95, sy: 12.2, sz: 0.95, rough: 0.68, castShadow: false
      });
    }
    // Perimeter Government House security gatehouse walls
    addPart(staticItems, { mesh: 'box', tex: 'white', color: [0.92, 0.90, 0.84], x: -10.5, y: 2.3, z: -104.5, sx: 8.5, sy: 4.6, sz: 0.9, rough: 0.75 });
    addPart(staticItems, { mesh: 'box', tex: 'white', color: [0.92, 0.90, 0.84], x: 10.5, y: 2.3, z: -104.5, sx: 8.5, sy: 4.6, sz: 0.9, rough: 0.75 });
    addPart(staticItems, { mesh: 'box', tex: 'concrete', color: [0.09, 0.44, 0.24], x: 0, y: 5.4, z: -104.5, sx: 14.2, sy: 0.8, sz: 1.2, rough: 0.65 });
    addPart(staticItems, { mesh: 'box', tex: 'signGovt', x: 0, y: 6.3, z: -104.1, sx: 11.4, sy: 2.2, sz: 0.22, rough: 0.45 });
    // Twin Nigerian Green-White-Green Flags flying proudly!
    for (const fx of [-6.8, 6.8]) {
      addPart(staticItems, { mesh: 'cylLow', tex: 'steel', color: [0.85, 0.86, 0.88], x: fx, y: 6.5, z: -105.0, sx: 0.14, sy: 13.0, sz: 0.14, metal: 0.75 });
      addPart(staticItems, { mesh: 'box', tex: 'nigeriaFlag', x: fx + 1.45, y: 11.8, z: -105.0, sx: 2.8, sy: 1.6, sz: 0.06, rough: 0.82, castShadow: false });
    }

    // Colorful Lagos shop signboards along facades
    addPart(staticItems, { mesh: 'box', tex: 'signShop1', x: -15.2, y: 3.85, z: -26.5, sx: 0.16, sy: 1.45, sz: 6.2, rough: 0.55 });
    addPart(staticItems, { mesh: 'box', tex: 'signShop2', x: 15.6, y: 3.85, z: -31.0, sx: 0.16, sy: 1.45, sz: 6.2, rough: 0.55 });
    addPart(staticItems, { mesh: 'box', tex: 'signShop3', x: -15.2, y: 3.9, z: -50.0, sx: 0.16, sy: 1.45, sz: 6.4, rough: 0.55 });
    addPart(staticItems, { mesh: 'box', tex: 'signShop1', x: 15.6, y: 3.9, z: -58.5, sx: 0.16, sy: 1.45, sz: 6.2, rough: 0.55 });

    // Streetlamps & overhead Lagos utility poles + sagging wires
    const lampZ = [10, -24, -40, -56, -70, -104];
    for (let i = 0; i < lampZ.length; i++) {
      const z = lampZ[i];
      for (const side of [-1, 1]) {
        const px = side * 12.1;
        addPart(staticItems, { mesh: 'cylLow', tex: 'steel', color: [0.32, 0.34, 0.34], x: px, y: 3.4, z, sx: 0.18, sy: 6.8, sz: 0.18, rough: 0.65, metal: 0.6 });
        addPart(staticItems, { mesh: 'box', tex: 'steel', color: [0.32, 0.34, 0.34], x: px - side * 1.15, y: 6.65, z, sx: 2.3, sy: 0.12, sz: 0.14, rough: 0.65, metal: 0.6 });
        const lit = z === 10 || z === -24 || z === -70;
        addPart(staticItems, {
          mesh: 'box', tex: 'white',
          color: lit ? [1.0, 0.88, 0.62] : [0.45, 0.48, 0.48],
          emissive: lit ? [1.1, 0.85, 0.48] : [0, 0, 0],
          x: px - side * 2.15, y: 6.52, z, sx: 0.55, sy: 0.12, sz: 0.28, rough: 0.3
        });
        if (lit && z === 10 && side === -1) {
          dynamicLights.push({ x: px + 2.2, y: 6.0, z, r: 0.95, g: 0.85, b: 0.62, intensity: 1.0, radius: 13.0, baseIntensity: 1.0, flicker: 0.08 });
        }
      }
      // Power cable spanning across road between utility poles (authentic Lagos!)
      if (i > 0 && z !== -70) {
        addPart(staticItems, { mesh: 'box', tex: 'steel', color: [0.08, 0.08, 0.09], x: 0, y: 6.1, z, sx: 24.4, sy: 0.045, sz: 0.045, castShadow: false });
        addPart(staticItems, { mesh: 'box', tex: 'steel', color: [0.08, 0.08, 0.09], x: 0, y: 5.85, z: z + 0.4, sx: 24.4, sy: 0.04, sz: 0.04, castShadow: false });
      }
    }

    // =========================================================================
    // 7. TACTICAL COVER: JERSEY BARRIERS, SANDBAGS, CRATES & BURNING DRUMS
    // =========================================================================
    function addJerseyBarrier(x, z, ry = 0) {
      addPart(staticItems, {
        mesh: 'box', tex: 'concrete', color: [0.82, 0.78, 0.70],
        x, y: 0.55, z, ry, sx: 2.8, sy: 1.1, sz: 0.68,
        uvX: 2, uvY: 1, rough: 0.9, bump: 0.5
      });
      addPart(staticItems, {
        mesh: 'box', tex: 'curb',
        x, y: 0.86, z, ry, sx: 2.82, sy: 0.16, sz: 0.70,
        uvX: 3, uvY: 1, rough: 0.85
      });
      addDecal(x, z, 3.3, 1.3, ry, 0.55);
      addCollider(x, 0.55, z, Math.abs(Math.cos(ry)) > 0.7 ? 2.8 : 0.9, 1.15, Math.abs(Math.cos(ry)) > 0.7 ? 0.9 : 2.8, true);
    }

    function addSandbagWall(x, z, ry = 0, w = 3.2) {
      addPart(staticItems, {
        mesh: 'box', tex: 'sandbag', color: [0.95, 0.88, 0.74],
        x, y: 0.52, z, ry, sx: w, sy: 1.04, sz: 0.78,
        uvX: 3, uvY: 2, rough: 0.95, bump: 0.65
      });
      addDecal(x, z, w + 0.6, 1.4, ry, 0.55);
      addCollider(x, 0.52, z, Math.abs(Math.cos(ry)) > 0.7 ? w : 0.95, 1.08, Math.abs(Math.cos(ry)) > 0.7 ? 0.95 : w, true);
    }

    function addBurningDrum(x, z) {
      // Rendered 100% via red_drum_barrel.glb (soot-tinted) — no procedural cylinder!
      slots.fireDrums.push({ x, z, ry: (x * 1.7 + z) % 6.28 });
      addDecal(x, z, 1.4, 1.4, 0, 0.6);
      addCollider(x, 0.52, z, 0.72, 1.05, 0.72, true);
      firePoints.push({ x, y: 1.08, z });
      dynamicLights.push({ x, y: 1.55, z, r: 1.0, g: 0.48, b: 0.16, intensity: 1.85, radius: 10.5, baseIntensity: 1.85, flicker: 0.38 });
    }

    function addExplosiveBarrel(x, z, cacheId = null) {
      // Rendered 100% dynamically via red_drum_barrel.glb while alive — no procedural cylinder!
      const col = {
        minX: x - 0.38, maxX: x + 0.38,
        minY: 0, maxY: 1.1,
        minZ: z - 0.38, maxZ: z + 0.38,
        isCover: false, active: true, tag: 'barrel'
      };
      colliders.push(col);
      addDecal(x, z, 1.35, 1.35, 0, 0.58);
      const b = { x, y: 0.52, z, ry: (x * 2.3 - z) % 6.28, hp: 35, alive: true, collider: col, cacheId };
      barrels.push(b);
      return b;
    }

    function addAmmoCache(id, name, x, z) {
      const crates = [];
      crates.push(addPart(staticItems, { tex: 'ammoCrate', x: x - 0.5, y: 0.45, z, ry: 0.18, sx: 1.15, sy: 0.9, sz: 0.88, rough: 0.82 }));
      crates.push(addPart(staticItems, { tex: 'ammoCrate', x: x + 0.65, y: 0.45, z: z - 0.25, ry: -0.24, sx: 1.05, sy: 0.88, sz: 0.85, rough: 0.82 }));
      crates.push(addPart(staticItems, { tex: 'ammoCrate', x: x - 0.05, y: 1.25, z: z - 0.1, ry: 0.08, sx: 0.96, sy: 0.72, sz: 0.76, rough: 0.82 }));
      const beacon = addPart(staticItems, {
        mesh: 'sphere', tex: 'white', color: [1.0, 0.42, 0.12], emissive: [2.4, 0.8, 0.2],
        x, y: 1.72, z, sx: 0.24, sy: 0.24, sz: 0.24, castShadow: false
      });
      const b = addExplosiveBarrel(x + 1.38, z + 0.35, id);
      const col = {
        minX: x - 1.25, maxX: x + 1.25,
        minY: 0, maxY: 1.65,
        minZ: z - 0.85, maxZ: z + 0.85,
        isCover: true, active: true, tag: 'cache'
      };
      colliders.push(col);
      addDecal(x, z, 3.4, 2.4, 0, 0.68);
      const light = { x, y: 1.9, z, r: 1.0, g: 0.42, b: 0.12, intensity: 1.5, radius: 7.5, baseIntensity: 1.5, flicker: 0.25 };
      dynamicLights.push(light);
      caches.push({ id, name, x, y: 1.4, z, hp: 120, alive: true, crates, beacon, barrel: b, collider: col, light });
    }

    // Roadside market kiosks (100% rendered via assets/decoded/kiosk_wooden.glb — zero procedural boxes!)
    function addMarketKiosk(x, z, ry = 0) {
      slots.kiosks.push({ x, z, ry });
      addDecal(x, z, 2.7, 1.8, ry, 0.72);
      const ex = Math.abs(Math.cos(ry)) * 2.1 + Math.abs(Math.sin(ry)) * 0.95;
      const ez = Math.abs(Math.cos(ry)) * 0.95 + Math.abs(Math.sin(ry)) * 2.1;
      addCollider(x, 0.58, z, ex, 1.16, ez, true);
    }

    // Sector 1 cover & props (Ojuelegba Underbridge — tight CQB market kiosks, Danfos & rewarding fuel drums!)
    addJerseyBarrier(-3.6, -4.5, 0.16);
    addJerseyBarrier(3.8, -5.8, -0.18);
    addSandbagWall(-1.2, -10.5, 0.05, 3.0);
    addMarketKiosk(-4.9, -0.9, 0.24);
    addMarketKiosk(4.8, -2.5, -0.26);
    addMarketKiosk(-4.8, -16.8, 0.14);
    addBurningDrum(5.6, -9.8);
    addBurningDrum(-5.4, -15.5);
    addExplosiveBarrel(-3.3, -1.6);   // Early ambush blast beside West Kiosk #1
    addExplosiveBarrel(3.2, -3.1);    // Early ambush blast beside East Kiosk #2
    addExplosiveBarrel(4.8, -9.0);    // Flank drum near east Danfo ambusher
    addExplosiveBarrel(0.2, -12.6);   // Mid-lane chain drum
    addExplosiveBarrel(-3.3, -15.6);  // Mid-market ambush drum beside West Kiosk #3

    // Sector 2 cover, market stalls & 2 Ammo Caches (Ikorodu Rd Overpass)
    addJerseyBarrier(3.4, -36.5, -0.16);
    addSandbagWall(-0.5, -45.5, 0.08, 3.6);
    addJerseyBarrier(3.6, -54.5, 0.22);
    addBurningDrum(3.2, -41.0);
    addBurningDrum(-4.2, -55.0);
    addExplosiveBarrel(2.4, -34.2);
    addExplosiveBarrel(-4.6, -47.5);
    addAmmoCache('cache1', 'WEST AMMO CACHE', -5.8, -46.8);
    addAmmoCache('cache2', 'EAST AMMO CACHE', 4.8, -56.2);

    // Sector 3 cover & Alausa Government House Defense Barricades
    addSandbagWall(-1.8, -71.5, 0.12, 3.8);
    addJerseyBarrier(4.8, -73.0, -0.22);
    addSandbagWall(0.5, -87.0, 0.0, 4.4);
    addJerseyBarrier(-6.4, -89.5, 0.3);
    addBurningDrum(-5.8, -74.5);
    addBurningDrum(6.2, -81.0);
    addExplosiveBarrel(0.2, -79.2);
    addExplosiveBarrel(-1.6, -86.2);

    // Extraction Zone ring at Government House Gate (z = -97)
    addPart(staticItems, {
      mesh: 'cylLow', tex: 'white',
      color: [0.18, 0.85, 0.42], emissive: [0.15, 0.9, 0.38],
      x: 0, y: 0.04, z: -97,
      sx: 5.5, sy: 0.06, sz: 5.5,
      rough: 0.5, castShadow: false
    });

    // Enemy spawn / tactical cover positions per sector
    const sectorSpawns = [
      // Sector 1: Ojuelegba Underbridge / Market (tight CQB + kiosk ambushers near red fuel drums!)
      [
        { x: -1.4, y: 0, z: -6.2, type: 'rifleman' },
        { x: 2.2, y: 0, z: -8.6, type: 'rifleman' },
        { x: -3.8, y: 0, z: -12.0, type: 'flanker' },
        { x: -5.4, y: 0, z: -2.2, type: 'flanker', ambush: true, ambushPopX: -2.4, ambushPopZ: -2.1, triggerDist: 16.5 },
        { x: 5.5, y: 0, z: -3.9, type: 'flanker', ambush: true, ambushPopX: 2.3, ambushPopZ: -3.6, triggerDist: 16.5 },
        { x: 5.6, y: 0, z: -8.2, type: 'rifleman', ambush: true, ambushPopX: 3.7, ambushPopZ: -8.4, triggerDist: 18.0 },
        { x: -4.2, y: 0, z: -18.2, type: 'flanker', ambush: true, ambushPopX: -2.4, ambushPopZ: -16.8, triggerDist: 16.5 },
        { x: 0.8, y: 0, z: -18.6, type: 'rifleman' }
      ],
      // Sector 2: Ikorodu Rd Steel Overpass (expanded ambush squad + 2 ammo caches + civilian rescue)
      [
        { x: -1.6, y: 0, z: -32.5, type: 'rifleman' },
        { x: 1.4, y: 0, z: -29.8, type: 'flanker' },
        { x: -4.8, y: 0, z: -34.6, type: 'rifleman' },
        { x: 3.8, y: 0, z: -39.5, type: 'flanker' },
        { x: 4.8, y: 0, z: -43.5, type: 'heavy' },
        { x: -6.2, y: 0, z: -44.8, type: 'rifleman' },
        { x: 2.4, y: 0, z: -48.5, type: 'heavy' },
        { x: -3.4, y: 0, z: -53.0, type: 'rifleman' },
        { x: 6.8, y: 0, z: -58.2, type: 'rifleman' },
        { x: -1.2, y: 0, z: -57.8, type: 'flanker' },
        { x: 1.8, y: 0, z: -61.5, type: 'rifleman' },
        { x: -14.8, y: 4.35, z: -34.0, type: 'marksman' },
        { x: 14.8, y: 4.35, z: -52.0, type: 'marksman' }
      ],
      // Sector 3: Lagos State Government House (Alausa) Assault Defense (13 hostiles!)
      [
        { x: -1.5, y: 0, z: -73.0, type: 'rifleman' },
        { x: 2.2, y: 0, z: -71.2, type: 'flanker' },
        { x: 4.6, y: 0, z: -75.0, type: 'flanker' },
        { x: -4.2, y: 0, z: -76.5, type: 'rifleman' },
        { x: 3.4, y: 0, z: -79.2, type: 'rifleman' },
        { x: -0.6, y: 0, z: -83.5, type: 'heavy' },
        { x: 3.0, y: 0, z: -85.5, type: 'rifleman' },
        { x: 5.6, y: 0, z: -87.8, type: 'heavy' },
        { x: -4.6, y: 0, z: -86.8, type: 'flanker' },
        { x: 0.4, y: 0, z: -89.2, type: 'commander' },
        { x: -5.4, y: 0, z: -91.2, type: 'rifleman' },
        { x: 3.8, y: 0, z: -90.6, type: 'flanker' },
        { x: 0.2, y: 0, z: -94.2, type: 'rifleman' }
      ]
    ];

    // Trapped Lagos civilians to rescue (Sector 2 & Sector 3)
    civilians.push(
      { id: 'civ1', sector: 1, name: 'OVERPASS CIVILIAN', x: -10.2, y: 0, z: -35.8, yaw: 0.9, rescued: false, safeTimer: 0, flinchTimer: 0 },
      { id: 'civ2', sector: 2, name: 'ALAUSA STAFF MEMBER', x: -9.8, y: 0, z: -76.2, yaw: 1.1, rescued: false, safeTimer: 0, flinchTimer: 0 }
    );

    // Scarce tactical field medkits & ballistic armor plates placed behind cover
    initialPickups.push(
      { kind: 'armor', x: 3.8, y: 0, z: -4.2 },
      { kind: 'medkit', x: -0.5, y: 0, z: -43.8 },
      { kind: 'armor', x: 0.5, y: 0, z: -85.2 }
    );

    return {
      staticItems,
      decals,
      lightShafts,
      colliders,
      firePoints,
      caches,
      barrels,
      groundSmoke,
      dynamicLights,
      sectorSpawns,
      slots,
      civilians,
      initialPickups,
      extraction: { x: 0, y: 1.5, z: -97 }
    };
  }

  // =========================================================================
  // ACT IV: INSIDE LAGOS STATE GOVERNMENT HOUSE (ALAUSA) — GRAND INTERIOR
  // =========================================================================
  function buildInteriorLevel() {
    const staticItems = [];
    const decals = [];
    const lightShafts = [];
    const colliders = [];
    const firePoints = [];
    const caches = [];
    const barrels = [];
    const groundSmoke = [];
    const dynamicLights = [];
    const slots = { danfo: [], technical: [], fireDrums: [], kiosks: [] };
    const civilians = [];
    const initialPickups = [];

    function addPart(opts) {
      const m = Mat4.create();
      Mat4.fromTRS(
        m,
        opts.x || 0, opts.y || 0, opts.z || 0,
        opts.rx || 0, opts.ry || 0, opts.rz || 0,
        opts.sx ?? 1, opts.sy ?? 1, opts.sz ?? 1
      );
      const item = {
        model: m,
        mesh: opts.mesh || 'box',
        tex: opts.tex || 'white',
        color: opts.color || [1, 1, 1],
        emissive: opts.emissive || [0, 0, 0],
        rough: opts.rough ?? 0.68,
        metal: opts.metal ?? 0.08,
        bump: opts.bump ?? 0.22,
        uvX: opts.uvX || 1,
        uvY: opts.uvY || 1,
        castShadow: opts.castShadow !== false,
        noShadowRecv: !!opts.noShadowRecv,
        tag: opts.tag || null
      };
      staticItems.push(item);
      return item;
    }

    function addCollider(cx, cy, cz, sx, sy, sz, isCover = false, tag = null, bulletPass = false) {
      colliders.push({
        minX: cx - sx * 0.5, maxX: cx + sx * 0.5,
        minY: cy - sy * 0.5, maxY: cy + sy * 0.5,
        minZ: cz - sz * 0.5, maxZ: cz + sz * 0.5,
        isCover, active: true, tag, bulletPass
      });
    }

    function addDecal(x, z, sx, sz, ry = 0, alpha = 0.55) {
      const m = Mat4.create();
      Mat4.fromTRS(m, x, 0.025, z, 0, ry, 0, sx, 1, sz);
      decals.push({ model: m, alpha });
    }

    // Polished cream marble grand hall floor (x: -13..13, z: -56..14)
    addPart({ mesh: 'plane', tex: 'concrete', color: [0.92, 0.90, 0.84], x: 0, y: 0, z: -21, sx: 28, sy: 1, sz: 74, uvX: 12, uvY: 28, rough: 0.28, metal: 0.12, castShadow: false });
    // Ceremonial Nigerian-green & deep-crimson carpet runner leading north to Governor's Chamber
    addPart({ mesh: 'box', tex: 'sandbag', color: [0.56, 0.10, 0.10], x: 0, y: 0.014, z: -20, sx: 3.4, sy: 0.02, sz: 62, uvX: 2, uvY: 20, rough: 0.92, castShadow: false });
    addPart({ mesh: 'box', tex: 'white', color: [0.84, 0.68, 0.22], x: -1.78, y: 0.015, z: -20, sx: 0.16, sy: 0.022, sz: 62, rough: 0.5, castShadow: false });
    addPart({ mesh: 'box', tex: 'white', color: [0.84, 0.68, 0.22], x: 1.78, y: 0.015, z: -20, sx: 0.16, sy: 0.022, sz: 62, rough: 0.5, castShadow: false });

    // Coffered ceiling + Nigerian green molding trim
    addPart({ mesh: 'box', tex: 'concrete', color: [0.90, 0.88, 0.82], x: 0, y: 8.4, z: -21, sx: 28, sy: 0.6, sz: 74, rough: 0.72, castShadow: false });
    for (let z = 6; z >= -48; z -= 9) {
      addPart({ mesh: 'box', tex: 'white', color: [0.08, 0.42, 0.24], x: 0, y: 7.95, z, sx: 26, sy: 0.35, sz: 0.65, rough: 0.55, castShadow: false });
      // Chandelier / ceiling light fixture + warm interior dynamic light
      addPart({ mesh: 'cylLow', tex: 'steel', color: [0.82, 0.68, 0.28], x: 0, y: 7.35, z: z - 4.5, sx: 0.14, sy: 1.1, sz: 0.14, metal: 0.85, rough: 0.28, castShadow: false });
      addPart({ mesh: 'sphere', tex: 'white', color: [1.0, 0.94, 0.78], emissive: [2.2, 1.85, 1.15], x: 0, y: 6.75, z: z - 4.5, sx: 1.1, sy: 0.55, sz: 1.1, castShadow: false });
      dynamicLights.push({ x: 0, y: 6.2, z: z - 4.5, r: 1.0, g: 0.90, b: 0.72, intensity: 2.3, radius: 18, baseIntensity: 2.3, flicker: 0.04 });
    }

    // Exterior enclosure walls (cream neoclassical panels with green wainscot)
    for (const side of [-1, 1]) {
      const wx = side * 12.6;
      addPart({ mesh: 'box', tex: 'govtHouse', color: [0.98, 0.96, 0.90], x: wx, y: 4.2, z: -21, sx: 1.0, sy: 8.6, sz: 74, uvX: 1, uvY: 1, rough: 0.68, castShadow: false });
      addPart({ mesh: 'box', tex: 'white', color: [0.08, 0.42, 0.24], x: side * 12.05, y: 0.9, z: -21, sx: 0.16, sy: 1.8, sz: 72, rough: 0.55, castShadow: false });
      addCollider(wx, 4.0, -21, 1.2, 8.2, 74, true, null, true);
      // Tall wall flags & framed executive portraits spacing
      for (let fz = -4; fz >= -44; fz -= 10) {
        addPart({ mesh: 'box', tex: 'white', color: [0.08, 0.52, 0.28], x: side * 11.9, y: 4.6, z: fz, sx: 0.12, sy: 2.6, sz: 1.8, rough: 0.78, castShadow: false });
        addPart({ mesh: 'box', tex: 'white', color: [0.96, 0.96, 0.94], x: side * 11.88, y: 4.6, z: fz, sx: 0.13, sy: 2.58, sz: 0.62, rough: 0.78, castShadow: false });
      }
    }
    // South entry double doors (behind player)
    addPart({ mesh: 'box', tex: 'wood', color: [0.34, 0.20, 0.12], x: 0, y: 4.2, z: 14.5, sx: 26, sy: 8.6, sz: 1.2, rough: 0.65, castShadow: false });
    addCollider(0, 4.0, 14.5, 26, 8.2, 1.4, true, null, true);
    // North Executive Chamber rear wall + grand Nigerian State House emblem strip
    addPart({ mesh: 'box', tex: 'govtHouse', color: [0.98, 0.96, 0.90], x: 0, y: 4.2, z: -55.8, sx: 26, sy: 8.6, sz: 1.2, rough: 0.62, castShadow: false });
    addPart({ mesh: 'box', tex: 'white', color: [0.08, 0.44, 0.24], x: 0, y: 5.0, z: -55.0, sx: 11.2, sy: 2.0, sz: 0.25, rough: 0.5, castShadow: false });
    addPart({ mesh: 'box', tex: 'white', color: [0.95, 0.95, 0.92], x: 0, y: 5.0, z: -54.9, sx: 3.6, sy: 1.98, sz: 0.26, rough: 0.5, castShadow: false });
    addPart({ mesh: 'box', tex: 'white', color: [0.85, 0.68, 0.20], x: 0, y: 6.1, z: -54.9, sx: 11.6, sy: 0.18, sz: 0.3, rough: 0.35, metal: 0.8, castShadow: false });
    addCollider(0, 4.0, -55.8, 26, 8.2, 1.4, true, null, true);

    // Grand Marble Colonnade Pillars (great tactical indoor cover!)
    for (const px of [-6.8, 6.8]) {
      for (let pz = 0; pz >= -42; pz -= 10.5) {
        addPart({ mesh: 'cylLow', tex: 'white', color: [0.94, 0.92, 0.86], x: px, y: 4.1, z: pz, sx: 1.15, sy: 8.2, sz: 1.15, rough: 0.42, metal: 0.08 });
        addPart({ mesh: 'box', tex: 'concrete', color: [0.82, 0.78, 0.70], x: px, y: 0.35, z: pz, sx: 1.45, sy: 0.7, sz: 1.45, rough: 0.5 });
        addDecal(px, pz, 2.2, 2.2, 0, 0.55);
        addCollider(px, 4.0, pz, 1.32, 8.0, 1.32, true);
      }
    }

    // Security desks, marble planters, overturned conference tables & sofas (tactical cover!)
    function addDeskCover(x, z, ry = 0, w = 3.2, h = 1.15, color = [0.38, 0.23, 0.13]) {
      addPart({ mesh: 'box', tex: 'wood', color, x, y: h * 0.5, z, ry, sx: w, sy: h, sz: 1.05, rough: 0.58, bump: 0.2 });
      addPart({ mesh: 'box', tex: 'white', color: [0.84, 0.70, 0.26], x, y: h + 0.03, z, ry, sx: w + 0.1, sy: 0.06, sz: 1.12, rough: 0.4, metal: 0.4 });
      addDecal(x, z, w + 0.6, 1.6, ry, 0.62);
      const ex = Math.abs(Math.cos(ry)) * w + Math.abs(Math.sin(ry)) * 1.05;
      const ez = Math.abs(Math.cos(ry)) * 1.05 + Math.abs(Math.sin(ry)) * w;
      addCollider(x, h * 0.5, z, ex, h + 0.04, ez, true);
    }

    addDeskCover(-2.8, 1.5, 0.12, 3.0, 1.12);
    addDeskCover(3.2, -3.5, -0.14, 3.2, 1.12);
    addDeskCover(-3.4, -12.8, 0.08, 3.4, 1.16);
    addDeskCover(3.4, -18.5, -0.10, 3.2, 1.16);
    addDeskCover(0.0, -26.2, 0.0, 4.0, 1.16, [0.30, 0.20, 0.12]);
    addDeskCover(-4.2, -34.5, 0.22, 3.2, 1.14);
    addDeskCover(4.2, -36.5, -0.22, 3.2, 1.14);
    addDeskCover(-2.2, -45.5, 0.14, 2.8, 1.12);
    addDeskCover(2.4, -45.5, -0.14, 2.8, 1.12);

    // The Governor's EMPTY Executive Desk on raised dais at the north chamber!
    addPart({ mesh: 'box', tex: 'concrete', color: [0.86, 0.82, 0.74], x: 0, y: 0.18, z: -50.8, sx: 11.5, sy: 0.36, sz: 5.8, rough: 0.4 });
    addDeskCover(0, -50.4, 0, 3.8, 1.18, [0.24, 0.13, 0.08]);
    // Empty leather executive chair pushed askew (visual clue of hurried abduction!)
    addPart({ mesh: 'box', tex: 'steel', color: [0.14, 0.14, 0.16], x: 0.55, y: 0.88, z: -52.2, ry: 0.65, sx: 0.78, sy: 1.05, sz: 0.65, rough: 0.5 });
    // Glowing yellow intel dossier left on the desk!
    addPart({ mesh: 'box', tex: 'white', color: [0.95, 0.84, 0.42], emissive: [1.1, 0.85, 0.25], x: -0.45, y: 1.24, z: -50.3, ry: -0.22, sx: 0.48, sy: 0.05, sz: 0.36, castShadow: false });

    // Ground haze for cinematic gunshot atmosphere
    groundSmoke.push(
      { x: 0, y: 0.4, z: -8, s: 2.2 },
      { x: -3, y: 0.4, z: -24, s: 2.4 },
      { x: 3, y: 0.4, z: -38, s: 2.6 },
      { x: 0, y: 0.4, z: -48, s: 2.4 }
    );

    // Scarce medkit & armor plates tucked behind security desks
    initialPickups.push(
      { kind: 'armor', x: 3.2, y: 0, z: -2.0 },
      { kind: 'medkit', x: 0.0, y: 0, z: -24.7 },
      { kind: 'armor', x: -4.2, y: 0, z: -33.0 }
    );

    // 16 Heavy Interior Insurgents defending the empty Governor's Chamber!
    const interiorSpawns = [
      // Lobby wave (6)
      { x: -2.8, y: 0, z: -2.2, type: 'rifleman' },
      { x: 2.8, y: 0, z: -6.8, type: 'flanker' },
      { x: -4.8, y: 0, z: -8.5, type: 'rifleman' },
      { x: 4.5, y: 0, z: -13.5, type: 'flanker' },
      { x: -1.6, y: 0, z: -16.8, type: 'heavy' },
      { x: 1.2, y: 0, z: -20.4, type: 'rifleman' },
      // Grand Hall mid-section (5)
      { x: -4.6, y: 0, z: -24.0, type: 'flanker' },
      { x: 4.8, y: 0, z: -26.5, type: 'heavy' },
      { x: -1.4, y: 0, z: -30.5, type: 'rifleman' },
      { x: 2.6, y: 0, z: -32.2, type: 'rifleman' },
      { x: -5.2, y: 0, z: -38.5, type: 'flanker' },
      // Executive Chamber final guard (5 incl. Commander holding the empty desk!)
      { x: 4.6, y: 0, z: -40.2, type: 'heavy' },
      { x: -2.6, y: 0, z: -43.0, type: 'rifleman' },
      { x: 2.8, y: 0, z: -43.5, type: 'flanker' },
      { x: -4.0, y: 0, z: -48.5, type: 'rifleman' },
      { x: 0.0, y: 0.36, z: -48.4, type: 'commander' }
    ];

    return {
      isInterior: true,
      staticItems,
      decals,
      lightShafts,
      colliders,
      firePoints,
      caches,
      barrels,
      groundSmoke,
      dynamicLights,
      sectorSpawns: [interiorSpawns],
      slots,
      civilians,
      initialPickups,
      extraction: { x: 0, y: 1.4, z: -50.4 }
    };
  }

  // =========================================================================
  // ACT VI: SAMBISA FOREST — GOVERNOR HOSTAGE RESCUE (old_hut.glb!)
  // =========================================================================
  function buildSambisaLevel() {
    const staticItems = [];
    const decals = [];
    const lightShafts = [];
    const colliders = [];
    const firePoints = [];
    const caches = [];
    const barrels = [];
    const groundSmoke = [];
    const dynamicLights = [];
    const slots = {
      danfo: [], technical: [], fireDrums: [], kiosks: [], huts: [],
      trees: [], bushes: [], rocks: [], towers: [], armored: [], helis: []
    };
    const civilians = [];
    const initialPickups = [];

    function addPart(opts) {
      const m = Mat4.create();
      Mat4.fromTRS(
        m,
        opts.x || 0, opts.y || 0, opts.z || 0,
        opts.rx || 0, opts.ry || 0, opts.rz || 0,
        opts.sx ?? 1, opts.sy ?? 1, opts.sz ?? 1
      );
      const item = {
        model: m,
        mesh: opts.mesh || 'box',
        tex: opts.tex || 'white',
        color: opts.color || [1, 1, 1],
        emissive: opts.emissive || [0, 0, 0],
        rough: opts.rough ?? 0.88,
        metal: opts.metal ?? 0.04,
        bump: opts.bump ?? 0.42,
        uvX: opts.uvX || 1,
        uvY: opts.uvY || 1,
        castShadow: opts.castShadow !== false,
        noShadowRecv: !!opts.noShadowRecv,
        tag: opts.tag || null
      };
      staticItems.push(item);
      return item;
    }

    function addCollider(cx, cy, cz, sx, sy, sz, isCover = false, tag = null, bulletPass = false) {
      colliders.push({
        minX: cx - sx * 0.5, maxX: cx + sx * 0.5,
        minY: cy - sy * 0.5, maxY: cy + sy * 0.5,
        minZ: cz - sz * 0.5, maxZ: cz + sz * 0.5,
        isCover, active: true, tag, bulletPass
      });
    }

    function addDecal(x, z, sx, sz, ry = 0, alpha = 0.55) {
      const m = Mat4.create();
      Mat4.fromTRS(m, x, 0.025, z, 0, ry, 0, sx, 1, sz);
      decals.push({ model: m, alpha });
    }

    // Smooth northern Nigerian savanna earth & dirt footpath (zero burlap grid or sidewalk lines!)
    addPart({ mesh: 'plane', tex: 'asphalt', color: [0.68, 0.52, 0.34], x: 0, y: 0, z: -18, sx: 140, sy: 1, sz: 140, uvX: 16, uvY: 16, rough: 0.97, bump: 0.22, castShadow: false });
    addPart({ mesh: 'box', tex: 'asphalt', color: [0.80, 0.62, 0.40], x: 0, y: 0.011, z: -12, sx: 4.8, sy: 0.02, sz: 46, uvX: 2, uvY: 12, rough: 0.96, bump: 0.16, castShadow: false });

    // Invisible outer perimeter boundaries (bulletPass so distant sightlines never clip!)
    addCollider(-11.8, 3.5, -18, 1.0, 7.0, 74, true, null, true);
    addCollider(11.8, 3.5, -18, 1.0, 7.0, 74, true, null, true);
    addCollider(0, 3.5, 13.5, 26, 7.0, 1.2, true, null, true);
    addCollider(0, 3.5, -45.5, 26, 7.0, 1.2, true, null, true);

    // 100% real 3D tree.glb forest perimeter & clearing trees (zero cylinder pancake trees!)
    function addForestTree(x, z, h = 8.4, collide = false) {
      slots.trees.push({ x, z, ry: ((x * 2.1 + z * 1.3) % 6.28), h });
      addDecal(x, z, h * 0.65, h * 0.65, 0, 0.58);
      if (collide) addCollider(x, 1.8, z, 0.85, 3.6, 0.85, true);
    }

    // Perimeter forest rings (left, right, and backdrop behind hut!)
    for (let z = 11; z >= -48; z -= 6.2) {
      addForestTree(-13.2 - (Math.abs(z * 1.7) % 5.5), z, 7.6 + (Math.abs(z) % 3.2), false);
      addForestTree(13.2 + (Math.abs(z * 2.1) % 5.5), z, 7.8 + (Math.abs(z + 1) % 3.2), false);
    }
    for (let x = -12; x <= 12; x += 4.8) {
      addForestTree(x, -46.0 - (Math.abs(x * 1.3) % 4.5), 8.8 + (Math.abs(x) % 2.8), false);
    }
    addForestTree(-8.6, -7.8, 7.8, true);
    addForestTree(9.2, -20.0, 8.2, true);
    addForestTree(-9.0, -24.5, 8.0, true);

    // Real 3D tall_bush.glb undergrowth around the clearing & hut flanks
    const bushCoords = [
      [-6.8, 2.5, 2.1], [6.4, 1.8, 2.2], [-9.2, -2.5, 2.6], [8.8, -4.5, 2.5],
      [-7.2, -11.5, 2.4], [5.8, -17.5, 2.0], [-6.6, -21.2, 2.6], [7.2, -24.2, 2.3],
      [-7.8, -32.2, 2.5], [7.8, -32.2, 2.4], [-9.8, -37.5, 2.8], [9.6, -37.8, 2.6],
      [-4.2, -41.6, 2.4], [4.2, -41.6, 2.4], [-10.8, -16.5, 2.7], [10.6, -8.5, 2.5]
    ];
    for (const [bx, bz, bh] of bushCoords) {
      slots.bushes.push({ x: bx, z: bz, ry: (bx * 3.1 + bz) % 6.28, h: bh });
      addDecal(bx, bz, bh * 1.15, bh * 1.15, 0, 0.45);
    }

    // Real 3D rock.glb natural cover boulders
    const rockCoords = [
      [-5.6, -4.6, 0.4, 2.2], [5.4, -7.2, -0.5, 2.1], [-6.4, -18.6, 1.1, 2.6],
      [6.2, -25.8, 0.7, 2.3], [-7.2, -29.8, -0.8, 2.2]
    ];
    for (const [rx, rz, rry, rw] of rockCoords) {
      slots.rocks.push({ x: rx, z: rz, ry: rry, w: rw });
      addDecal(rx, rz, rw * 1.15, rw * 1.0, rry, 0.62);
      addCollider(rx, rw * 0.36, rz, rw * 0.72, rw * 0.72, rw * 0.68, true);
    }

    // Real 3D tower.glb insurgent watchtowers framing the Sambisa camp!
    slots.towers.push({ x: -9.8, z: -28.8, ry: 0.35, h: 7.4 });
    addDecal(-9.8, -28.8, 3.8, 3.8, 0.35, 0.62);
    addCollider(-9.8, 2.4, -28.8, 2.0, 4.8, 2.0, true);
    slots.towers.push({ x: 9.8, z: -31.8, ry: -0.35, h: 7.4 });
    addDecal(9.8, -31.8, 3.8, 3.8, -0.35, 0.62);
    addCollider(9.8, 2.4, -31.8, 2.0, 4.8, 2.0, true);

    // Tactical sandbag barricades & campfires
    function addSandbagWall(x, z, ry = 0, w = 3.2) {
      addPart({ mesh: 'box', tex: 'sandbag', color: [0.88, 0.78, 0.62], x, y: 0.52, z, ry, sx: w, sy: 1.04, sz: 0.78, uvX: 3, uvY: 2, rough: 0.95 });
      addDecal(x, z, w + 0.6, 1.4, ry, 0.55);
      addCollider(x, 0.52, z, Math.abs(Math.cos(ry)) > 0.7 ? w : 0.95, 1.08, Math.abs(Math.cos(ry)) > 0.7 ? 0.95 : w, true);
    }
    function addBurningDrum(x, z) {
      slots.fireDrums.push({ x, z, ry: (x * 1.7 + z) % 6.28 });
      addDecal(x, z, 1.5, 1.5, 0, 0.62);
      addCollider(x, 0.52, z, 0.72, 1.05, 0.72, true);
      firePoints.push({ x, y: 1.08, z });
      dynamicLights.push({ x, y: 1.6, z, r: 1.0, g: 0.50, b: 0.16, intensity: 2.0, radius: 11.5, baseIntensity: 2.0, flicker: 0.36 });
    }
    function addExplosiveBarrel(x, z) {
      const col = { minX: x - 0.38, maxX: x + 0.38, minY: 0, maxY: 1.1, minZ: z - 0.38, maxZ: z + 0.38, isCover: false, active: true, tag: 'barrel' };
      colliders.push(col);
      addDecal(x, z, 1.35, 1.35, 0, 0.58);
      barrels.push({ x, y: 0.52, z, ry: (x * 2.1) % 6.28, hp: 35, alive: true, collider: col, cacheId: null });
    }

    addSandbagWall(-3.2, -3.5, 0.16, 3.0);
    addSandbagWall(3.6, -9.8, -0.18, 3.2);
    addSandbagWall(-1.2, -18.2, 0.08, 3.6);
    addSandbagWall(4.2, -24.2, -0.22, 3.0);
    addBurningDrum(-5.6, -15.2);
    addBurningDrum(5.6, -27.5);
    addBurningDrum(0.0, -35.8); // Lantern/fire glow inside hut compound
    addExplosiveBarrel(2.4, -14.6);
    addExplosiveBarrel(-3.8, -24.8);
    addExplosiveBarrel(4.0, -29.8);

    // ONLY Armored Car + Helicopter in Sambisa Forest (no Hilux / Danfos / Corollas / Police cars!)
    slots.armored.push({ x: 7.4, z: -13.2, ry: -0.28 });
    slots.helis.push({ x: -7.6, z: -19.2, ry: 0.62 });

    // Main Forest Hut (old_hut.glb, rendered at 11.4m wide × 7.0m deep with OPEN 3.8m front doorway!)
    slots.huts.push({ x: 0, z: -36.0, ry: 0, targetW: 11.4 });
    addDecal(0, -36.0, 13.0, 8.6, 0, 0.72);
    // Walkable hut wall colliders (leaves center doorway x: -1.9..+1.9 wide open!)
    addCollider(-5.4, 1.9, -36.0, 0.55, 3.8, 6.8, true); // West wall
    addCollider(5.4, 1.9, -36.0, 0.55, 3.8, 6.8, true);  // East wall
    addCollider(0, 1.9, -39.4, 11.2, 3.8, 0.55, true);   // Back wall
    addCollider(-3.7, 1.9, -32.6, 3.4, 3.8, 0.55, true); // Front-left wall (door gap)
    addCollider(3.7, 1.9, -32.6, 3.4, 3.8, 0.55, true);  // Front-right wall (door gap)

    // Warm interior hut light so the Governor & inside guards are clearly readable!
    dynamicLights.push({ x: 0, y: 3.1, z: -36.8, r: 1.0, g: 0.82, b: 0.48, intensity: 3.0, radius: 14, baseIntensity: 3.0, flicker: 0.14 });

    // Drifting forest dust & campfire haze
    groundSmoke.push(
      { x: -3.5, y: 0.45, z: -12, s: 2.6 },
      { x: 3.0, y: 0.45, z: -22, s: 2.8 },
      { x: 0.0, y: 0.45, z: -34, s: 2.4 }
    );

    // The Lagos State Governor held hostage inside the Sambisa Forest hut!
    civilians.push({
      id: 'gov',
      sector: 0,
      name: 'LAGOS STATE GOVERNOR',
      x: 0.0,
      y: 0,
      z: -37.8,
      yaw: 0,
      rescued: false,
      safeTimer: 0,
      flinchTimer: 0,
      isGovernor: true
    });

    // Scarce medkit & armor plates tucked behind forest cover
    initialPickups.push(
      { kind: 'armor', x: 3.6, y: 0, z: -8.2 },
      { kind: 'medkit', x: -1.2, y: 0, z: -16.8 },
      { kind: 'armor', x: 4.2, y: 0, z: -22.6 }
    );

    // 10 Boko Haram insurgents guarding the Sambisa Forest compound outside the hut!
    // (Once cleared, breaching the hut opens the indoor finale against 8 final guards + the Governor!)
    const sambisaSpawns = [
      { x: -2.2, y: 0, z: -6.2, type: 'rifleman' },
      { x: 2.8, y: 0, z: -7.8, type: 'flanker' },
      { x: -4.2, y: 0, z: -13.2, type: 'rifleman' },
      { x: 3.6, y: 0, z: -15.4, type: 'heavy' },
      { x: -1.8, y: 0, z: -20.8, type: 'flanker' },
      { x: 4.2, y: 0, z: -22.0, type: 'rifleman' },
      { x: -4.4, y: 0, z: -26.8, type: 'rifleman' },
      { x: 2.8, y: 0, z: -27.4, type: 'flanker' },
      { x: -2.4, y: 0, z: -30.8, type: 'rifleman' },
      { x: 2.4, y: 0, z: -30.8, type: 'rifleman' }
    ];

    return {
      isSambisa: true,
      staticItems,
      decals,
      lightShafts,
      colliders,
      firePoints,
      caches,
      barrels,
      groundSmoke,
      dynamicLights,
      sectorSpawns: [sambisaSpawns],
      slots,
      civilians: [], // Governor waits inside the hut interior (buildHutInteriorLevel!)
      initialPickups,
      extraction: { x: 0, y: 1.5, z: -32.2 }
    };
  }

  // =========================================================================
  // ACT VI FINALE: INSIDE THE SAMBISA FOREST HUT (AUTHENTIC MUD & THATCH HUT!)
  // =========================================================================
  function buildHutInteriorLevel() {
    const staticItems = [];
    const decals = [];
    const lightShafts = [];
    const colliders = [];
    const firePoints = [];
    const caches = [];
    const barrels = [];
    const groundSmoke = [];
    const dynamicLights = [];
    const slots = {
      danfo: [], technical: [], fireDrums: [], kiosks: [], huts: [],
      trees: [], bushes: [], rocks: [], towers: [], armored: [], helis: []
    };
    const civilians = [];
    const initialPickups = [];

    function addPart(opts) {
      const m = Mat4.create();
      Mat4.fromTRS(
        m,
        opts.x || 0, opts.y || 0, opts.z || 0,
        opts.rx || 0, opts.ry || 0, opts.rz || 0,
        opts.sx ?? 1, opts.sy ?? 1, opts.sz ?? 1
      );
      staticItems.push({
        model: m,
        mesh: opts.mesh || 'box',
        tex: opts.tex || 'white',
        color: opts.color || [1, 1, 1],
        emissive: opts.emissive || [0, 0, 0],
        rough: opts.rough ?? 0.94,
        metal: opts.metal ?? 0.02,
        bump: opts.bump ?? 0.25,
        uvX: opts.uvX || 1,
        uvY: opts.uvY || 1,
        castShadow: opts.castShadow !== false,
        noShadowRecv: !!opts.noShadowRecv,
        tag: opts.tag || null
      });
    }

    function addCollider(cx, cy, cz, sx, sy, sz, isCover = false, tag = null, bulletPass = false) {
      colliders.push({
        minX: cx - sx * 0.5, maxX: cx + sx * 0.5,
        minY: cy - sy * 0.5, maxY: cy + sy * 0.5,
        minZ: cz - sz * 0.5, maxZ: cz + sz * 0.5,
        isCover, active: true, tag, bulletPass
      });
    }

    function addDecal(x, z, sx, sz, ry = 0, alpha = 0.55) {
      const m = Mat4.create();
      Mat4.fromTRS(m, x, 0.025, z, 0, ry, 0, sx, 1, sz);
      decals.push({ model: m, alpha });
    }

    // Intimate packed red-clay earthen floor (width 11m, depth 13m: x -5.5..5.5, z -7.2..5.8)
    addPart({ mesh: 'plane', tex: 'asphalt', color: [0.58, 0.39, 0.24], x: 0, y: 0, z: -0.7, sx: 12.6, sy: 1, sz: 14.5, uvX: 6, uvY: 7, rough: 0.97, bump: 0.20, castShadow: false });

    // Woven raffia/straw floor mat where the Governor is held captive
    addPart({ mesh: 'box', tex: 'sandbag', color: [0.78, 0.63, 0.38], x: 0, y: 0.015, z: -5.2, sx: 3.4, sy: 0.02, sz: 2.2, uvX: 3, uvY: 2, rough: 0.96, castShadow: false });

    // Warm mud-plaster earthen walls + rustic dark-timber wall poles
    for (const side of [-1, 1]) {
      addPart({ mesh: 'box', tex: 'asphalt', color: [0.68, 0.51, 0.35], x: side * 5.6, y: 1.65, z: -0.7, sx: 0.55, sy: 3.4, sz: 14.0, uvX: 5, uvY: 2, rough: 0.96, bump: 0.28, castShadow: false });
      addCollider(side * 5.4, 1.8, -0.7, 0.7, 3.8, 14.0, true, null, true);
      for (let pz = 4.6; pz >= -6.4; pz -= 2.75) {
        addPart({ mesh: 'cylLow', tex: 'wood', color: [0.26, 0.16, 0.09], x: side * 5.24, y: 1.7, z: pz, sx: 0.22, sy: 3.45, sz: 0.22, rough: 0.94 });
      }
      // Small rustic timber-framed window shutter letting warm daylight peek in
      addPart({ mesh: 'box', tex: 'white', color: [0.98, 0.86, 0.62], emissive: [1.4, 1.05, 0.55], x: side * 5.30, y: 1.95, z: -2.0, sx: 0.08, sy: 0.72, sz: 0.95, castShadow: false });
      addPart({ mesh: 'box', tex: 'wood', color: [0.24, 0.14, 0.08], x: side * 5.27, y: 1.95, z: -2.0, sx: 0.10, sy: 0.08, sz: 1.02, castShadow: false });
    }
    // Back mud wall behind the Governor & rustic wooden front doorway wall behind player
    addPart({ mesh: 'box', tex: 'asphalt', color: [0.64, 0.48, 0.33], x: 0, y: 1.65, z: -7.2, sx: 12.2, sy: 3.4, sz: 0.65, uvX: 4, uvY: 2, rough: 0.96, bump: 0.28, castShadow: false });
    addPart({ mesh: 'box', tex: 'asphalt', color: [0.64, 0.48, 0.33], x: 0, y: 3.85, z: -7.2, sx: 6.4, sy: 1.5, sz: 0.6, rough: 0.96, castShadow: false });
    addCollider(0, 1.8, -7.0, 12.2, 4.0, 0.9, true, null, true);
    addPart({ mesh: 'box', tex: 'wood', color: [0.26, 0.16, 0.10], x: 0, y: 2.0, z: 5.9, sx: 12.2, sy: 4.4, sz: 0.65, rough: 0.92, castShadow: false });
    addCollider(0, 1.8, 5.7, 12.2, 4.0, 0.9, true, null, true);

    // Pitched thatched straw roof + rough dark-timber ridge pole & sloping rafters
    addPart({ mesh: 'box', tex: 'sandbag', color: [0.58, 0.45, 0.26], x: -2.95, y: 3.92, z: -0.7, rz: 0.34, sx: 6.8, sy: 0.24, sz: 14.4, uvX: 4, uvY: 6, rough: 0.98, castShadow: false });
    addPart({ mesh: 'box', tex: 'sandbag', color: [0.58, 0.45, 0.26], x: 2.95, y: 3.92, z: -0.7, rz: -0.34, sx: 6.8, sy: 0.24, sz: 14.4, uvX: 4, uvY: 6, rough: 0.98, castShadow: false });
    addPart({ mesh: 'cylLow', tex: 'wood', color: [0.24, 0.14, 0.08], x: 0, y: 4.78, z: -0.7, rx: Math.PI * 0.5, sx: 0.24, sy: 14.2, sz: 0.24, rough: 0.94, castShadow: false });
    for (let rz = 4.6; rz >= -6.4; rz -= 2.75) {
      addPart({ mesh: 'cylLow', tex: 'wood', color: [0.26, 0.16, 0.09], x: -2.7, y: 3.72, z: rz, rz: 1.24, sx: 0.14, sy: 5.8, sz: 0.14, rough: 0.94, castShadow: false });
      addPart({ mesh: 'cylLow', tex: 'wood', color: [0.26, 0.16, 0.09], x: 2.7, y: 3.72, z: rz, rz: -1.24, sx: 0.14, sy: 5.8, sz: 0.14, rough: 0.94, castShadow: false });
    }

    // Hanging oil lantern from central ridge beam casting warm flickering hut glow
    addPart({ mesh: 'cylLow', tex: 'steel', color: [0.18, 0.18, 0.18], x: 0, y: 4.18, z: -1.8, sx: 0.05, sy: 1.0, sz: 0.05, castShadow: false });
    addPart({ mesh: 'sphere', tex: 'white', color: [1.0, 0.80, 0.42], emissive: [3.0, 1.8, 0.6], x: 0, y: 3.55, z: -1.8, sx: 0.34, sy: 0.40, sz: 0.34, castShadow: false });
    dynamicLights.push({ x: 0, y: 3.3, z: -1.8, r: 1.0, g: 0.72, b: 0.36, intensity: 3.4, radius: 13.5, baseIntensity: 3.4, flicker: 0.18 });
    // Faint warm ember hearth on the side floor
    addPart({ mesh: 'cylLow', tex: 'wood', color: [0.24, 0.12, 0.06], x: 0, y: 0.08, z: -0.6, ry: 0.4, rx: 1.5, sx: 0.14, sy: 0.85, sz: 0.14, rough: 0.95, castShadow: false });
    addPart({ mesh: 'cylLow', tex: 'wood', color: [0.20, 0.10, 0.05], x: 0.1, y: 0.08, z: -0.6, ry: -0.7, rx: 1.5, sx: 0.14, sy: 0.80, sz: 0.14, rough: 0.95, castShadow: false });
    firePoints.push({ x: 0, y: 0.22, z: -0.6 });
    dynamicLights.push({ x: 0, y: 0.55, z: -0.6, r: 1.0, g: 0.46, b: 0.14, intensity: 1.8, radius: 8.0, baseIntensity: 1.8, flicker: 0.35 });

    groundSmoke.push({ x: 0, y: 0.35, z: -1.0, s: 1.6 });

    // Subtle sunlit shafts peeking through the side hut windows
    lightShafts.push({ model: Mat4.fromTRS(Mat4.create(), -3.6, 1.4, -2.0, 0.08, 0.15, -0.58, 1.4, 3.2, 1), r: 1.0, g: 0.86, b: 0.58, alpha: 0.14 });
    lightShafts.push({ model: Mat4.fromTRS(Mat4.create(), 3.6, 1.4, -2.0, 0.08, -0.15, 0.58, 1.4, 3.2, 1), r: 1.0, g: 0.86, b: 0.58, alpha: 0.14 });

    // The Lagos State Governor held captive on the woven mat at the back of the hut!
    civilians.push({
      id: 'gov',
      sector: 0,
      name: 'LAGOS STATE GOVERNOR',
      x: 0.0,
      y: 0,
      z: -5.4,
      yaw: 0,
      rescued: false,
      safeTimer: 0,
      flinchTimer: 0,
      isGovernor: true
    });

    // ONLY 2 final soldiers inside the hut (clean open sightline, ZERO boxes to hide behind!)
    const hutSpawns = [
      { x: -2.2, y: 0, z: -3.2, type: 'rifleman' },
      { x: 2.2, y: 0, z: -3.4, type: 'commander' }
    ];

    return {
      isHutInterior: true,
      staticItems,
      decals,
      lightShafts,
      colliders,
      firePoints,
      caches,
      barrels,
      groundSmoke,
      dynamicLights,
      sectorSpawns: [hutSpawns],
      slots,
      civilians,
      initialPickups,
      extraction: { x: 0, y: 1.2, z: -5.4 }
    };
  }

  window.NO = window.NO || {};
  window.NO.buildLevel = buildLevel;
  window.NO.buildInteriorLevel = buildInteriorLevel;
  window.NO.buildSambisaLevel = buildSambisaLevel;
  window.NO.buildHutInteriorLevel = buildHutInteriorLevel;
})();
