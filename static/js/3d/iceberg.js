/* iceberg.js — the home scene: one iceberg, sliced open. A colony of penguins lives on the tip
   (colony.js) and every project has a room below the water (rooms/*.js), staffed by more of them.
   fx.js (initWork) decides where the visitor is; this file only draws it. It holds no copy and no
   project rules: names and steps come from the page, and the demos on the page run the rooms.
   Loaded only on wide screens with WebGL 2 and motion allowed; otherwise the page is a plain list. */

import {
    ExtrudeGeometry, Group, Mesh, MeshLambertMaterial, PerspectiveCamera, PointLight, Raycaster, RepeatWrapping, Scene, Shape, Vector2, Vector3, WebGLRenderer, clamp, drawn, ease, lerp, rng, smooth,
} from '3d/kit';
import { buildColony, DECK } from '3d/colony';
import { buildTip, facets, iceMaterial } from '3d/tip';
import { createHost } from '3d/host';
import { buildShell, roomXray, setClear } from '3d/room';
import { addLights, FOV, pace, VIEW } from '3d/stage';

const P = window.Portfolio;
const { pointer, whileVisible } = P.fx;
const light = () => P.scene3d.level !== 'full';

// Where each project's room sits in the ice: which row, and left or right of the middle.
const PLACES = {
    'yardlogic': [0, 0], 'reconcile-ai': [1, -1], 'placement-qa': [1, 1], 'shellsense': [2, -1], 'agent-pengu': [2, 1],
    'gdc-attendance': [3, -1], 'ai-learning-platform': [3, 1], 'campity': [4, -1], 'msme-underwriting': [4, 1],
};
const FLOORS = [-4.1, -7.4, -10.5, -13.5, -16.5];
const BERG_TOP = 4.4, BERG_BOTTOM = -20;
// Half-width of the ice at each depth.
const HULL = [[0, 4.8], [-1.1, 5.3], [-2.6, 5.9], [-4.3, 6], [-7.4, 5.8], [-10.5, 5.5], [-13.5, 5.2], [-16.5, 4.7], [-17.6, 3.3], [-18.9, 1.6], [BERG_BOTTOM, 0.25]];

/* ---------- The ice ---------- */
function buildIce(scene, holes) {
    const rand = rng(7);
    const ice = iceMaterial();

    // Under water: only the back half. The front is sliced off at z = 0.
    const SIDES = 16;
    const edge = { left: [], right: [] };
    const hull = HULL.map(([y, half]) => {
        const ring = [];
        for (let i = 0; i <= SIDES; i++) {
            const a = Math.PI * (i / SIDES);
            const rough = i === 0 || i === SIDES ? 1 + (rand() - 0.5) * 0.08 : 1 + (rand() - 0.5) * 0.14;
            // Squarish in plan, so the room corners stay inside the ice.
            const cx = Math.sign(Math.cos(a)) * Math.pow(Math.abs(Math.cos(a)), 0.55), cz = Math.pow(Math.max(0, Math.sin(a)), 0.55);
            ring.push(new Vector3(cx * half * rough, y, -cz * Math.max(half * 1.22, 0.2) * rough));
        }
        edge.right.push(ring[0]); edge.left.push(ring[SIDES]);
        return ring;
    });
    const shell = new Mesh(facets(hull, false), ice);
    scene.add(shell);

    // The slice: a slab with a hole for each room.
    const face = new Shape();
    edge.left.forEach((p, i) => (i ? face.lineTo(p.x, p.y) : face.moveTo(p.x, p.y)));
    [...edge.right].reverse().forEach(p => face.lineTo(p.x, p.y));
    holes.forEach(({ x, floor, w, h }) => {
        const hole = new Shape();
        const l = x - w / 2, t = floor + h, cut = 0.32;
        hole.moveTo(l, floor).lineTo(l, t - cut * 0.7).lineTo(l + cut, t).lineTo(l + w - cut * 0.8, t).lineTo(l + w, t - cut).lineTo(l + w, floor).closePath();
        face.holes.push(hole);
    });
    const strata = drawn(1024, 1024, (g, w, h) => {
        const wash = g.createLinearGradient(0, 0, 0, h);
        wash.addColorStop(0, '#c4eefb'); wash.addColorStop(0.28, '#7fcbe4'); wash.addColorStop(0.7, '#4793bd'); wash.addColorStop(1, '#255d8a');
        g.fillStyle = wash; g.fillRect(0, 0, w, h);
        // Yearly snow layers, trapped air and a few cracks, as in a real ice core.
        for (let y = 8; y < h; y += 14 + rand() * 26) {
            g.strokeStyle = `rgba(255,255,255,${0.1 + rand() * 0.28})`;
            g.lineWidth = 1 + rand() * 5;
            const ph = rand() * 6;
            g.beginPath();
            for (let x = 0; x <= w; x += 32) g.lineTo(x, y + Math.sin(x * 0.009 + ph) * 9 + Math.sin(x * 0.031 + ph) * 3);
            g.stroke();
        }
        for (let i = 0; i < 420; i++) {
            g.fillStyle = `rgba(255,255,255,${0.15 + rand() * 0.4})`;
            g.beginPath(); g.arc(rand() * w, rand() * h, 0.8 + rand() * 2.4, 0, 7); g.fill();
        }
        g.lineWidth = 2;
        for (let i = 0; i < 9; i++) {
            let x = rand() * w, y = rand() * h;
            g.strokeStyle = 'rgba(20,80,120,.28)';
            g.beginPath(); g.moveTo(x, y);
            for (let k = 0; k < 6; k++) g.lineTo(x += (rand() - 0.5) * 70, y += 12 + rand() * 34);
            g.stroke();
        }
    });
    strata.wrapS = strata.wrapT = RepeatWrapping;
    strata.repeat.set(1 / 13.6, 1 / -BERG_BOTTOM);
    strata.offset.set(0.5, 1);
    const sliceMat = new MeshLambertMaterial({ map: strata });
    const rimMat = new MeshLambertMaterial({ color: 0xeafaff });
    const slice = new Mesh(new ExtrudeGeometry(face, { depth: 0.3, bevelThickness: 0.07, bevelSize: 0.07, bevelSegments: 1 }), [sliceMat, rimMat]);
    slice.position.z = -0.37;
    scene.add(slice);

    // Above water: the colony's deck and the peaks behind it.
    const tip = buildTip(scene, ice, rand);
    return { materials: [ice, sliceMat, rimMat], tip };
}

/* ---------- The scene ---------- */
export async function start({ canvas, labels, walk }) {
    const stops = walk.stops.map(el => ({ el, id: el.id.replace(/^stop-/, '') })).map(s => ({ ...s, place: PLACES[s.id] }));
    const loaded = await Promise.all(stops.map(s => (s.place ? import(`3d/rooms/${s.id}`).catch(err => { console.error(err); return null; }) : null)));

    const renderer = new WebGLRenderer({ canvas, alpha: true, antialias: !light(), powerPreference: 'high-performance' });
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.autoUpdate = false;
    const scene = new Scene();
    const camera = new PerspectiveCamera(FOV, 1, 0.5, 120);
    const { sun } = addLights(scene, 6);
    const lamps = [0, 1].map(() => { const l = new PointLight(0xffc27a, 0, 13, 1.6); scene.add(l); return l; });

    const rooms = [];
    stops.forEach((stop, index) => {
        if (!loaded[index]) return;
        const spec = loaded[index].default, [row, side] = stop.place;
        rooms.push({ ...stop, index, spec, w: spec.size.w, h: spec.size.h, x: side * (spec.size.w / 2 + 0.2), floor: FLOORS[row] });
    });
    const { materials, tip } = buildIce(scene, rooms);
    const ice = materials.map(material => ({ material, clear: 0.1 }));

    // In a room, speech keeps off the project's card on the left and the depth gauge on the right.
    const edges = () => (inRoom() ? { left: walk.left(), right: W - 84 } : { left: 0, right: W });
    const host = createHost({ camera, overlay: labels, rect: () => canvas.getBoundingClientRect(), edges });
    const top = new Group();
    scene.add(top);
    const colonyCtx = host.scope(top, null, 'colony');
    const colony = buildColony(colonyCtx, tip, camera);

    const targets = [];
    rooms.forEach(r => {
        const { size } = r.spec;
        r.group = new Group();
        r.group.position.set(r.x, r.floor, 0);
        scene.add(r.group);
        const shell = buildShell(r.group, r.spec);
        shell.targets.forEach(m => { m.userData.room = r; targets.push(m); });
        r.ctx = host.scope(r.group, size, r.id);
        r.life = r.spec.build(r.ctx) || {};
        const steps = Array.from(r.el.querySelectorAll('.stop-flow li'), li => li.textContent.trim());
        if (r.life.steps && steps.length === r.life.steps.length) Object.assign(r, roomXray(r.group, r.spec, shell, r.life, r.ctx, steps, labels));
        r.slider = r.el.querySelector('.xray input');
        r.name = document.createElement('span');
        r.name.className = 'berg-name';
        r.name.textContent = r.el.dataset.name;
        labels.appendChild(r.name);
        r.centre = new Vector3(r.x, r.floor + size.h * 0.47, -size.d * 0.32);
        r.corners = [-1, 1].map(s => new Vector3(r.x + s * size.w / 2, r.floor + size.h, 0));
        r.lamp = new Vector3(r.x, r.floor + size.h - 0.62, -size.d * 0.38);
        r.xray = 0; r.applied = 0;
    });
    const roomAt = (i) => rooms.find(r => r.index === i) || null;

    /* Size and quality: 1.25 keeps basic laptop graphics near 60 frames a second; a weaker device draws fewer pixels. */
    let W = 1, H = 1, ratio = 1;
    function size() {
        ratio = Math.min(devicePixelRatio || 1, light() ? 0.8 : 1.25);
        W = canvas.clientWidth || innerWidth; H = canvas.clientHeight || innerHeight;
        renderer.setPixelRatio(ratio);
        renderer.setSize(W, H, false);
        camera.aspect = W / H;
        camera.updateProjectionMatrix();
    }
    size();
    let resize = false; // resizing clears the canvas, so it waits for the next frame
    new ResizeObserver(() => { resize = true; }).observe(canvas);
    document.addEventListener('portfolio:scene', () => {
        resize = true;
        // The list has taken over (fx.js), so give the graphics memory back.
        if (P.scene3d.flat) renderer.forceContextLoss();
    });

    /* Where the visitor is: 0 on the tip, 1 out where the whole iceberg shows, 2 in a room. */
    let outing = 0, near = 0, here = null;
    const onTip = () => outing < 0.35;
    const inRoom = () => near > 0.6;
    host.only = (thing) => (onTip() ? thing.root === top : inRoom() && !!here && thing.root === here.group);

    /* Turning the iceberg, and picking a room */
    let turn = 0, spin = 0, drag = null, hover = null;
    const ray = new Raycaster(), at = new Vector2();
    function roomUnder(e) {
        if (onTip()) return null;
        const b = canvas.getBoundingClientRect();
        at.set(((e.clientX - b.left) / W) * 2 - 1, 1 - ((e.clientY - b.top) / H) * 2);
        ray.setFromCamera(at, camera);
        const hit = ray.intersectObjects(targets.filter(t => t.parent.visible), false)[0];
        return hit ? hit.object.userData.room : null;
    }
    canvas.addEventListener('pointerdown', e => {
        if (e.button > 0) return;
        const taken = host.down(e);
        drag = { x: e.clientX, turn, taken, moved: false };
        canvas.setPointerCapture(e.pointerId);
    });
    canvas.addEventListener('pointermove', e => {
        if (drag) {
            if (host.move(e)) return;
            const dx = e.clientX - drag.x;
            if (Math.abs(dx) > 5) drag.moved = true;
            spin = clamp(drag.turn - dx * 0.005, -1.15, 1.15);
            return;
        }
        const thing = host.hover(e);
        hover = thing ? null : roomUnder(e);
        const other = hover && (!inRoom() || hover !== here);
        canvas.style.cursor = thing || other ? 'pointer' : 'grab';
        canvas.dataset.cursor = thing ? thing.cursor : other ? 'enter' : 'turn';
    });
    const drop = (e) => {
        if (!drag) return;
        const { moved, taken } = drag;
        drag = null;
        spin = 0; // it settles back, so a room is never left facing away
        host.up(e);
        if (!moved && !taken && e.type === 'pointerup') {
            const r = roomUnder(e);
            if (r) walk.go(r.index);
        }
    };
    canvas.addEventListener('pointerup', drop);
    canvas.addEventListener('pointercancel', drop);
    canvas.addEventListener('pointerleave', () => { hover = null; host.leave(); });
    canvas.addEventListener('touchstart', e => { if (host.draggable) e.preventDefault(); }, { passive: false }); // as in stage.js

    /* The three kinds of view. `left` is where the page's column ends; the scene sits beside it. */
    const fit = (h, w, left, margin) => {
        const room = Math.max(300, W - left - margin);
        return { dist: Math.max(h / VIEW, (w * H) / (VIEW * room)), shift: left + room / 2 - W / 2 };
    };
    const tipView = () => ({ x: 0.3, y: 1.6, z: 0, pitch: 0.17, yaw: -0.2, ...fit(8.2, 10, walk.heroLeft(), 60) });
    const wholeView = () => ({ x: 0, y: (BERG_TOP + BERG_BOTTOM) / 2 - 0.4, z: -2, pitch: 0.08, yaw: -0.2, ...fit((BERG_TOP - BERG_BOTTOM) * 1.1, 13, 0, 0) });
    function roomView(i) {
        const r = roomAt(i);
        if (!r) return wholeView();
        return { x: r.centre.x, y: r.centre.y, z: r.centre.z, pitch: r.spec.pitch || 0.24, yaw: -0.14, ...fit(r.h * 1.7, r.w * 1.16, walk.left(), 80) };
    }
    const mix = (a, b, t) => Object.fromEntries(Object.keys(a).map(k => [k, lerp(a[k], b[k], t)]));

    const v = new Vector3();
    const toScreen = (p) => { v.copy(p).project(camera); return { x: (v.x * 0.5 + 0.5) * W, y: (0.5 - v.y * 0.5) * H }; };
    // A room's name sits on top of the room. A long one grows outward, over bare ice, never toward the room next door.
    const putName = (r, show) => {
        r.name.style.opacity = show;
        if (show <= 0.01) return;
        const [a, b] = r.corners.map(toScreen);
        const side = Math.sign(r.x), wide = b.x - a.x, w = Math.min(r.name.offsetWidth, wide * 1.75);
        const x = (a.x + b.x) / 2 + side * Math.max(0, (w - wide) / 2);
        r.name.style.maxWidth = `${Math.round(wide * (side ? 1.75 : 1))}px`;
        r.name.style.transform = `translate(-50%, -100%) translate(${x.toFixed(1)}px, ${((a.y + b.y) / 2 + 4).toFixed(1)}px)`;
    };

    // Once now, so a room seen from the one next door is already set up.
    rooms.forEach(r => { r.ctx.quiet = true; if (r.life.update) r.life.update(0.016, performance.now()); });
    let shade = false;
    let last = performance.now(), view = null, sway = 0, nod = 0, clear = 0;
    const ledge = new Vector3(1.75, DECK, 1.45); // where Tux stands, at the front of the ice

    function frame(now) {
        if (resize) { resize = false; size(); }
        const dt = Math.min(0.05, (now - last) / 1000);
        last = now;
        pace(now);

        outing = smooth(clamp(walk.dive / 0.42, 0, 1));
        near = smooth(clamp((walk.dive - 0.62) / 0.38, 0, 1));
        const i = Math.min(stops.length - 1, Math.floor(walk.at));
        const f = smooth(clamp((walk.at - i - 0.25) / 0.5, 0, 1));
        let want = roomView(i);
        if (f > 0 && i + 1 < stops.length) {
            want = mix(want, roomView(i + 1), f);
            want.dist += Math.sin(f * Math.PI) * 3; // pull back a little between rooms
        }
        want = mix(mix(tipView(), wholeView(), outing), want, near);
        // Past the last room the iceberg rises out of view, so the page below starts on open water.
        want.y -= walk.leave * 9;
        if (view) Object.keys(view).forEach(key => { view[key] = ease(view[key], want[key], 7, dt); });
        else view = want;

        turn = ease(turn, spin, drag ? 18 : 4, dt);
        sway = ease(sway, (pointer.x / innerWidth - 0.5) * -0.12, 3, dt);
        nod = ease(nod, (pointer.y / innerHeight - 0.5) * 0.05, 3, dt);
        const yaw = view.yaw + turn + sway, pitch = view.pitch + nod;

        here = roomAt(Math.round(walk.at));
        host.frame(dt, now);
        top.visible = near < 0.7;
        if (top.visible) colony.update(dt, now);
        colonyCtx.quiet = outing > 0.6;
        rooms.forEach(r => {
            const away = Math.abs(r.index - walk.at);
            r.group.visible = near < 0.98 || away < 3.2;
            r.ctx.quiet = r !== here || near < 0.6;
            // From afar the rooms stand still; up close the one you are in, and its neighbour, live.
            if (r.life.update && near > 0.3 && away < 1.2) r.life.update(dt, now);
        });

        camera.position.set(view.x + Math.sin(yaw) * Math.cos(pitch) * view.dist, view.y + Math.sin(pitch) * view.dist, view.z + Math.cos(yaw) * Math.cos(pitch) * view.dist);
        camera.lookAt(view.x, view.y, view.z);
        camera.updateMatrixWorld();
        // Line the iceberg's waterline up with the sea behind it while that is on screen.
        camera.clearViewOffset();
        const drift = walk.waterline() - toScreen(v.set(0, 0, 0)).y;
        const hold = 1 - smooth(clamp((walk.dive - 0.1) / 0.32, 0, 1));
        camera.setViewOffset(W, H, -view.shift, -drift * hold, W, H);

        // The sun and two lamps follow the visitor.
        const spot = near > 0.5 && here ? here.group.position : v.set(0, 0.6, 0);
        sun.position.set(spot.x - 4, spot.y + 9, 11);
        sun.target.position.set(spot.x, spot.y + 1, -2);
        const lit = near < 0.6 && hover ? hover : here;
        [lit, roomAt(i + 1 === (lit && lit.index) ? i : i + 1)].forEach((r, k) => {
            if (!r) { lamps[k].intensity = 0; return; }
            const power = (r.w > 5 ? 18 : 9) * (near > 0.3 || hover === r ? 1 : 0) * (k ? 0.7 : 1.3);
            if (lamps[k].userData.r !== r) { lamps[k].userData.r = r; lamps[k].intensity = 0; lamps[k].position.copy(r.lamp); }
            lamps[k].intensity = ease(lamps[k].intensity, power, 6, dt);
        });
        // Shadows are half the drawing, and nobody sees them trail by one frame.
        shade = !shade;
        renderer.shadowMap.needsUpdate = shade && (onTip() || near > 0.4);

        // X-ray: the slider on each room's own card. The ice clears around the room you are in.
        let see = 0;
        rooms.forEach(r => {
            if (!r.glass) return;
            const goal = r === here && near > 0.6 && r.slider ? r.slider.value / 100 : 0;
            r.xray = Math.abs(r.xray - goal) < 0.004 ? goal : ease(r.xray, goal, 6, dt);
            if (r.xray !== r.applied) { r.applied = r.xray; setClear(r.solid, r.xray); r.glass.set(r.xray); }
            see = Math.max(see, r.xray);
        });
        if (see !== clear) { clear = see; setClear(ice, clear); }

        const names = clamp(outing * 3 - 2, 0, 1) * (1 - clamp(near * 4, 0, 1));
        rooms.forEach(r => {
            putName(r, names);
            r.name.classList.toggle('is-hot', r === hover);
            if (r.glass) r.glass.update(now, host.screen, r.group.visible ? r.xray : 0);
        });
        if (walk.dive < 1) walk.ledge(toScreen(ledge));
        renderer.render(scene, camera);
        host.labels(dt);
        if (!canvas.classList.contains('is-ready')) canvas.classList.add('is-ready');
    }
    whileVisible(canvas, (now) => { if (walk.enabled()) { host.quiet = false; frame(now); } });
    new IntersectionObserver(([e]) => { host.quiet = !e.isIntersecting; }).observe(canvas);
    canvas.addEventListener('webglcontextlost', () => walk.fail());
    return { info: () => ({ ...renderer.info.render, ratio, level: P.scene3d.level }), rooms, scene, host };
}
