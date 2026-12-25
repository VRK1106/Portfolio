/* kit.js — the parts every 3D scene is built from: Three.js itself (re-exported), shared paints,
   shape helpers that bake many small shapes into one mesh, and textures drawn on a canvas.
   Scenes import everything from here, so the bundle in vendor/ is named in one place. */

export * from 'three';
import {
    BoxGeometry, BufferAttribute, CanvasTexture, CapsuleGeometry, Color, ConeGeometry, CylinderGeometry, Euler, Group,
    LatheGeometry, Matrix4, Mesh, MeshBasicMaterial, MeshLambertMaterial, MeshPhongMaterial, PlaneGeometry, Quaternion,
    RoundedBoxGeometry, SphereGeometry, SRGBColorSpace, TorusGeometry, Vector2, Vector3, mergeGeometries,
} from 'three';

export const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
export const lerp = (a, b, t) => a + (b - a) * t;
export const smooth = (t) => t * t * (3 - 2 * t);
// Moves `a` toward `b` at the same speed whatever the frame rate; `rate` is roughly "per second".
export const ease = (a, b, rate, dt) => lerp(a, b, 1 - Math.exp(-rate * dt));
export const outBack = (t) => 1 + 2.7 * (t - 1) ** 3 + 1.7 * (t - 1) ** 2;
export const outBounce = (t) => {
    if (t < 1 / 2.75) return 7.5625 * t * t;
    if (t < 2 / 2.75) return 7.5625 * (t -= 1.5 / 2.75) * t + 0.75;
    if (t < 2.5 / 2.75) return 7.5625 * (t -= 2.25 / 2.75) * t + 0.9375;
    return 7.5625 * (t -= 2.625 / 2.75) * t + 0.984375;
};

// Seeded random, so a scene looks the same on every visit.
export function rng(seed) {
    let s = seed;
    return () => {
        s = (s + 0x6d2b79f5) | 0;
        let t = Math.imul(s ^ (s >>> 15), 1 | s);
        t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
}

/* ---------- Palette and paints ---------- */
export const C = {
    ink: 0x16202c, coal: 0x1d2733, slate: 0x33506a, navy: 0x16324a, steel: 0xa9b8d6, snow: 0xf6fbff, ice: 0x9ff0ff, frost: 0xd9f4fc,
    beak: 0xffb02e, gold: 0xffd36b, bronze: 0xb9782f, coral: 0xff6f7f, red: 0xe5484d, green: 0x57d69a, aurora: 0x6dffb0,
    violet: 0xb69cff, sky: 0x7fd8ff, paper: 0xf3ead5, wood: 0xc48a4d, plank: 0x8a5a30, bark: 0x5b3b1e,
};

const cache = new Map();
const once = (key, make) => { if (!cache.has(key)) cache.set(key, make()); return cache.get(key); };
// Matte, faceted: scenery. Shared, so never change one of these; clone it first.
export const paint = (color) => once(`m${color}`, () => new MeshLambertMaterial({ color, flatShading: true }));
// Smooth with a soft shine: anything that should look like a vinyl toy.
export const gloss = (color) => once(`g${color}`, () => new MeshPhongMaterial({ color, shininess: 45, specular: 0x3a4650 }));
// Unlit: screens, lamps, painted lines. A fresh one each time, so its colour can change.
export const glow = (color, extra) => new MeshBasicMaterial({ color, ...extra });
// For baked meshes, whose colours sit on the vertices.
export const BAKED = new MeshLambertMaterial({ vertexColors: true, flatShading: true });
export const BAKED_GLOSS = new MeshPhongMaterial({ vertexColors: true, shininess: 45, specular: 0x3a4650 });

/* ---------- Shapes ---------- */
export function mesh(geometry, material, x = 0, y = 0, z = 0) {
    const m = new Mesh(geometry, typeof material === 'number' ? paint(material) : material);
    m.position.set(x, y, z);
    m.castShadow = m.receiveShadow = true;
    return m;
}
export const box = (w, h, d, color, x, y, z) => mesh(new BoxGeometry(w, h, d), color, x, y, z);
export const slab = (w, h, d, r, color, x, y, z) => mesh(new RoundedBoxGeometry(w, h, d, 3, Math.min(r, w / 2, h / 2, d / 2)), typeof color === 'number' ? gloss(color) : color, x, y, z);
export const rod = (r, h, color, x, y, z, sides = 12) => mesh(new CylinderGeometry(r, r, h, sides), color, x, y, z);
export const ball = (r, color, x, y, z, detail = 18) => mesh(new SphereGeometry(r, detail, Math.ceil(detail * 0.7)), typeof color === 'number' ? gloss(color) : color, x, y, z);
export const cone = (r, h, color, x, y, z, sides = 12) => mesh(new ConeGeometry(r, h, sides), color, x, y, z);
export const ring = (r, tube, color, x, y, z) => mesh(new TorusGeometry(r, tube, 8, 28), color, x, y, z);
export const pivot = (x = 0, y = 0, z = 0, ...children) => {
    const g = new Group();
    g.position.set(x, y, z);
    if (children.length) g.add(...children);
    return g;
};

// Geometry makers for bake(), all centred on the origin.
export const G = {
    box: (w, h, d) => new BoxGeometry(w, h, d),
    slab: (w, h, d, r = 0.05) => new RoundedBoxGeometry(w, h, d, 2, Math.min(r, w / 2, h / 2, d / 2)),
    rod: (r, h, sides = 12, top = r) => new CylinderGeometry(top, r, h, sides),
    ball: (r, detail = 14) => new SphereGeometry(r, detail, Math.ceil(detail * 0.7)),
    dome: (r, detail = 16) => new SphereGeometry(r, detail, 6, 0, Math.PI * 2, 0, Math.PI / 2),
    cone: (r, h, sides = 12) => new ConeGeometry(r, h, sides),
    ring: (r, tube, arc = Math.PI * 2, sides = 24) => new TorusGeometry(r, tube, 7, sides, arc),
    pill: (r, h) => new CapsuleGeometry(r, h, 4, 12),
    lathe: (points, sides = 20) => new LatheGeometry(points.map(([x, y]) => new Vector2(x, y)), sides),
};

/* Bakes many small shapes into one geometry with colours on its vertices, so a detailed prop costs
   one draw call. Each part is [geometry, colour, [x, y, z], [rx, ry, rz], scale]. */
export function bakeGeometry(parts) {
    const place = new Matrix4(), turn = new Quaternion(), size = new Vector3(), at = new Vector3(), tint = new Color();
    return mergeGeometries(parts.map(([geometry, color, pos = [0, 0, 0], rot = [0, 0, 0], scale = 1]) => {
        const g = geometry.index ? geometry.toNonIndexed() : geometry.clone();
        Object.keys(g.attributes).forEach(name => { if (name !== 'position' && name !== 'normal') g.deleteAttribute(name); });
        g.clearGroups();
        size.set(...(Array.isArray(scale) ? scale : [scale, scale, scale]));
        g.applyMatrix4(place.compose(at.set(...pos), turn.setFromEuler(new Euler(...rot)), size));
        const n = g.attributes.position.count, colors = new Float32Array(n * 3);
        tint.set(color);
        for (let i = 0; i < n; i++) tint.toArray(colors, i * 3);
        g.setAttribute('color', new BufferAttribute(colors, 3));
        return g;
    }));
}
// bake([...parts]) is a matte prop; bake([...parts], BAKED_GLOSS) a shiny one.
export const bake = (parts, material = BAKED) => mesh(bakeGeometry(parts), material);

/* ---------- Canvas textures ---------- */
export function drawn(w, h, draw) {
    const canvas = document.createElement('canvas');
    canvas.width = w; canvas.height = h;
    draw(canvas.getContext('2d'), w, h);
    const texture = new CanvasTexture(canvas);
    texture.colorSpace = SRGBColorSpace;
    texture.anisotropy = 4;
    return texture;
}

/* A flat sign that shows text and can be rewritten: const s = sign(1.6, 0.5); s.write('OK').
   `size` is the letter height as a share of the sign's height; long lines shrink to fit. */
export function sign(w, h, { bg = '#05131f', color = '#6dffb0', font = 'JetBrains Mono', weight = 700, size = 0.42, align = 'center', px = 160 } = {}) {
    const cw = Math.round(w * px), ch = Math.round(h * px);
    let last = null;
    const texture = drawn(cw, ch, () => {});
    const plate = mesh(new PlaneGeometry(w, h), new MeshBasicMaterial({ map: texture, transparent: !bg }));
    plate.castShadow = false;
    plate.write = (text, ink = color, back = bg) => {
        const key = `${text}|${ink}|${back}`;
        if (key === last) return plate;
        last = key;
        const g = texture.image.getContext('2d');
        g.clearRect(0, 0, cw, ch);
        if (back) { g.fillStyle = back; g.fillRect(0, 0, cw, ch); }
        const lines = String(text).split('\n');
        let letter = ch * size / Math.max(1, lines.length * 0.62);
        const set = () => { g.font = `${weight} ${letter}px "${font}", monospace`; };
        set();
        const widest = Math.max(...lines.map(l => g.measureText(l).width), 1);
        if (widest > cw * 0.9) { letter *= (cw * 0.9) / widest; set(); }
        g.fillStyle = ink;
        g.textAlign = align;
        g.textBaseline = 'middle';
        lines.forEach((l, i) => g.fillText(l, align === 'left' ? cw * 0.05 : cw / 2, ch / 2 + (i - (lines.length - 1) / 2) * letter * 1.2));
        texture.needsUpdate = true;
        return plate;
    };
    // Web fonts can land after the first draw.
    if (document.fonts && document.fonts.status !== 'loaded') {
        document.fonts.ready.then(() => { const k = last; if (k === null) return; last = null; const [t, i, b] = k.split('|'); plate.write(t, i, b === 'null' ? null : b); });
    }
    return plate;
}
