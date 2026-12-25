/* GDC Attendance: roll call at the game club. Absent members are here, just not awake. The hat decides
   who you are: a cap takes the roll, a crown may also touch the mail catapult. */

import { BAKED_GLOSS, C, G, bake, ball, clamp, ease, glow, mesh, outBack, pivot, sign, smooth, PlaneGeometry } from '3d/kit';
import { doll } from '3d/penguin';

const size = { w: 3.2, h: 2.3, d: 2.9 };
const back = -size.d;
const MEMBERS = ['Pip', 'Mo', 'Flip', 'Gus', 'Noot'];
// Three on the sofa, two on beanbags in the gaps in front of it.
const SEATS = [
    { x: -0.58, y: 0.36, z: -2.06, coat: undefined, wear: 'beanie', tag: '#ffd9dc' },
    { x: 0.06, y: 0.36, z: -2.06, coat: 0x243a63, wear: 'headphones', tag: '#ffe7b0' },
    { x: 0.7, y: 0.36, z: -2.06, coat: undefined, wear: 'party', tag: '#cfe6ff' },
    { x: -0.25, y: 0.2, z: -1.2, coat: 0x4a3158, wear: 'scarf', tag: '#e3d9ff', bag: C.coral },
    { x: 0.4, y: 0.2, z: -1.2, coat: undefined, wear: 'bowtie', tag: '#d5f7e4', bag: C.sky },
];
const HERE = ['Present! Probably.', 'Here! Is there pizza?', 'I was awake the whole time.', 'Yes! What was the question?', 'Player one, ready!'];
const GONE = ['Five more levels...', 'Not here. Zzz.', 'Wake me for the boss.', 'Marked absent, feeling great.'];
const LINES = {
    president: ['Bow. Or wave. Waving is fine.', 'It is heavy, being this important.', 'I now press ALL the buttons.'],
    bearer: ['Back to the clipboard.', 'Cap on. Roll call!', 'Names first, power later.'],
    sent: ['Mail away! Mind your heads!', 'First class. Very fast class.', 'Settings changed by catapult.'],
    refused: ['No crown, no catapult.', 'Nice cap. Still locked.', 'That lever is for presidents.'],
    all: ['FIVE out of five! Party!', 'Everyone is here! Nobody panic!'],
};

function build(ctx) {
    let role = 'bearer', said = 0;
    const here = new Set();
    const line = (kind) => LINES[kind][said++ % LINES[kind].length];

    /* The club room: sofa, rug, arcade cabinet and the scoreboard. */
    ctx.add(bake([
        [G.slab(2.0, 0.34, 0.6, 0.1), 0x8a4f9e, [0.06, 0.19, -2.14]], [G.slab(2.0, 0.62, 0.2, 0.1), 0x9d60b3, [0.06, 0.5, -2.5]],
        ...[-1.0, 1.12].map(x => [G.slab(0.2, 0.52, 0.64, 0.09), 0x9d60b3, [x, 0.27, -2.14]]),
        ...[-0.58, 0.06, 0.7].map(x => [G.slab(0.6, 0.1, 0.52, 0.05), 0xb77fcb, [x, 0.36, -2.1]]),
        [G.rod(0.98, 0.012, 40), 0xf2c14e, [0.1, 0.007, -1.1]], [G.rod(0.82, 0.014, 40), 0xe57f4b, [0.1, 0.008, -1.1]], [G.rod(0.62, 0.016, 40), 0xf2c14e, [0.1, 0.009, -1.1]],
        ...SEATS.filter(s => s.bag).map(s => [G.ball(0.27, 16), s.bag, [s.x, 0.13, s.z], [0, 0, 0], [1.05, 0.5, 1]]),
        [G.slab(1.5, 0.56, 0.08, 0.05), 0x1d3b2c, [0.16, 1.8, back + 0.05]],
    ]));
    const score = sign(1.36, 0.44, { size: 0.5, color: '#ffd36b', bg: '#0b1f16', font: 'Bricolage Grotesque' });
    score.position.set(0.16, 1.8, back + 0.1);
    ctx.add(score);

    const cabinet = pivot(-1.25, 0, -2.46, bake([
        [G.slab(0.52, 0.78, 0.5, 0.04), C.coral, [0, 0.39, 0]], [G.slab(0.52, 0.62, 0.3, 0.04), C.coral, [0, 1.05, -0.1]], [G.slab(0.54, 0.18, 0.38, 0.04), C.beak, [0, 1.42, -0.06]],
        [G.slab(0.5, 0.05, 0.22, 0.02), 0x25384a, [0, 0.8, 0.17], [0.25, 0, 0]], [G.rod(0.012, 0.1, 6), 0xe9eef2, [-0.12, 0.87, 0.17]], [G.ball(0.035, 10), C.red, [-0.12, 0.93, 0.17]],
        [G.rod(0.03, 0.03, 10), C.aurora, [0.05, 0.83, 0.18]], [G.rod(0.03, 0.03, 10), C.sky, [0.15, 0.83, 0.18]], [G.slab(0.42, 0.4, 0.03, 0.02), 0x25384a, [0, 1.08, 0.05]],
    ], BAKED_GLOSS));
    cabinet.rotation.y = 0.35;
    const tube = mesh(new PlaneGeometry(0.36, 0.33), glow(0x12305c), 0, 1.08, 0.068);
    const title = sign(0.46, 0.13, { bg: '#5b2b05', color: '#ffe7b0', size: 0.7, font: 'Bricolage Grotesque' }).write('FISH MAN');
    title.position.set(0, 1.42, 0.135);
    const muncher = mesh(G.ball(0.045, 12), glow(C.beak), 0, 1.08, 0.075);
    muncher.scale.z = 0.2;
    const dots = [0, 1, 2].map(i => mesh(G.ball(0.014, 6), glow(0xffffff), 0.02 + i * 0.05, 1.08, 0.075));
    [tube, muncher, ...dots].forEach(m => { m.castShadow = false; });
    cabinet.add(tube, title, muncher, ...dots);
    ctx.add(cabinet);
    let play = 0, coins = 0;
    ctx.clickable(cabinet, {
        cursor: 'play',
        onHover: (over) => cabinet.scale.setScalar(over ? 1.05 : 1),
        onClick() {
            play = 2.5;
            ctx.sound('coin');
            ctx.tween(400, k => { cabinet.rotation.z = Math.sin(k * 30) * 0.05 * (1 - k); });
            ctx.say(title, ['GAME OVER. You blinked.', 'New high score: 4.', 'Insert fish to continue.'][coins++ % 3], 2000);
        },
    });

    /* The hats: whichever one is not on the table is on the penguin with the clipboard. */
    ctx.add(bake([[G.slab(0.98, 0.06, 0.34, 0.03), 0xe0a961, [-1.0, 0.2, -0.42]], ...[-1.4, -0.6].map(x => [G.box(0.07, 0.18, 0.26), 0x8a5a30, [x, 0.09, -0.42]])]));
    const hats = {
        bearer: { x: -1.24, label: 'BEARER', parts: [[G.dome(0.16), C.sky, [0, 0.02, 0]], [G.rod(0.12, 0.018, 18), C.sky, [0, 0.03, 0.13], [0.12, 0, 0], [1, 1, 0.9]], [G.ball(0.022, 8), 0xffffff, [0, 0.18, 0]]] },
        president: { x: -0.76, label: 'PRESIDENT', parts: [[G.rod(0.12, 0.08, 16, 0.135), C.gold, [0, 0.06, 0]], ...[0, 1, 2, 3, 4, 5].map(i => [G.cone(0.03, 0.08, 6), C.gold, [Math.sin(i * 1.047) * 0.12, 0.135, Math.cos(i * 1.047) * 0.12]]), [G.ball(0.02, 8), C.red, [0, 0.06, 0.13]]] },
    };
    Object.entries(hats).forEach(([id, h]) => {
        h.hat = bake(h.parts, BAKED_GLOSS);
        h.lift = pivot(0, 0.05, 0, h.hat);
        const pad = bake([[G.rod(0.17, 0.05, 20, 0.15), 0xf6fbff]]);
        const tag = sign(0.44, 0.14, { bg: '#0b1a2c', color: '#eaf8ff', size: 0.66, font: 'Bricolage Grotesque' }).write(h.label);
        tag.position.set(0, -0.06, 0.185);
        h.stand = pivot(h.x, 0.25, -0.42, pad, h.lift, tag);
        h.k = 1;
        ctx.add(h.stand);
        ctx.clickable(h.stand, {
            cursor: h.label.toLowerCase(),
            onHover: (over) => h.stand.scale.setScalar(over ? 1.12 : 1),
            onClick() { ctx.sound('click'); ctx.press(`role-${id}`); },
        });
    });

    /* The people in charge. */
    const chief = ctx.penguin({ x: -1.08, z: -1.34, turn: 0.35, size: 0.74, wear: ['cap', 'lanyard'], lines: ['I have a clipboard. Respect it.', 'Say here when I say your name.', 'I tick boxes. It is a calling.'] });
    const clipboard = bake([[G.slab(0.26, 0.34, 0.03, 0.02), 0x8a5a30], [G.box(0.22, 0.27, 0.034), 0xffffff, [0, -0.015, 0]], [G.slab(0.1, 0.05, 0.05, 0.01), C.steel, [0, 0.15, 0]], ...[0, 1, 2].map(i => [G.box(0.14, 0.014, 0.036), 0x57a07a, [0.01, 0.06 - i * 0.07, 0]])]);
    clipboard.position.set(0.12, 0.02, 0.02);
    clipboard.rotation.set(-0.35, 0.25, 0);
    chief.hands.add(clipboard);
    const postie = ctx.penguin({ x: 1.32, z: -1.5, turn: -0.5, size: 0.62, wear: [['police', 0x3f6fc4], ['scarf', C.beak]], lines: ['Neither rain nor snow. Mostly snow.', 'I aim. The letters decide.', 'Return to sender is my best shot.'] });

    /* The mail: a catapult, a lock, and a box on the wall. */
    ctx.add(bake([
        [G.slab(0.42, 0.07, 0.66, 0.03), 0x8a5a30, [1.16, 0.1, -0.8]], ...[-1, 1].flatMap(s => [[G.rod(0.1, 0.06, 14), 0x5b3b1e, [1.16 + s * 0.22, 0.1, -0.57], [0, 0, Math.PI / 2]], [G.rod(0.1, 0.06, 14), 0x5b3b1e, [1.16 + s * 0.22, 0.1, -1.03], [0, 0, Math.PI / 2]], [G.box(0.05, 0.34, 0.07), 0xc48a4d, [1.16 + s * 0.15, 0.28, -0.86]]]),
        [G.rod(0.022, 0.36, 8), 0xe9eef2, [1.16, 0.42, -0.86], [0, 0, Math.PI / 2]],
        [G.slab(0.5, 0.36, 0.24, 0.06), C.red, [1.22, 1.5, back + 0.13]], [G.box(0.34, 0.05, 0.02), 0x4a0e14, [1.22, 1.55, back + 0.26]],
    ]));
    const boxTag = sign(0.36, 0.13, { bg: '#ffffff', color: '#b3202c', size: 0.7, font: 'Bricolage Grotesque' }).write('MAIL');
    boxTag.position.set(1.22, 1.42, back + 0.256);
    const flag = pivot(1.5, 1.5, back + 0.13, bake([[G.box(0.02, 0.2, 0.03), 0xe9eef2, [0, 0.1, 0]], [G.box(0.02, 0.08, 0.14), C.beak, [0, 0.18, 0.05]]]));
    const beam = pivot(1.16, 0.42, -0.86, bake([[G.slab(0.07, 0.05, 0.62, 0.02), 0xe0a961, [0, 0, 0.18]], [G.rod(0.13, 0.06, 16, 0.15), C.coral, [0, 0.03, 0.46]], [G.slab(0.16, 0.14, 0.12, 0.03), 0x33506a, [0, -0.02, -0.16]]]));
    const envelope = () => bake([[G.slab(0.2, 0.03, 0.14, 0.01), 0xffffff], [G.ball(0.028, 8), C.red, [0, 0.014, 0]], [G.box(0.11, 0.032, 0.012), C.sky, [-0.04, 0, 0.03], [0, 0.6, 0]], [G.box(0.11, 0.032, 0.012), C.sky, [0.04, 0, 0.03], [0, -0.6, 0]]]);
    const loaded = envelope(), letter = envelope();
    loaded.position.set(0, 0.075, 0.46);
    beam.add(loaded);
    letter.visible = false;
    const lock = pivot(1.16, 0.5, -0.62, bake([[G.slab(0.18, 0.15, 0.07, 0.03), C.gold, [0, 0, 0]], [G.ring(0.06, 0.017, Math.PI, 12), 0xe9eef2, [0, 0.07, 0]], [G.ball(0.022, 8), 0x5b3b1e, [0, 0.01, 0.035]]], BAKED_GLOSS));
    const thrower = pivot(0, 0, 0, beam, lock);
    ctx.add(boxTag, flag, thrower, letter);
    ctx.clickable(thrower, {
        cursor: 'mail',
        onHover: (over) => { beam.scale.setScalar(over ? 1.08 : 1); },
        onClick() { ctx.sound('click', { pitch: 0.8 }); ctx.press('mail'); },
    });

    /* The members: asleep with a mask on until somebody marks them present. */
    const sleepMask = () => bake([[G.slab(0.56, 0.19, 0.1, 0.06), C.violet, [0, 1.08, 0.255]], ...[-0.12, 0.12].map(x => [G.ring(0.05, 0.011, Math.PI, 10), 0x2b1d4a, [x, 1.095, 0.31], [0, 0, Math.PI]])]);
    const members = SEATS.map((seat, i) => {
        const mask = sleepMask();
        const figure = doll({ size: 0.5, coat: seat.coat, wear: seat.wear });
        figure.add(mask);
        const body = pivot(0, 0, 0, figure), tip = pivot(0, 0.78, 0);
        const all = pivot(seat.x, seat.y, seat.z, body);
        const tag = sign(0.32, 0.14, { bg: seat.tag, color: '#16202c', size: 0.74, font: 'Bricolage Grotesque' }).write(MEMBERS[i].toUpperCase());
        // Beanbags wear their name; for the sofa it hangs on the wall.
        if (seat.bag) tag.position.set(0, -0.07, 0.29); else tag.position.set(0, 0.78, back - seat.z + 0.03);
        const z = sign(0.26, 0.26, { bg: null, color: '#ffffff', size: 0.8, font: 'Bricolage Grotesque' }).write('z');
        all.add(tip, tag, z);
        ctx.add(all);
        const m = { all, body, mask, tip, tag, z, awake: 0, hop: 0, lean: i % 2 ? 1 : -1 };
        ctx.clickable(all, {
            cursor: MEMBERS[i],
            onHover: (over) => tag.scale.setScalar(over ? 1.25 : 1),
            onClick() { ctx.sound('tick'); ctx.press(`mark-${i}`); },
        });
        return m;
    });

    function tally() {
        const n = here.size;
        score.write(`${n} of 5 here\n${n === 0 ? 'mostly naps' : n === 5 ? 'FULL HOUSE' : 'the rest snore'}`);
    }
    function dress(next, quiet) {
        role = next;
        chief.bare('cap').bare('crown').wear(role === 'president' ? 'crown' : 'cap');
        if (quiet) Object.entries(hats).forEach(([id, h]) => { h.k = id === role ? 0 : 1; });
    }

    let shot = 0, party = 0, rest = 6, turn = 0;
    function fire() {
        const mine = ++shot;
        ctx.sound('throw'); ctx.sound('boing', { pitch: 0.8 });
        chief.act('point');
        postie.act('cheer');
        ctx.say(chief, line('sent'), 2300);
        loaded.visible = false;
        letter.visible = true;
        const from = [1.16, 0.95, -0.9], to = [1.22, 1.56, back + 0.3];
        ctx.tween(520, k => { if (mine === shot) beam.rotation.x = -Math.sin(Math.min(1, k * 3) * Math.PI / 2) * 1.75 * (1 - smooth(clamp((k - 0.5) * 2, 0, 1))); });
        ctx.tween(850, k => {
            if (mine !== shot) return;
            letter.position.set(from[0] + (to[0] - from[0]) * k, from[1] + (to[1] - from[1]) * k + Math.sin(k * Math.PI) * 0.42, from[2] + (to[2] - from[2]) * k);
            letter.rotation.set(k * 14, k * 5, 0);
            letter.scale.setScalar(k > 0.9 ? Math.max(0.05, (1 - k) * 10) : 1);
        }).then(() => {
            if (mine !== shot) return;
            letter.visible = false;
            ctx.sound('ding');
            ctx.tween(900, k => { flag.rotation.x = Math.sin(k * Math.PI) * -1.1; });
            ctx.wait(500).then(() => { if (mine === shot) loaded.visible = true; });
        });
    }
    function refuse() {
        ctx.sound('honk'); ctx.sound('lock');
        ctx.tween(600, k => { lock.rotation.z = Math.sin(k * 40) * 0.5 * (1 - k); lock.scale.setScalar(1 + Math.sin(k * Math.PI) * 0.5); });
        postie.act('shake'); postie.mood('angry', 1800);
        chief.act('bonk'); chief.mood('sad', 1800);
        ctx.say(postie, line('refused'), 2400);
    }

    const start = ctx.state();
    if (start) {
        start.here.forEach(i => { here.add(i); members[i].awake = 1; });
        dress(start.role, true);
    } else dress('bearer', true);
    tally();

    ctx.on(e => {
        rest = 8;
        if (e.action === 'role') {
            const same = e.role === role;
            dress(e.role);
            chief.act(same ? 'nod' : 'spin'); chief.mood('happy', 1600);
            ctx.sound(role === 'president' ? 'tada' : 'pop', { vol: 0.7 });
            if (role === 'president' && !same) { ctx.burst(chief.head, 'confetti', 14, 0.7, 0.5); postie.act('hop'); ctx.sound('unlock'); }
            ctx.say(chief, line(role), 2300);
        } else if (e.action === 'mark') {
            const m = members[e.member];
            if (e.present) here.add(e.member); else here.delete(e.member);
            tally();
            chief.act('nod', 600);
            m.hop = 1;
            if (e.present) {
                ctx.sound('pop'); ctx.sound('squawk', { pitch: 1.2 + e.member * 0.1 });
                ctx.say(m.tip, HERE[said++ % HERE.length], 1900);
            } else {
                ctx.sound('snore', { vol: 0.8 });
                ctx.say(m.tip, GONE[said++ % GONE.length], 1900);
            }
            if (here.size === 5) {
                party = 3.2;
                ctx.sound('tada'); ctx.sound('cheer');
                ctx.burst(score, 'confetti', 30, 1.1, 0);
                chief.act('dance'); postie.act('dance');
                ctx.say(chief, line('all'), 2600);
            } else party = 0;
        } else if (e.allowed) fire(); else refuse();
    });

    const IDLE = [
        () => { const m = members[Math.floor(Math.random() * 5)]; m.hop = Math.max(m.hop, 0.35); },
        () => { play = 1.6; },
        () => { postie.mood('bored', 2600); postie.act('nod'); },
        () => { ctx.say(chief.head, ['Has anyone seen the high score?', 'I ticked myself. Twice.', 'Quiet. Too quiet. Oh, naps.'][turn % 3], 2400); chief.talk(900); },
        () => { chief.act('hop'); },
    ];

    function update(dt, now) {
        rest -= dt;
        if (rest < 0) { rest = 4.5 + Math.random() * 3; IDLE[turn++ % IDLE.length](); }
        party = Math.max(0, party - dt);
        members.forEach((m, i) => {
            const up = here.has(i);
            m.awake = clamp(m.awake + (up ? dt : -dt) * 3.4, 0, 1);
            const k = up ? outBack(m.awake) : smooth(m.awake), nap = 1 - k;
            m.hop = Math.max(0, m.hop - dt * 2.1);
            const jump = party > 0 ? Math.abs(Math.sin(now / 130 + i)) * 0.16 : 0;
            m.body.position.set(0, Math.sin(m.hop * Math.PI) * 0.2 + jump, 0.02 + nap * 0.06);
            m.body.rotation.set(-0.62 * nap, up ? Math.sin(now / 1400 + i * 2) * 0.3 : 0, m.lean * 0.36 * nap + (up ? Math.sin(now / 500 + i) * 0.04 : Math.sin(now / 1100 + i) * 0.03));
            m.body.scale.set(1, 1 + Math.sin(now / (up ? 500 : 900) + i) * (up ? 0.01 : 0.035), 1);
            m.mask.visible = m.awake < 0.6;
            const f = (now / 2100 + i * 0.37) % 1;
            m.z.visible = m.awake < 0.2;
            m.z.position.set(-m.lean * 0.24 + Math.sin(f * 7) * 0.05, 0.5 + f * 0.36, 0.12);
            m.z.scale.setScalar(Math.sin(f * Math.PI) * 1.1 + 0.01);
        });
        Object.entries(hats).forEach(([id, h]) => {
            h.k = clamp(h.k + (id === role ? -dt : dt) * 4, 0, 1);
            h.hat.visible = h.k > 0.02;
            h.lift.scale.setScalar(Math.max(0.02, smooth(h.k)));
            h.lift.rotation.y = now / 1500;
        });
        const locked = role === 'president' ? 0.001 : 1;
        lock.position.y = ease(lock.position.y, locked === 1 ? 0.52 : 0.24, 9, dt);
        lock.children[0].scale.setScalar(ease(lock.children[0].scale.x, locked, 10, dt));
        play = Math.max(0, play - dt);
        muncher.position.x = play ? -0.14 + ((now / 700) % 1) * 0.28 : -0.12;
        muncher.scale.y = 0.75 + Math.abs(Math.sin(now / 110)) * 0.35;
        dots.forEach((d, i) => { d.visible = !play || muncher.position.x < 0.02 + i * 0.05; });
        tube.material.color.set(play && Math.sin(now / 80) > 0 ? 0x2458a8 : 0x12305c);
    }
    return { update };
}

export default { size, wall: 0x3f7d5b, pitch: 0.14, build };
