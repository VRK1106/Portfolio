/* Certifications: a penguin fishes them out of a block of sea and pegs them on a washing line, in order.
   One click is one certificate. Now and then something else bites first (a boot, a hungry seal, a crab),
   and then the line goes straight back in by itself. `stage` holds the one thing going on at a time. */

import {
    BAKED_GLOSS, C, CatmullRomCurve3, G, PlaneGeometry, Quaternion, TubeGeometry, Vector3,
    bake, clamp, ease, glow, lerp, mesh, outBack, pivot, rng, sign, smooth,
} from '3d/kit';

const SEA = { w: 5.9, d: 2, deep: 2.75 };
const ICE = 0.34, BASE = { x: -0.62, y: ICE + 0.62, z: 0.5 }, ROD = 2, HAND = { x: -1.2, y: 2.02, z: 0.7 };
const CARD = { w: 1.18, h: 0.64 };
const JUNK = {
    boot: ['A boot. Size: penguin.', 'It is not even my colour.', 'That is the left one again.'],
    seal: ['Hey! That was my bait!', 'The seal got it. Again.', 'He has not paid me once.'],
    crab: ['OW. Not that one!', 'It was angry before I came.', 'Put me down, I mean, get off!'],
};
const WAITING = ['Patience. It is a skill.', 'Shh. You will scare them.', 'I felt something. It was a sneeze.'];
const SNACK = ['I was guarding it.', 'Quality control.', 'What fish? *gulp*'];

const wave = (x, z, now) => Math.sin(x * 1.7 + now / 620) * 0.045 + Math.sin(x * 3.1 - now / 830 + z * 2) * 0.025;
function twoLines(text) {
    const words = text.split(' ');
    let best = text, size = text.length;
    for (let i = 1; i < words.length; i++) {
        const a = words.slice(0, i).join(' '), b = words.slice(i).join(' ');
        if (Math.max(a.length, b.length) < size) { size = Math.max(a.length, b.length); best = `${a}\n${b}`; }
    }
    return best;
}
const fishOf = (color, belly = 0xffffff) => bake([
    [G.ball(0.2, 14), color, [0, 0, 0], [0, 0, 0], [1.35, 0.8, 0.45]], [G.ball(0.15, 12), belly, [0.04, -0.045, 0], [0, 0, 0], [1.3, 0.7, 0.5]],
    [G.cone(0.13, 0.17, 4), color, [-0.32, 0, 0], [0, 0, -Math.PI / 2], [1, 1, 0.35]], [G.cone(0.07, 0.12, 4), color, [0, 0.17, 0], [0, 0, 0.4], [1, 1, 0.3]],
    ...[-1, 1].flatMap(s => [[G.ball(0.045, 8), 0xffffff, [0.16, 0.045, s * 0.065]], [G.ball(0.024, 8), C.ink, [0.185, 0.045, s * 0.1]]]),
], BAKED_GLOSS);

function build(ctx) {
    const certs = JSON.parse(ctx.box.dataset.certs || '[]');
    const rand = rng(5);

    /* The sea: a see-through block with a moving top, sand and weed at the bottom. */
    const see = (opacity, color) => glow(color, { transparent: true, opacity, depthWrite: false });
    const front = mesh(new PlaneGeometry(SEA.w, SEA.deep, 26, 1), see(0.34, 0x2f9bd0), 0, -SEA.deep / 2, SEA.d / 2);
    const side = bake([[G.box(0.01, SEA.deep, SEA.d), 0xffffff, [-SEA.w / 2, -SEA.deep / 2, 0]], [G.box(0.01, SEA.deep, SEA.d), 0xffffff, [SEA.w / 2, -SEA.deep / 2, 0]]], see(0.3, 0x2f9bd0));
    const back = mesh(new PlaneGeometry(SEA.w, SEA.deep), glow(0x1d6b9c), 0, -SEA.deep / 2, -SEA.d / 2);
    const top = mesh(new PlaneGeometry(SEA.w, SEA.d, 26, 4).rotateX(-Math.PI / 2), see(0.72, 0x9fe6fa));
    [front, side, back, top].forEach(m => { m.castShadow = m.receiveShadow = false; });
    front.renderOrder = 3; top.renderOrder = 2; side.renderOrder = 1;
    const weeds = [-2.5, -1.3, 0.5, 2.3].map((x, i) => {
        const w = bake(Array.from({ length: 4 }, (_, j) => [G.ball(0.1, 8), j % 2 ? 0x3fae7d : 0x57d69a, [Math.sin(j * 1.6) * 0.06, 0.12 + j * 0.19, 0], [0, 0, 0], [0.6, 1.25, 0.4]]));
        w.position.set(x, -SEA.deep, -0.55 + (i % 2) * 0.3);
        return w;
    });
    ctx.add(front, side, back, top, ...weeds, bake([
        [G.box(SEA.w, 0.16, SEA.d), 0xe9cf9a, [0, -SEA.deep - 0.06, 0]],
        ...Array.from({ length: 9 }, () => [G.ball(0.1 + rand() * 0.12, 8), [0xd9b978, 0x8fb7c9, 0xf0dcb0][Math.floor(rand() * 3)], [(rand() - 0.5) * 5.4, -SEA.deep + 0.02, (rand() - 0.7) * 1.1], [0, 0, 0], [1.4, 0.7, 1]]),
    ]));

    /* On top: the floe, a small berg on the right, and two washing lines between the poles. */
    const rows = [certs.slice(0, Math.ceil(certs.length / 2)), certs.slice(Math.ceil(certs.length / 2))].map(r => r.length);
    const lineY = [4.12, 3.2], sag = (x) => (1 - (x / 2.7) ** 2) * 0.16;
    ctx.add(bake([
        [G.slab(2.75, 0.3, 1.9, 0.1), 0xf4fbff, [-1.72, ICE - 0.15, -0.06]], [G.slab(2.6, 0.5, 1.75, 0.12), 0xa9e2f4, [-1.72, -0.12, -0.06]], [G.cone(1.05, 0.9, 6), 0x86cfe8, [-1.75, -0.75, -0.1], [Math.PI, 0.4, 0], [1.1, 1, 0.75]],
        [G.slab(0.8, 0.3, 0.9, 0.1), 0xf4fbff, [2.62, 0.12, -0.35]], [G.cone(0.42, 0.7, 5), 0x86cfe8, [2.62, -0.3, -0.35], [Math.PI, 0, 0]],
        [G.ball(0.3, 9), 0xffffff, [-2.75, ICE, -0.6], [0, 0, 0], [1.3, 0.7, 1]], [G.ball(0.2, 9), 0xffffff, [2.75, 0.3, -0.4], [0, 0, 0], [1.3, 0.8, 1]],
        ...[-2.72, 2.72].flatMap(x => [[G.rod(0.05, 4.2, 8), C.wood, [x, 2.2, -0.4]], [G.ball(0.08, 8), C.beak, [x, 4.33, -0.4]]]),
    ]), ...lineY.map(y => {
        const rope = mesh(new TubeGeometry(new CatmullRomCurve3([-2.7, -1.35, 0, 1.35, 2.7].map(x => new Vector3(x, y - sag(x), -0.4))), 20, 0.014, 5), 0xf3ead5);
        rope.castShadow = false;
        return rope;
    }));

    /* Certificates. At rest one lies rolled up on the sand; `pose` says where each mode wants it. */
    const cards = certs.map((cert, i) => {
        const paper = bake([
            [G.box(CARD.w, CARD.h, 0.02), 0xfff8e4, [0, 0, 0]], [G.box(CARD.w * 0.93, 0.02, 0.03), C.gold, [0, CARD.h * 0.42, 0]], [G.box(CARD.w * 0.93, 0.02, 0.03), C.gold, [0, -CARD.h * 0.42, 0]],
            ...[-1, 1].flatMap(s => [[G.rod(0.035, CARD.h * 1.06, 10), 0xf0d9a0, [s * CARD.w / 2, 0, 0]], [G.rod(0.042, 0.09, 10), C.red, [s * CARD.w / 2, 0, 0]]]),
        ]);
        const text = sign(CARD.w * 0.9, CARD.h * 0.72, { bg: null, color: '#3b2411', size: 0.5, font: 'Bricolage Grotesque', px: 260 }).write(twoLines(cert.issuer));
        text.position.z = 0.022;
        const pegs = bake([-0.4, 0.4].map(x => [G.box(0.06, 0.17, 0.07), [C.coral, C.sky, C.beak, C.aurora][i % 4], [x, CARD.h / 2 + 0.02, 0.01]]));
        const object = pivot(0, 0, 0, paper, text, pegs);
        ctx.add(object);
        const row = i < rows[0] ? 0 : 1, place = row ? i - rows[0] : i, x = (place - (rows[row] - 1) / 2) * 1.32;
        return { cert, i, object, text, pegs, mode: 'sea', k: 1, delay: 0, from: null, pull: 0, sea: { x: 0.05 + (i % 4) * 0.68 - (i > 3 ? 0.1 : 0), z: 0.5 - Math.floor(i / 4) * 0.55 }, line: { x, y: lineY[row] - sag(x) - CARD.h / 2 + 0.02 } };
    });
    const card = pivot(HAND.x, HAND.y + 0.1, HAND.z); // a bubble from here sits above the paper
    ctx.add(card);
    const at = (x, y, z, flat, tilt, size) => ({ x, y, z, flat, tilt, size });
    const pose = {
        sea: (c) => at(c.sea.x, -SEA.deep + 0.24, c.sea.z, 0.14, [0.5, -0.35, 0.2, -0.6][c.i % 4], 0.9),
        hook: (c, now) => at(hook.x, hook.y - 0.3, hook.z, 0.13, Math.sin(now / 110) * 0.2, 0.85),
        show: (c, now) => at(HAND.x, HAND.y + Math.sin(now / 260) * 0.03, HAND.z, 1, 0, 1.2),
        line: (c, now) => at(c.line.x, c.line.y, -0.4, 1, Math.sin(now / 700 + c.i * 1.3) * 0.035, 1),
    };
    function send(c, mode, delay = 0) {
        const o = c.object;
        c.from = at(o.position.x, o.position.y, o.position.z, o.scale.x / o.scale.y, o.rotation.z, o.scale.y);
        c.mode = mode; c.k = 0; c.delay = delay;
    }

    /* Rod, line, float and hook */
    const rod = pivot(BASE.x, BASE.y, BASE.z, bake([[G.rod(0.035, 0.42, 8), C.plank, [0, 0, 0]], [G.rod(0.028, ROD, 8, 0.011), C.wood, [0, ROD / 2, 0]], [G.rod(0.085, 0.07, 12), 0xc9d6e4, [0.05, 0.3, 0], [Math.PI / 2, 0, 0]]]));
    const string = () => { const m = mesh(G.rod(0.008, 1, 4).translate(0, 0.5, 0), glow(0xf6fbff)); m.castShadow = false; return m; };
    const upper = string(), lower = string();
    const float = bake([[G.ball(0.1, 12), C.red, [0, 0, 0]], [G.ball(0.098, 12), 0xffffff, [0, -0.025, 0], [0, 0, 0], [1.03, 0.75, 1.03]], [G.rod(0.012, 0.16, 6), C.red, [0, 0.14, 0]]], BAKED_GLOSS);
    ctx.add(rod, upper, lower, float);
    const tip = new Vector3(), bob = new Vector3(), hook = new Vector3(), hit = new Vector3(), up = new Vector3(0, 1, 0), way = new Vector3(), turn = new Quaternion();
    function stretch(line, a, b) { way.copy(b).sub(a); const l = Math.max(0.001, way.length()); line.position.copy(a); line.scale.y = l; line.quaternion.copy(turn.setFromUnitVectors(up, way.divideScalar(l))); }

    /* What else bites. Each junk thing has a home in the sea and is either there, on the hook or flying back. */
    const boot = bake([[G.slab(0.24, 0.42, 0.22, 0.08), 0x8a5a30, [0, 0.12, 0]], [G.slab(0.42, 0.2, 0.22, 0.09), 0x8a5a30, [0.1, -0.08, 0]], [G.box(0.44, 0.05, 0.24), C.ink, [0.1, -0.18, 0]], [G.ring(0.12, 0.03), 0xc48a4d, [0, 0.33, 0], [Math.PI / 2, 0, 0]]]);
    const crab = bake([
        [G.ball(0.2, 14), 0xff6a4d, [0, 0, 0], [0, 0, 0], [1.25, 0.75, 0.8]],
        ...[-1, 1].flatMap(s => [[G.rod(0.02, 0.14, 6), 0xff6a4d, [s * 0.08, 0.18, 0.06]], [G.ball(0.05, 8), 0xffffff, [s * 0.08, 0.26, 0.07]], [G.ball(0.026, 8), C.ink, [s * 0.075, 0.26, 0.11]], [G.box(0.09, 0.02, 0.02), C.ink, [s * 0.08, 0.325, 0.1], [0, 0, s * 0.5]],
            [G.ball(0.11, 10), 0xff6a4d, [s * 0.34, 0.12, 0.08], [0, 0, s * 0.5], [1, 1.2, 0.7]], [G.cone(0.04, 0.12, 5), 0xffd9cf, [s * 0.36, 0.23, 0.08], [0, 0, s * -0.4]],
            ...[0, 1, 2].map(j => [G.rod(0.018, 0.2, 5), 0xe5533a, [s * (0.2 + j * 0.03), -0.13, -0.08 + j * 0.08], [0, 0, s * 0.6]])]),
    ], BAKED_GLOSS);
    const junk = { boot: { object: boot, x: -0.75, y: -SEA.deep + 0.22, z: 0.55 }, crab: { object: crab, x: 1.6, y: -SEA.deep + 0.2, z: 0.7 } };
    Object.values(junk).forEach(j => { j.mode = 'home'; j.k = 1; ctx.add(j.object); j.object.position.set(j.x, j.y, j.z); });

    const seal = pivot(2.05, -1, -0.45, bake([
        [G.ball(0.36, 18), 0x8d9db3, [0, 0, 0], [0, 0, 0], [0.95, 0.95, 0.95]], [G.ball(0.4, 16), 0x8d9db3, [0, -0.5, -0.08], [0, 0, 0], [1.05, 1.3, 1]],
        [G.ball(0.13, 12), 0xc3cfde, [-0.09, -0.09, 0.31]], [G.ball(0.13, 12), 0xc3cfde, [0.09, -0.09, 0.31]], [G.ball(0.06, 10), C.ink, [0, 0, 0.4]],
        ...[-1, 1].flatMap(s => [[G.ball(0.062, 10), C.ink, [s * 0.16, 0.11, 0.28]], [G.ball(0.02, 6), 0xffffff, [s * 0.145, 0.135, 0.335]], [G.rod(0.006, 0.26, 4), 0xf4f8fb, [s * 0.26, -0.08, 0.34], [0, 0, Math.PI / 2 + s * 0.2]], [G.rod(0.006, 0.26, 4), 0xf4f8fb, [s * 0.26, -0.13, 0.34], [0, 0, Math.PI / 2 - s * 0.15]]]),
    ], BAKED_GLOSS));
    seal.rotation.y = -0.5;
    ctx.add(seal);
    let sealUp = 0, sealAt = 0, arfs = 0;
    ctx.clickable(seal, { cursor: 'arf', onClick() { sealUp = Math.max(sealUp, 1.6); ctx.sound('honk', { pitch: 1.5 }); ctx.burst(seal, 'drop', 10, 1, 0.2); ctx.say(seal, ['Arf.', 'Arf arf.', 'Got any bait?'][arfs++ % 3], 1500); } });

    /* The angler and a friend who is only here for the bucket */
    const angler = ctx.penguin({ x: -1.16, y: ICE, z: 0.12, turn: 0.62, size: 0.98, wear: [['beanie', C.beak], ['scarf', C.coral]], onPoke: () => click() });
    const friend = ctx.penguin({
        x: -2.52, y: ICE, z: 0.18, turn: 0.5, size: 0.66, wear: [['cap', C.violet]],
        onPoke(bird, n) { bird.act(['shake', 'hop', 'laugh'][n % 3]); bird.mood('happy', 1400); ctx.sound('chomp'); ctx.say(bird, SNACK[n % 3]); },
    });
    ctx.add((() => {
        const b = bake([[G.rod(0.17, 0.3, 14, 0.21), 0x5a8fe0, [0, 0.15, 0]], [G.ring(0.21, 0.018), 0xe9eef2, [0, 0.3, 0], [Math.PI / 2, 0, 0]], [G.cone(0.08, 0.16, 4), C.coral, [0.05, 0.38, 0], [Math.PI, 0, 0.3], [1, 1, 0.4]], [G.cone(0.08, 0.16, 4), C.aurora, [-0.07, 0.38, 0.02], [Math.PI, 0.5, -0.3], [1, 1, 0.4]]]);
        b.position.set(-2.02, ICE, 0.5);
        return b;
    })());

    const school = [[C.coral, 1.1, 0.5], [C.beak, -0.8, 0.8], [C.aurora, -1.6, 0.65], [C.violet, 0.4, 0.9], [0xffffff, -1.2, 0.55]].map(([color, y, speed], i) => {
        const f = fishOf(color, i === 4 ? 0xffd3da : 0xffffff);
        ctx.add(f);
        return { f, x: -2 + i, y: -0.75 - i * 0.36, z: -0.5 + (i % 3) * 0.3, speed, way: i % 2 ? 1 : -1, fright: 0 };
    });

    /* ---------- The story, one stage at a time ---------- */
    let stage = 'idle', t = 0, load = null, again = false, aim = 1.3, caught = 0, thrown = false, words = 0, lean = 1.02;
    const set = (next) => { stage = next; t = 0; };
    function cast() {
        again = false; load = null;
        set('cast');
        angler.stop();
        ctx.sound('throw');
    }
    // Before every second certificate something else takes the bait.
    function nextBite() {
        if (!thrown && caught % 2 === 1) { thrown = true; return ['boot', 'seal', 'crab'][((caught - 1) / 2) % 3]; }
        thrown = false;
        return cards[caught];
    }
    function click() {
        if (!cards.length) return;
        if (stage === 'idle') { cast(); return; }
        if (stage === 'show' || stage === 'hang') { again = true; if (stage === 'show' && t > 0.35) t = 9; ctx.sound('click'); return; }
        ctx.sound('tick');
        if (stage === 'wait') { t += 0.5; if (words++ % 4 === 0) ctx.say(angler, WAITING[Math.floor(words / 4) % 3], 1400); } else if (stage === 'party') angler.act('hop');
    }
    function toss(j) { j.mode = 'toss'; j.k = 0; j.from = j.object.position.clone(); }

    const swim = { cursor: 'cast', onClick(p) { if (stage === 'idle') aim = p.x > 0.1 ? clamp(p.x, 0.3, 1.75) : 1.2; school.forEach(s => { s.fright = 0.7; }); ctx.burst(float, 'bubble', 6, 0.7, -0.6); click(); } };
    [front, top, back].forEach(m => ctx.clickable(m, swim));

    const steps = {
        idle() {},
        cast() { if (t > 0.62) { set('wait'); ctx.sound('splash', { vol: 0.5 }); ctx.burst(float, 'drop', 8, 0.7, 0); } },
        wait() {
            if (t < 1.15) return;
            load = nextBite();
            set('bite');
            ctx.sound('bubble');
            angler.mood('shock', 1500);
            if (load === 'seal') { sealUp = 3.2; ctx.sound('chomp'); } else if (typeof load === 'string') { junk[load].mode = 'hook'; junk[load].k = 0; junk[load].from = junk[load].object.position.clone(); } else send(load, 'hook');
        },
        bite() { if (t > 0.5) { set('reel'); ctx.sound('reel'); } },
        reel() {
            if (t < 0.95) return;
            ctx.burst(float, 'drop', 8, 0.8, -0.3);
            if (typeof load !== 'string') {
                set('show');
                send(load, 'show');
                angler.turnTo(0.1); angler.mood('happy', 2600);
                ctx.sound('ding');
                angler.talk(900);
                ctx.sound('squawk', { pitch: 1.05, vol: 0.4 });
                ctx.say(card, load.cert.issuer, 1900);
                document.dispatchEvent(new CustomEvent('fishing:catch', { detail: { title: load.cert.title } }));
                return;
            }
            set('junk');
            const line = JUNK[load][Math.floor(caught / 6 + words) % 3];
            words++;
            ctx.say(angler, line, 1700);
            if (load === 'crab') { angler.act('hop'); ctx.sound('bonk'); angler.mood('shock', 1500); } else { angler.act('shake'); angler.mood(load === 'seal' ? 'angry' : 'bored', 1500); ctx.sound(load === 'seal' ? 'honk' : 'womp', { pitch: 1.4, vol: 0.6 }); }
        },
        junk() { if (t > 1.45) { if (junk[load]) { toss(junk[load]); ctx.sound('throw'); } cast(); } },
        show() {
            if (t < 1.75) return;
            send(load, 'line');
            caught++;
            set('hang');
            angler.turnTo(0.62);
            ctx.sound('whoosh', { pitch: 1.3, vol: 0.6 });
        },
        hang() {
            if (t < 0.62) return;
            ctx.sound('clack', { pitch: 1.3 });
            if (caught < cards.length) { set('idle'); if (again) cast(); return; }
            set('party');
            ctx.sound('tada');
            angler.turnTo(0); angler.act('dance'); angler.mood('happy', 4000); friend.act('cheer'); sealUp = 4;
            ctx.say(angler, 'That is all of them! Again?', 3200);
            [cards[0], cards[cards.length - 1]].forEach(c => ctx.burst(c.object, 'confetti', 22, 1.2, 0));
        },
        party() {
            if (t < 4.2) return;
            cards.forEach((c, i) => send(c, 'sea', i * 0.12));
            caught = 0; thrown = false;
            ctx.sound('splash');
            angler.turnTo(0.62);
            set('idle');
        },
    };

    let idle = 5, munch = 0;
    function update(dt, now) {
        t += dt;
        steps[stage]();

        // The rod swings back, then forward; it bends down while something hangs on it.
        const swing = stage === 'cast' ? (t < 0.24 ? -0.75 : 1.25) : stage === 'bite' ? 1.3 : stage === 'reel' ? 0.55 : stage === 'show' || stage === 'hang' || stage === 'junk' ? 0.62 : 1.02;
        lean = ease(lean, swing, stage === 'cast' ? 16 : 9, dt);
        rod.rotation.z = -lean + Math.sin(now / 900) * 0.02 + (stage === 'bite' ? Math.sin(now / 30) * 0.03 : 0);
        tip.set(BASE.x + Math.sin(-rod.rotation.z) * ROD, BASE.y + Math.cos(rod.rotation.z) * ROD, BASE.z);

        // The float: on the rod, in the air, in the water, or on its way up.
        const sea = wave(aim, 0.5, now), hang = 0.5;
        let depth = 0.32;
        if (stage === 'cast' && t > 0.3) {
            const k = (t - 0.3) / 0.32;
            bob.set(lerp(bob.x, aim, clamp(k, 0, 1)), Math.max(sea, lerp(bob.y, sea, clamp(k, 0, 1)) + Math.sin(clamp(k, 0, 1) * Math.PI) * 0.12), BASE.z);
        } else if (stage === 'wait') { bob.set(aim, sea, BASE.z); depth = lerp(0.32, 1.55, smooth(clamp(t * 1.8, 0, 1))); }
        else if (stage === 'bite') { bob.set(aim + Math.sin(now / 40) * 0.03, sea - 0.17 - Math.abs(Math.sin(now / 90)) * 0.13, BASE.z); depth = 1.55; }
        else if (stage === 'reel') { const k = smooth(clamp(t / 0.95, 0, 1)); bob.set(lerp(aim, tip.x, k), lerp(sea, tip.y - hang, k), BASE.z); depth = lerp(1.55, 0.32, clamp(k * 1.5, 0, 1)); }
        else { bob.x = ease(bob.x, tip.x + Math.sin(now / 430) * 0.05, 10, dt); bob.y = ease(bob.y, tip.y - hang, 14, dt); bob.z = BASE.z; }
        hook.set(bob.x, bob.y - depth, bob.z);
        float.position.copy(bob);
        stretch(upper, bob, tip);
        stretch(lower, hook, bob);

        // Flippers: one on the rod, both up while showing the catch.
        const both = stage === 'show' && t > 0.15;
        angler.arms.forEach((arm, i) => {
            if (both) arm.rotation.z += (i ? 1 : -1) * 2.35;
            else if (stage !== 'party') { arm.rotation.x -= i ? 1.25 + (1.02 - lean) * 0.5 : 0.9; arm.rotation.z += i ? 0 : 0.35; }
        });

        cards.forEach(c => {
            if (c.delay > 0) { c.delay -= dt; return; }
            c.k = Math.min(1, c.k + dt * (c.mode === 'sea' ? 1.1 : c.mode === 'hook' ? 5 : 2.4));
            const want = pose[c.mode](c, now), k = smooth(c.k), a = c.from || want, o = c.object;
            const arc = c.from && c.k < 1 && c.mode !== 'hook' ? Math.sin(c.k * Math.PI) * 0.3 : 0;
            o.position.set(lerp(a.x, want.x, k), lerp(a.y, want.y, k) + arc, lerp(a.z, want.z, k));
            o.rotation.z = lerp(a.tilt, want.tilt, k) + (stage === 'party' && c.mode === 'line' ? Math.sin(now / 90 + c.i) * 0.12 : 0);
            const tall = lerp(a.size, want.size, k), flat = lerp(a.flat, want.flat, c.mode === 'show' ? clamp(outBack(c.k), 0, 1.15) : k);
            o.scale.set(tall * flat, tall, tall);
            c.text.visible = flat > 0.45;
            c.pegs.visible = c.mode === 'line' && c.k > 0.8;
        });
        Object.entries(junk).forEach(([name, j]) => {
            const p = j.object.position;
            j.k = Math.min(1, j.k + dt * (j.mode === 'toss' ? 1.4 : 5));
            if (j.mode === 'hook') { p.lerpVectors(j.from, hit.set(hook.x, hook.y - 0.28, hook.z), smooth(j.k)); j.object.rotation.z = Math.sin(now / 100) * 0.25; }
            else if (j.mode === 'toss') {
                p.set(lerp(j.from.x, j.x, j.k), lerp(j.from.y, j.y, j.k * j.k) + Math.sin(Math.min(1, j.k * 2) * Math.PI) * 0.6, lerp(j.from.z, j.z, j.k));
                j.object.rotation.z = (1 - j.k) * 9;
                if (j.k >= 1) j.mode = 'home';
            } else { p.x = name === 'crab' ? j.x + Math.sin(now / 1300) * 0.55 : j.x; j.object.rotation.z = name === 'crab' ? Math.sin(now / 90) * 0.05 : 0.25; }
        });

        school.forEach(s => {
            s.fright = Math.max(0, s.fright - dt);
            s.x += s.way * s.speed * (1 + s.fright * 6) * dt;
            if (Math.abs(s.x) > SEA.w / 2 - 0.45) { s.x = clamp(s.x, -SEA.w / 2 + 0.45, SEA.w / 2 - 0.45); s.way *= -1; }
            s.f.position.set(s.x, s.y + Math.sin(now / 700 + s.x) * 0.08, s.z);
            s.f.rotation.y = ease(s.f.rotation.y, s.way > 0 ? 0 : Math.PI, 7, dt) + Math.sin(now / (120 - s.fright * 80)) * 0.06;
        });
        weeds.forEach((w, i) => { w.rotation.z = Math.sin(now / 900 + i) * 0.14; });

        [[front, SEA.d / 2], [top, null]].forEach(([m, z]) => {
            const v = m.geometry.attributes.position;
            for (let i = 0; i < v.count; i++) if (z === null || v.getY(i) > 0) v.setY(i, wave(v.getX(i), z ?? v.getZ(i), now) + (z === null ? 0 : SEA.deep / 2));
            v.needsUpdate = true;
        });

        idle -= dt;
        if (idle < 0) {
            idle = 5 + Math.random() * 5;
            const what = Math.floor(Math.random() * 3);
            if (what === 0) { munch = 1.7; friend.turnTo(1.15); } else if (what === 1) sealUp = Math.max(sealUp, 2.2); else if (stage === 'idle') { angler.act('nod'); angler.mood('bored', 1800); }
        }
        if (munch > 0 && (munch -= dt) <= 0) { friend.turnTo(0.5); friend.mood('happy', 1300); friend.talk(700); }
        if (munch > 0) { friend.body.rotation.x += Math.sin(clamp(munch / 1.7, 0, 1) * Math.PI) * 0.75; friend.arms.forEach(a => { a.rotation.x -= 0.9; }); }
        sealUp = Math.max(0, sealUp - dt);
        sealAt = ease(sealAt, sealUp > 0 ? 1 : 0, 6, dt);
        seal.position.y = lerp(-0.95, 0.24, sealAt) + wave(2, -0.45, now);
        seal.rotation.z = Math.sin(now / 380) * 0.08 + (load === 'seal' && sealUp > 0 ? Math.sin(now / 60) * 0.06 : 0);
    }
    bob.set(1.1, 1.6, BASE.z);
    return { update };
}

export default {
    view(aspect) { const h = Math.max(7.95, 6.1 / aspect); return { w: h * aspect, h, y: 0.6, deep: 0.5, pitch: 0.1, turn: 0.45 }; },
    hint: 'turn',
    build,
};
