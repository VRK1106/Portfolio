/* Campity: a courier desk on campus and one very patient queue. The demo on the page ranks the errands;
   the penguins only find out where they stand. Medicine always barges in, lunch always waits. */

import { BAKED_GLOSS, C, G, bake, clamp, ease, mesh, pivot, sign } from '3d/kit';
import { doll } from '3d/penguin';
import { lampBall, pushButton } from '3d/props';

const size = { w: 3.7, h: 2.4, d: 3 };
const LINE = -1.32;  // the queue stands along this z
const LANE = -0.74;  // newcomers walk past in front of it
const HOLE = { x: -1.4, z: -0.62 };
const place = (i) => 0.4 - i * 0.47;

// What each errand looks like in the queue: hat, sign colour and the thing it carries.
const LOOKS = {
    'Medicine pickup': {
        word: 'MEDICINE', wear: 'mask', card: '#ffd9dc', speed: 3.4, siren: true,
        load: [[G.slab(0.24, 0.18, 0.12, 0.03), 0xf6fbff], [G.box(0.12, 0.04, 0.13), C.red], [G.box(0.04, 0.12, 0.13), C.red], [G.ring(0.05, 0.014), C.red, [0, 0.1, 0]]],
        lines: ['Excuse me! Sneezes coming through!', 'It is not a race. But I am winning.', 'Tablets do not wait. Nor do I.'],
        arrive: 'Medical! Mind your toes!',
    },
    'Lab record binding': {
        word: 'BINDING', wear: 'glasses', card: '#cfe6ff', speed: 2.4,
        load: [[G.slab(0.25, 0.3, 0.08, 0.02), 0x3f6fc4], [G.box(0.03, 0.31, 0.085), 0x25407a, [-0.11, 0, 0]], [G.box(0.13, 0.06, 0.09), C.paper, [0.02, 0.06, 0]]],
        lines: ['It is due at five. It is ten to five.', 'Forty pages. Three are blank.', 'The glue is still wet. So am I.'],
        arrive: 'Big reward. Bigger deadline.',
    },
    'Canteen run': {
        word: 'LUNCH', wear: 'chef', card: '#ffe7b0', speed: 1.8,
        load: [[G.lathe([[0.05, -0.05], [0.14, 0.04], [0.15, 0.06]]), C.coral], [G.ball(0.12, 12), C.gold, [0, 0.05, 0], [0, 0, 0], [1, 0.4, 1]], [G.cone(0.05, 0.1, 6), C.sky, [0.03, 0.13, 0], [0, 0, 0.5]]],
        lines: ['The noodles were hot when I got here.', 'Lunch today would be nice.', 'I have eaten half the order.'],
        arrive: 'Back of the queue again?',
    },
    'Print notes': {
        word: 'PRINTS', wear: 'headphones', card: '#e6f7ea', speed: 2.2,
        load: [[G.box(0.24, 0.12, 0.17), 0xf6fbff], [G.box(0.25, 0.02, 0.18), C.green, [0, 0.01, 0]], [G.box(0.24, 0.01, 0.17), 0xd9e4ea, [0.02, 0.066, 0.01], [0, 0.2, 0]]],
        lines: ['I was here before all of this.', 'Just some notes. Quick job. Please.', 'I have named every floor tile.'],
        arrive: 'Notes, please. Double sided.',
    },
    'Parcel pickup': {
        word: 'PARCEL', wear: 'cap', card: '#ffdcb8', speed: 2.2,
        load: [[G.slab(0.25, 0.2, 0.17, 0.02), 0xc98f52], [G.box(0.04, 0.21, 0.175), C.beak], [G.box(0.255, 0.21, 0.03), C.beak]],
        lines: ['I was first. Remember when I was first?', 'The box is moving. Is that normal?', 'I ordered this last winter.'],
        arrive: 'One parcel. It may be alive.',
    },
};
const PLAIN = LOOKS['Parcel pickup'];
const SHOUTS = {
    front: ['MAKE WAY! Everybody one step back!', 'URGENT! Shuffle, please!', 'You there. Yes, you. To the front!'],
    middle: ['Squeeze in! Breathe out!', 'Good reward. In you go.', 'A gap! Quick, use it!'],
    back: ['The end of the line is over there.', 'We will get to you. One day.', 'Lunch can wait. So can you.'],
    again: ['You are already in the queue!', 'One errand, one place. That one.', 'Asking twice does not help.'],
    reset: ['Fresh start! Off you go.', 'New shift! Everyone else, out!', 'Queue cleared. Mostly.'],
};
const GRUMBLES = ['Oh, come ON.', 'I could smell the desk!', 'I had plans.', 'My feet have a queue of their own.', 'And back we go.'];

// A delivery scooter with a box on the back.
const scooter = () => bake([
    [G.rod(0.1, 0.06, 14), 0x1b2733, [0, 0.1, 0.3], [0, 0, Math.PI / 2]], [G.rod(0.1, 0.06, 14), 0x1b2733, [0, 0.1, -0.3], [0, 0, Math.PI / 2]],
    [G.rod(0.045, 0.07, 10), 0xe9eef2, [0, 0.1, 0.3], [0, 0, Math.PI / 2]], [G.rod(0.045, 0.07, 10), 0xe9eef2, [0, 0.1, -0.3], [0, 0, Math.PI / 2]],
    [G.slab(0.24, 0.06, 0.5, 0.03), C.coral, [0, 0.13, 0]], [G.slab(0.22, 0.34, 0.07, 0.03), C.coral, [0, 0.3, 0.27], [-0.25, 0, 0]],
    [G.rod(0.02, 0.5, 8), 0x33506a, [0, 0.42, 0.3], [-0.25, 0, 0]], [G.rod(0.02, 0.4, 8), 0x1b2733, [0, 0.64, 0.24], [0, 0, Math.PI / 2]],
    [G.ball(0.055, 10), 0xfff2c4, [0, 0.5, 0.33]], [G.slab(0.3, 0.26, 0.24, 0.03), C.beak, [0, 0.34, -0.36]], [G.box(0.31, 0.03, 0.25), 0x8a5a30, [0, 0.42, -0.36]],
], BAKED_GLOSS);

function build(ctx) {
    const back = -size.d;

    /* The desk, the shelf of lost parcels, and the walls. */
    ctx.add(bake([
        [G.slab(1.15, 0.08, 0.5, 0.03), 0xe0a961, [1.2, 0.56, -1.62]],
        [G.box(1.05, 0.52, 0.4), 0x2f6f8f, [1.2, 0.26, -1.62]],
        [G.box(1.07, 0.07, 0.42), C.beak, [1.2, 0.36, -1.62]],
        [G.box(0.7, 0.2, 0.5), 0x5b3b1e, [1.25, 0.1, -2.2]],
    ]));
    const parcels = [[0.72, C.coral, 0.2], [0.98, C.sky, 0.14], [1.25, C.beak, 0.22], [1.55, C.green, 0.17]];
    ctx.add(bake([
        ...[1.5, 1.94].map(y => [G.box(1.25, 0.04, 0.26), 0x5b3b1e, [1.12, y, back + 0.15]]),
        ...[0.52, 1.72].map(x => [G.box(0.04, 0.62, 0.26), 0x5b3b1e, [x, 1.72, back + 0.15]]),
        ...parcels.map(([x, color, s]) => [G.slab(s, s, 0.16, 0.02), color, [x, 1.52 + s / 2, back + 0.16]]),
        ...parcels.map(([x, , s]) => [G.box(0.03, s + 0.005, 0.165), 0xf3ead5, [x, 1.52 + s / 2, back + 0.16]]),
        ...parcels.slice(0, 3).map(([x, , s], i) => [G.slab(s, s * 0.8, 0.16, 0.02), parcels[(i + 2) % 4][1], [x + 0.14, 1.96 + s * 0.4, back + 0.16]]),
        [G.slab(1.72, 0.72, 0.06, 0.03), 0x3b2612, [-0.62, 1.66, back + 0.04]],
    ]));
    const board = sign(1.6, 0.6, { size: 0.5, font: 'Bricolage Grotesque', color: '#ffd36b' });
    board.position.set(-0.62, 1.66, back + 0.08);
    const rule = sign(1.3, 0.24, { bg: '#f3ead5', color: '#c22f3a', size: 0.62, font: 'Bricolage Grotesque' }).write('MEDICAL = +1000');
    rule.position.set(-0.62, 1.12, back + 0.03);
    ctx.add(board, rule);

    // The floor: a queue mat, and the fishing hole everybody arrives through.
    const mat = bake([
        [G.box(2.5, 0.012, 0.5), 0x2f6f8f, [-0.55, 0.008, LINE]],
        ...[0, 1, 2, 3, 4].map(i => [G.rod(0.15, 0.014, 18), 0x4c97b8, [place(i), 0.01, LINE]]),
        [G.ring(0.27, 0.05), 0xd9f4fc, [HOLE.x, 0.02, HOLE.z], [Math.PI / 2, 0, 0]], [G.rod(0.26, 0.012, 24), 0x0e3450, [HOLE.x, 0.012, HOLE.z]],
    ]);
    mat.castShadow = false;
    ctx.add(mat);

    // A brass bell on the desk: ring it and the extra errands go home.
    const bell = pivot(0.82, 0.6, -1.5, bake([[G.dome(0.11), C.gold, [0, 0.03, 0]], [G.rod(0.13, 0.03, 18), 0x5b3b1e, [0, 0.015, 0]], [G.ball(0.025, 8), 0xffffff, [0, 0.15, 0]]], BAKED_GLOSS));
    const bellTag = sign(0.34, 0.13, { bg: '#0b1a2c', color: '#ffd36b', size: 0.62, font: 'Bricolage Grotesque' }).write('RESET');
    bellTag.position.set(0.82, 0.5, -1.36);
    // A bell is small for a thumb: this is never drawn, but it can be tapped, and it covers the label too.
    const pad = mesh(G.box(0.46, 0.42, 0.3), C.gold, 0, 0, 0.06);
    pad.visible = false;
    bell.add(pad);
    ctx.add(bell, bellTag);
    ctx.clickable(bell, {
        cursor: 'ring',
        onHover: (over) => bell.scale.setScalar(over ? 1.25 : 1),
        onClick() {
            ctx.sound('ding', { pitch: 1.2 });
            ctx.tween(420, k => { bell.rotation.z = Math.sin(k * 26) * 0.35 * (1 - k); });
            ctx.press('reset');
        },
    });

    [['post-medical', 'MEDS', C.red], ['post-binding', 'BOOK', C.sky], ['post-canteen', 'FOOD', C.beak]]
        .forEach(([action, label, color], i) => pushButton(ctx, { x: -0.62 + i * 0.52, z: -0.2, action, label, color, height: 0.26, size: 0.95 }));

    /* The staff. */
    const clerk = ctx.penguin({
        x: 1.25, y: 0.2, z: -2.18, turn: -0.3, size: 0.74, wear: ['headset', ['tie', C.coral]],
        lines: ['NEXT! Oh. You are not next.', 'I do not make the order. I shout it.', 'This thing has two settings: loud.'],
    });
    const horn = bake([[G.rod(0.05, 0.28, 14, 0.15), C.coral, [0, 0, 0.12], [Math.PI / 2, 0, 0]], [G.ring(0.15, 0.018), 0xffffff, [0, 0, 0.26]], [G.box(0.04, 0.13, 0.05), 0x33506a, [0, -0.09, 0.03]]], BAKED_GLOSS);
    horn.position.set(0.2, 0.05, 0.02);
    clerk.hands.add(horn);
    const ride = pivot(1.42, 0, -0.62, scooter());
    ride.rotation.y = -0.5;
    ctx.add(ride);
    const courier = ctx.penguin({
        y: 0.14, turn: 0, size: 0.56, wear: ['goggles', ['scarf', C.aurora]], parent: ride,
        onPoke(bird, n) {
            ctx.sound('car', { pitch: 1.5 });
            ctx.tween(700, k => { ride.position.y = Math.abs(Math.sin(k * 30)) * 0.05 * (1 - k); ride.rotation.z = Math.sin(k * 40) * 0.08 * (1 - k); });
            bird.act(n % 2 ? 'cheer' : 'bonk');
            ctx.say(bird, ['Engine on. Destination unknown.', 'I deliver in five to nine hours.', 'Vroom! That was me, not the scooter.'][n % 3]);
        },
    });

    /* The queue. `people` keeps one doll per errand; `spot` is its place in line, or -1 when it is off home. */
    const people = new Map();
    let shouts = 0;
    function person(errand) {
        if (people.has(errand.name)) return people.get(errand.name);
        const look = LOOKS[errand.name] || PLAIN;
        const load = bake(look.load, BAKED_GLOSS);
        load.position.set(0, 0.27, 0.27);
        const body = pivot(0, 0, 0, doll({ size: 0.52, wear: look.wear }), load);
        const card = sign(0.43, 0.27, { bg: look.card, color: '#16202c', size: 0.5, font: 'Bricolage Grotesque' });
        card.write(`${look.word}\n${errand.reward + (errand.category === 'medical' ? 1000 : 0)}`);
        card.position.set(0, 1.0, 0.02);
        const stick = bake([[G.rod(0.014, 0.3, 6), C.plank, [0, 0.84, 0]], [G.box(0.45, 0.29, 0.02), 0x3b2612, [0, 1, 0]]]);
        const tip = pivot(0, 1.0, 0);
        const all = pivot(HOLE.x, 0, HOLE.z, body, card, stick, tip);
        const holder = pivot(0, 0, 0, all);
        const p = { look, body, all, holder, tip, spot: -1, size: 0, hop: 0, fresh: true, stride: 0, pokes: 0, siren: null };
        if (look.siren) { p.siren = lampBall(0.055, C.red, 0, 1.19, 0); all.add(p.siren); }
        holder.visible = false;
        ctx.add(holder);
        ctx.clickable(all, {
            cursor: 'poke',
            onHover: (over) => { if (over) p.hop = Math.max(p.hop, 0.35); },
            onClick() { p.hop = 1; ctx.sound('squawk', { pitch: 1.5 }); speak(p, look.lines[p.pokes++ % look.lines.length]); },
        });
        people.set(errand.name, p);
        return p;
    }
    const speak = (p, text, ms = 2200) => ctx.say(p.tip, text, ms);
    function shout(kind) {
        const lines = SHOUTS[kind];
        ctx.say(clerk, lines[shouts++ % lines.length], 1500);
        clerk.act('push', 1300);
        ctx.tween(1300, k => { const e = clamp(Math.min(k, 1 - k) * 5, 0, 1); horn.position.set(0.2 - e * 0.2, 0.05 + e * 0.42, 0.02 + e * 0.06); horn.scale.setScalar(1 + Math.sin(k * 40) * 0.08 * e); });
    }

    // Puts everybody where the demo's queue says. Returns whoever had to step back.
    function line(queue, atOnce) {
        const pushed = [];
        const spots = new Map(queue.map((errand, i) => [person(errand), i]));
        people.forEach(p => {
            const spot = spots.has(p) ? spots.get(p) : -1;
            if (p.spot >= 0 && spot > p.spot) pushed.push(p);
            if (p.spot < 0 && spot >= 0) { p.fresh = true; p.hop = 1; p.holder.visible = true; }
            p.spot = spot;
            if (atOnce && spot >= 0) { p.size = 1; p.hop = 0; p.fresh = false; p.all.position.set(place(spot), 0, LINE); }
        });
        board.write(queue.length ? `NEXT IN LINE\n${queue[0].name}` : 'NOBODY\nin the queue');
        return pushed;
    }
    const start = ctx.state();
    line(start ? start.queue : [{ name: 'Parcel pickup', category: 'delivery', reward: 60 }, { name: 'Print notes', category: 'printing', reward: 40 }], true);

    let rest = 5, talk = 0, news = 0;
    ctx.on(e => {
        rest = 8;
        const mine = ++news;
        if (e.action === 'reset') {
            line(e.queue);
            ctx.sound('whoosh');
            shout('reset');
            clerk.mood('happy', 1500);
            return;
        }
        const pushed = line(e.queue), p = people.get(e.name);
        if (!p) return;
        if (e.again) {
            p.hop = 1;
            ctx.sound('no');
            clerk.act('shake');
            shout('again');
            return;
        }
        ctx.sound(p.siren ? 'alarm' : 'bubble', { vol: p.siren ? 0.8 : 1 });
        ctx.burst(p.all, 'drop', 10, 0.6, 0.3);
        shout(e.place === 1 ? 'front' : pushed.length ? 'middle' : 'back');
        if (e.place === 1) { clerk.mood('shock', 1600); courier.act('hop'); }
        pushed.forEach(q => { q.hop = 0.6; });
        // The clerk first, then whoever has an opinion about it.
        ctx.wait(1500).then(() => {
            if (mine !== news) return;
            if (pushed.length) speak(pushed[0], GRUMBLES[shouts % GRUMBLES.length]); else speak(p, p.look.arrive);
        });
    });

    // Small things that happen by themselves.
    const waiting = () => [...people.values()].filter(p => p.spot >= 0);
    const IDLE = [
        () => { const q = waiting(); if (q.length) q[q.length - 1].hop = 0.7; },
        () => { courier.mood('sleep', 3200); },
        () => { waiting().forEach((p, i) => ctx.wait(i * 140).then(() => { p.hop = 0.5; })); },
        () => { clerk.act('nod'); clerk.mood('bored', 2500); },
    ];
    const MUTTERS = [() => [clerk, 'Is this thing on? It is always on.'], () => [courier, 'I brake for snacks.'], () => [clerk, 'Please hold. In both flippers.']];
    let turn = 0;

    function update(dt, now) {
        rest -= dt;
        if (rest < 0) {
            rest = 5 + Math.random() * 3;
            IDLE[turn % IDLE.length]();
            if (turn % 3 === 2) { const [bird, text] = MUTTERS[talk++ % MUTTERS.length](); ctx.say(bird.head, text, 2400); bird.talk(900); }
            turn++;
        }
        people.forEach(p => {
            if (!p.holder.visible) return;
            const at = p.all.position, home = p.spot < 0;
            const gx = home ? HOLE.x : place(p.spot);
            const dx = gx - at.x, far = Math.abs(dx) > 0.12;
            const gz = far ? (p.fresh || home ? LANE : LINE) : (home ? HOLE.z : LINE);
            const go = dt * (home ? 3 : p.fresh ? p.look.speed : 1.5);
            // Leaving the line comes first, then walking along it.
            const clear = !home || at.z > LINE + 0.3 || !far;
            if (clear) at.x += clamp(dx, -go, go);
            at.z += clamp(gz - at.z, -go, go);
            const there = !far && Math.abs(gz - at.z) < 0.01;
            if (there) { at.x = ease(at.x, gx, 12, dt); if (!home) p.fresh = false; }
            const gone = home && there;
            p.size = clamp(p.size + (gone ? -dt * 5 : dt * 5), 0, 1);
            if (gone && p.size === 0) { p.holder.visible = false; return; }
            p.all.scale.setScalar(Math.max(0.01, p.size));
            p.hop = Math.max(0, p.hop - dt * 2);
            const walking = !there;
            p.stride += dt * (walking ? 16 : 0);
            p.body.position.y = Math.sin(p.hop * Math.PI) * 0.2 + (walking ? Math.abs(Math.sin(p.stride)) * 0.05 : 0);
            p.body.rotation.z = walking ? Math.sin(p.stride) * 0.12 : Math.sin(now / 800 + p.look.speed * 9) * 0.03;
            p.body.rotation.y = ease(p.body.rotation.y, walking && far ? Math.sign(dx) * (p.fresh || home ? 1.1 : 0.2) : 0.5, 9, dt);
            if (p.siren) p.siren.material.color.set(Math.sin(now / 90) > 0 && (walking || Math.sin(now / 900) > 0.6) ? 0xffffff : C.red);
        });
    }
    return { update };
}

export default { size, wall: 0x96683b, pitch: 0.14, build };
