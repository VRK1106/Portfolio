/* penguin.js — one penguin, used everywhere: big worried eyes, a wide beak, flippers, feet and a
   wardrobe. It stands on y = 0, faces +z and is about 1.35 units tall at size 1.
   Bodies are baked once and shared, so a crowd is cheap. The owner calls update(dt, now). */

import { BAKED_GLOSS, C, CylinderGeometry, G, Group, Mesh, MeshBasicMaterial, Vector3, bakeGeometry, clamp, ease, lerp, smooth } from '3d/kit';

const COAT = 0x1b2430;
const BLACK = 0x0c1117;
const shared = new Map();
const once = (key, make) => { if (!shared.has(key)) shared.set(key, make()); return shared.get(key); };
const HALF = Math.PI / 2;

const EYE = { x: 0.112, y: 0.215, z: 0.205 };
const bodyOf = (coat) => once(`body${coat}`, () => bakeGeometry([
    [G.ball(1, 26), coat, [0, 0.52, 0], [0, 0, 0], [0.38, 0.5, 0.34]],
    [G.ball(1, 24), 0xf7fbff, [0, 0.47, 0.085], [0, 0, 0], [0.295, 0.415, 0.28]],
    [G.cone(0.13, 0.26, 10), coat, [0, 0.13, -0.32], [-1.95, 0, 0], [1, 1, 0.5]],
]));
const headOf = (coat) => once(`head${coat}`, () => bakeGeometry([
    [G.ball(1, 26), coat, [0, 0.19, 0], [0, 0, 0], [0.305, 0.285, 0.285]],
    [G.ball(1, 18), 0xffffff, [-EYE.x, EYE.y, EYE.z], [0, 0, 0], [0.108, 0.132, 0.075]],
    [G.ball(1, 18), 0xffffff, [EYE.x, EYE.y, EYE.z], [0, 0, 0], [0.108, 0.132, 0.075]],
    [G.ball(1, 18), C.beak, [0, 0.082, 0.285], [0.12, 0, 0], [0.175, 0.052, 0.15]],
    [G.ball(1, 8), 0xff8f9f, [-0.215, 0.1, 0.19], [0, -0.7, 0], [0.045, 0.03, 0.02]],
    [G.ball(1, 8), 0xff8f9f, [0.215, 0.1, 0.19], [0, 0.7, 0], [0.045, 0.03, 0.02]],
]));
const jawGeo = () => once('jaw', () => bakeGeometry([[G.ball(1, 14), 0xe8921a, [0, 0, 0.1], [0, 0, 0], [0.135, 0.035, 0.125]]]));
const pupilGeo = () => once('pupil', () => bakeGeometry([
    [G.ball(0.05, 12), BLACK, [0, 0, 0], [0, 0, 0], [1, 1.12, 0.55]],
    [G.ball(0.017, 6), 0xffffff, [0.02, 0.024, 0.022]],
]));
const lidOf = (coat) => once(`lid${coat}`, () => bakeGeometry([[G.dome(1, 16), coat, [0, 0, 0], [0, 0, 0], [0.114, 0.138, 0.114]]]));
const armOf = (coat) => once(`arm${coat}`, () => bakeGeometry([[G.ball(1, 14), coat, [0, -0.225, 0], [0, 0, 0], [0.062, 0.26, 0.135]]]));
const footGeo = () => once('foot', () => bakeGeometry([[G.ball(1, 12), C.beak, [0, 0.045, 0.09], [0, 0, 0], [0.135, 0.05, 0.19]]]));

/* The wardrobe: baked parts for the head (from its neck) or the body (from the floor). */
const WARDROBE = {
    hardhat: ['head', (c = 0xffd23f) => [[G.dome(0.325), c, [0, 0.24, -0.01]], [G.rod(0.4, 0.035, 22), c, [0, 0.245, 0.03]], [G.slab(0.07, 0.05, 0.62, 0.02), 0xffffff, [0, 0.52, -0.01], [0, 0, 0], [1, 1, 0.55]], [G.ball(0.045, 10), 0xfff6c9, [0, 0.36, 0.31]]]],
    cap: ['head', (c = 0x7fd8ff) => [[G.dome(0.32), c, [0, 0.23, 0]], [G.rod(0.24, 0.03, 18), c, [0, 0.25, 0.28], [0.12, 0, 0], [1, 1, 0.9]], [G.ball(0.035, 8), 0xffffff, [0, 0.55, 0]]]],
    headphones: ['head', (c = C.beak) => [[G.ring(0.335, 0.032, Math.PI), 0x2d3a48, [0, 0.2, 0]], [G.rod(0.115, 0.1, 16), c, [-0.32, 0.18, 0], [0, 0, HALF]], [G.rod(0.115, 0.1, 16), c, [0.32, 0.18, 0], [0, 0, HALF]]]],
    headset: ['head', (c = C.beak) => [[G.ring(0.335, 0.026, Math.PI), 0x2d3a48, [0, 0.2, 0]], [G.rod(0.09, 0.08, 14), c, [-0.32, 0.18, 0], [0, 0, HALF]], [G.rod(0.09, 0.08, 14), c, [0.32, 0.18, 0], [0, 0, HALF]], [G.rod(0.013, 0.3, 6), 0x2d3a48, [-0.27, 0.06, 0.17], [1.15, 0, 0.3]], [G.ball(0.035, 8), 0x2d3a48, [-0.2, 0.0, 0.32]]]],
    chef: ['head', () => [[G.rod(0.24, 0.2, 18, 0.26), 0xffffff, [0, 0.48, 0]], [G.ball(0.17, 12), 0xffffff, [-0.13, 0.64, 0.06]], [G.ball(0.17, 12), 0xffffff, [0.13, 0.64, 0.06]], [G.ball(0.18, 12), 0xffffff, [0, 0.67, -0.1]]]],
    party: ['head', (c = C.coral) => [[G.cone(0.17, 0.42, 16), c, [0.04, 0.63, 0], [0, 0, -0.14]], [G.ball(0.055, 8), C.gold, [0.07, 0.86, 0]], [G.ring(0.15, 0.018), C.aurora, [0.03, 0.54, 0], [HALF, 0.14, 0]]]],
    crown: ['head', () => [[G.rod(0.2, 0.13, 16, 0.22), C.gold, [0, 0.5, 0]], ...[0, 1, 2, 3, 4, 5].map(i => [G.cone(0.05, 0.13, 6), C.gold, [Math.sin(i * 1.047) * 0.2, 0.62, Math.cos(i * 1.047) * 0.2]]), [G.ball(0.03, 8), C.red, [0, 0.5, 0.215]]]],
    grad: ['head', () => [[G.dome(0.3), BLACK, [0, 0.24, 0]], [G.box(0.66, 0.035, 0.66), BLACK, [0, 0.52, 0], [0, 0.4, 0]], [G.rod(0.01, 0.24, 5), C.gold, [0.3, 0.42, 0.16]], [G.ball(0.035, 8), C.gold, [0.3, 0.3, 0.16]]]],
    police: ['head', (c = 0x24508a) => [[G.rod(0.3, 0.13, 20, 0.35), c, [0, 0.44, 0]], [G.rod(0.31, 0.05, 20), BLACK, [0, 0.37, 0]], [G.rod(0.2, 0.025, 16), BLACK, [0, 0.36, 0.25], [0.2, 0, 0]], [G.ball(0.045, 8), C.gold, [0, 0.46, 0.33]]]],
    captain: ['head', () => [[G.rod(0.3, 0.13, 20, 0.36), 0xffffff, [0, 0.45, 0]], [G.rod(0.31, 0.055, 20), 0x16324a, [0, 0.38, 0]], [G.rod(0.2, 0.025, 16), BLACK, [0, 0.36, 0.25], [0.2, 0, 0]], [G.ring(0.045, 0.014, Math.PI * 2, 12), C.gold, [0, 0.46, 0.345]]]],
    nightcap: ['head', (c = C.violet) => [[G.cone(0.28, 0.44, 16), c, [0.05, 0.6, -0.03], [-0.1, 0, -0.35]], [G.ball(0.07, 10), 0xffffff, [0.16, 0.8, -0.05]], [G.ring(0.27, 0.045), 0xffffff, [0, 0.4, 0], [HALF, 0, 0]]]],
    beanie: ['head', (c = C.red) => [[G.dome(0.325), c, [0, 0.23, -0.01]], [G.ring(0.305, 0.045), 0xffffff, [0, 0.27, 0], [HALF, 0, 0]], [G.ball(0.08, 10), 0xffffff, [0, 0.59, -0.01]]]],
    mask: ['head', () => [[G.slab(0.5, 0.26, 0.1, 0.09), 0x8fe6ff, [0, 0.215, 0.27]], [G.ring(0.3, 0.02), 0x14202c, [0, 0.215, 0], [HALF, 0, 0]], [G.rod(0.03, 0.55, 8), C.beak, [0.36, 0.34, 0.05]], [G.rod(0.035, 0.08, 8), C.red, [0.36, 0.64, 0.05]]]],
    glasses: ['head', (c = 0xe8edf2) => [[G.ring(0.115, 0.016), c, [-0.12, 0.215, 0.285]], [G.ring(0.115, 0.016), c, [0.12, 0.215, 0.285]], [G.rod(0.01, 0.3, 5), c, [-0.25, 0.235, 0.15], [HALF, 0, 0.35]], [G.rod(0.01, 0.3, 5), c, [0.25, 0.235, 0.15], [HALF, 0, -0.35]]]],
    shades: ['head', (c = BLACK) => [[G.slab(0.22, 0.14, 0.05, 0.045), c, [-0.12, 0.225, 0.285]], [G.slab(0.22, 0.14, 0.05, 0.045), c, [0.12, 0.225, 0.285]], [G.box(0.12, 0.03, 0.03), c, [0, 0.26, 0.3]], [G.rod(0.012, 0.3, 5), c, [-0.26, 0.25, 0.15], [HALF, 0, 0.35]], [G.rod(0.012, 0.3, 5), c, [0.26, 0.25, 0.15], [HALF, 0, -0.35]]]],
    goggles: ['head', () => [[G.rod(0.1, 0.09, 16), 0x9ff0ff, [-0.115, 0.42, 0.2], [HALF - 0.5, 0, 0]], [G.rod(0.1, 0.09, 16), 0x9ff0ff, [0.115, 0.42, 0.2], [HALF - 0.5, 0, 0]], [G.ring(0.3, 0.028), 0x6b3f1e, [0, 0.36, 0], [HALF - 0.25, 0, 0]]]],
    scarf: ['body', (c = C.red) => [[G.ring(0.27, 0.075), c, [0, 0.84, 0.01], [HALF, 0, 0]], [G.slab(0.13, 0.34, 0.07, 0.03), c, [0.15, 0.66, 0.31], [-0.14, 0, 0.18]], [G.box(0.135, 0.03, 0.075), 0xffffff, [0.17, 0.56, 0.325], [-0.14, 0, 0.18]]]],
    bowtie: ['body', (c = C.red) => [[G.cone(0.085, 0.14, 10), c, [-0.075, 0.76, 0.335], [0, 0, -HALF]], [G.cone(0.085, 0.14, 10), c, [0.075, 0.76, 0.335], [0, 0, HALF]], [G.ball(0.035, 8), 0xffffff, [0, 0.76, 0.35]]]],
    tie: ['body', (c = 0x3a6fc4) => [[G.ball(0.045, 8), c, [0, 0.77, 0.335]], [G.cone(0.085, 0.34, 4), c, [0, 0.58, 0.375], [0, 0, 0], [1, 1, 0.3]]]],
    lanyard: ['body', (c = C.beak) => [[G.ring(0.26, 0.018), c, [0, 0.8, 0.03], [HALF + 0.35, 0, 0]], [G.slab(0.17, 0.21, 0.02, 0.02), 0xffffff, [0, 0.55, 0.385]], [G.box(0.17, 0.05, 0.022), 0x16324a, [0, 0.63, 0.385]]]],
    apron: ['body', (c = 0xf3ead5) => [[G.ball(1, 18), c, [0, 0.42, 0.125], [0, 0, 0], [0.27, 0.32, 0.265]], [G.ring(0.27, 0.02), c, [0, 0.78, 0.03], [HALF + 0.3, 0, 0]]]],
    vest: ['body', (c = 0xff8a1f) => [[G.lathe([[0.36, -0.22], [0.395, -0.05], [0.375, 0.14], [0.28, 0.3]]), c, [0, 0.55, 0.01], [0, 0, 0], [1.01, 1, 0.93]], [G.ring(0.385, 0.02), 0xf6ffb0, [0, 0.5, 0.01], [HALF, 0, 0], [1.01, 0.95, 1]]]],
    lifering: ['body', () => [[G.ring(0.44, 0.1), 0xffffff, [0, 0.4, 0.02], [HALF, 0, 0]], ...[0, 1, 2, 3].map(i => [G.ring(0.44, 0.106, 0.6, 6), C.red, [0, 0.4, 0.02], [HALF, 0, i * HALF]])]],
};
export const OUTFITS = Object.keys(WARDROBE);

const flat = new MeshBasicMaterial();
const HIT = new CylinderGeometry(0.42, 0.44, 1.4, 8).translate(0, 0.68, 0);

/* Moods set the eyelids (0 open, 1 shut, 2 raised from below: a smile), pupil size and head tilt. */
const MOODS = {
    '': { lid: 0, pupil: 1, tilt: 0 },
    happy: { lid: 2, pupil: 1, tilt: 0 },
    shock: { lid: 0, pupil: 0.55, tilt: 0, jaw: 0.5 },
    bored: { lid: 0.45, pupil: 1, tilt: 0.05 },
    angry: { lid: 0.32, pupil: 0.85, tilt: 0.05, brow: 0.55 },
    sad: { lid: 0.3, pupil: 1.1, tilt: 0.16, brow: -0.5 },
    sleep: { lid: 1, pupil: 1, tilt: 0.24 },
    dizzy: { lid: 0, pupil: 0.8, tilt: 0 },
};

/* Actions: each gets k (0..1) and the pose to change for this frame. `hold` keeps the last pose. */
const ACTIONS = {
    hop: [520, (k, p) => { p.y += Math.sin(k * Math.PI) * 0.42; p.squash += Math.sin(k * Math.PI * 2) * 0.12; p.arms += Math.sin(k * Math.PI) * 1.3; }],
    wave: [1500, (k, p) => { const e = smooth(clamp(Math.min(k, 1 - k) * 6, 0, 1)); p.right += e * (2.35 + Math.sin(k * 26) * 0.38); p.roll += Math.sin(k * 13) * 0.05 * e; }],
    cheer: [1500, (k, p) => { const e = smooth(clamp(Math.min(k, 1 - k) * 6, 0, 1)); p.arms += e * (2.4 + Math.sin(k * 40) * 0.3); p.y += Math.abs(Math.sin(k * Math.PI * 4)) * 0.26 * e; }],
    spin: [750, (k, p) => { p.yaw += smooth(k) * Math.PI * 2; p.y += Math.sin(k * Math.PI) * 0.3; p.arms += Math.sin(k * Math.PI) * 1.2; }],
    nod: [900, (k, p) => { p.nod += Math.sin(k * Math.PI * 4) * 0.22 * (1 - k); }],
    shake: [950, (k, p) => { p.look += Math.sin(k * Math.PI * 6) * 0.55 * (1 - k); }],
    dance: [2400, (k, p) => { const e = smooth(clamp(Math.min(k, 1 - k) * 8, 0, 1)), b = k * Math.PI * 8; p.roll += Math.sin(b) * 0.2 * e; p.y += Math.abs(Math.sin(b)) * 0.1 * e; p.left += (1 + Math.sin(b)) * 1.1 * e; p.right += (1 - Math.sin(b)) * 1.1 * e; p.yaw += Math.sin(b / 2) * 0.35 * e; }],
    shiver: [1100, (k, p) => { p.roll += Math.sin(k * 90) * 0.05 * (1 - k); p.squash -= 0.05 * (1 - k); }],
    point: [1600, (k, p) => { const e = smooth(clamp(Math.min(k, 1 - k) * 6, 0, 1)); p.right += e * 1.55; }],
    push: [620, (k, p) => { const e = Math.sin(k * Math.PI); p.lean += e * 0.4; p.reach += e * 1.7; }],
    slip: [1500, (k, p) => { const down = smooth(clamp(k * 5, 0, 1)) * (1 - smooth(clamp((k - 0.72) / 0.28, 0, 1))); p.lean -= down * 1.45; p.y += Math.sin(clamp(k * 5, 0, 1) * Math.PI) * 0.35 + down * 0.16; p.arms += down * 1.6 + Math.sin(k * 60) * 0.4 * (1 - k); }],
    faint: [700, (k, p) => { const e = smooth(k); p.lean -= e * HALF; p.y += e * 0.3; p.arms += e * 1.4; }, true],
    slide: [600, (k, p) => { const e = smooth(k); p.lean += e * 1.42; p.y += e * 0.32; p.arms += e * 0.9; }, true],
    laugh: [1500, (k, p) => { const e = 1 - k; p.nod -= 0.25 * e; p.squash += Math.sin(k * 60) * 0.045 * e; p.jaw += Math.abs(Math.sin(k * 30)) * e; }],
    bonk: [900, (k, p) => { const e = Math.sin(k * Math.PI) * (1 - k); p.lean -= e * 0.9; p.look += Math.sin(k * 30) * 0.3 * (1 - k); p.squash -= e * 0.2; }],
};
export const MOVES = Object.keys(ACTIONS);

const v = new Vector3();

/* penguin({ x, y, z, turn, size, coat, wear: ['hardhat', ['scarf', 0xff0000]] })
   .group      the Object3D to add to the scene            .hands   a group held in front of the belly
   .act(name)  plays a move; resolves when it ends         .stop()  gets up from a held move (faint, slide)
   .mood(name) '', happy, shock, bored, angry, sad, sleep, dizzy; .mood(name, ms) goes back by itself
   .walkTo(x, z, { speed, hop, slide }) resolves on arrival; .turnTo(angle); .look(vector | null)
   .wear(name, colour) / .bare(name)    .talk(ms) moves the beak
   .hit        an invisible mesh for clicks */
export function penguin({ x = 0, y = 0, z = 0, turn = 0, size = 0.85, coat = COAT, wear = [] } = {}) {
    const group = new Group(), body = new Group(), head = new Group(), hands = new Group();
    const part = (geometry, parent, shadow = false) => {
        const m = new Mesh(geometry, BAKED_GLOSS);
        m.castShadow = shadow;
        parent.add(m);
        return m;
    };
    group.position.set(x, y, z);
    group.rotation.y = turn;
    group.scale.setScalar(size);
    group.add(body);
    part(bodyOf(coat), body, true).receiveShadow = true;
    head.position.set(0, 0.86, 0.01);
    head.rotation.order = 'YXZ';
    body.add(head, hands);
    part(headOf(coat), head, true);
    const jaw = part(jawGeo(), head);
    jaw.position.set(0, 0.05, 0.195);
    const pupils = [-1, 1].map(s => { const m = part(pupilGeo(), head); m.position.set(s * (EYE.x - 0.018), EYE.y - 0.01, EYE.z + 0.062); return m; });
    const lids = [-1, 1].map(s => { const m = part(lidOf(coat), head); m.position.set(s * EYE.x, EYE.y, EYE.z - 0.012); m.rotation.order = 'ZXY'; return m; });
    const arms = [-1, 1].map(s => { const m = part(armOf(coat), body, true); m.position.set(s * 0.335, 0.74, 0.01); return m; });
    const feet = [-1, 1].map(s => { const m = part(footGeo(), group); m.position.set(s * 0.155, 0, 0.04); return m; });
    hands.position.set(0, 0.42, 0.42);
    const hit = new Mesh(HIT, flat);
    hit.visible = false; // never drawn, but the raycaster still finds it
    group.add(hit);

    const worn = new Map();
    let mood = '', moodUntil = 0, moodNext = '';
    let action = null, held = null;
    let walk = null, turnGoal = null, target = null, talkUntil = 0;
    let lid = 0, brow = 0, blinkAt = 1500 + Math.random() * 3000, stride = 0, now = 0;
    const seed = Math.random() * 10;
    const headPose = { yaw: 0, pitch: 0 }, step = [0, 0];

    const self = {
        group, body, head, hands, hit, arms,
        wear(name, color) {
            self.bare(name);
            const [where, parts] = WARDROBE[name];
            const m = part(once(`wear${name}${color ?? ''}`, () => bakeGeometry(parts(color))), where === 'head' ? head : body, true);
            worn.set(name, m);
            return self;
        },
        bare(name) {
            (name ? [name] : [...worn.keys()]).forEach(n => { const m = worn.get(n); if (m) { m.removeFromParent(); worn.delete(n); } });
            return self;
        },
        wearing: () => [...worn.keys()],
        mood(name = '', ms = 0) {
            if (ms) { moodNext = moodUntil > now ? moodNext : mood; moodUntil = now + ms; } else moodUntil = 0;
            mood = name;
            return self;
        },
        get feeling() { return mood; },
        act(name, ms) {
            if (action) action.done();
            held = null;
            const [length, pose, hold] = ACTIONS[name];
            return new Promise(done => { action = { pose, hold, t: 0, length: (ms || length) / 1000, done }; });
        },
        get busy() { return !!action || !!walk; },
        stop() { held = null; if (action) { action.done(); action = null; } return self; },
        walkTo(tx, tz, { speed = 1.1, hop = false, face } = {}) {
            if (walk) walk.done(false);
            return new Promise(done => { walk = { x: tx, z: tz, speed, hop, face, done }; });
        },
        halt() { if (walk) { walk.done(false); walk = null; } return self; },
        turnTo(angle) { turnGoal = angle; return self; },
        look(point) { target = point; return self; },
        talk(ms = 900) { talkUntil = now + ms; return self; },
        update(dt, time) {
            now = time;
            if (moodUntil && now > moodUntil) { mood = moodNext; moodUntil = 0; }
            const m = MOODS[mood] || MOODS[''];
            const pose = { x: 0, y: 0, yaw: 0, roll: 0, lean: 0, nod: 0, look: 0, arms: 0, left: 0, right: 0, reach: 0, squash: 0, jaw: m.jaw || 0 };

            // Breathing, and a slow sway while standing.
            pose.squash += Math.sin(now / 620 + seed) * 0.012;
            pose.roll += Math.sin(now / 900 + seed) * (mood === 'dizzy' ? 0.12 : 0.018);

            if (walk) {
                const dx = walk.x - group.position.x, dz = walk.z - group.position.z, d = Math.hypot(dx, dz);
                const go = walk.speed * dt;
                if (d <= go) {
                    group.position.x = walk.x; group.position.z = walk.z;
                    const { done, face } = walk;
                    walk = null;
                    if (face !== undefined) turnGoal = face;
                    done(true);
                } else {
                    group.position.x += (dx / d) * go; group.position.z += (dz / d) * go;
                    turnGoal = Math.atan2(dx, dz);
                    stride += dt * walk.speed * 9;
                    pose.roll += Math.sin(stride) * 0.15;
                    pose.y += Math.abs(Math.sin(stride)) * (walk.hop ? 0.22 : 0.05);
                    pose.arms += 0.35;
                }
            }
            feet.forEach((f, i) => { step[i] = walk ? Math.max(0, Math.sin(stride + i * Math.PI)) * 0.09 : ease(step[i], 0, 12, dt); });
            if (turnGoal !== null) {
                const d = Math.atan2(Math.sin(turnGoal - group.rotation.y), Math.cos(turnGoal - group.rotation.y));
                group.rotation.y += d * (1 - Math.exp(-9 * dt));
                if (!walk && Math.abs(d) < 0.01) turnGoal = null;
            }

            if (action) {
                action.t += dt / action.length;
                const a = action;
                a.pose(Math.min(1, a.t), pose);
                if (a.t >= 1) { action = null; if (a.hold) held = a.pose; a.done(); }
            } else if (held) held(1, pose);

            // Head: toward whatever it looks at, else small idle glances.
            let wantYaw = Math.sin(now / 2300 + seed) * 0.18, wantPitch = 0;
            if (target) {
                group.worldToLocal(v.copy(target));
                wantYaw = clamp(Math.atan2(v.x, Math.max(0.2, v.z)), -0.95, 0.95);
                wantPitch = clamp(-Math.atan2(v.y - 1.05, Math.hypot(v.x, v.z)), -0.5, 0.45);
            }
            headPose.yaw = ease(headPose.yaw, wantYaw, 7, dt);
            headPose.pitch = ease(headPose.pitch, wantPitch + m.tilt, 7, dt);
            head.rotation.set(headPose.pitch + pose.nod, headPose.yaw + pose.look, Math.sin(now / 1500 + seed) * 0.03);

            // Eyes.
            if (now > blinkAt) blinkAt = now + 140 + (Math.random() < 0.2 ? 0 : 2200 + Math.random() * 3800);
            const shut = blinkAt - now < 140 && m.lid < 1 ? 1 : m.lid;
            lid = ease(lid, shut, 22, dt);
            brow = ease(brow, m.brow || 0, 10, dt);
            lids.forEach((l, i) => {
                l.rotation.x = lid <= 1 ? lerp(-1.0, 1.5, lid) : lerp(1.5, 2.42, lid - 1);
                l.rotation.z = (i ? 1 : -1) * brow;
            });
            const roll = mood === 'dizzy' ? now / 90 : 0;
            pupils.forEach((p, i) => {
                const s = i ? 1 : -1;
                p.position.x = s * (EYE.x - 0.018) + clamp((wantYaw - headPose.yaw) * 0.12 + headPose.yaw * 0.035, -0.036, 0.036) + (roll ? Math.cos(roll * s) * 0.035 : 0);
                p.position.y = EYE.y - 0.01 - clamp(headPose.pitch * 0.06, -0.035, 0.03) + (roll ? Math.sin(roll * s) * 0.04 : 0);
                p.scale.setScalar(ease(p.scale.x, m.pupil, 12, dt));
            });
            if (now < talkUntil) pose.jaw += Math.abs(Math.sin(now / 55)) * 0.7;
            jaw.rotation.x = ease(jaw.rotation.x, clamp(pose.jaw, 0, 1) * 0.6, 25, dt);

            body.position.y = pose.y;
            body.rotation.set(pose.lean, pose.yaw, pose.roll);
            const q = 1 + pose.squash;
            body.scale.set(1 / Math.sqrt(q), q, 1 / Math.sqrt(q));
            const lying = clamp(Math.abs(pose.lean) - 0.5, 0, 1);
            feet.forEach((f, i) => { f.rotation.x = -lying * 1.2 * Math.sign(pose.lean || 1); f.position.y = step[i] + pose.y * 0.75; });
            arms[0].rotation.set(-pose.reach, 0, -(0.16 + pose.arms + pose.left));
            arms[1].rotation.set(-pose.reach, 0, 0.16 + pose.arms + pose.right);
        },
    };
    wear.forEach(w => (Array.isArray(w) ? self.wear(...w) : self.wear(w)));
    return self;
}

/* A penguin that doesn't move, in one draw call: drivers, crowds, trophies. It can still be turned and
   hopped as a whole. `gold` paints it in one colour. */
export function doll({ size = 0.5, coat = COAT, wear, gold } = {}) {
    const geometry = once(`doll${coat}${wear || ''}${gold || ''}`, () => {
        const c = (x) => gold || x;
        const parts = [
            [G.ball(1, 18), c(coat), [0, 0.52, 0], [0, 0, 0], [0.38, 0.5, 0.34]],
            [G.ball(1, 16), c(0xf7fbff), [0, 0.47, 0.085], [0, 0, 0], [0.295, 0.415, 0.28]],
            [G.ball(1, 18), c(coat), [0, 1.05, 0.01], [0, 0, 0], [0.305, 0.285, 0.285]],
            [G.ball(1, 14), c(C.beak), [0, 0.942, 0.3], [0, 0, 0], [0.175, 0.05, 0.15]],
        ];
        [-1, 1].forEach(s => parts.push(
            [G.ball(1, 14), c(0xffffff), [s * EYE.x, 1.075, 0.215], [0, 0, 0], [0.108, 0.132, 0.075]],
            [G.ball(0.05, 10), gold ? 0x7a5210 : BLACK, [s * 0.09, 1.065, 0.28], [0, 0, 0], [1, 1.1, 0.5]],
            [G.ball(1, 12), c(coat), [s * 0.4, 0.52, 0.01], [0, 0, s * 0.3], [0.062, 0.26, 0.135]],
            [G.ball(1, 10), c(C.beak), [s * 0.155, 0.045, 0.13], [0, 0, 0], [0.135, 0.05, 0.19]],
        ));
        if (wear) {
            const [where, make] = WARDROBE[wear];
            make().forEach(([g, color, p, r, k]) => parts.push([g, c(color), where === 'head' ? [p[0], p[1] + 0.86, p[2] + 0.01] : p, r, k]));
        }
        return bakeGeometry(parts);
    });
    const m = new Mesh(geometry, BAKED_GLOSS);
    m.castShadow = true;
    m.scale.setScalar(size);
    return m;
}
