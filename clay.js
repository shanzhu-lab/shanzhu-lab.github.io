/**
 * Replaces the still of the clay logo with the model itself, which leans toward the mouse
 * or a finger and is squished from where it is pressed.
 *
 * The camera and the lights are those the still is rendered with, and the model rests in its pose.
 */
import {
  DirectionalLight,
  FrontSide,
  GLTFLoader,
  Group,
  HemisphereLight,
  NeutralToneMapping,
  PerspectiveCamera,
  Raycaster,
  Scene,
  Vector2,
  WebGLRenderer,
} from "./vendor/three.min.js";

const MAX_TURN = 0.27;
const MAX_NOD = 0.24;
const EASING_MS = 140;
const MAX_SQUISH = 0.63;
const MAX_BULGE = 0.08;
const MAX_PUSH = 0.13;
const DRAG_PX = 70;
const SPRING = { stiffness: 260, damping: 13, kick: 9 };
const CENTER = [0, 1.256, 0];
const BODY_CENTER = 0.91;

/** Returns a light that shines from a position to the center of the model. */
function lightFrom(position, color, intensity) {
  const light = new DirectionalLight(color, intensity);
  light.position.set(...position);
  light.target.position.set(...CENTER);
  light.target.updateMatrixWorld();
  return light;
}

/** Makes a light cast soft shadows within the model. */
function withShadow(light) {
  light.castShadow = true;
  light.shadow.mapSize.set(1024, 1024);
  light.shadow.radius = 6;
  light.shadow.normalBias = 0.03;
  Object.assign(light.shadow.camera, { left: -1.6, right: 1.6, top: 1.6, bottom: -1.6, near: 1, far: 12 });
  return light;
}

/** Loads the model into a group that turns about the center of the fruit. */
async function loadFruit() {
  const { scene: model } = await new GLTFLoader().loadAsync("mangosteen.glb");
  model.traverse((part) => {
    if (part.isMesh) {
      part.castShadow = part.receiveShadow = true;
      part.material.side = FrontSide;
    }
  });
  model.position.y = -BODY_CENTER;
  const fruit = new Group();
  fruit.add(model);
  return fruit;
}

const NO_SQUISH = Array(9).fill(0);

/** Returns the squish of a press from a direction, a symmetric matrix and a push, as nine numbers. */
function squishFrom({ x, y, z }) {
  return [x * x, y * y, z * z, x * y, x * z, y * z, x, y, z];
}

/** Makes the base flatter along a squish and wider around it, and pushes it away. */
function deform(base, [xx, yy, zz, xy, xz, yz, x, y, z]) {
  const wide = 1 + MAX_BULGE * (xx + yy + zz);
  const flat = -(MAX_SQUISH + MAX_BULGE);
  base.matrix.set(
    wide + flat * xx, flat * xy, flat * xz, -MAX_PUSH * x,
    flat * xy, wide + flat * yy, flat * yz, BODY_CENTER - MAX_PUSH * y,
    flat * xz, flat * yz, wide + flat * zz, -MAX_PUSH * z,
    0, 0, 0, 1,
  );
  base.matrixWorldNeedsUpdate = true;
}

/**
 * Returns functions that lean the fruit to an angle, and that squish it, with a kick or without.
 *
 * It eases into an angle, and gives way and recovers like a spring, from one direction to another too.
 * A press kicks the spring, so that a quick tap shows. The fruit is drawn only while it moves.
 */
function animate(fruit, base, draw) {
  const goal = { nod: 0, turn: 0, squish: NO_SQUISH };
  const squish = [...NO_SQUISH];
  let speed = [...NO_SQUISH];
  let previous = null;

  function step(now) {
    const elapsed = Math.min(Math.max(now - previous, 0), 32);
    previous = now;
    const share = 1 - Math.exp(-elapsed / EASING_MS);
    fruit.rotation.x += (goal.nod - fruit.rotation.x) * share;
    fruit.rotation.y += (goal.turn - fruit.rotation.y) * share;

    for (const i of squish.keys()) {
      speed[i] += ((goal.squish[i] - squish[i]) * SPRING.stiffness - speed[i] * SPRING.damping) * (elapsed / 1000);
      squish[i] += speed[i] * (elapsed / 1000);
    }
    deform(base, squish);
    draw();

    const left = Math.hypot(
      goal.nod - fruit.rotation.x,
      goal.turn - fruit.rotation.y,
      ...squish.map((value, i) => goal.squish[i] - value),
      ...speed.map((value) => value / 10),
    );
    if (left > 0.0005) requestAnimationFrame(step);
    else previous = null;
  }

  function start(changes) {
    Object.assign(goal, changes);
    if (previous === null) {
      previous = performance.now();
      requestAnimationFrame(step);
    }
  }

  return {
    lean: (nod, turn) => start({ nod, turn }),
    squishTo: (squish) => start({ squish }),
    kick: (squish) => {
      speed = squish.map((value) => value * SPRING.kick);
      start({ squish });
    },
  };
}

/** Returns how far a coordinate is from the center, from -1 to 1 at half the length of the page. */
function offset(position, center, length) {
  return Math.min(Math.max((position - center) / (length / 2), -1), 1);
}

const still = document.querySelector(".logo");
const fruit = await loadFruit();

const base = new Group();
base.matrixAutoUpdate = false;
base.add(fruit);
deform(base, NO_SQUISH);

const scene = new Scene();
scene.add(
  base,
  withShadow(lightFrom([3.6, 5.2, 3.4], "#fff4e2", 2.5)),
  withShadow(lightFrom([3, 6.5, 3.5], "#fff6ea", 1.5)),
  lightFrom([-5, 2.6, 3.5], "#e6ddff", 0.5),
  lightFrom([-2.6, 4.2, -4.6], "#ffe9d2", 2.2),
  new HemisphereLight("#fff1e0", "#ffe2b8", 1.8),
);

const camera = new PerspectiveCamera(17.86, 1, 1, 20);
camera.position.set(0, 5.079, 8.587);
camera.lookAt(...CENTER);

const renderer = new WebGLRenderer({ alpha: true, antialias: true });
const canvas = renderer.domElement;
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.setSize(still.width, still.height, false);
renderer.toneMapping = NeutralToneMapping;
renderer.shadowMap.enabled = true;
canvas.className = still.className;

const draw = () => renderer.render(scene, camera);
draw();
still.replaceWith(canvas);

const { lean, squishTo, kick } = animate(fruit, base, draw);
const raycaster = new Raycaster();
const viewer = camera.position.clone().setY(camera.position.y - BODY_CENTER).normalize();
let pressed = null;

/**
 * Returns the direction a mouse or a finger presses the fruit from, if it is on the fruit.
 *
 * It is halfway between the spot and the viewer, at 45 degrees on the outline of the fruit and behind it.
 */
function directionOf({ clientX, clientY }) {
  const { x, y, width, height } = canvas.getBoundingClientRect();
  const spot = new Vector2(((clientX - x) / width) * 2 - 1, 1 - ((clientY - y) / height) * 2);
  raycaster.setFromCamera(spot, camera);
  const [hit] = raycaster.intersectObject(base);
  if (!hit) return null;
  hit.point.y -= BODY_CENTER;
  const spotted = hit.point.normalize();
  const behind = Math.max(-spotted.dot(viewer), 0);
  return spotted.addScaledVector(viewer, behind).normalize().add(viewer).normalize();
}

/** Squishes the fruit from where it is pressed, and nothing where it is missed. */
function press(event) {
  const direction = directionOf(event);
  if (!direction) return;
  pressed = { x: event.clientX, y: event.clientY, squish: squishFrom(direction) };
  kick(pressed.squish);
}

/** Lets the fruit recover. */
function release() {
  pressed = null;
  squishTo(NO_SQUISH);
}

/** Leans the fruit toward a mouse or a finger, and eases a press off as it is dragged away. */
function follow(event) {
  const { x, y, width, height } = canvas.getBoundingClientRect();
  lean(
    MAX_NOD * offset(event.clientY, y + height / 2, innerHeight),
    MAX_TURN * offset(event.clientX, x + width / 2, innerWidth),
  );
  if (!pressed) return;
  const dragged = Math.hypot(event.clientX - pressed.x, event.clientY - pressed.y);
  const strength = Math.max(1 - dragged / DRAG_PX, 0);
  squishTo(pressed.squish.map((value) => value * strength));
}

/** Listens to every pointer but fingers, whose pointer events end when the page scrolls. */
function onPointer(type, react, target = window) {
  target.addEventListener(type, (event) => {
    if (event.pointerType !== "touch") react(event);
  });
}

canvas.addEventListener("pointerdown", press);
onPointer("pointermove", follow);
onPointer("pointerup", release);
onPointer("pointercancel", release);
onPointer("pointerleave", () => lean(0, 0), document.documentElement);
for (const type of ["touchstart", "touchmove"]) {
  addEventListener(type, ({ touches }) => follow(touches[0]), { passive: true });
}
for (const type of ["touchend", "touchcancel"]) {
  addEventListener(type, () => {
    lean(0, 0);
    release();
  });
}
