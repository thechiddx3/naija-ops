/* Naija Ops - Procedural Canvas Texture Generator (Lagos Mainland) */
(function () {
  'use strict';

  function seededRand(seed) {
    let s = seed >>> 0;
    return () => {
      s = (s * 1664525 + 1013904223) >>> 0;
      return s / 4294967296;
    };
  }

  function makeCanvas(w, h) {
    const c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    return c;
  }

  function addNoise(ctx, w, h, amt, seed = 1, mono = true) {
    const img = ctx.getImageData(0, 0, w, h);
    const d = img.data;
    const rng = seededRand(seed);
    for (let i = 0; i < d.length; i += 4) {
      const n = (rng() - 0.5) * amt;
      if (mono) {
        d[i] = Math.max(0, Math.min(255, d[i] + n));
        d[i + 1] = Math.max(0, Math.min(255, d[i + 1] + n));
        d[i + 2] = Math.max(0, Math.min(255, d[i + 2] + n));
      } else {
        d[i] = Math.max(0, Math.min(255, d[i] + (rng() - 0.5) * amt));
        d[i + 1] = Math.max(0, Math.min(255, d[i + 1] + (rng() - 0.5) * amt));
        d[i + 2] = Math.max(0, Math.min(255, d[i + 2] + (rng() - 0.5) * amt));
      }
    }
    ctx.putImageData(img, 0, 0);
  }

  function addGrimeStreaks(ctx, w, h, count, color, seed = 11) {
    const rng = seededRand(seed);
    for (let i = 0; i < count; i++) {
      const x = rng() * w;
      const len = h * (0.15 + rng() * 0.65);
      const rw = 2 + rng() * 14;
      const g = ctx.createLinearGradient(x, 0, x, len);
      g.addColorStop(0, color);
      g.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = g;
      ctx.fillRect(x, 0, rw, len);
    }
  }

  function createTextures() {
    const out = {};

    // 1. White fallback
    {
      const c = makeCanvas(4, 4);
      const ctx = c.getContext('2d');
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, 4, 4);
      out.white = { canvas: c, repeat: true };
    }

    // 2. Lagos Asphalt Road (with double yellow center lines, white lane dashes, cracks, dirt)
    {
      const w = 512, h = 512;
      const c = makeCanvas(w, h);
      const ctx = c.getContext('2d');
      ctx.fillStyle = '#26292c';
      ctx.fillRect(0, 0, w, h);

      // Subtle tire track darkening
      const tr = seededRand(42);
      ctx.fillStyle = 'rgba(12,13,15,0.28)';
      ctx.fillRect(72, 0, 38, h);
      ctx.fillRect(142, 0, 38, h);
      ctx.fillRect(332, 0, 38, h);
      ctx.fillRect(402, 0, 38, h);

      // Dusty ochre sand drifts along edges (iconic Lagos road edge!)
      for (let i = 0; i < 65; i++) {
        const x = tr() < 0.5 ? tr() * 145 : w - tr() * 145;
        const y = tr() * h;
        const r = 20 + tr() * 54;
        const g = ctx.createRadialGradient(x, y, 2, x, y, r);
        g.addColorStop(0, 'rgba(164,132,90,0.44)');
        g.addColorStop(1, 'rgba(164,132,90,0)');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(x, y, r, 0, Math.PI * 2);
        ctx.fill();
      }

      // Oil stains & wet patches
      for (let i = 0; i < 22; i++) {
        const x = 60 + tr() * (w - 120);
        const y = tr() * h;
        const r = 12 + tr() * 34;
        const g = ctx.createRadialGradient(x, y, 1, x, y, r);
        g.addColorStop(0, 'rgba(12,14,17,0.45)');
        g.addColorStop(1, 'rgba(12,14,17,0)');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(x, y, r, 0, Math.PI * 2);
        ctx.fill();
      }

      // Aggregate noise
      addNoise(ctx, w, h, 28, 77);

      // Asphalt cracks
      ctx.strokeStyle = 'rgba(10,11,13,0.65)';
      ctx.lineWidth = 1.6;
      for (let i = 0; i < 16; i++) {
        let x = tr() * w, y = tr() * h;
        ctx.beginPath();
        ctx.moveTo(x, y);
        for (let s = 0; s < 6; s++) {
          x += (tr() - 0.5) * 44;
          y += (tr() - 0.5) * 44;
          ctx.lineTo(x, y);
        }
        ctx.stroke();
      }

      // Double yellow center line (faded worn paint)
      ctx.fillStyle = 'rgba(202, 152, 58, 0.72)';
      ctx.fillRect(w * 0.5 - 11, 0, 7, h);
      ctx.fillRect(w * 0.5 + 4, 0, 7, h);

      // Dashed white lane lines
      ctx.fillStyle = 'rgba(206, 206, 198, 0.62)';
      for (let y = 18; y < h; y += 128) {
        ctx.fillRect(w * 0.23, y, 8, 66);
        ctx.fillRect(w * 0.77 - 8, y, 8, 66);
      }

      // Subtle wear speckles over painted lines
      for (let i = 0; i < 550; i++) {
        ctx.fillStyle = tr() < 0.7 ? 'rgba(38,41,44,0.55)' : 'rgba(120,104,80,0.3)';
        const lx = w * 0.5 - 14 + tr() * 28;
        ctx.fillRect(lx, tr() * h, 2 + tr() * 4, 2 + tr() * 5);
      }

      out.road = { canvas: c, repeat: true };
    }

    // 3. Weathered Concrete (bridge pillars, Jersey barriers, sidewalks)
    {
      const w = 256, h = 256;
      const c = makeCanvas(w, h);
      const ctx = c.getContext('2d');
      ctx.fillStyle = '#5c5b55';
      ctx.fillRect(0, 0, w, h);
      addGrimeStreaks(ctx, w, h, 30, 'rgba(32,29,24,0.35)', 23);
      addGrimeStreaks(ctx, w, h, 14, 'rgba(92,68,40,0.20)', 59);
      addNoise(ctx, w, h, 30, 88);
      // Formwork seam lines
      ctx.strokeStyle = 'rgba(28,28,26,0.35)';
      ctx.lineWidth = 2;
      ctx.strokeRect(1, 1, w - 2, h - 2);
      ctx.beginPath();
      ctx.moveTo(0, h * 0.5); ctx.lineTo(w, h * 0.5);
      ctx.stroke();
      out.concrete = { canvas: c, repeat: true };
    }

    // 4. Dark Rusted Steel (overpass girders, truss, railings)
    {
      const w = 256, h = 256;
      const c = makeCanvas(w, h);
      const ctx = c.getContext('2d');
      ctx.fillStyle = '#25292d';
      ctx.fillRect(0, 0, w, h);
      const rng = seededRand(99);
      // Rust patches
      for (let i = 0; i < 45; i++) {
        const x = rng() * w, y = rng() * h, r = 8 + rng() * 34;
        const g = ctx.createRadialGradient(x, y, 2, x, y, r);
        g.addColorStop(0, 'rgba(92,50,28,0.45)');
        g.addColorStop(1, 'rgba(92,50,28,0)');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(x, y, r, 0, Math.PI * 2);
        ctx.fill();
      }
      // Rivet rows
      ctx.fillStyle = 'rgba(14,16,18,0.8)';
      for (let x = 12; x < w; x += 24) {
        ctx.beginPath(); ctx.arc(x, 14, 3, 0, Math.PI * 2); ctx.fill();
        ctx.beginPath(); ctx.arc(x, h - 14, 3, 0, Math.PI * 2); ctx.fill();
      }
      ctx.fillStyle = 'rgba(120,126,132,0.22)';
      for (let x = 12; x < w; x += 24) {
        ctx.beginPath(); ctx.arc(x - 1, 13, 1.5, 0, Math.PI * 2); ctx.fill();
      }
      addNoise(ctx, w, h, 24, 102);
      out.steel = { canvas: c, repeat: true };
    }

    // 5. Lagos Yellow/Black Painted Curb
    {
      const w = 256, h = 64;
      const c = makeCanvas(w, h);
      const ctx = c.getContext('2d');
      for (let x = 0; x < w; x += 64) {
        ctx.fillStyle = (x / 64) % 2 === 0 ? '#c89b2b' : '#1b1d1e';
        ctx.fillRect(x, 0, 64, h);
      }
      addNoise(ctx, w, h, 36, 131);
      addGrimeStreaks(ctx, w, h, 22, 'rgba(40,34,26,0.45)', 135);
      out.curb = { canvas: c, repeat: true };
    }

    // 6. Gritty Urban Building Facade A (weathered dark brick/stucco - left Lagos overpass building)
    {
      const w = 512, h = 512;
      const c = makeCanvas(w, h);
      const ctx = c.getContext('2d');
      const rng = seededRand(204);
      ctx.fillStyle = '#4e3c31';
      ctx.fillRect(0, 0, w, h);

      // Horizontal courses / plaster patches
      for (let y = 0; y < h; y += 16) {
        ctx.fillStyle = y % 32 === 0 ? 'rgba(30,22,18,0.18)' : 'rgba(110,88,68,0.08)';
        ctx.fillRect(0, y, w, 2);
      }
      addGrimeStreaks(ctx, w, h, 50, 'rgba(20,17,15,0.38)', 208);

      // Floor bands & windows (4 cols x 4 rows)
      const cols = 4, rows = 4;
      const cw = w / cols, rh = h / rows;
      for (let r = 0; r < rows; r++) {
        // Ledge band
        ctx.fillStyle = '#2d2824';
        ctx.fillRect(0, r * rh + rh - 10, w, 10);

        for (let col = 0; col < cols; col++) {
          const wx = col * cw + 22;
          const wy = r * rh + 24;
          const ww = cw - 44;
          const wh = rh - 52;

          // Window frame recess
          ctx.fillStyle = '#1b1a19';
          ctx.fillRect(wx - 4, wy - 4, ww + 8, wh + 8);

          // Ground floor shop shutters?
          if (r === rows - 1) {
            ctx.fillStyle = col % 2 === 0 ? '#3f4946' : '#5e4c36';
            ctx.fillRect(wx, wy, ww, wh + 18);
            ctx.strokeStyle = 'rgba(0,0,0,0.45)';
            ctx.lineWidth = 2;
            for (let sy = wy + 6; sy < wy + wh + 18; sy += 7) {
              ctx.beginPath(); ctx.moveTo(wx, sy); ctx.lineTo(wx + ww, sy); ctx.stroke();
            }
          } else {
            // Window glass (mostly dark dusty teal, occasional dim warm interior glow)
            const lit = rng() < 0.22;
            ctx.fillStyle = lit ? '#8e6234' : '#182226';
            ctx.fillRect(wx, wy, ww, wh);
            // Mullions
            ctx.fillStyle = '#2e2a27';
            ctx.fillRect(wx + ww * 0.5 - 2, wy, 4, wh);
            ctx.fillRect(wx, wy + wh * 0.48, ww, 4);
            // AC unit occasionally
            if (rng() < 0.35) {
              ctx.fillStyle = '#686a68';
              ctx.fillRect(wx + ww - 26, wy + wh - 18, 24, 16);
              ctx.fillStyle = '#262828';
              ctx.fillRect(wx + ww - 22, wy + wh - 14, 10, 10);
            }
          }
        }
      }
      addNoise(ctx, w, h, 24, 211);
      out.buildingA = { canvas: c, repeat: true };
    }

    // 7. Lagos Commercial Building Facade B (dusty ochre/cream/green painted plaster)
    {
      const w = 512, h = 512;
      const c = makeCanvas(w, h);
      const ctx = c.getContext('2d');
      const rng = seededRand(307);
      ctx.fillStyle = '#8b7a5d';
      ctx.fillRect(0, 0, w, h);

      // Painted ground floor green stripe (very Lagos!)
      ctx.fillStyle = '#2a5640';
      ctx.fillRect(0, h * 0.72, w, h * 0.28);
      ctx.fillStyle = '#c4962c';
      ctx.fillRect(0, h * 0.70, w, 12);

      addGrimeStreaks(ctx, w, h, 60, 'rgba(38,32,24,0.34)', 311);

      const cols = 4, rows = 4;
      const cw = w / cols, rh = h / rows;
      for (let r = 0; r < rows; r++) {
        ctx.fillStyle = '#53493a';
        ctx.fillRect(0, r * rh + rh - 8, w, 8);
        for (let col = 0; col < cols; col++) {
          const wx = col * cw + 24;
          const wy = r * rh + 22;
          const ww = cw - 48;
          const wh = rh - 48;
          ctx.fillStyle = '#262320';
          ctx.fillRect(wx - 3, wy - 3, ww + 6, wh + 6);
          if (r === rows - 1) {
            ctx.fillStyle = '#4c4f50';
            ctx.fillRect(wx, wy, ww, wh + 18);
            ctx.fillStyle = 'rgba(0,0,0,0.4)';
            for (let sy = wy + 5; sy < wy + wh + 18; sy += 6) ctx.fillRect(wx, sy, ww, 2);
          } else {
            ctx.fillStyle = rng() < 0.2 ? '#986c36' : '#1b262a';
            ctx.fillRect(wx, wy, ww, wh);
            ctx.fillStyle = '#3c3730';
            ctx.fillRect(wx + ww * 0.5 - 2, wy, 4, wh);
            ctx.fillRect(wx, wy + wh * 0.5, ww, 3);
            // Security burglar bars
            ctx.fillStyle = 'rgba(20,20,20,0.55)';
            for (let bx = wx + 8; bx < wx + ww; bx += 11) {
              ctx.fillRect(bx, wy, 2, wh);
            }
          }
        }
      }
      addNoise(ctx, w, h, 26, 319);
      out.buildingB = { canvas: c, repeat: true };
    }

    // 8. Corrugated Zinc Fence / Roof Sheet
    {
      const w = 256, h = 256;
      const c = makeCanvas(w, h);
      const ctx = c.getContext('2d');
      ctx.fillStyle = '#4a4e50';
      ctx.fillRect(0, 0, w, h);
      for (let x = 0; x < w; x += 12) {
        const g = ctx.createLinearGradient(x, 0, x + 12, 0);
        g.addColorStop(0, '#2b2e30');
        g.addColorStop(0.5, '#686d70');
        g.addColorStop(1, '#2a2d2f');
        ctx.fillStyle = g;
        ctx.fillRect(x, 0, 12, h);
      }
      addGrimeStreaks(ctx, w, h, 35, 'rgba(98,52,24,0.42)', 401);
      addNoise(ctx, w, h, 22, 409);
      out.zinc = { canvas: c, repeat: true };
    }

    // 9. Armored UN 6x6 Truck Side Texture (desert ochre/tan + dust + "UN" stencil)
    {
      const w = 512, h = 256;
      const c = makeCanvas(w, h);
      const ctx = c.getContext('2d');
      ctx.fillStyle = '#b88a4e';
      ctx.fillRect(0, 0, w, h);
      // Lower dust grime fade
      const g = ctx.createLinearGradient(0, h * 0.45, 0, h);
      g.addColorStop(0, 'rgba(92,66,36,0)');
      g.addColorStop(1, 'rgba(72,54,32,0.68)');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, w, h);

      // Panel seams & rivets
      ctx.strokeStyle = 'rgba(42,30,16,0.58)';
      ctx.lineWidth = 3;
      ctx.strokeRect(10, 10, w - 20, h - 20);
      ctx.beginPath();
      ctx.moveTo(w * 0.34, 10); ctx.lineTo(w * 0.34, h - 10);
      ctx.moveTo(w * 0.68, 10); ctx.lineTo(w * 0.68, h - 10);
      ctx.stroke();

      // Rear door handle + vent louvers
      ctx.fillStyle = '#3a2c1c';
      for (let y = 34; y < 94; y += 9) ctx.fillRect(36, y, 74, 4);
      ctx.fillRect(w * 0.34 + 18, h * 0.48, 22, 6);

      // Iconic black stenciled "UN"
      ctx.fillStyle = 'rgba(18,16,14,0.82)';
      ctx.font = 'bold 78px Impact, Arial Black, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('UN', w * 0.51, h * 0.54);

      addGrimeStreaks(ctx, w, h, 38, 'rgba(54,38,22,0.38)', 502);
      addNoise(ctx, w, h, 26, 511);
      out.unTruck = { canvas: c, repeat: false };
    }

    // 10. Lagos Yellow Danfo Minibus Side Texture
    {
      const w = 512, h = 256;
      const c = makeCanvas(w, h);
      const ctx = c.getContext('2d');
      ctx.fillStyle = '#cfa022';
      ctx.fillRect(0, 0, w, h);

      // Signature double black Danfo stripes!
      ctx.fillStyle = '#181818';
      ctx.fillRect(0, h * 0.57, w, 16);
      ctx.fillRect(0, h * 0.66, w, 10);

      // Side windows
      for (let i = 0; i < 4; i++) {
        const wx = 28 + i * 116;
        ctx.fillStyle = '#1b2226';
        ctx.fillRect(wx, 28, 96, 86);
        ctx.strokeStyle = '#111';
        ctx.lineWidth = 4;
        ctx.strokeRect(wx, 28, 96, 86);
        // Subtle dusty reflection streak
        ctx.fillStyle = 'rgba(160,175,180,0.12)';
        ctx.beginPath();
        ctx.moveTo(wx + 12, 28);
        ctx.lineTo(wx + 44, 28);
        ctx.lineTo(wx + 24, 114);
        ctx.lineTo(wx + 4, 114);
        ctx.closePath();
        ctx.fill();
      }

      // Dust along bottom edge
      const g = ctx.createLinearGradient(0, h * 0.72, 0, h);
      g.addColorStop(0, 'rgba(84,64,38,0)');
      g.addColorStop(1, 'rgba(72,56,36,0.65)');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, w, h);

      addNoise(ctx, w, h, 24, 601);
      out.danfo = { canvas: c, repeat: false };
    }

    // 11. Weathered Wood Slats (flatbed stake truck & market crates)
    {
      const w = 256, h = 256;
      const c = makeCanvas(w, h);
      const ctx = c.getContext('2d');
      ctx.fillStyle = '#60452e';
      ctx.fillRect(0, 0, w, h);
      const rng = seededRand(701);
      for (let y = 0; y < h; y += 32) {
        const shade = (rng() - 0.5) * 24;
        ctx.fillStyle = `rgb(${96 + shade}, ${68 + shade * 0.7}, ${44 + shade * 0.5})`;
        ctx.fillRect(0, y, w, 30);
        ctx.fillStyle = '#22170f';
        ctx.fillRect(0, y + 30, w, 2);
      }
      // Subtle grain
      ctx.strokeStyle = 'rgba(34,22,12,0.22)';
      ctx.lineWidth = 1.5;
      for (let i = 0; i < 65; i++) {
        const y = rng() * h;
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(w, y + (rng() - 0.5) * 8);
        ctx.stroke();
      }
      addGrimeStreaks(ctx, w, h, 25, 'rgba(32,22,12,0.34)', 707);
      addNoise(ctx, w, h, 20, 711);
      out.wood = { canvas: c, repeat: true };
    }

    // 12. Military Ammo Crate (olive drab + yellow hazard stripe)
    {
      const w = 256, h = 256;
      const c = makeCanvas(w, h);
      const ctx = c.getContext('2d');
      ctx.fillStyle = '#3f462c';
      ctx.fillRect(0, 0, w, h);
      ctx.strokeStyle = '#202415';
      ctx.lineWidth = 12;
      ctx.strokeRect(6, 6, w - 12, h - 12);
      ctx.fillStyle = '#2a2f1d';
      ctx.fillRect(16, 118, w - 32, 20);
      ctx.fillStyle = '#c88c28';
      ctx.font = 'bold 28px Arial Black, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('AMMO • 7.62', w * 0.5, 84);
      // Hazard stripe bar
      ctx.save();
      ctx.beginPath(); ctx.rect(20, 178, w - 40, 26); ctx.clip();
      ctx.fillStyle = '#d48d1e';
      ctx.fillRect(20, 178, w - 40, 26);
      ctx.fillStyle = '#181818';
      for (let x = 0; x < w + 40; x += 28) {
        ctx.beginPath();
        ctx.moveTo(x, 178); ctx.lineTo(x + 14, 178);
        ctx.lineTo(x - 6, 204); ctx.lineTo(x - 20, 204);
        ctx.closePath(); ctx.fill();
      }
      ctx.restore();
      addNoise(ctx, w, h, 22, 801);
      out.ammoCrate = { canvas: c, repeat: false };
    }

    // 13. Lagos Highway / Overhead Bridge Signboard
    function makeSign(bg, fg, border, line1, line2, sub) {
      const w = 512, h = 128;
      const c = makeCanvas(w, h);
      const ctx = c.getContext('2d');
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, w, h);
      ctx.strokeStyle = border;
      ctx.lineWidth = 8;
      ctx.strokeRect(6, 6, w - 12, h - 12);
      const maxTextW = w - 34;
      ctx.fillStyle = fg;
      ctx.font = 'bold 42px Impact, Arial Black, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(line1, w * 0.5, sub ? 44 : 50, maxTextW);
      if (line2) {
        ctx.font = 'bold 22px Arial, sans-serif';
        ctx.fillText(line2, w * 0.5, sub ? 82 : 92, maxTextW);
      }
      if (sub) {
        ctx.fillStyle = '#f2c144';
        ctx.font = 'bold 18px Arial, sans-serif';
        ctx.fillText(sub, w * 0.5, 108, maxTextW);
      }
      addGrimeStreaks(ctx, w, h, 20, 'rgba(0,0,0,0.22)', 850);
      addNoise(ctx, w, h, 16, 860);
      return { canvas: c, repeat: false };
    }
    out.signOjuelegba = makeSign('#145638', '#f0eee6', '#e6e2d5', 'OJUELEGBA UNDERBRIDGE', 'FUNSHO WILLIAMS AVE ▲ IKORODU RD EXPRESS', null);
    out.signOshodi = makeSign('#145638', '#f0eee6', '#e6e2d5', 'IKORODU RD EXPRESS  ▲', 'OBAFEMI AWOLOWO WAY • ALAUSA SECRETARIAT', 'DEFENSE PERIMETER');
    out.signGovt = makeSign('#0e6b3a', '#ffffff', '#f2d04e', 'LAGOS STATE GOVT HOUSE', 'ALAUSA SECRETARIAT • IKEJA • NIGERIA', null);
    out.signShop1 = makeSign('#8d2922', '#f4d35e', '#f4d35e', 'LAGOS AUTO SPARES', 'OPEN • GENERATOR & TYRES', null);
    out.signShop2 = makeSign('#1c3c5a', '#ffffff', '#e8aa2e', 'IKEJA ELECTRONICS', 'PHONES • SOLAR • REPAIRS', null);
    out.signShop3 = makeSign('#c4962c', '#181818', '#181818', 'OSHODI DANFO PARK', 'BUS STOP • MARKET TERMINAL', null);

    // 24. Vibrant Lagos Blue Corrugated Zinc (signature roof/shop wall color!)
    {
      const w = 256, h = 256;
      const c = makeCanvas(w, h);
      const ctx = c.getContext('2d');
      ctx.fillStyle = '#256c8e';
      ctx.fillRect(0, 0, w, h);
      for (let x = 0; x < w; x += 12) {
        const g = ctx.createLinearGradient(x, 0, x + 12, 0);
        g.addColorStop(0, '#16455d');
        g.addColorStop(0.5, '#3b8fb3');
        g.addColorStop(1, '#16455d');
        ctx.fillStyle = g;
        ctx.fillRect(x, 0, 12, h);
      }
      addGrimeStreaks(ctx, w, h, 24, 'rgba(84,48,26,0.28)', 1501);
      addNoise(ctx, w, h, 18, 1505);
      out.zincBlue = { canvas: c, repeat: true };
    }

    // 25. Nigerian Flag (Green - White - Green)
    {
      const w = 256, h = 128;
      const c = makeCanvas(w, h);
      const ctx = c.getContext('2d');
      ctx.fillStyle = '#0f7a3c';
      ctx.fillRect(0, 0, w / 3, h);
      ctx.fillStyle = '#f2f4f0';
      ctx.fillRect(w / 3, 0, w / 3, h);
      ctx.fillStyle = '#0f7a3c';
      ctx.fillRect((w * 2) / 3, 0, w / 3 + 1, h);
      addNoise(ctx, w, h, 10, 1601);
      out.nigeriaFlag = { canvas: c, repeat: false };
    }

    // 26. Lagos State Government House Facade (grand cream/white with green trim)
    {
      const w = 512, h = 256;
      const c = makeCanvas(w, h);
      const ctx = c.getContext('2d');
      ctx.fillStyle = '#e7e1d0';
      ctx.fillRect(0, 0, w, h);
      // Green institutional frieze band
      ctx.fillStyle = '#0f6e39';
      ctx.fillRect(0, 18, w, 20);
      ctx.fillStyle = '#d4a635';
      ctx.fillRect(0, 38, w, 6);
      ctx.fillRect(0, h - 18, w, 18);
      // Arched classical windows
      for (let i = 0; i < 6; i++) {
        const wx = 26 + i * 80;
        for (const wy of [66, 152]) {
          ctx.fillStyle = '#1c2b2e';
          ctx.fillRect(wx, wy, 48, 62);
          ctx.strokeStyle = '#c8beaa';
          ctx.lineWidth = 4;
          ctx.strokeRect(wx, wy, 48, 62);
          ctx.fillStyle = '#b9ae98';
          ctx.fillRect(wx + 22, wy, 4, 62);
          ctx.fillRect(wx, wy + 28, 48, 4);
        }
      }
      addNoise(ctx, w, h, 14, 1701);
      out.govtHouse = { canvas: c, repeat: false };
    }

    // 27. Market Umbrella Striped Canvas helper
    function makeUmbrella(c1, c2) {
      const s = 128;
      const c = makeCanvas(s, s);
      const ctx = c.getContext('2d');
      for (let i = 0; i < 8; i++) {
        ctx.fillStyle = i % 2 === 0 ? c1 : c2;
        ctx.beginPath();
        ctx.moveTo(s / 2, s / 2);
        ctx.arc(s / 2, s / 2, s * 0.55, (i * Math.PI) / 4, ((i + 1) * Math.PI) / 4);
        ctx.closePath();
        ctx.fill();
      }
      addNoise(ctx, s, s, 14, 1801);
      return { canvas: c, repeat: false };
    }
    out.umbrellaGreen = makeUmbrella('#1c8a47', '#f0eee4');
    out.umbrellaRed = makeUmbrella('#b52b27', '#f0eee4');
    out.umbrellaBlue = makeUmbrella('#1f5e9c', '#f0eee4');

    // 28. Dusty Teal-Blue Lagos Shop Building Facade C
    {
      const w = 512, h = 512;
      const c = makeCanvas(w, h);
      const ctx = c.getContext('2d');
      ctx.fillStyle = '#8ec2d2';
      ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = '#256c8e';
      ctx.fillRect(0, h * 0.62, w, h * 0.38);
      ctx.fillStyle = '#e6c562';
      ctx.fillRect(0, h * 0.58, w, 14);
      addGrimeStreaks(ctx, w, h, 40, 'rgba(38,44,46,0.28)', 1901);
      const cols = 4, rows = 3;
      const cw = w / cols, rh = h / rows;
      for (let r = 0; r < rows; r++) {
        for (let col = 0; col < cols; col++) {
          const wx = col * cw + 22, wy = r * rh + 26, ww = cw - 44, wh = rh - 60;
          ctx.fillStyle = r === rows - 1 ? '#204e66' : '#1b2830';
          ctx.fillRect(wx, wy, ww, wh);
          ctx.strokeStyle = '#d4e2e6';
          ctx.lineWidth = 4;
          ctx.strokeRect(wx, wy, ww, wh);
        }
      }
      addNoise(ctx, w, h, 20, 1905);
      out.buildingLagos = { canvas: c, repeat: true };
    }

    // 29. Danfo Brighter Paint Boost
    {
      const w = 512, h = 256;
      const c = makeCanvas(w, h);
      const ctx = c.getContext('2d');
      ctx.fillStyle = '#f2b81e';
      ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = '#151515';
      ctx.fillRect(0, h * 0.56, w, 18);
      ctx.fillRect(0, h * 0.66, w, 11);
      for (let i = 0; i < 4; i++) {
        const wx = 26 + i * 118;
        ctx.fillStyle = '#1b2429';
        ctx.fillRect(wx, 28, 98, 86);
        ctx.strokeStyle = '#111';
        ctx.lineWidth = 4;
        ctx.strokeRect(wx, 28, 98, 86);
        ctx.fillStyle = 'rgba(210,230,235,0.18)';
        ctx.beginPath();
        ctx.moveTo(wx + 12, 28); ctx.lineTo(wx + 42, 28);
        ctx.lineTo(wx + 24, 114); ctx.lineTo(wx + 4, 114);
        ctx.closePath(); ctx.fill();
      }
      const g = ctx.createLinearGradient(0, h * 0.72, 0, h);
      g.addColorStop(0, 'rgba(92,70,40,0)');
      g.addColorStop(1, 'rgba(82,60,34,0.48)');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, w, h);
      addNoise(ctx, w, h, 18, 601);
      out.danfo = { canvas: c, repeat: false };
    }

    // 14. Storm Drain Grate
    {
      const w = 128, h = 128;
      const c = makeCanvas(w, h);
      const ctx = c.getContext('2d');
      ctx.fillStyle = '#1d1f21';
      ctx.fillRect(0, 0, w, h);
      ctx.strokeStyle = '#3f4244';
      ctx.lineWidth = 10;
      ctx.strokeRect(5, 5, w - 10, h - 10);
      ctx.fillStyle = '#0c0d0e';
      for (let x = 18; x < w - 18; x += 18) {
        ctx.fillRect(x, 16, 10, h - 32);
      }
      addNoise(ctx, w, h, 20, 901);
      out.grate = { canvas: c, repeat: false };
    }

    // 15. Gunmetal Brushed / Tactical Weapon Texture
    {
      const w = 256, h = 256;
      const c = makeCanvas(w, h);
      const ctx = c.getContext('2d');
      ctx.fillStyle = '#26292c';
      ctx.fillRect(0, 0, w, h);
      const rng = seededRand(999);
      for (let y = 0; y < h; y += 2) {
        const a = 0.04 + rng() * 0.06;
        ctx.fillStyle = rng() < 0.5 ? `rgba(255,255,255,${a})` : `rgba(0,0,0,${a})`;
        ctx.fillRect(0, y, w, 1);
      }
      addNoise(ctx, w, h, 14, 1005);
      out.gunmetal = { canvas: c, repeat: true };
    }

    // 16. Tire Tread
    {
      const w = 128, h = 128;
      const c = makeCanvas(w, h);
      const ctx = c.getContext('2d');
      ctx.fillStyle = '#1d1e1e';
      ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = '#383024'; // dust inside tread
      for (let y = 0; y < h; y += 16) {
        ctx.fillRect(0, y, w, 5);
      }
      ctx.fillStyle = '#131414';
      for (let y = 8; y < h; y += 16) {
        ctx.fillRect(10, y, 22, 6);
        ctx.fillRect(52, y, 24, 6);
        ctx.fillRect(96, y, 22, 6);
      }
      addNoise(ctx, w, h, 24, 1101);
      out.tire = { canvas: c, repeat: true };
    }

    // 17. Camo Tactical Sleeve (muted dark olive/charcoal/tan)
    {
      const w = 128, h = 128;
      const c = makeCanvas(w, h);
      const ctx = c.getContext('2d');
      ctx.fillStyle = '#3a342a';
      ctx.fillRect(0, 0, w, h);
      const rng = seededRand(1203);
      const colors = ['#26231c', '#4c4536', '#5c513d', '#1f221e'];
      for (let i = 0; i < 65; i++) {
        ctx.fillStyle = colors[Math.floor(rng() * colors.length)];
        ctx.beginPath();
        ctx.ellipse(rng() * w, rng() * h, 8 + rng() * 18, 5 + rng() * 12, rng() * Math.PI, 0, Math.PI * 2);
        ctx.fill();
      }
      addNoise(ctx, w, h, 20, 1211);
      out.camo = { canvas: c, repeat: true };
    }

    // 18. Heavy Grounded Contact Shadow Radial Gradient (zero-FPS-cost grounding under vehicles & barrels)
    {
      const s = 128;
      const c = makeCanvas(s, s);
      const ctx = c.getContext('2d');
      const g = ctx.createRadialGradient(s / 2, s / 2, s * 0.10, s / 2, s / 2, s * 0.5);
      g.addColorStop(0, 'rgba(3,4,6,0.95)');
      g.addColorStop(0.52, 'rgba(4,5,7,0.72)');
      g.addColorStop(0.78, 'rgba(6,8,10,0.30)');
      g.addColorStop(1, 'rgba(6,8,10,0)');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, s, s);
      out.shadowBlob = { canvas: c, repeat: false };
    }

    // 19. Soft Particle Smoke/Dust Puff
    {
      const s = 128;
      const c = makeCanvas(s, s);
      const ctx = c.getContext('2d');
      const g = ctx.createRadialGradient(s / 2, s / 2, 4, s / 2, s / 2, s * 0.48);
      g.addColorStop(0, 'rgba(255,255,255,0.85)');
      g.addColorStop(0.45, 'rgba(235,235,235,0.42)');
      g.addColorStop(1, 'rgba(220,220,220,0)');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, s, s);
      out.smoke = { canvas: c, repeat: false };
    }

    // 20. Volumetric Light Shaft Gradient
    {
      const w = 128, h = 256;
      const c = makeCanvas(w, h);
      const ctx = c.getContext('2d');
      const vg = ctx.createLinearGradient(0, 0, 0, h);
      vg.addColorStop(0, 'rgba(225,240,248,0.55)');
      vg.addColorStop(0.45, 'rgba(218,225,212,0.22)');
      vg.addColorStop(1, 'rgba(200,190,165,0)');
      ctx.fillStyle = vg;
      ctx.fillRect(0, 0, w, h);

      // Horizontal soft edge mask
      ctx.globalCompositeOperation = 'destination-in';
      const hg = ctx.createLinearGradient(0, 0, w, 0);
      hg.addColorStop(0, 'rgba(255,255,255,0)');
      hg.addColorStop(0.28, 'rgba(255,255,255,1)');
      hg.addColorStop(0.72, 'rgba(255,255,255,1)');
      hg.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.fillStyle = hg;
      ctx.fillRect(0, 0, w, h);
      ctx.globalCompositeOperation = 'source-over';
      out.lightShaft = { canvas: c, repeat: false };
    }

    // 21. Sandbag texture
    {
      const w = 128, h = 128;
      const c = makeCanvas(w, h);
      const ctx = c.getContext('2d');
      ctx.fillStyle = '#8d7b5d';
      ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = 'rgba(42,34,24,0.28)';
      for (let x = 0; x < w; x += 4) ctx.fillRect(x, 0, 1, h);
      for (let y = 0; y < h; y += 4) ctx.fillRect(0, y, w, 1);
      addNoise(ctx, w, h, 30, 1301);
      out.sandbag = { canvas: c, repeat: true };
    }

    // 22. Barrel / oil drum red-rusty
    {
      const w = 128, h = 256;
      const c = makeCanvas(w, h);
      const ctx = c.getContext('2d');
      ctx.fillStyle = '#8a2b20';
      ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = '#e0b83a';
      ctx.fillRect(0, 86, w, 24);
      ctx.fillStyle = '#241815';
      ctx.fillRect(0, 74, w, 6);
      ctx.fillRect(0, 174, w, 6);
      addGrimeStreaks(ctx, w, h, 24, 'rgba(28,18,14,0.42)', 1401);
      addNoise(ctx, w, h, 24, 1405);
      out.drumRed = { canvas: c, repeat: false };
    }

    // 23. Barrel dark steel
    {
      const w = 128, h = 256;
      const c = makeCanvas(w, h);
      const ctx = c.getContext('2d');
      ctx.fillStyle = '#2c3438';
      ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = '#141718';
      ctx.fillRect(0, 74, w, 7);
      ctx.fillRect(0, 174, w, 7);
      addGrimeStreaks(ctx, w, h, 28, 'rgba(98,52,24,0.45)', 1421);
      addNoise(ctx, w, h, 24, 1425);
      out.drumDark = { canvas: c, repeat: false };
    }

    return out;
  }

  window.NO = window.NO || {};
  window.NO.createTextures = createTextures;
})();
