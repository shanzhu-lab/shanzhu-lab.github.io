# shanzhu-lab.github.io

Landing page of [shanzhu.de](https://shanzhu.de).

`clay.js` shows `mangosteen.glb`, the logo in clay, with [three.js](https://threejs.org), leans it toward the mouse or a finger, and squishes it from where it is pressed. With reduced motion, the page keeps the still in `logo-clay.webp`. `vendor/three.min.js` holds the parts of three.js 0.188.0 that it imports, bundled with `esbuild --bundle --minify --format=esm`. The page has no build step, any static file server shows it.
