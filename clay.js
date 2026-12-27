/**
 * Replaces the still of the clay logo with the model itself, which leans toward the mouse or a finger.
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
  Scene,
  WebGLRenderer,
} from "./vendor/three.min.js";

const MAX_TURN = 0.27;
const MAX_NOD = 0.24;
const EASING_MS = 140;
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
  fruit.position.y = BODY_CENTER;
  fruit.add(model);
  return fruit;
}

/** Returns a function that leans the fruit to the given angles, drawing only while it moves. */
function leaner(fruit, draw) {
  const goal = { nod: 0, turn: 0 };
  let previous = null;

  function step(now) {
    const share = 1 - Math.exp(-Math.max(now - previous, 0) / EASING_MS);
    previous = now;
    fruit.rotation.x += (goal.nod - fruit.rotation.x) * share;
    fruit.rotation.y += (goal.turn - fruit.rotation.y) * share;
    draw();
    const left = Math.hypot(goal.nod - fruit.rotation.x, goal.turn - fruit.rotation.y);
    if (left > 0.0005) requestAnimationFrame(step);
    else previous = null;
  }

  return (nod, turn) => {
    Object.assign(goal, { nod, turn });
    if (previous === null) {
      previous = performance.now();
      requestAnimationFrame(step);
    }
  };
}

/** Returns how far a coordinate is from the center, from -1 to 1 at half the length of the page. */
function offset(position, center, length) {
  return Math.min(Math.max((position - center) / (length / 2), -1), 1);
}

const still = document.querySelector(".logo");
const fruit = await loadFruit();

const scene = new Scene();
scene.add(
  fruit,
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

const lean = leaner(fruit, draw);
const rest = () => lean(0, 0);

/** Leans the fruit toward a mouse or a finger. */
function leanToward({ clientX, clientY }) {
  const { x, y, width, height } = canvas.getBoundingClientRect();
  lean(
    MAX_NOD * offset(clientY, y + height / 2, innerHeight),
    MAX_TURN * offset(clientX, x + width / 2, innerWidth),
  );
}

addEventListener("pointermove", (event) => {
  if (event.pointerType !== "touch") leanToward(event);
});
document.documentElement.addEventListener("pointerleave", rest);
for (const type of ["touchstart", "touchmove"]) {
  addEventListener(type, ({ touches }) => leanToward(touches[0]), { passive: true });
}
for (const type of ["touchend", "touchcancel"]) addEventListener(type, rest);
