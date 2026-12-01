// D-67: touch screens. The game turns to landscape on a device held upright,
// the stick drives updatePlayer with analog axes and the buttons and the swipe
// press the same inputs as the keyboard and the mouse.
const test = require("node:test");
const assert = require("node:assert/strict");
const { loadScripts } = require("./load-scripts.js");

const getGlobal = loadScripts();
const shouldRotateFrame = getGlobal("shouldRotateFrame");
const getViewLayout = getGlobal("getViewLayout");
const toFrameOffset = getGlobal("toFrameOffset");
const getKnobOffset = getGlobal("getKnobOffset");
const getStickAxes = getGlobal("getStickAxes");
const getScreenWidthForWindow = getGlobal("getScreenWidthForWindow");
const getGameFrameSize = getGlobal("getGameFrameSize");
const touchStickDeadZone = getGlobal("touchStickDeadZone");
const touchLookScale = getGlobal("touchLookScale");
const moveSpeed = getGlobal("moveSpeed");
const openWorld = loadScripts();
openWorld("getCell = function () { return 0; }");
const updatePlayerInOpenWorld = openWorld("updatePlayer");

function assertClose(actual, expected) {
  assert.ok(Math.abs(actual - expected) < 1e-9, `${actual} is not close to ${expected}`);
}

// A window of the given size whose main pointer is a finger, or a mouse
function createView(width, height, touch) {
  return {
    innerWidth: width,
    innerHeight: height,
    matchMedia: (query) => ({ matches: touch && query === "(pointer: coarse)" }),
  };
}

test("only a touch screen held upright turns the frame", () => {
  assert.equal(shouldRotateFrame(true, 393, 852), true);
  assert.equal(shouldRotateFrame(true, 852, 393), false);
  // A narrow desktop window keeps its 4:3 frame with bands, as before D-67
  assert.equal(shouldRotateFrame(false, 600, 900), false);
});

test("an upright iPhone 16 gets the same landscape canvas as one held sideways", () => {
  const upright = getViewLayout(createView(393, 852, true));
  const sideways = getViewLayout(createView(852, 393, true));
  assert.equal(upright.rotated, true);
  assert.equal(upright.width, 852);
  assert.equal(upright.height, 393);
  assert.equal(sideways.rotated, false);
  const width = getScreenWidthForWindow(upright.width, upright.height);
  assert.equal(width, getScreenWidthForWindow(sideways.width, sideways.height));
  // 852 / 393 = 2.17, inside 21:9: 720 * 2.17 = 1560.9, rounded to 1560
  assert.equal(width, 1560);
});

test("the turned frame fills the window it is turned in", () => {
  // iPad 10th generation upright, 820 by 1180: the frame is 1180 by 820 before
  // the CSS rotation, so after it covers the whole window
  const layout = getViewLayout(createView(820, 1180, true));
  const frame = getGameFrameSize(layout.width, layout.height, getScreenWidthForWindow(layout.width, layout.height));
  assert.equal(frame.width, 1180);
  assert.equal(frame.height, 820);
});

test("a desktop window keeps its layout", () => {
  const layout = getViewLayout(createView(1440, 789, false));
  assert.deepEqual({ ...layout }, { touch: false, rotated: false, width: 1440, height: 789 });
});

test("a window offset turns into the frame with the inverse rotation", () => {
  // rotate(90deg) points the frame's right down the window and its down to
  // the left: down 10 is right 10, left 5 is down 5
  assert.deepEqual({ ...toFrameOffset(-5, 10, true) }, { x: 10, y: 5 });
  assert.deepEqual({ ...toFrameOffset(5, -10, true) }, { x: -10, y: -5 });
  assert.deepEqual({ ...toFrameOffset(3, 4, false) }, { x: 3, y: 4 });
});

test("the knob stays inside the base", () => {
  assert.deepEqual({ ...getKnobOffset(30, 40, 60) }, { x: 30, y: 40 });
  // 150 px away along (3, 4): kept on the 60 px rim
  const knob = getKnobOffset(90, 120, 60);
  assertClose(knob.x, 36);
  assertClose(knob.y, 48);
});

test("the stick reads forward up, turn right, with a dead zone in the middle", () => {
  const radius = 60;
  assert.deepEqual({ ...getStickAxes(0, 0, radius) }, { forward: 0, turn: 0 });
  // Inside the dead zone nothing moves
  const resting = getStickAxes(radius * touchStickDeadZone * 0.9, 0, radius);
  assert.equal(resting.turn, 0);
  // Full push up walks forward at full speed, also past the rim
  assert.deepEqual({ ...getStickAxes(0, -radius, radius) }, { forward: 1, turn: 0 });
  assert.deepEqual({ ...getStickAxes(0, -3 * radius, radius) }, { forward: 1, turn: 0 });
  assert.deepEqual({ ...getStickAxes(0, radius, radius) }, { forward: -1, turn: 0 });
  // Half a push to the left turns left, with the dead zone taken out
  const half = getStickAxes(-radius / 2, 0, radius);
  assertClose(half.turn, -(0.5 - touchStickDeadZone) / (1 - touchStickDeadZone));
});

function createPlayer() {
  return {
    posX: 7.5,
    posY: 7.5,
    dirX: 1,
    dirY: 0,
    planeX: 0,
    planeY: 0.66,
    stepPhase: 0,
    bobAmount: 0,
  };
}

test("half a push walks half as far as W, and a full push as far", () => {
  const keyPlayer = createPlayer();
  const halfPlayer = createPlayer();
  const fullPlayer = createPlayer();
  updatePlayerInOpenWorld(keyPlayer, new Set(["forward"]), 1);
  updatePlayerInOpenWorld(halfPlayer, new Set(), 1, { forward: 0.5, turn: 0 });
  updatePlayerInOpenWorld(fullPlayer, new Set(), 1, { forward: 1, turn: 0 });
  assertClose(keyPlayer.posX - 7.5, moveSpeed);
  assertClose(halfPlayer.posX - 7.5, moveSpeed / 2);
  assertClose(fullPlayer.posX - 7.5, moveSpeed);
});

test("the stick turns like the arrows, and never faster with both", () => {
  const arrowPlayer = createPlayer();
  const stickPlayer = createPlayer();
  const bothPlayer = createPlayer();
  updatePlayerInOpenWorld(arrowPlayer, new Set(["turnRight"]), 1);
  updatePlayerInOpenWorld(stickPlayer, new Set(), 1, { forward: 0, turn: 1 });
  updatePlayerInOpenWorld(bothPlayer, new Set(["turnRight"]), 1, { forward: 0, turn: 1 });
  assertClose(stickPlayer.dirY, arrowPlayer.dirY);
  assertClose(bothPlayer.dirY, arrowPlayer.dirY);
  assert.ok(arrowPlayer.dirY > 0, "turning right did not turn right");
});

// A fake element with what js/touch.js reads and writes
function createElement(props = {}) {
  const listeners = {};
  const classes = new Set();
  return {
    hidden: false,
    style: {},
    dataset: {},
    offsetWidth: 0,
    offsetHeight: 0,
    classList: {
      add: (name) => classes.add(name),
      remove: (name) => classes.delete(name),
      contains: (name) => classes.has(name),
    },
    closest() {
      return this.dataset.touchAction ? this : null;
    },
    addEventListener(type, listener) {
      listeners[type] = listeners[type] || [];
      listeners[type].push(listener);
    },
    dispatch(type, touches) {
      const event = { changedTouches: touches, defaultPrevented: false, preventDefault() { this.defaultPrevented = true; } };
      for (const listener of listeners[type] || []) {
        listener(event);
      }
      return event;
    },
    ...props,
  };
}

// A 800 by 400 frame at the top-left of the window, turned or not
function createTouchSetup(rotated) {
  const layer = createElement();
  const stick = createElement({ offsetWidth: 120 });
  const knob = createElement();
  const fireButton = createElement({ dataset: { touchAction: "fire" } });
  const reloadButton = createElement({ dataset: { touchAction: "reload" } });
  const elements = { "touch-controls": layer, "touch-stick": stick, "touch-stick-knob": knob };
  const rect = rotated
    ? { left: 0, top: 0, width: 400, height: 800 }
    : { left: 0, top: 0, width: 800, height: 400 };
  const gameFrame = { offsetWidth: 800, offsetHeight: 400, getBoundingClientRect: () => rect };
  const page = {
    body: { dataset: { rotated: String(rotated) } },
    getElementById: (id) => elements[id],
  };
  const presses = { fire: 0, reload: 0 };
  const movement = { x: 0, y: 0 };
  const controls = getGlobal("createTouchControls")(
    page,
    gameFrame,
    { press: () => { presses.fire += 1; } },
    { press: () => { presses.reload += 1; } },
    { addMovement: (x, y) => { movement.x += x; movement.y += y; } },
  );
  return { controls, layer, stick, fireButton, reloadButton, presses, movement };
}

test("a touch on the left half grabs the stick under the thumb and drives the axes", () => {
  const { controls, layer, stick } = createTouchSetup(false);
  const start = layer.dispatch("touchstart", [{ identifier: 1, clientX: 200, clientY: 300, target: layer }]);
  assert.equal(start.defaultPrevented, true);
  assert.equal(stick.style.left, "140px");
  assert.equal(stick.style.top, "240px");
  assert.equal(controls.axes.forward, 0);

  // 60 px up is the whole radius: full speed forward
  layer.dispatch("touchmove", [{ identifier: 1, clientX: 200, clientY: 240, target: layer }]);
  assert.equal(controls.axes.forward, 1);
  assert.equal(controls.axes.turn, 0);

  layer.dispatch("touchend", [{ identifier: 1, clientX: 200, clientY: 240, target: layer }]);
  assert.equal(controls.axes.forward, 0);
  assert.equal(stick.style.left, "");
});

test("a swipe on the right half turns and looks like the mouse", () => {
  const { layer, movement } = createTouchSetup(false);
  layer.dispatch("touchstart", [{ identifier: 2, clientX: 600, clientY: 200, target: layer }]);
  layer.dispatch("touchmove", [{ identifier: 2, clientX: 640, clientY: 190, target: layer }]);
  assertClose(movement.x, 40 * touchLookScale);
  assertClose(movement.y, -10 * touchLookScale);
});

test("in the turned frame a swipe down the window turns right", () => {
  // Turned, the frame's right half is the bottom half of the window
  const { layer, movement, controls } = createTouchSetup(true);
  layer.dispatch("touchstart", [{ identifier: 3, clientX: 200, clientY: 600, target: layer }]);
  layer.dispatch("touchmove", [{ identifier: 3, clientX: 200, clientY: 650, target: layer }]);
  assertClose(movement.x, 50 * touchLookScale);
  assertClose(movement.y, 0);
  assert.equal(controls.axes.forward, 0);
});

test("the buttons press fire and reload once per touch", () => {
  const { layer, fireButton, reloadButton, presses } = createTouchSetup(false);
  layer.dispatch("touchstart", [{ identifier: 4, clientX: 750, clientY: 350, target: fireButton }]);
  assert.equal(presses.fire, 1);
  assert.equal(fireButton.classList.contains("pressed"), true);
  layer.dispatch("touchend", [{ identifier: 4, clientX: 750, clientY: 350, target: fireButton }]);
  assert.equal(fireButton.classList.contains("pressed"), false);

  layer.dispatch("touchstart", [{ identifier: 5, clientX: 650, clientY: 300, target: reloadButton }]);
  assert.equal(presses.reload, 1);
  assert.equal(presses.fire, 1);
});

test("hiding the controls lets go of the stick", () => {
  const { controls, layer } = createTouchSetup(false);
  controls.update(true);
  assert.equal(layer.hidden, false);
  layer.dispatch("touchstart", [{ identifier: 6, clientX: 200, clientY: 300, target: layer }]);
  layer.dispatch("touchmove", [{ identifier: 6, clientX: 200, clientY: 240, target: layer }]);
  assert.equal(controls.axes.forward, 1);

  controls.update(false);
  assert.equal(layer.hidden, true);
  assert.equal(controls.axes.forward, 0);
});

test("a fire or reload press and a swipe reach the shared inputs", () => {
  const target = { addEventListener() {} };
  const fireInput = getGlobal("createFireInput")(target, target);
  const reloadInput = getGlobal("createReloadInput")(target, target);
  const mouseInput = getGlobal("createMouseTurnInput")({ pointerLockElement: null }, target);

  fireInput.press();
  assert.equal(fireInput.consumeShot(), true);
  assert.equal(fireInput.consumeShot(), false);
  reloadInput.press();
  assert.equal(reloadInput.consumeReload(), true);
  mouseInput.addMovement(12, -5);
  assert.equal(mouseInput.consumeTurn(), 12);
  assert.equal(mouseInput.consumeLook(), -5);
});

test("a touch starts the audio when it lifts, a mouse when it presses", () => {
  const isAudioGesture = getGlobal("isAudioGesture");
  assert.equal(isAudioGesture({ type: "pointerdown", pointerType: "touch" }), false);
  assert.equal(isAudioGesture({ type: "pointerup", pointerType: "touch" }), true);
  assert.equal(isAudioGesture({ type: "pointerdown", pointerType: "mouse" }), true);
  assert.equal(isAudioGesture({ type: "keydown" }), true);
});
