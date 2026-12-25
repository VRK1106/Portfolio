/* stage.js — one 3D scene in a box on the page. All stages share a single WebGL renderer: each is
   drawn off screen and copied into its own canvas, so a page can hold many without running out of
   graphics contexts. A stage only runs while it is on screen.

   A scene module exports default { view, build(ctx) }. `view` is what the camera must fit:
   { w, h, x, y, z, deep, pitch, yaw, turn } in scene units, `deep` being how far the scene comes forward
   of that point (or a function of the box's aspect ratio);
   build() adds objects to ctx.root and may return { update(dt, now), camera(view, dt, now) }. */

import { AmbientLight, DirectionalLight, Group, HemisphereLight, PerspectiveCamera, PointLight, Scene, WebGLRenderer, clamp, ease } from '3d/kit';
import { createHost } from '3d/host';

const P = window.Portfolio;
const { onFrame, pointer } = P.fx;
export const FOV = 30;
export const VIEW = 2 * Math.tan((FOV * Math.PI) / 360); // height seen per unit of distance

/* Is this device keeping up? Judged by the clock, over two-second spells while 3D is on screen, so a machine that
   manages six frames a second is found out in seconds. Two slow spells in a row and core.js lowers
   the level. Loading a room makes a single hitch, which is not enough. */
const FLOOR = { full: 34, light: 18 };
let spell = 0, count = 0, before = 0, strikes = 0;
export function pace(now) {
    if (now === before) return; // several stages share a frame
    if (now - before > 2500) { spell = 0; strikes = 0; } // the tab was hidden, or no scene was on screen
    before = now;
    if (!spell) { spell = now + 1000; count = 0; return; }
    if (now < spell) return;
    count++;
    if (now - spell < 2000) return;
    const fps = ((count - 1) * 1000) / (now - spell), floor = FLOOR[P.scene3d.level];
    spell = now; count = 1;
    strikes = fps < floor ? strikes + 1 : 0;
    if (strikes >= 2) { spell = 0; strikes = 0; P.scene3d.lower(); }
}
const light = () => P.scene3d.level !== 'full';

let renderer = null, lost = false, bufferW = 0, bufferH = 0;
const stages = new Set();
function sharedRenderer() {
    if (renderer) return renderer;
    renderer = new WebGLRenderer({ alpha: true, antialias: !light(), powerPreference: 'high-performance' });
    renderer.shadowMap.enabled = true;
    renderer.domElement.addEventListener('webglcontextlost', () => { lost = true; stages.forEach(s => s.fail()); });
    return renderer;
}

// Gone flat: the graphics memory goes back.
document.addEventListener('portfolio:scene', () => { if (P.scene3d.flat && renderer) renderer.forceContextLoss(); });

export const isDay = () => document.documentElement.dataset.theme === 'light';
const onTheme = [];
new MutationObserver(() => onTheme.forEach(fn => fn())).observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
export const watchTheme = (fn) => { onTheme.push(fn); fn(); };

// The same light everywhere: soft sky, warm sun with shadows.
export function addLights(scene, reach = 5) {
    const hemi = new HemisphereLight(0xe4f8ff, 0x2a5c80, 1.5);
    const fill = new AmbientLight(0xbfe4ff, 0.35);
    const sun = new DirectionalLight(0xfff1dc, 2.1);
    // Shadows are half the drawing.
    sun.castShadow = !light();
    document.addEventListener('portfolio:scene', () => { sun.castShadow = !light(); });
    sun.shadow.mapSize.set(1024, 1024);
    sun.shadow.bias = -0.0006;
    sun.shadow.normalBias = 0.03;
    sun.shadow.radius = 3;
    Object.assign(sun.shadow.camera, { left: -reach, right: reach, top: reach, bottom: -reach, near: 1, far: 40 });
    scene.add(hemi, fill, sun, sun.target);
    watchTheme(() => {
        const day = isDay();
        hemi.intensity = day ? 2.3 : 1.9;
        fill.intensity = day ? 0.4 : 0.5;
        sun.intensity = day ? 2.4 : 2.1;
        sun.color.set(day ? 0xfff1dc : 0xe2efff);
    });
    return { hemi, fill, sun };
}

/* mount(box, scene, { id, ratio }) — box is an element with a size of its own. */
export function mount(box, module, { id = '', ratio: cap = P.finePointer ? 1.5 : 1.25 } = {}) {
    const gl = sharedRenderer();
    const canvas = document.createElement('canvas');
    canvas.className = 'stage-canvas';
    canvas.setAttribute('aria-hidden', 'true');
    const overlay = document.createElement('div');
    overlay.className = 'stage-overlay';
    overlay.setAttribute('aria-hidden', 'true');
    box.prepend(canvas, overlay);
    const out = canvas.getContext('2d');

    const scene = new Scene();
    const camera = new PerspectiveCamera(FOV, 1, 0.3, 90);
    const root = new Group();
    scene.add(root);
    const spec = typeof module.view === 'function' ? module.view(1.6) : module.view;
    const lights = addLights(scene, Math.max(3, Math.max(spec.w, spec.h) * 0.72));
    let lamp = null;
    if (module.lamp) {
        const [x, y, z, color = 0xffc27a, power = 9] = module.lamp;
        lamp = new PointLight(color, power, 14, 1.6);
        lamp.position.set(x, y, z);
        scene.add(lamp);
    }

    let W = 1, H = 1, ratio = 1, fit = spec, dist = 10;
    const host = createHost({ camera, overlay, rect: () => canvas.getBoundingClientRect() });
    const ctx = host.scope(root, module.size || spec, id);
    ctx.box = box;
    ctx.camera = camera;
    ctx.lights = { ...lights, lamp };
    const life = module.build(ctx) || {};

    function size() {
        ratio = Math.min(devicePixelRatio || 1, light() ? 1 : cap);
        W = Math.max(1, box.clientWidth); H = Math.max(1, box.clientHeight);
        canvas.width = Math.round(W * ratio); canvas.height = Math.round(H * ratio);
        camera.aspect = W / H;
        camera.updateProjectionMatrix();
        fit = typeof module.view === 'function' ? module.view(W / H) : module.view;
        dist = Math.max(fit.h / VIEW, fit.w / (VIEW * camera.aspect)) + (fit.deep || 0);
    }
    size();
    // Resizing clears a canvas, so it waits for the next frame, which draws straight away.
    let resize = false;
    const again = () => { resize = true; };
    const resized = new ResizeObserver(again);
    resized.observe(box);
    document.addEventListener('portfolio:scene', again);

    /* Turning the scene by dragging its background */
    let drag = null, spin = 0, turn = 0, sway = 0, nod = 0, over = false;
    canvas.addEventListener('pointerdown', e => {
        if (e.button > 0) return;
        const taken = host.down(e);
        drag = { x: e.clientX, spin, taken };
        canvas.setPointerCapture(e.pointerId);
    });
    canvas.addEventListener('pointermove', e => {
        over = true;
        if (drag) {
            if (host.move(e)) return;
            spin = clamp(drag.spin - (e.clientX - drag.x) * 0.006, -(fit.turn ?? 0.5), fit.turn ?? 0.5);
            return;
        }
        if (e.pointerType !== 'mouse') return;
        const thing = host.hover(e);
        canvas.style.cursor = thing ? 'pointer' : 'grab';
        canvas.dataset.cursor = thing ? thing.cursor : (module.hint || 'turn');
    });
    const drop = (e) => { if (!drag) return; host.up(e); drag = null; if (!fit.free) spin = 0; if (e.pointerType !== 'mouse') host.leave(); };
    canvas.addEventListener('pointerup', drop);
    canvas.addEventListener('pointercancel', drop);
    canvas.addEventListener('pointerleave', () => { over = false; host.leave(); });
    // A finger on something that can be dragged moves that thing, not the page.
    canvas.addEventListener('touchstart', e => { if (host.draggable) e.preventDefault(); }, { passive: false });

    let last = 0;
    function frame(now) {
        if (resize) { resize = false; size(); }
        if (!last || now - last > 300) last = now - 16;
        const dt = Math.min(0.05, (now - last) / 1000);
        last = now;
        pace(now);

        turn = ease(turn, spin, drag ? 18 : 4, dt);
        sway = ease(sway, over ? (pointer.x / innerWidth - 0.5) * -0.14 : 0, 3, dt);
        nod = ease(nod, over ? (pointer.y / innerHeight - 0.5) * 0.07 : 0, 3, dt);
        const view = { x: fit.x || 0, y: fit.y || 0, z: fit.z || 0, yaw: (fit.yaw || 0) + turn + sway, pitch: (fit.pitch ?? 0.18) + nod, dist };
        host.frame(dt, now);
        if (life.update) life.update(dt, now);
        if (life.camera) life.camera(view, dt, now);
        camera.position.set(view.x + Math.sin(view.yaw) * Math.cos(view.pitch) * view.dist, view.y + Math.sin(view.pitch) * view.dist, view.z + Math.cos(view.yaw) * Math.cos(view.pitch) * view.dist);
        camera.lookAt(view.x, view.y, view.z);
        camera.updateMatrixWorld();
        const reach = Math.max(spec.w, spec.h);
        lights.sun.position.set(view.x - reach * 0.45, view.y + reach * 1.1 + 3, view.z + reach * 0.9 + 4);
        lights.sun.target.position.set(view.x, view.y, view.z);

        const w = canvas.width, h = canvas.height;
        if (w > bufferW || h > bufferH) { bufferW = Math.max(bufferW, w); bufferH = Math.max(bufferH, h); gl.setSize(bufferW, bufferH, false); }
        gl.setViewport(0, 0, w, h);
        gl.setScissor(0, 0, w, h);
        gl.setScissorTest(true);
        gl.render(scene, camera);
        out.clearRect(0, 0, w, h);
        out.drawImage(gl.domElement, 0, bufferH - h, w, h, 0, 0, w, h);
        host.labels(dt);
        if (!box.classList.contains('is-live')) box.classList.add('is-live');
    }

    let stop = null;
    const io = new IntersectionObserver(([entry]) => {
        if (entry.isIntersecting && !stop && !lost) stop = onFrame(frame);
        else if (!entry.isIntersecting && stop) { stop(); stop = null; last = 0; }
        host.quiet = !stop;
    }, { rootMargin: '80px' });
    io.observe(box);

    const stage = {
        box, scene, camera, ctx, life,
        info: () => ({ calls: gl.info.render.calls, triangles: gl.info.render.triangles, ratio, W, H }),
        fail() { if (stop) { stop(); stop = null; } io.disconnect(); resized.disconnect(); document.removeEventListener('portfolio:scene', again); canvas.remove(); overlay.remove(); box.classList.remove('is-live'); box.classList.add('is-flat'); stages.delete(stage); },
    };
    stages.add(stage);
    return stage;
}
