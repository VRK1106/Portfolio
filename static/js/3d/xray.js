/* xray.js — turns a room to glass: outlines on the machine, and a cable that runs through the
   project's real steps in place, with a signal travelling along it. */

import { CatmullRomCurve3, EdgesGeometry, Group, LineBasicMaterial, LineSegments, Mesh, MeshBasicMaterial, SphereGeometry, TubeGeometry, Vector3, clamp } from '3d/kit';

export function xray(root, solids, steps, names, labels) {
    const lines = new LineBasicMaterial({ color: 0x9ff0ff, transparent: true, opacity: 0 });
    const edges = solids.map(m => {
        const e = new LineSegments(new EdgesGeometry(m.geometry, 30), lines);
        e.visible = false;
        e.raycast = () => {}; // lines catch clicks from a whole unit away, and would steal them from other props
        m.add(e);
        return e;
    });
    const points = steps.map(([x, y, z]) => new Vector3(x, y, z));
    const curve = new CatmullRomCurve3(points, false, 'centripetal');
    const glow = new MeshBasicMaterial({ color: 0x6dffb0, transparent: true, opacity: 0, depthTest: false });
    const packet = new Mesh(new SphereGeometry(0.1, 12, 10), new MeshBasicMaterial({ color: 0xffffff, transparent: true, depthTest: false }));
    const wires = new Group();
    wires.add(new Mesh(new TubeGeometry(curve, 90, 0.022, 5), glow), packet, ...points.map(p => { const n = new Mesh(new SphereGeometry(0.075, 10, 8), glow); n.position.copy(p); return n; }));
    wires.traverse(o => { o.renderOrder = 5; });
    wires.visible = false;
    root.add(wires);

    const tags = names.map((name, i) => {
        const el = document.createElement('span');
        el.className = 'berg-step';
        el.textContent = `${i + 1}. ${name}`;
        labels.appendChild(el);
        return el;
    });
    const world = new Vector3();
    return {
        set(v) {
            wires.visible = v > 0.02;
            lines.opacity = v * 0.75;
            glow.opacity = v;
            packet.material.opacity = v;
            edges.forEach(e => { e.visible = v > 0.02; });
        },
        update(now, screen, v) {
            const show = clamp(v * 1.6 - 0.4, 0, 1);
            const t = (now / 5200) % 1.15;
            packet.visible = t <= 1;
            curve.getPoint(Math.min(t, 1), packet.position);
            tags.forEach((el, i) => {
                el.style.opacity = show;
                if (show <= 0.01) return;
                const p = screen(root.localToWorld(world.copy(points[i])));
                el.style.transform = `translate(-50%, -50%) translate(${(p.x + (steps[i][3] || 0)).toFixed(1)}px, ${(p.y + (steps[i][4] || 0)).toFixed(1)}px)`;
                el.classList.toggle('is-lit', Math.abs(i / (points.length - 1) - t) < 0.09);
            });
        },
    };
}
