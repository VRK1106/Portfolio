/* The field guide's specimen: one penguin on a museum plinth, dressed by the buttons below it. A click
   on the penguin only asks the page for the next look, so buttons and penguin always agree. */

import { BAKED_GLOSS, C, G, bake, ball, clamp, glow, pivot, rng, sign, smooth } from '3d/kit';

const TOP = 0.46; // where the plinth ends and the penguin starts

/* Per look: clothes, what it holds, how the flippers sit [reach, spread] (left, right), and its remarks. */
const LOOKS = {
    backend: { fig: 'Fig. A', note: 'types', wear: [['headphones', C.coral]], arms: [[1.15, -0.24], [1.15, -0.24]], says: ['Shh. I am compiling.', 'It works on my iceberg.', 'I speak fluent backend.'] },
    president: { fig: 'Fig. B', note: 'rules', wear: ['crown'], arms: [[0, 0.5], [0.35, 1.75]], says: ['Kneel before the D-pad.', 'I declare a snack break.', 'Press start to be dismissed.'] },
    hardware: { fig: 'Fig. C', note: 'smokes', wear: ['goggles', 'apron'], arms: [[1.1, -0.2], [1.25, -0.28]], says: ['It is supposed to smoke.', 'Red wire. Or was it blue?', 'I only burned one flipper.'] },
    off: { fig: 'Fig. D', note: 'naps', wear: ['nightcap', 'shades'], arms: [[0, 0.02], [0.5, 1.5]], says: ['Out of office. Out of fish.', 'Do not wake the exhibit.', 'This lolly is tuna flavour.'] },
};

const laptop = () => bake([
    [G.slab(0.46, 0.03, 0.3, 0.014), 0x8fa3b8, [0, 0, 0]],
    [G.slab(0.46, 0.3, 0.025, 0.012), 0x9fb4c9, [0, 0.15, 0.17], [0.24, 0, 0]],
    [G.ball(0.05, 12), C.coral, [-0.01, 0.16, 0.19], [0.24, 0, 0], [1.3, 0.8, 0.2]],
    [G.cone(0.045, 0.06, 4), C.coral, [0.075, 0.16, 0.19], [0.24, 0, 1.57], [1, 1, 0.2]],
], BAKED_GLOSS);

// A game pad on a golden stick.
const sceptre = () => bake([
    [G.rod(0.022, 0.86, 10), C.gold, [0, 0.1, 0]],
    [G.ball(0.04, 10), C.gold, [0, -0.34, 0]],
    [G.slab(0.3, 0.17, 0.07, 0.06), 0x5b6b8c, [0, 0.6, 0]],
    [G.ball(0.075, 12), 0x5b6b8c, [-0.13, 0.55, 0]], [G.ball(0.075, 12), 0x5b6b8c, [0.13, 0.55, 0]],
    [G.box(0.075, 0.024, 0.02), 0xffffff, [-0.08, 0.61, 0.04]], [G.box(0.024, 0.075, 0.02), 0xffffff, [-0.08, 0.61, 0.04]],
    [G.ball(0.02, 8), C.red, [0.1, 0.63, 0.04]], [G.ball(0.02, 8), C.aurora, [0.07, 0.59, 0.04]], [G.ball(0.02, 8), C.beak, [0.13, 0.59, 0.04]],
], BAKED_GLOSS);

const robe = () => bake([
    [G.ball(1, 24), 0xc23b52, [0, 0.42, -0.06], [0, 0, 0], [0.47, 0.44, 0.36]],
    [G.ring(0.27, 0.07), 0xffffff, [0, 0.82, 0], [Math.PI / 2, 0, 0]],
    ...[0, 1, 2, 3, 4, 5].map(i => [G.ball(0.018, 6), C.ink, [Math.sin(i * 1.05) * 0.33, 0.84, Math.cos(i * 1.05) * 0.33]]),
], BAKED_GLOSS);

const board = () => bake([
    [G.slab(0.42, 0.025, 0.28, 0.01), 0x2f9e6a, [0, 0, 0]],
    [G.box(0.11, 0.03, 0.11), C.ink, [-0.07, 0.025, 0]], [G.box(0.05, 0.05, 0.04), C.beak, [0.1, 0.03, 0.08]], [G.box(0.04, 0.035, 0.07), 0xc9d6e4, [0.12, 0.025, -0.05]],
]);

const iron = () => bake([
    [G.rod(0.035, 0.24, 12, 0.028), 0x3a6fc4, [0, 0, 0]], [G.rod(0.04, 0.02, 12), C.beak, [0, -0.12, 0]],
    [G.rod(0.005, 0.2, 8, 0.016), 0xc9d6e4, [0, -0.22, 0]],
], BAKED_GLOSS);

const lolly = () => bake([
    [G.rod(0.018, 0.24, 8), 0xe8c896, [0, 0.02, 0]],
    [G.ball(0.12, 16), 0x7fd8ff, [0, 0.27, 0], [0, 0, 0], [0.85, 1.35, 0.5]],
    [G.cone(0.1, 0.13, 4), C.coral, [0, 0.47, 0], [Math.PI, 0, 0], [1, 1, 0.4]],
    [G.ball(0.02, 8), C.ink, [0.035, 0.2, 0.055]],
], BAKED_GLOSS);

function build(ctx) {
    const plinth = bake([
        [G.slab(1.5, 0.14, 1.2, 0.03), C.bark, [0, 0.07, 0]],
        [G.slab(1.26, 0.28, 1, 0.03), 0x7a4a26, [0, 0.27, 0]],
        [G.slab(1.38, 0.07, 1.1, 0.03), C.bark, [0, TOP - 0.035, 0]],
        [G.slab(0.74, 0.17, 0.02, 0.02), C.gold, [0, 0.27, 0.505]],
        [G.rod(0.012, 0.95, 8), 0x9fb0c0, [-0.62, TOP + 0.45, 0.3], [0, 0, 0.1]], [G.ball(0.05, 12), C.red, [-0.668, TOP + 0.94, 0.3]],
    ]);
    const name = sign(0.68, 0.13, { bg: '#ffd36b', color: '#3b2411', size: 0.66, font: 'Bricolage Grotesque', px: 320 }).write('Do not feed');
    name.position.set(0, 0.27, 0.518);
    const tag = sign(0.36, 0.24, { bg: '#fffdf5', color: '#3b2411', size: 0.4, font: 'Bricolage Grotesque', px: 360 });
    tag.position.set(-0.68, TOP + 0.7, 0.33);
    tag.rotation.z = 0.06;
    ctx.add(plinth, name, tag);

    const bird = ctx.penguin({ y: TOP, size: 1.22, onPoke: ask });
    const [, right] = bird.arms;
    const inFlipper = (thing, turn) => { const p = pivot(0, -0.43, 0.02, thing); p.rotation.set(...turn); right.add(p); return p; };
    const onHands = (y, z, tilt, thing) => { const p = pivot(0, y, z, thing); p.rotation.x = tilt; bird.hands.add(p); return p; };
    const cloak = robe();
    bird.body.add(cloak);
    const props = {
        backend: [onHands(0.06, 0.1, 0, laptop())],
        president: [cloak, inFlipper(sceptre(), [0.35, 0, -1.75])],
        hardware: [onHands(0.03, 0.14, 0.3, board()), inFlipper(iron(), [0.5, 0, -0.5])],
        off: [inFlipper(lolly(), [0.5, 0, -1.45])],
    };

    // Sparks from the soldering iron, and the puff that hides a change of clothes.
    const hot = glow(0xff9a1f), rand = rng(8);
    const sparks = Array.from({ length: 9 }, () => { const m = ball(0.018, hot, 0, 0, 0, 6); m.castShadow = false; ctx.add(m); return { m, t: 1, v: [0, 0, 0] }; });
    const puffs = Array.from({ length: 11 }, (_, i) => {
        const m = ball(0.2, 0xc4d6e2, 0, 0, 0, 10);
        m.castShadow = m.receiveShadow = false;
        ctx.add(m);
        return { m, angle: i * 2.4, up: 0.2 + rand() * 1.4, r: 0.6 + rand() * 0.6 };
    });
    let puff = 1, spray = 0;
    function spark() {
        const s = sparks.find(q => q.t >= 1);
        if (s) { s.t = 0; s.m.position.set(0.05, TOP + 0.62, 0.75); s.v = [(Math.random() - 0.5) * 1.6, 0.8 + Math.random() * 1.3, 0.2 + Math.random() * 0.6]; }
    }

    let look = 'backend', remarks = 0, asked = 0;
    function dress(next) {
        look = next;
        bird.bare();
        LOOKS[look].wear.forEach(w => (Array.isArray(w) ? bird.wear(...w) : bird.wear(w)));
        Object.keys(props).forEach(k => props[k].forEach(p => { p.visible = k === look; }));
        tag.write(`${LOOKS[look].fig}\n${LOOKS[look].note}`);
        bird.mood(look === 'off' ? 'bored' : '');
        gag = null;
        idle = 4;
    }
    function ask() {
        ctx.sound('pop');
        bird.act(['hop', 'laugh', 'nod'][asked++ % 3]);
        document.dispatchEvent(new CustomEvent('specimen:next'));
    }
    document.addEventListener('specimen:wear', (e) => {
        const next = e.detail && e.detail.look;
        if (!LOOKS[next]) return;
        dress(next);
        puff = 0;
        ctx.sound('whoosh', { pitch: 1.3 });
        bird.act(next === 'off' ? 'shiver' : next === 'president' ? 'spin' : 'hop');
        if (next === 'hardware') { spray = 0.8; ctx.sound('tick'); }
        ctx.say(bird, LOOKS[next].says[remarks++ % 3], 2300);
    });

    /* Small lapses of dignity. Each runs from t = 0 to its length and changes the flippers. */
    const GAGS = {
        scratch: [1.7, (k, arms) => { const e = smooth(clamp(Math.min(k, 1 - k) * 6, 0, 1)); arms[0].rotation.z -= e * 2.5; arms[0].rotation.x *= 1 - e; arms[0].rotation.z += e * Math.sin(k * 70) * 0.16; bird.head.rotation.z += e * 0.16; }],
        proud: [2.6, (k) => { const e = k < 0.75 ? smooth(clamp(k * 5, 0, 1)) : 1 - smooth(clamp((k - 0.75) * 12, 0, 1)); bird.body.scale.y *= 1 + e * 0.05; bird.body.rotation.x -= e * 0.13; bird.head.rotation.x -= e * 0.2; }],
        wobble: [1.5, (k, arms) => { const e = Math.sin(k * Math.PI); bird.body.rotation.z += Math.sin(k * 22) * 0.12 * e; arms[0].rotation.z -= e * (1.2 + Math.sin(k * 50) * 0.4); }],
    };
    let gag = null, idle = 4;
    function start(name) {
        gag = { name, t: 0 };
        if (name === 'wobble') bird.mood('shock', 1300);
        if (name === 'scratch') bird.mood('happy', 1500);
    }

    dress(look);
    function update(dt, now) {
        idle -= dt;
        if (idle < 0 && !bird.busy) {
            idle = 5 + Math.random() * 4;
            const pick = Math.floor(Math.random() * 5);
            if (pick < 3) start(['scratch', 'proud', 'wobble'][pick]);
            else if (pick === 3) { bird.act('shiver'); bird.mood('sad', 1100); }
            else if (look === 'hardware') { spray = 0.5; bird.mood('shock', 1200); bird.act('hop'); }
            else bird.act('shake');
        }

        // Flippers, on top of whatever the penguin is doing.
        const calm = bird.busy ? 0.35 : 1, pose = LOOKS[look].arms;
        bird.arms.forEach((arm, i) => {
            const s = i ? 1 : -1, [reach, spread] = pose[i];
            arm.rotation.x -= reach * (i ? 1 : calm);
            arm.rotation.z += s * spread;
            if (look === 'backend') arm.rotation.x += Math.max(0, Math.sin(now / 85 + i * 2.6)) * (Math.sin(now / 1900) > -0.55 ? 0.17 : 0);
        });
        if (look === 'president') right.rotation.z += Math.sin(now / 700) * 0.06;
        if (look === 'off') right.rotation.z += smooth(clamp(Math.sin(now / 1500) * 3 - 2, 0, 1)) * 0.35;
        if (gag) {
            gag.t += dt;
            const [length, move] = GAGS[gag.name];
            if (gag.t >= length) gag = null; else move(gag.t / length, bird.arms);
        }

        if (look === 'hardware') {
            const work = Math.sin(now / 1300) > 0.25;
            if (work) right.rotation.x += Math.sin(now / 60) * 0.03;
            if (spray > 0 || (work && Math.random() < dt * 5)) spark();
        }
        spray = Math.max(0, spray - dt);
        sparks.forEach(s => {
            s.t = Math.min(1, s.t + dt * 1.8);
            s.v[1] -= 4.5 * dt;
            s.m.position.x += s.v[0] * dt; s.m.position.y += s.v[1] * dt; s.m.position.z += s.v[2] * dt;
            s.m.scale.setScalar(Math.max(0.001, 1 - s.t));
        });
        puff = Math.min(1, puff + dt * 1.5);
        puffs.forEach(({ m, angle, up, r }) => {
            const out = 0.25 + puff * 0.75;
            m.position.set(Math.sin(angle) * r * out, TOP + up + puff * 0.35, Math.cos(angle) * r * out * 0.6 + 0.4);
            m.scale.setScalar(Math.max(0.001, Math.sin(Math.min(1, puff * 1.15 + 0.12) * Math.PI) * 1.5));
        });
    }
    return { update, camera(view) { view.yaw *= 2; } }; // a short drag shows the back, too
}

export default {
    view(aspect) { const h = Math.max(2.72, 2.1 / aspect); return { w: Math.max(2.1, h * aspect), h, y: 1.21, pitch: 0.1, turn: 3.3 }; },
    hint: 'turn',
    build,
};
