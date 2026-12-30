# Naija Ops

**Naija Ops** is a zero-dependency 3D WebGL2 first-person shooter built with plain HTML, CSS, and JavaScript. Play as **Captain Bassey** of JTF-Lagos in a six-act counter-insurgency campaign stretching from **Ojuelegba Underbridge** along **Funsho Williams Avenue (Western Ave)** and **Ikorodu Road Express** to **Alausa Secretariat**, into the air, and deep into **Sambisa Forest** to rescue the Lagos State Governor.

> **Live Demo:** https://naija-ops-nu.vercel.app *(deployed on Vercel — all asset paths are relative, so it works on any static host too)*

![Naija Ops Gameplay](assets/screenshpt.png)

---

## Story & Campaign

Boko Haram insurgents have overrun the Northeast and swept through Ibadan, advancing across Lagos Mainland toward the **Lagos State Government House** at Alausa. With the rest of the battalion cut off, Captain Bassey is the last operative on the corridor.

| Act | Location | Objective |
| --- | --- | --- |
| **Act I** | **Ojuelegba Underbridge** *(Funsho Williams Ave / Western Ave)* | Close-quarters ambush between yellow Danfo buses and wooden market kiosks. Neutralize **8 insurgents** (4 ambushers popping from behind kiosks) and detonate red fuel drums early. |
| **Act II** | **Ikorodu Rd Express** | Fortified overpass roadblock with **13 hostiles** (including elevated balcony marksmen and heavy gunners). Destroy **2 ammo caches** and rescue the trapped **Overpass Civilian**. |
| **Act III** | **Alausa Secretariat** *(Obafemi Awolowo Way / Govt House Gate)* | Defend the State House perimeter against **13 insurgents** and their Commander, rescue the trapped **Alausa Staff Member**, and breach the Government House gate. |
| **Act IV** | **Government House Interior** | Clear **16 insurgents** inside the marble hall leading to the Governor's Chamber—only to discover the Executive Office is empty and the Governor has been airlifted north to **Sambisa Forest**. |
| **Act V** | **Airspace to Sambisa Forest** | 3D chase-plane sequence flying Captain Bassey's NAF interceptor. Steer, barrel-roll, and fire twin wing autocannons while dodging hostile Firejet cannon fire (`52s` flight). |
| **Act VI** | **Sambisa Forest & Hut Finale** | Clear **10 insurgents** outside the woodland camp (armored car, Huey, watchtowers, rocks, trees), breach the forest hut, eliminate the **2 final guards** (rifleman & Warlord Commander) inside the mud-and-thatch interior, and rescue the **Lagos State Governor**. |

---

## Key Features

- **Zero-Dependency WebGL2 HDR Engine** (`js/renderer.js`, `js/glb.js`):
  - Custom glTF 2.0 / GLB loader supporting standard PBR, `KHR_materials_pbrSpecularGlossiness`, `EXT_texture_webp`, `emissiveTexture`, and skinned/unskinned node hierarchies.
  - 2048×2048 16-tap rotated Poisson-disk PCF soft shadows, ground-proximity contact AO, half-res depth-buffer SSAO, quarter-res HDR Bloom, ACES filmic tone mapping, and warm Harmattan atmospheric grading.
  - Heavy radial contact shadow decals grounding vehicles, containers, kiosks, and barrels.
- **Tactical Combat & AI** (`js/enemies.js`, `js/weapon.js`, `js/game.js`):
  - **2-Gun FPS Hand Loadout:** `M4A1 CARBINE` (20-rd mag, 5.56mm, 40 reserve) and `SMG-45 TACTICAL` (25-rd mag, .45 ACP, 50 reserve), with smoothstep ADS interpolation and narrowing FOV.
  - **Cover Blocking & Suppression:** Crouching drops eye height below sandbags (`1.04m`) and Jersey barriers (`1.10m`). Enemy bullets raycast against cover and stop with sparks/ricochets; near-misses trigger stereo bullet-whiz audio and suppression tunnel vision.
  - **Smart Insurgent AI:** Enemies seek nearby cover and duck when suppressed, cancel bursts when you break line of sight, throw frag grenades with a `3.0s` fuse + red `!` countdown marker, and wake up on direct line of sight even across sector boundaries.
  - **Scarcity & Looting:** One-shot headshots, ammo scavenging from downed enemies' rifles (gun disappears once looted), scarce medkits (`+20 HP`) and armor plates (`+18 ARM`), blood pools/stains on fallen enemies, and limited emergency HP regen (capped at `35 HP` after `10s`).
  - **Civilian Safety:** Firing directly on an unarmed civilian or the Governor immediately fails the mission.
- **Native Gamepad & Keyboard Support** (`js/gamepad.js`):
  - Plug-and-play PS5 DualSense / Xbox controller detection via `navigator.getGamepads()` with dual-rumble haptics and automatic button prompts (`[✕]` DualSense, `[A]` Xbox, `[E]` Keyboard).
- **Audio Engine** (`js/audio.js`):
  - Web Audio playback combining real `.wav`/`.mp3` clips (`gunshot.wav`, `gun-reload.wav`, `pistol-shot-233473.mp3`, `explosion.mp3`, `war-environment.wav`) with synthesized stereo bullet whiz, ricochets, metallic jet hull impacts, pickup chimes, and radio beeps.
- **Progress Saving:** Automatic checkpoint persistence in `localStorage` (`naijaops_save_v1`) with **Continue Operation** and **New Operation** (clear save) on the title screen.

---

## Controls

### On Foot (Acts I–IV, VI)

| Action | Keyboard & Mouse | DualSense / Xbox |
| --- | --- | --- |
| Move | `WASD` | Left Stick |
| Aim / Look | `Mouse` | Right Stick |
| Fire | `LMB` | `R2` / `RT` |
| Aim Down Sights (ADS) | `RMB` | `L2` / `LT` |
| Reload | `R` | `□` / `X` |
| Switch Weapon | `1` / `2` | `△` / `Y` |
| Crouch / Take Cover | `C` | `○` / `B` |
| Sprint | `Shift` | `L1` / `L3` |
| Throw Frag Grenade | `G` | `R1` / `RB` |
| Rescue / Sabotage / Breach | `E` | `✕` / `A` |
| Pause / Mute | `Esc` / `M` | `Options` / `Menu` |

### Interceptor Flight (Act V)

| Action | Keyboard & Mouse | DualSense / Xbox |
| --- | --- | --- |
| Steer & Bank | `WASD` / `Arrow Keys` | Left Stick |
| Barrel Roll Dodge *(i-frames)* | `Shift` | `L1` / `L3` |
| Twin Autocannon | `Space` / `LMB` | `R2` / `RT` |
| Pause | `Esc` | `Options` / `Menu` |

---

## Running Locally

Because browsers block `fetch()` requests for `.glb`, `.wav`, and `.mp3` files on `file://`, serve the folder over HTTP:

```bash
# Python 3
python3 -m http.server 8123

# Or Node.js
npx serve -l 8123
```

Then open **`http://127.0.0.1:8123/`** in Chrome, Safari, Edge, or Firefox.

---

## Project Structure

```text
naijaops/
├── index.html          # Title screen, modals, story intro, combat & flight HUDs
├── css/
│   └── style.css       # Tactical industrial styling & responsive overlays
├── js/
│   ├── math.js         # Vector/matrix math, ray-AABB & ray-sphere intersection
│   ├── textures.js     # Procedural Lagos facades, road signs, asphalt, camo
│   ├── audio.js        # Web Audio clip loader & procedural combat SFX
│   ├── gamepad.js      # Native Gamepad API (DualSense / Xbox) + haptics
│   ├── glb.js          # Zero-dependency glTF 2.0 / GLB parser & pose evaluator
│   ├── renderer.js     # WebGL2 HDR forward renderer (shadows, SSAO, bloom)
│   ├── level.js        # Lagos street, Govt House interior, Sambisa & hut builders
│   ├── flight.js       # Act V fighter jet pursuit & bullet-dodge sequence
│   ├── weapon.js       # 2-gun FPS viewmodel, ADS smoothing, recoil & reload
│   ├── enemies.js      # Insurgent AI (cover, suppression, ambush, bursts)
│   └── game.js         # Core loop, progression, saves, HUD & input orchestration
└── assets/             # Active runtime GLB models & audio (~38 MB)
    └── decoded/        # Uncompressed GLB meshes ready for zero-dep loading
```

---

## Support

If you enjoyed playing **Naija Ops**, consider supporting development:

- **Buy Me a Malt:** https://buymeamalt.com/@chidd

---

## License

Built as an independent web game project. Third-party 3D models and audio files in `assets/` remain subject to their respective creators' licenses.
