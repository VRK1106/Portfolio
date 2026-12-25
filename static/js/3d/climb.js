/* Experience: an ice cliff with one ledge per entry, the oldest at the bottom and the newest under the
   flag. A climber hops to whichever entry the visitor looks at. Between two ledges is a stepping stone,
   so the way is a list of spots and the climber only ever moves to the next one. */

import { BAKED_GLOSS, C, DoubleSide, G, PlaneGeometry, bake, clamp, ease, glow, lerp, mesh, outBack, pivot, rng, sign, smooth } from '3d/kit';

const SIDE = 1.32, RISE = 1.1, LEDGE = 2.3;
const MADE_IT = ['Made it! Do not look down.', 'My legs are nine centimetres long.', 'Is there a lift on the way back?', 'First penguin up here. Today.', 'I packed three fish and no rope.', 'Tell my mother I was brave.'];
const POKED = [['shiver', 'shock', 'Not near the edge!'], ['wave', 'happy', 'I am an expert. Watch me fall.'], ['slip', 'dizzy', 'I meant to do that.'], ['shake', 'angry', 'One hand on the ice, please.']];
const SELLER = ['Fresh fish! Fairly fresh.', 'Summit price: three fish for a fish.', 'No refunds above the clouds.', 'Would you like a bag of snow?'];
const STUCK = ['Thank you! What year is it?', 'I was looking for my contact lens.', 'It is quiet in there. I am going back.'];

function build(ctx) {
    const steps = JSON.parse(ctx.box.dataset.steps || '[]');
    const n = steps.length, last = n - 1;
    const sideOf = (level) => (level % 2 ? 1 : -1);
    // Ledges at even places of the way, stepping stones between them.
    const way = [];
    for (let level = 0; level < n; level++) {
        way.push({ x: sideOf(level) * (SIDE - 0.38), y: level * RISE, z: 0.12 });
        if (level < last) way.push({ x: 0, y: (level + 0.5) * RISE, z: -0.42 });
    }
    const top = last * RISE;

    /* The cliff: ice columns behind the ledges, higher on the side of the summit. */
    const rand = rng(21), rock = [];
    const blues = [0x6fb9dc, 0x5aa6cd, 0x86cbe6, 0x4b93bb];
    const peakOf = (side) => (Math.max(...way.filter((w, i) => i % 2 === 0 && Math.sign(w.x) === side).map(w => w.y), 0));
    for (let row = 0; row < 2; row++) {
        for (let i = 0; i < 7; i++) {
            const x = -2.25 + i * 0.75 + (rand() - 0.5) * 0.2, r = 0.44 + rand() * 0.12;
            const near = x < -0.3 ? peakOf(-1) : x > 0.3 ? peakOf(1) : Math.min(peakOf(-1), peakOf(1)) + 0.2;
            const h = Math.max(1, near + 0.75 + (row ? 0.55 : 0) + (rand() - 0.5) * 0.7) + 0.9, z = -1.1 - row * 0.62 - rand() * 0.15;
            rock.push([G.rod(r, h, 6), blues[Math.floor(rand() * 4)], [x, h / 2 - 0.9, z], [0, rand(), 0]]);
            rock.push([G.rod(r * 1.02, 0.12, 6, r * 0.8), 0xf4fbff, [x, h - 0.85, z], [0, rand(), 0]]);
        }
    }
    [[0, 0.5], [1, 0.42], [2, 0.36], [3, 0.44]].forEach(([i, r]) => rock.push([G.ball(r, 10), 0xeaf7fd, [-1.95 + i * 1.3, -0.68, 0.15 - (i % 2) * 0.4], [0, 0, 0], [1.6, 0.6, 1]]));
    way.forEach((w, i) => {
        if (i % 2 === 0) return;
        rock.push([G.box(0.86, 0.12, 0.8), 0xf4fbff, [w.x, w.y - 0.06, w.z - 0.05]], [G.box(0.82, 0.24, 0.76), 0x9bd8ee, [w.x, w.y - 0.22, w.z - 0.07]], [G.cone(0.42, 0.5, 5), 0x6fb9dc, [w.x, w.y - 0.55, w.z - 0.12], [Math.PI, 0.4, 0]]);
    });
    ctx.add(bake(rock));

    const ledges = steps.map((step, i) => {
        const level = last - i, side = sideOf(level);
        const ice = bake([
            [G.slab(LEDGE, 0.14, 1.36, 0.06), 0xf6fbff, [0, -0.07, -0.12]],
            [G.box(LEDGE * 0.96, 0.44, 1.2), 0xc4ebf8, [0, -0.34, -0.16]],
            [G.cone(0.62, 0.7, 5), 0x8ccde6, [side * 0.25, -0.85, -0.35], [Math.PI, 0.7, 0], [1.5, 1, 0.8]],
            ...[-0.95, -0.72, 0.5, 0.86].map((x, k) => [G.cone(0.055, 0.2 + (k % 2) * 0.12, 5), 0xe4f7fd, [x, -0.62 - (k % 2) * 0.05, 0.38], [Math.PI, 0, 0]]),
        ]);
        const text = sign(LEDGE * 0.9, 0.38, { bg: null, color: '#0f2c42', size: 0.72, font: 'Bricolage Grotesque', px: 200 }).write(step.when);
        text.position.set(0, -0.34, 0.45);
        const object = pivot(side * SIDE, level * RISE, 0, ice, text);
        ctx.add(object);
        const ledge = { object, text, level, lift: 0, over: false };
        ctx.clickable(object, {
            cursor: 'climb',
            onHover(over) { ledge.over = over; },
            onClick() {
                ctx.sound('click', { pitch: 0.8 + level * 0.08 });
                ledge.lift = -0.12;
                go(i, true);
                document.dispatchEvent(new CustomEvent('climb:step', { detail: { i, from: 'scene' } }));
            },
        });
        return ledge;
    });

    // The summit flag.
    const mast = pivot(sideOf(last) * (SIDE + 0.78), top, -0.25, bake([[G.rod(0.03, 1.55, 8), 0xe9eef2, [0, 0.77, 0]], [G.ball(0.06, 10), C.gold, [0, 1.57, 0]]]));
    const cloth = mesh(new PlaneGeometry(0.85, 0.48, 10, 1).translate(0.425, 0, 0), glow(C.red, { side: DoubleSide }), 0.02, 1.27, 0);
    if (sideOf(last) > 0) cloth.scale.x = -1;
    cloth.castShadow = false;
    mast.add(cloth);
    ctx.add(mast);
    let gust = 0;
    ctx.clickable(mast, { cursor: 'wave', onClick() { gust = 1; ctx.sound('whoosh'); ctx.burst(mast, 'confetti', 18, 1, 1.4); climber.act('cheer'); } });

    /* The climber */
    const climber = ctx.penguin({
        size: 0.78, wear: [['beanie', C.coral]],
        onPoke(bird, k) {
            const [move, mood, line] = POKED[k % POKED.length];
            bird.act(move); bird.mood(mood, 1600); ctx.sound('boing', { pitch: 1.1 });
            ctx.say(bird, line);
        },
    });
    climber.body.add(bake([
        [G.slab(0.44, 0.5, 0.24, 0.09), 0x3f8f6b, [0, 0.52, -0.42]], [G.slab(0.32, 0.2, 0.1, 0.04), 0x57b58a, [0, 0.43, -0.56]],
        [G.rod(0.09, 0.5, 12), C.beak, [0, 0.82, -0.42], [0, 0, Math.PI / 2]], [G.ring(0.07, 0.02), C.gold, [0.24, 0.55, -0.42], [0, Math.PI / 2, 0]],
    ], BAKED_GLOSS));
    const pennant = () => bake([[G.rod(0.016, 0.72, 6), 0xe9eef2, [0, 0.36, 0]], [G.cone(0.13, 0.32, 3), C.beak, [0.17, 0.6, 0], [0, 0, -Math.PI / 2], [1, 1, 0.12]]]);
    const carried = pennant(), planted = pennant();
    carried.position.set(-0.17, 0.62, -0.46);
    climber.body.add(carried);
    ctx.add(planted);

    let at = 0, next = null, k = 0, goal = 0, rest = 0, asked = false, arrivals = 0, plant = 0, slips = 0;
    const show = (i) => ledges.forEach((l, j) => (j === i ? l.text.write(steps[j].when, '#10202f', '#ffb02e') : l.text.write(steps[j].when)));
    function go(i, clicked) {
        const to = (last - i) * 2;
        if (!(to >= 0 && to < way.length)) return;
        asked = clicked;
        show(i);
        if (to === goal && at === goal && next === null) { if (clicked) arrive(); return; }
        goal = to;
    }
    function arrive() {
        climber.turnTo(0);
        climber.act(asked ? 'cheer' : 'nod');
        climber.mood('happy', 2200);
        const spot = way[at];
        planted.position.set(spot.x + Math.sign(spot.x) * -0.5, spot.y, 0.3);
        plant = 0;
        ctx.sound('stamp', { pitch: 1.3, vol: asked ? 0.8 : 0.35 });
        if (at === way.length - 1) { gust = 1; if (asked) { ctx.sound('tada', { vol: 0.7 }); ctx.burst(climber.group, 'confetti', 20); } }
        if (asked) ctx.say(climber, MADE_IT[arrivals++ % MADE_IT.length], 2300);
        asked = false;
    }
    document.addEventListener('climb:step', (e) => { if (e.detail && e.detail.from !== 'scene') go(e.detail.i, false); });
    // Starts on the newest entry, as the page does.
    at = goal = way.length - 1;
    climber.group.position.set(way[at].x, way[at].y, way[at].z);
    planted.position.set(way[at].x + Math.sign(way[at].x) * -0.5, way[at].y, 0.3);
    show(0);

    /* The locals: a fish seller on the second ledge, somebody stuck in the snow on the third. */
    let seller = null, stuck = null;
    if (n > 1) {
        const x = sideOf(1) * (SIDE + 0.62);
        seller = ctx.penguin({
            x, y: RISE, z: -0.2, turn: -0.35 * sideOf(1), size: 0.68, wear: [['cap', C.green], 'apron'],
            onPoke(bird, i) { bird.act(['wave', 'hop', 'shake', 'laugh'][i % 4]); ctx.sound('coin'); ctx.say(bird, SELLER[i % SELLER.length]); },
        });
        const box = bake([
            [G.box(0.62, 0.24, 0.34), C.wood, [0, 0.12, 0]], [G.box(0.64, 0.04, 0.36), C.plank, [0, 0.24, 0]],
            ...[-0.18, 0, 0.18].flatMap((dx, j) => [[G.ball(0.08, 10), [C.coral, C.sky, C.beak][j], [dx, 0.3, 0], [0.4, 0, 0], [0.8, 0.7, 1.7]], [G.cone(0.06, 0.09, 4), [C.coral, C.sky, C.beak][j], [dx, 0.31, -0.16], [Math.PI / 2, 0, 0], [1, 1, 0.4]]]),
        ]);
        box.position.set(x - sideOf(1) * 0.06, RISE, 0.32);
        ctx.add(box);
    }
    if (n > 2) {
        const x = sideOf(2) * (SIDE + 0.58), y = 2 * RISE, hole = pivot(x, y, 0);
        ctx.add(hole, mesh(G.ball(0.42, 12), 0xf4fbff, x, y, 0));
        hole.rotation.z = Math.PI;
        const bird = ctx.penguin({ parent: hole, y: -1.0, size: 0.72, wear: [['scarf', C.violet]], watch: false, onPoke: () => pull() });
        stuck = { hole, bird, legs: bird.group.children.slice(1, 3), out: 0, free: 0, pulls: 0, y };
    }
    function pull() {
        if (stuck.free > 0) { stuck.bird.act('hop'); ctx.sound('hop'); return; }
        stuck.free = 3.4;
        ctx.sound('pop', { pitch: 0.6 });
        ctx.burst(stuck.hole, 'snow', 16, 1, 0);
        stuck.bird.mood('happy');
        ctx.say(stuck.bird, STUCK[stuck.pulls++ % STUCK.length], 2300);
    }

    let idle = 6;
    function gag() {
        const pick = Math.floor(Math.random() * 4);
        if (pick === 0 && next === null) { climber.act('slip'); climber.mood('shock', 1300); }
        else if (pick === 1 && next === null) { climber.look(ledges[last].object.position); climber.watch = false; climber.mood('shock', 1700); climber.act('shiver'); stare = 1.8; }
        else if (pick === 2 && seller) seller.act('wave');
        else gust = 0.7;
    }
    let stare = 0;

    function update(dt, now) {
        idle -= dt;
        if (idle < 0) { idle = 5 + Math.random() * 5; gag(); }
        if (stare > 0 && (stare -= dt) <= 0) climber.watch = true;

        // One hop at a time, always toward the goal of this moment.
        rest = Math.max(0, rest - dt);
        if (next === null && at !== goal && !rest) {
            next = at + Math.sign(goal - at);
            k = 0;
            climber.stop();
            climber.turnTo(clamp((way[next].x - way[at].x) * 0.95, -1.15, 1.15));
            ctx.sound('hop', { pitch: 0.95 + next * 0.05, vol: asked ? 0.7 : 0.3 });
        }
        const p = climber.group.position;
        if (next !== null) {
            k = Math.min(1, k + dt / 0.34);
            const a = way[at], b = way[next];
            p.set(lerp(a.x, b.x, smooth(k)), lerp(a.y, b.y, k) + Math.sin(k * Math.PI) * (b.y > a.y ? 0.5 : 0.35), lerp(a.z, b.z, k));
            climber.arms.forEach((arm, i) => { arm.rotation.z += (i ? 1 : -1) * Math.sin(k * Math.PI) * 1.7; });
            if (k >= 1) {
                at = next; next = null;
                if (at === goal) arrive();
                else if (at % 2 === 0 && ++slips % 4 === 0) { climber.act('slip', 800); climber.mood('dizzy', 900); ctx.sound('slide', { pitch: 1.2, vol: 0.5 }); rest = 0.75; }
            }
        }
        const moving = next !== null || at !== goal;
        carried.visible = moving;
        planted.visible = !moving;
        plant = Math.min(1, plant + dt * 3.2);
        planted.scale.setScalar(outBack(plant));

        ledges.forEach(l => {
            l.lift = ease(l.lift, l.over ? 0.06 : 0, 12, dt);
            l.object.position.z = Math.max(0, l.lift) * 2;
            l.object.children[0].position.y = Math.min(0, l.lift);
        });

        gust = Math.max(0, gust - dt * 0.5);
        const wave = cloth.geometry.attributes.position;
        for (let i = 0; i < wave.count; i++) wave.setZ(i, Math.sin(now / (170 - gust * 90) - wave.getX(i) * 7) * wave.getX(i) * (0.13 + gust * 0.1));
        wave.needsUpdate = true;

        if (stuck) {
            // Head down in the snow, legs in the air; pulled out it stands up for a moment, then dives back in.
            stuck.free = Math.max(0, stuck.free - dt);
            stuck.out = ease(stuck.out, stuck.free > 0 ? 1 : 0, 7, dt);
            const o = stuck.out;
            stuck.hole.rotation.z = Math.PI * (1 - smooth(o)) + (o < 0.1 ? Math.sin(now / 260) * 0.07 : 0);
            stuck.bird.group.position.y = lerp(-1.0, 0.12, smooth(o));
            stuck.hole.position.y = stuck.y + Math.sin(o * Math.PI) * 0.5;
            stuck.legs.forEach((leg, i) => { leg.rotation.x += (1 - o) * Math.sin(now / 130 + i * Math.PI) * 0.7; });
        }
    }
    return { update };
}

export default {
    view(aspect) { const h = Math.max(7.5, 5.4 / aspect); return { w: h * aspect, h, y: aspect < 0.8 ? 2.4 : 2.55, z: -0.2, pitch: 0.09, turn: 0.55 }; },
    hint: 'turn',
    build,
};
