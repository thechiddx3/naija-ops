/* Naija Ops - Native Browser Gamepad API Controller (PS5 DualSense / Xbox / Bluetooth / USB-C)
 * Standard Mapping:
 *   Left Stick       : Move (WASD)
 *   Right Stick      : Look / Aim
 *   L2 / LT (btn 6)  : Aim Down Sights (ADS)
 *   R2 / RT (btn 7)  : Shoot / Fire
 *   Square / X (2)   : Reload (R)
 *   Triangle / Y (3) : Switch Weapon (1 <-> 2)
 *   Circle / B (1)   : Crouch (C)
 *   Cross / A (0)    : Sabotage / Interact (E) — confirms menus on title/end screen
 *   L1 / LB (4) / L3 : Sprint
 *   R1 / RB (5)      : Frag Grenade (G)
 *   Options / Menu(9): Pause / Resume (ESC)
 */
(function () {
  'use strict';

  function applyDeadzone(v, dz = 0.15) {
    if (Math.abs(v) < dz) return 0;
    const sign = v < 0 ? -1 : 1;
    const mag = (Math.abs(v) - dz) / (1 - dz);
    return sign * mag;
  }

  function applyResponseCurve(v, power = 1.65) {
    const sign = v < 0 ? -1 : 1;
    return sign * Math.pow(Math.abs(v), power);
  }

  function detectControllerLabel(id) {
    const s = (id || '').toLowerCase();
    if (s.includes('dualsense') || s.includes('wireless controller') || s.includes('054c')) return 'DUALSENSE';
    if (s.includes('dualshock') || s.includes('ps4')) return 'DUALSHOCK';
    if (s.includes('xbox') || s.includes('xinput') || s.includes('045e')) return 'XBOX';
    if (s.includes('pro controller') || s.includes('nintendo')) return 'SWITCH PRO';
    return 'GAMEPAD';
  }

  class GamepadInput {
    constructor(onConnectionChange) {
      this.activeIndex = null;
      this.label = '';
      this.connected = false;
      this.prevButtons = [];
      this.onConnectionChange = onConnectionChange || (() => {});

      this.state = {
        connected: false,
        moveX: 0,
        moveY: 0,
        lookX: 0,
        lookY: 0,
        ads: false,
        fire: false,
        fireJustPressed: false,
        sprint: false,
        reloadJustPressed: false,
        switchJustPressed: false,
        crouchJustPressed: false,
        interactJustPressed: false,
        grenadeJustPressed: false,
        pauseJustPressed: false,
        anyJustPressed: false
      };

      window.addEventListener('gamepadconnected', (e) => {
        if (this.activeIndex === null) {
          this.activeIndex = e.gamepad.index;
        }
        this.connected = true;
        this.label = detectControllerLabel(e.gamepad.id);
        this.prevButtons = [];
        this.onConnectionChange(true, this.label, e.gamepad.id);
      });

      window.addEventListener('gamepaddisconnected', (e) => {
        if (this.activeIndex === e.gamepad.index) {
          this.activeIndex = null;
          this.connected = false;
          this.label = '';
          this.prevButtons = [];
          this.onConnectionChange(false, '', '');
        }
      });
    }

    _getPad() {
      if (!navigator.getGamepads) return null;
      let pads;
      try {
        pads = navigator.getGamepads();
      } catch (_) {
        return null;
      }
      if (!pads) return null;

      if (this.activeIndex !== null && pads[this.activeIndex] && pads[this.activeIndex].connected) {
        return pads[this.activeIndex];
      }
      for (let i = 0; i < pads.length; i++) {
        const p = pads[i];
        if (p && p.connected) {
          this.activeIndex = p.index;
          if (!this.connected) {
            this.connected = true;
            this.label = detectControllerLabel(p.id);
            this.onConnectionChange(true, this.label, p.id);
          }
          return p;
        }
      }
      if (this.connected) {
        this.connected = false;
        this.label = '';
        this.prevButtons = [];
        this.onConnectionChange(false, '', '');
      }
      return null;
    }

    _btnVal(pad, idx) {
      const b = pad.buttons && pad.buttons[idx];
      if (!b) return 0;
      return typeof b === 'number' ? b : (b.value || (b.pressed ? 1 : 0));
    }

    _btnPressed(pad, idx, threshold = 0.35) {
      const b = pad.buttons && pad.buttons[idx];
      if (!b) return false;
      if (typeof b === 'number') return b > threshold;
      return b.pressed || b.value > threshold;
    }

    poll() {
      const s = this.state;
      const pad = this._getPad();
      if (!pad) {
        s.connected = false;
        s.moveX = s.moveY = s.lookX = s.lookY = 0;
        s.ads = s.fire = s.sprint = false;
        s.fireJustPressed = s.reloadJustPressed = s.switchJustPressed = false;
        s.crouchJustPressed = s.interactJustPressed = s.grenadeJustPressed = false;
        s.pauseJustPressed = s.anyJustPressed = false;
        return s;
      }

      s.connected = true;

      // Radial deadzone on Left Stick (movement)
      let lx = pad.axes[0] || 0;
      let ly = pad.axes[1] || 0;
      const lMag = Math.hypot(lx, ly);
      if (lMag < 0.15) {
        lx = 0; ly = 0;
      } else {
        const scaled = Math.min(1, (lMag - 0.15) / 0.85);
        lx = (lx / lMag) * scaled;
        ly = (ly / lMag) * scaled;
      }
      s.moveX = lx;
      s.moveY = -ly; // push up = positive forward

      // Smooth response curve on Right Stick (aim / look)
      const rx = applyResponseCurve(applyDeadzone(pad.axes[2] || 0, 0.14), 1.65);
      const ry = applyResponseCurve(applyDeadzone(pad.axes[3] || 0, 0.14), 1.65);
      s.lookX = rx;
      s.lookY = ry;

      // Triggers: L2 (6) ADS, R2 (7) Fire
      s.ads = this._btnVal(pad, 6) > 0.25;
      const fireNow = this._btnVal(pad, 7) > 0.25;
      const firePrev = !!this.prevButtons[7];
      s.fire = fireNow;
      s.fireJustPressed = fireNow && !firePrev;

      // Sprint: L1 (4) or L3 stick click (10)
      s.sprint = this._btnPressed(pad, 4) || this._btnPressed(pad, 10);

      // Face & shoulder edge-triggered buttons
      const pressed = [];
      let anyJust = false;
      for (let i = 0; i < 16; i++) {
        const thr = (i === 6 || i === 7) ? 0.25 : 0.4;
        const p = this._btnPressed(pad, i, thr);
        pressed[i] = p;
        if (p && !this.prevButtons[i]) anyJust = true;
      }

      s.interactJustPressed = pressed[0] && !this.prevButtons[0]; // Cross / A -> Sabotage (E)
      s.crouchJustPressed   = pressed[1] && !this.prevButtons[1]; // Circle / B -> Crouch (C)
      s.reloadJustPressed   = pressed[2] && !this.prevButtons[2]; // Square / X -> Reload (R)
      s.switchJustPressed   = pressed[3] && !this.prevButtons[3]; // Triangle / Y -> Switch Weapon
      s.grenadeJustPressed  = pressed[5] && !this.prevButtons[5]; // R1 / RB -> Frag Grenade (G)
      s.pauseJustPressed    = (pressed[9] && !this.prevButtons[9]) || (pressed[8] && !this.prevButtons[8]);
      s.anyJustPressed = anyJust;

      this.prevButtons = pressed;
      return s;
    }

    rumble(weak = 0.25, strong = 0.4, durationMs = 85) {
      const pad = this._getPad();
      if (!pad || !pad.vibrationActuator || !pad.vibrationActuator.playEffect) return;
      try {
        pad.vibrationActuator.playEffect('dual-rumble', {
          startDelay: 0,
          duration: durationMs,
          weakMagnitude: Math.max(0, Math.min(1, weak)),
          strongMagnitude: Math.max(0, Math.min(1, strong))
        }).catch(() => {});
      } catch (_) {}
    }
  }

  window.NO = window.NO || {};
  window.NO.GamepadInput = GamepadInput;
})();
