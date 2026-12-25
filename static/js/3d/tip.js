/* tip.js — the ice above the water: a flat deck for the colony with two peaks behind it. The iceberg
   (iceberg.js) and the small landing scene on phones (shore.js) both stand on it. */

import { BufferAttribute, BufferGeometry, Color, Mesh, MeshLambertMaterial, Vector3, clamp, lerp } from '3d/kit';
import { DECK } from '3d/colony';

export const iceMaterial = () => new MeshLambertMaterial({ vertexColors: true, flatShading: true, side: 2, emissive: 0x1d5f86, emissiveIntensity: 0.3 });

const TINTS = [[4, 0xffffff], [0.2, 0xe6f8ff], [-0.4, 0xa9e2f2], [-5, 0x5fb4d2], [-10, 0x3a86ad], [-14.2, 0x265f88]]
    .map(([y, c]) => [y, new Color(c)]);
function tintAt(y, out) {
    let i = 0;
    while (i < TINTS.length - 2 && y < TINTS[i + 1][0]) i++;
    const [y0, a] = TINTS[i], [y1, b] = TINTS[i + 1];
    return out.copy(a).lerp(b, clamp((y - y0) / (y1 - y0), 0, 1));
}

// Facets from stacked rings of points, with a colour that follows the depth.
export function facets(rings, closed) {
    const pos = [], col = [];
    const c = new Color();
    const tri = (...pts) => {
        const y = (pts[0].y + pts[1].y + pts[2].y) / 3;
        tintAt(y, c);
        pts.forEach(p => { pos.push(p.x, p.y, p.z); col.push(c.r, c.g, c.b); });
    };
    for (let r = 0; r < rings.length - 1; r++) {
        const up = rings[r], low = rings[r + 1], n = up.length;
        for (let i = 0; i < (closed ? n : n - 1); i++) {
            const j = (i + 1) % n;
            tri(up[i], low[i], low[j]);
            tri(up[i], low[j], up[j]);
        }
    }
    const g = new BufferGeometry();
    g.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3));
    g.setAttribute('color', new BufferAttribute(new Float32Array(col), 3));
    g.computeVertexNormals();
    return g;
}

export function buildTip(scene, ice, rand) {
    // Above water: a flat deck for the colony, with two peaks behind it.
    const bump = (cx, cz, y0, y1, half, topHalf, steps, sides, front, back) => {
        const rings = [];
        for (let s = 0; s <= steps; s++) {
            const t = s / steps;
            const r = lerp(topHalf, half, Math.pow(t, 0.8));
            rings.push(Array.from({ length: sides }, (_, i) => {
                const a = (i / sides) * Math.PI * 2;
                const rough = 1 + (rand() - 0.5) * (s === 0 && topHalf > 1 ? 0.06 : 0.2);
                const z = Math.sin(a) * r * rough;
                return new Vector3(cx + Math.cos(a) * r * rough, lerp(y1, y0, t) + (s && s < steps ? (rand() - 0.5) * 0.25 : 0), cz + z * (z > 0 ? front : back));
            }));
        }
        rings.unshift(rings[0].map(() => new Vector3(cx, y1 + (topHalf > 1 ? 0 : 0.18), cz)));
        const m = new Mesh(facets(rings, true), ice);
        m.receiveShadow = topHalf > 1;
        scene.add(m);
        return m;
    };
    return [
        bump(-0.1, 0, -0.05, DECK, 4.75, 4.3, 2, 20, 0.46, 0.86),
        bump(-2.2, -2.9, 0.8, 4.2, 2.1, 0.3, 4, 11, 0.62, 0.8),
        bump(0.7, -3.2, 0.8, 2.9, 1.7, 0.3, 3, 9, 0.5, 0.8),
    ];
}
