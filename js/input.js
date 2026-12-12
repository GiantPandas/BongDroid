// Unified input: keyboard, mouse and gamepad -> one per-frame state snapshot.
//
// All "was*Pressed" flags are edge-triggered and recomputed once per frame by
// update(), so game code can read them freely without clearing anything.

const KEY_LEFT = new Set(['ArrowLeft', 'KeyA']);
const KEY_RIGHT = new Set(['ArrowRight', 'KeyD']);
const KEY_JUMP = new Set(['Space', 'KeyW', 'ArrowUp', 'KeyZ']);
const KEY_SHOOT = new Set(['KeyX', 'KeyJ']);
const KEY_PAUSE = new Set(['Escape', 'KeyP']);
const KEY_MUTE = new Set(['KeyM']);

// Prevent the page from scrolling on space/arrows.
const PREVENT = new Set(['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight']);

const DEADZONE = 0.18;
const AIM_DEADZONE = 0.25;   // right stick needs a bit more slack than walking

export class Input {
  /**
   * @param {HTMLCanvasElement} canvas click-to-jump is bound to this element
   */
  constructor(canvas) {
    this.canvas = canvas;

    this.held = new Set();          // currently held keyboard codes
    this.gamepadConnected = false;

    // Mouse: position in canvas (VIEW) space for aiming, plus button states.
    // Left button shoots at the reticle, right button jumps.
    this.mouse = {
      x: 640, y: 360,
      active: false,   // true once the mouse has moved over the canvas
      leftDown: false,
      rightDown: false,
    };

    // Per-frame snapshot (filled by update()).
    this.state = {
      moveX: 0,
      jumpHeld: false,
      jumpPressed: false,
      shootHeld: false,
      shootPressed: false,
      mouseShoot: false,
      pausePressed: false,
      mutePressed: false,
      aimX: 0,                // right-stick aim vector (normalized, deadzoned)
      aimY: 0,
      aimActive: false,       // stick is off its deadzone this frame
      padGesture: false,      // any pad button pressed this frame (audio-unlock attempt)
      menuUp: false,
      menuDown: false,
      menuLeft: false,
      menuRight: false,
      menuConfirm: false,
      menuBack: false,
    };

    this._prevJumpHeld = false;
    this._prevShootHeld = false;
    this._prevPauseHeld = false;
    this._prevMenuUp = false;
    this._prevMenuDown = false;
    this._prevConfirm = false;
    this._prevBack = false;
    this._prevPadAny = false;

    window.addEventListener('keydown', (e) => {
      if (PREVENT.has(e.code)) e.preventDefault();
      this.held.add(e.code);
    });
    window.addEventListener('keyup', (e) => this.held.delete(e.code));
    window.addEventListener('blur', () => {
      this.held.clear();
      this.mouse.leftDown = false;
      this.mouse.rightDown = false;
    });

    canvas.addEventListener('mousedown', (e) => {
      if (e.button === 0) this.mouse.leftDown = true;
      if (e.button === 2) this.mouse.rightDown = true;
    });
    window.addEventListener('mouseup', (e) => {
      if (e.button === 0) this.mouse.leftDown = false;
      if (e.button === 2) this.mouse.rightDown = false;
    });
    canvas.addEventListener('mousemove', (e) => {
      const r = canvas.getBoundingClientRect();
      this.mouse.x = (e.clientX - r.left) * (canvas.width / r.width);
      this.mouse.y = (e.clientY - r.top) * (canvas.height / r.height);
      this.mouse.active = true;
    });
    canvas.addEventListener('contextmenu', (e) => e.preventDefault());

    window.addEventListener('gamepadconnected', () => { this.gamepadConnected = true; });
    window.addEventListener('gamepaddisconnected', () => { this.gamepadConnected = false; });
  }

  _anyHeld(set) {
    for (const code of set) if (this.held.has(code)) return true;
    return false;
  }

  /** Call once per rendered frame, before the game consumes state. */
  update() {
    const s = this.state;

    // --- keyboard ---
    let moveX = 0;
    if (this._anyHeld(KEY_LEFT)) moveX -= 1;
    if (this._anyHeld(KEY_RIGHT)) moveX += 1;
    const jumpHeldKb = this._anyHeld(KEY_JUMP);
    const pauseHeldKb = this._anyHeld(KEY_PAUSE);
    const mutePressedKb = this._consumeKeydown(KEY_MUTE);

    // --- gamepad (standard mapping) ---
    let padMoveX = 0;
    let jumpHeldPad = false;
    let shootHeldPad = false;
    let pauseHeldPad = false;
    let menuUp = false, menuDown = false, menuLeft = false, menuRight = false;
    let confirm = false, back = false;

    // aim + gesture flags are per-frame: reset, then let the right stick re-enable
    s.aimActive = false;
    s.aimX = 0;
    s.aimY = 0;
    s.padGesture = false;

    const pads = navigator.getGamepads ? navigator.getGamepads() : [];
    let gp = null;
    for (const p of pads) if (p && p.connected) { gp = p; break; }
    if (gp) {
      this.gamepadConnected = true;
      const ax = gp.axes && gp.axes.length > 0 ? gp.axes[0] : 0;
      if (Math.abs(ax) > DEADZONE) padMoveX = ax;
      // Right stick aims the blaster (standard mapping: axes 2/3).
      const rx = gp.axes && gp.axes.length > 2 ? gp.axes[2] : 0;
      const ry = gp.axes && gp.axes.length > 3 ? gp.axes[3] : 0;
      const mag = Math.hypot(rx, ry);
      if (mag > AIM_DEADZONE) {
        s.aimActive = true;
        s.aimX = rx / mag;
        s.aimY = ry / mag;
      }
      // A pad press is not a real browser "user gesture", but trying is free:
      // browsers that do count it will start the music here.
      let anyBtn = false;
      if (gp.buttons) for (const btn of gp.buttons) if (btn.pressed) { anyBtn = true; break; }
      s.padGesture = anyBtn && !this._prevPadAny;
      this._prevPadAny = anyBtn;

      const b = (i) => !!(gp.buttons && gp.buttons[i] && gp.buttons[i].pressed);
      if (b(14)) menuLeft = true;    // d-pad left
      if (b(15)) menuRight = true;   // d-pad right
      if (b(12)) menuUp = true;
      if (b(13)) menuDown = true;
      if (b(0)) confirm = true;      // A
      if (b(1)) back = true;         // B
      jumpHeldPad = b(0) || b(3);    // A or Y jump
      shootHeldPad = b(2) || b(1) || (gp.buttons[7] && gp.buttons[7].value > 0.4); // X / B / RT shoot
      pauseHeldPad = b(9);           // Start
      // d-pad also steers in-game
      if (b(14)) padMoveX -= 1;
      if (b(15)) padMoveX += 1;
      padMoveX = Math.max(-1, Math.min(1, padMoveX));
    } else {
      this.gamepadConnected = false;
      this._prevPadAny = false;
    }

    // --- merge ---
    s.moveX = moveX !== 0 ? moveX : padMoveX;
    const jumpHeld = jumpHeldKb || jumpHeldPad || this.mouse.rightDown;
    const shootHeld = this._anyHeld(KEY_SHOOT) || shootHeldPad || this.mouse.leftDown;
    const pauseHeld = pauseHeldKb || pauseHeldPad;

    s.jumpHeld = jumpHeld;
    s.jumpPressed = jumpHeld && !this._prevJumpHeld;
    s.shootHeld = shootHeld;
    s.shootPressed = shootHeld && !this._prevShootHeld;
    s.mouseShoot = this.mouse.leftDown;
    s.pausePressed = pauseHeld && !this._prevPauseHeld;
    s.mutePressed = mutePressedKb;

    s.menuUp = menuUp && !this._prevMenuUp;
    s.menuDown = menuDown && !this._prevMenuDown;
    s.menuLeft = menuLeft;
    s.menuRight = menuRight;
    s.menuConfirm = confirm && !this._prevConfirm;
    s.menuBack = back && !this._prevBack;

    // Stash for next frame's edge detection.
    this._prevJumpHeld = jumpHeld;
    this._prevShootHeld = shootHeld;
    this._prevPauseHeld = pauseHeld;
    this._prevMenuUp = menuUp;
    this._prevMenuDown = menuDown;
    this._prevConfirm = confirm;
    this._prevBack = back;
  }

  /**
   * KeyM is treated as a pure press event (not held): we watch keydown events
   * through a small queue so a single tap always registers once.
   */
  _consumeKeydown(set) {
    // The keydown listener adds codes to this.held; for "press" semantics we
    // track a separate transient set filled by keydown events.
    for (const code of set) {
      if (this._pressedOnce && this._pressedOnce.has(code)) {
        this._pressedOnce.delete(code);
        return true;
      }
    }
    return false;
  }
}

// Wire the transient "pressed once" set (press semantics for M etc.).
Input.prototype._initPressQueue = function () {
  this._pressedOnce = new Set();
  window.addEventListener('keydown', (e) => {
    if (!e.repeat) this._pressedOnce.add(e.code);
  });
};

export function createInput(canvas) {
  const input = new Input(canvas);
  input._initPressQueue();
  return input;
}
