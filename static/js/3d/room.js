/* room.js — the shell of a room cut into the ice, and a way to show one room on its own stage.
   Each file in rooms/ exports default { size: { w, h, d }, wall, pitch, build(ctx) }: the floor is y = 0,
   the room spans x from -w/2 to w/2 and z from -d (back wall) to 0 (the open front).
   build() may return { update(dt, now), steps: [[x, y, z, nudgeX, nudgeY], ...] }; steps mark where
   each part of the project's flow sits, for the X-ray. */

import { BAKED, Color, G, Mesh, MeshLambertMaterial, PlaneGeometry, bake, cone, pivot, rod } from '3d/kit';
import { xray } from '3d/xray';

const HALF = Math.PI / 2;

// `open` leaves the ceiling and its lamp out, for a room seen from above.
export function buildShell(root, room, open = false) {
    const { w, h, d } = room.size;
    const wall = new MeshLambertMaterial({ color: room.wall, side: 2 });
    const side = new MeshLambertMaterial({ color: new Color(room.wall).multiplyScalar(0.86), side: 2 });
    const floor = new MeshLambertMaterial({ color: room.floor ? new Color(room.floor) : new Color(room.wall).multiplyScalar(0.62), side: 2 });
    const plane = (pw, ph, mat, x, y, z, rx, ry) => {
        const m = new Mesh(new PlaneGeometry(pw, ph), mat);
        m.position.set(x, y, z);
        m.rotation.set(rx, ry, 0);
        m.receiveShadow = true;
        root.add(m);
        return m;
    };
    const back = plane(w, h, wall, 0, h / 2, -d, 0, 0);
    plane(d, h, side, -w / 2, h / 2, -d / 2, 0, HALF);
    plane(d, h, side, w / 2, h / 2, -d / 2, 0, -HALF);
    if (!open) plane(w, d, side, 0, h, -d / 2, HALF, 0);
    const ground = plane(w, d, floor, 0, 0, -d / 2, -HALF, 0);
    // A skirting line, and the hanging lamp.
    const trim = new Color(room.wall).multiplyScalar(0.5).getHex();
    const skirting = bake([[G.box(w, 0.09, 0.03), trim, [0, 0.045, -d + 0.02]], [G.box(0.03, 0.09, d), trim, [-w / 2 + 0.02, 0.045, -d / 2]], [G.box(0.03, 0.09, d), trim, [w / 2 - 0.02, 0.045, -d / 2]]]);
    skirting.castShadow = false;
    // The lamp sits up against the ceiling, near the front, so it never hangs over what is on the wall.
    const shade = cone(0.24, 0.14, 0xffb02e, 0, -0.11, 0, 14);
    const lamp = pivot(0, h, -d * 0.2, rod(0.012, 0.08, 0x27354a, 0, -0.03, 0, 4), shade);
    root.add(skirting);
    if (!open) root.add(lamp);
    return { walls: [{ material: wall, clear: 0.16 }, { material: side, clear: 0.12 }, { material: floor, clear: 0.4 }], targets: [back, ground], lamp };
}

// The machine parts of a room: everything matte or glossy that isn't the shell or a penguin.
export function machineOf(root, shell, ctx) {
    const crew = new Set();
    ctx.birds().forEach(b => b.group.traverse(o => crew.add(o)));
    const shellMaterials = new Set(shell.walls.map(s => s.material));
    const parts = [];
    root.traverse(m => { if (m.isMesh && m.castShadow && !m.material.isMeshBasicMaterial && !shellMaterials.has(m.material) && !crew.has(m)) parts.push(m); });
    return parts;
}

export function setClear(list, v) {
    list.forEach(({ material, clear }) => {
        const see = v > 0.01;
        if (material.transparent !== see) { material.transparent = see; material.needsUpdate = true; }
        material.opacity = 1 + (clear - 1) * v;
        material.depthWrite = v < 0.5;
    });
}

// The X-ray for a finished room. Its machine gets its own copies of the shared paints first.
export function roomXray(root, room, shell, life, ctx, names, labels) {
    const own = new Map();
    const machine = machineOf(root, shell, ctx);
    machine.forEach(m => {
        if (!own.has(m.material)) own.set(m.material, m.material.clone());
        m.material = own.get(m.material);
    });
    const glass = xray(root, machine, life.steps, names, labels);
    const solid = [...[...own.values()].map(material => ({ material, clear: 0.14 })), ...shell.walls];
    return { glass, solid };
}

/* One room as a scene for stage.js: a doll's house cut from ice, seen from above. */
export function roomScene(room, steps = []) {
    const { w, h, d } = room.size;
    const view = (aspect) => {
        // The squarer the box, the steeper the look down, so a wide room still fills it.
        const pitch = Math.min(0.72, Math.max(0.3, 0.3 + (w / h - aspect) * 0.24));
        return { w: w + d * 0.16 + 0.7, h: h * Math.cos(pitch) + d * Math.sin(pitch) * 0.95 + 0.5, y: h * 0.42, z: -d * 0.5, deep: d * 0.5 * Math.cos(pitch), pitch, yaw: -0.16, turn: 0.75 };
    };
    return {
        size: room.size, view,
        lamp: [0, h + 0.5, -d * 0.35, 0xffd9a0, w > 5 ? 22 : 11],
        build(ctx) {
            const shell = buildShell(ctx.root, room, true);
            const rim = 0.26;
            ctx.root.add(bake([
                [G.slab(w + rim * 2, rim, d + 0.3, 0.07), 0xd9f4fc, [0, -rim / 2 - 0.01, -d / 2 + 0.05]],
                [G.slab(rim, h + 0.12, d + 0.24, 0.08), 0xe2f6fd, [-w / 2 - rim / 2 - 0.01, h / 2, -d / 2 + 0.02]],
                [G.slab(rim, h + 0.12, d + 0.24, 0.08), 0xe2f6fd, [w / 2 + rim / 2 + 0.01, h / 2, -d / 2 + 0.02]],
                [G.slab(w + rim * 2, h + 0.12, rim, 0.08), 0xeafaff, [0, h / 2, -d - rim / 2 - 0.01]],
            ], BAKED));
            const life = room.build(ctx) || {};
            if (!life.steps || !steps.length) return life;
            const labels = document.createElement('div');
            labels.className = 'berg-labels';
            ctx.overlay().appendChild(labels);
            const { glass, solid } = roomXray(ctx.root, room, shell, life, ctx, steps, labels);
            let shown = 0;
            return {
                ...life,
                xray: 0,
                update(dt, now) {
                    if (life.update) life.update(dt, now);
                    const next = Math.abs(shown - this.xray) < 0.004 ? this.xray : shown + (this.xray - shown) * Math.min(1, dt * 7);
                    if (next !== shown) { shown = next; setClear(solid, shown); glass.set(shown); }
                    glass.update(now, ctx.screen, shown);
                },
            };
        },
    };
}
