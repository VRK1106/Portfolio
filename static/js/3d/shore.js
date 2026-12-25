/* shore.js — the landing scene for phones and small windows: the same colony as on the big iceberg
   (colony.js), on the same ice, in a box of its own. */

import { Group, Mesh, Vector3, rng } from '3d/kit';
import { buildColony } from '3d/colony';
import { buildTip, facets, iceMaterial } from '3d/tip';

function build(ctx) {
    const rand = rng(7), ice = iceMaterial(), berg = new Group();
    const tip = buildTip(berg, ice, rand);
    // What shows of the ice under water, narrowing as it goes down.
    const rings = [[0, 4.7], [-0.7, 4.9], [-1.5, 3.9], [-2.1, 2.2], [-2.4, 0.2]].map(([y, r]) => Array.from({ length: 18 }, (_, i) => {
        const a = (i / 18) * Math.PI * 2, rough = 1 + (rand() - 0.5) * 0.12, z = Math.sin(a) * r * rough;
        return new Vector3(Math.cos(a) * r * rough, y, z * (z > 0 ? 0.46 : 0.86));
    }));
    berg.add(new Mesh(facets(rings, true), ice));
    ctx.root.add(berg);
    const colony = buildColony(ctx, tip, ctx.camera);
    // The page's sea and Tux's floe line up with the water around this ice.
    const water = new Vector3(0, 0, 2);
    let height = 0;
    return {
        update(dt, now) {
            colony.update(dt, now);
            if (ctx.box.clientHeight === height || !ctx.box.classList.contains('is-live')) return;
            height = ctx.box.clientHeight;
            const y = (0.5 - water.set(0, 0, 2).project(ctx.camera).y / 2) * height;
            ctx.box.parentElement.style.setProperty('--water', `${y.toFixed(1)}px`);
            document.dispatchEvent(new Event('portfolio:sea'));
        },
    };
}

export default { view: { w: 10.6, h: 7.4, x: 0.35, y: 1.25, pitch: 0.17, yaw: -0.2, deep: 1, turn: 0.9 }, build };
