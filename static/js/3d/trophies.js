/* Awards: a small museum. The cups stand on tall plinths, everything else on low ones in front. The
   guard sleeps, the cleaner polishes, and a thief comes through the little door in the wall now and
   then. Every trophy knows its own place and always ends there, whoever carried it off. */

import { BAKED_GLOSS, C, CircleGeometry, G, bake, clamp, glow, lerp, mesh, pivot, sign, smooth } from '3d/kit';
import { doll } from '3d/penguin';
import { lampBall } from '3d/props';

const WALL_Z = -1.85, BACK_Z = -1.2, LANE_Z = -0.38, FRONT_Z = 0.5;
const TALL = 1.56, LOW = 0.42, GOLD = 0xf7bb33, DOOR = { x: 0, z: WALL_Z + 0.25 };
const THIEF = ['I am from the insurance!', 'I was only weighing it!', 'Wrong museum. Sorry!', 'It followed me home!'];
const GUARD = ['I was resting my eyes!', 'Halt! Or do not. Your call.', 'Nobody move! Including me.', 'I saw everything. Almost.'];
const CLEANER = ['This one is mostly fingerprints.', 'I can see my beak in it.', 'Please do not breathe on the gold.', 'Shiny. My favourite colour.'];

// How far apart things stand: wide on a desktop, shoulder to shoulder on a phone.
function fit(aspect) {
    const w = Math.max(4.2 * aspect, 5.8), gap = clamp((w - 1.5) / 4.05, 1, 1.92);
    const inner = Math.max(0.55 * gap, 0.92), outer = inner + Math.max(gap, 0.98);
    return { w, h: w / aspect, low: aspect < 1.3 ? 0.95 : 0.66, gap, back: [-outer, -inner, inner, outer] };
}

/* ---------- The prizes ---------- */
const plate = (w, h, text, ink, more) => { const s = sign(w, h, { bg: null, color: ink, font: 'Bricolage Grotesque', px: 260, size: 0.62, ...more }).write(text); s.receiveShadow = false; return s; };

function cup(place, metal, topper) {
    const parts = [
        [G.lathe([[0, 0], [0.26, 0], [0.26, 0.06], [0.18, 0.1], [0.07, 0.16], [0.055, 0.29], [0.1, 0.35], [0.26, 0.47], [0.34, 0.68], [0.36, 0.88], [0.31, 0.88], [0.28, 0.7], [0, 0.5]], 26), metal],
        [G.ring(0.15, 0.03), metal, [-0.4, 0.66, 0]], [G.ring(0.15, 0.03), metal, [0.4, 0.66, 0]],
    ];
    if (topper === 'star') for (let i = 0; i < 5; i++) parts.push([G.cone(0.085, 0.24, 4), metal, [Math.sin(i * 1.2566) * 0.1, 1.06 + Math.cos(i * 1.2566) * 0.1, 0], [0, 0, -i * 1.2566], [1, 1, 0.6]]);
    if (topper === 'star') parts.push([G.rod(0.025, 0.4, 8), metal, [0, 0.8, 0]]);
    const face = plate(0.5, 0.2, place, '#5b3508', { size: 0.8 });
    face.position.set(0, 0.68, 0.352);
    const g = pivot(0, 0, 0, bake(parts, BAKED_GLOSS), face);
    if (topper === 'penguin') { const top = doll({ size: 0.36, gold: metal }); top.position.y = 0.74; g.add(top); }
    return g;
}
function rosette(text) {
    const petals = Array.from({ length: 14 }, (_, i) => [G.ball(0.09, 8), i % 2 ? 0x5a8fe0 : 0x7fb0f2, [Math.sin(i * 0.4488) * 0.24, 0.5 + Math.cos(i * 0.4488) * 0.24, 0], [0, 0, -i * 0.4488], [0.7, 1.2, 0.45]]);
    const face = plate(0.38, 0.18, text, '#16324a', { size: 0.72 });
    face.position.set(0, 0.5, 0.085);
    return pivot(0, 0, 0, bake([
        ...petals, [G.rod(0.21, 0.08, 24), 0xfff6dd, [0, 0.5, 0.03], [Math.PI / 2, 0, 0]],
        [G.box(0.12, 0.36, 0.02), 0x5a8fe0, [-0.1, 0.18, -0.02], [0, 0, -0.2]], [G.box(0.12, 0.36, 0.02), 0x3f74c8, [0.1, 0.18, -0.03], [0, 0, 0.2]],
        [G.rod(0.02, 0.5, 6), C.plank, [0, 0.25, -0.1], [0.2, 0, 0]], [G.slab(0.4, 0.05, 0.3, 0.02), C.plank, [0, 0.025, -0.05]],
    ], BAKED_GLOSS), face);
}
function framed(text) {
    const face = plate(0.62, 0.44, text, '#3b2411', { size: 0.5 });
    face.position.set(0, 0.42, 0.045);
    const g = pivot(0, 0, 0, bake([
        [G.slab(0.84, 0.64, 0.06, 0.03), C.gold, [0, 0.4, 0]], [G.box(0.7, 0.5, 0.02), 0xfff9e6, [0, 0.4, 0.028]],
        [G.rod(0.06, 0.02, 14), C.red, [0.25, 0.23, 0.045], [Math.PI / 2, 0, 0]], [G.box(0.05, 0.5, 0.05), C.plank, [0, 0.24, -0.2], [0.5, 0, 0]],
    ], BAKED_GLOSS), face);
    g.rotation.x = -0.1;
    return g;
}
function badge(text) {
    const face = plate(0.38, 0.26, text, '#0f3a2a', { size: 0.66 });
    face.position.set(0, 0.34, 0.047);
    return pivot(0, 0, 0, bake([
        [G.rod(0.24, 0.05, 26), C.aurora, [0, 0.34, 0], [Math.PI / 2, 0, 0]], [G.ring(0.24, 0.025), 0xffffff, [0, 0.34, 0.01]],
        [G.rod(0.012, 0.3, 6), 0x9fb0c0, [0, 0.12, -0.05]], [G.slab(0.32, 0.06, 0.22, 0.02), C.plank, [0, 0.03, -0.02]],
    ], BAKED_GLOSS), face);
}
const PRIZES = {
    '1st': () => cup('1st', GOLD, 'star'), Winner: () => cup('Winner', GOLD, 'penguin'), '3rd': () => cup('3rd', 0xd08a4e),
    Finalist: () => rosette('Finalist'), Patent: () => framed('Patent\nfiled'), Entered: () => badge('Took\npart'),
};
// Two short lines for the plinth: "IDeatex / 2026". A very long name gives way to the award's title.
function nameplate({ event, title }) {
    const name = event.length > 28 ? title : event, words = name.split(' ');
    if (words.length < 2) return name;
    let cut = 1;
    for (let i = 1; i < words.length; i++) if (Math.abs(words.slice(0, i).join(' ').length - name.length / 2) < Math.abs(words.slice(0, cut).join(' ').length - name.length / 2)) cut = i;
    return `${words.slice(0, cut).join(' ')}\n${words.slice(cut).join(' ')}`;
}

function build(ctx) {
    const awards = JSON.parse(ctx.box.dataset.awards || '[]');
    const lit = BAKED_GLOSS.clone();
    lit.emissive.set(0x4d3c12);

    /* The room: a wall with a little door, a floor, a carpet, two alarm lamps. */
    const wall = bake([
        [G.box(1, 3.36, 0.16), 0x3f6a86, [0, 1.68, 0]], [G.box(1.015, 0.14, 0.26), 0xeaf7fd, [0, 3.38, 0]], [G.box(1, 0.16, 0.2), 0xb7dcec, [0, 0.08, 0.02]],
    ]);
    wall.position.z = WALL_Z;
    const floor = bake([[G.box(1, 0.16, 3.4), 0xd3eef8, [0, -0.08, -0.35]], [G.box(0.985, 0.16, 3.3), 0x7cc4e0, [0, -0.22, -0.37]]]);
    const carpet = bake([[G.box(1, 0.02, 0.62), 0xc23b52, [0, 0.01, LANE_Z]]]);
    const door = mesh(new CircleGeometry(0.4, 20, 0, Math.PI), glow(0x0a1622), 0, 0.72, WALL_Z + 0.09);
    const hall = mesh(G.box(0.8, 0.72, 0.01), glow(0x0a1622), 0, 0.36, WALL_Z + 0.086);
    const arch = bake([[G.ring(0.43, 0.05, Math.PI), 0xeaf7fd, [0, 0.72, 0]], [G.box(0.1, 0.72, 0.1), 0xeaf7fd, [-0.43, 0.36, 0]], [G.box(0.1, 0.72, 0.1), 0xeaf7fd, [0.43, 0.36, 0]]]);
    arch.position.z = WALL_Z + 0.09;
    const notice = sign(1.06, 0.3, { bg: '#f3ead5', color: '#3b2411', size: 0.56, font: 'Bricolage Grotesque', px: 240 }).write('Please do not lick');
    notice.position.set(0, 3.08, WALL_Z + 0.1);
    const lamps = [-1, 1].map(() => lampBall(0.1, 0x7a2f3a));
    ctx.add(wall, floor, carpet, door, hall, arch, notice, ...lamps);

    /* Trophies: the best ones fill the tall plinths, the others stand in front. */
    const best = awards.map((_, i) => i).filter(i => ['1st', 'Winner'].includes(awards[i].place)).slice(0, 4);
    const rest = awards.map((_, i) => i).filter(i => !best.includes(i)).slice(0, 4);
    const trophies = [...best, ...rest].map((i, order) => {
        const award = awards[i], tall = order < best.length, height = tall ? TALL : LOW, middle = tall ? height - 0.27 : 0.2;
        const plinth = bake([
            [G.slab(0.86, height, 0.7, 0.03), 0xeef4f8, [0, height / 2, 0]], [G.slab(0.94, 0.08, 0.78, 0.02), 0xc7d8e4, [0, height - 0.04, 0]],
            [G.slab(0.94, 0.05, 0.78, 0.02), 0xc7d8e4, [0, 0.025, 0]], [G.slab(0.84, 0.29, 0.03, 0.02), 0x16324a, [0, middle, 0.35]],
        ]);
        const text = sign(0.8, 0.27, { bg: null, color: '#ffe9b0', size: 0.52, font: 'Bricolage Grotesque', px: 320 }).write(nameplate(award));
        text.position.set(0, middle, 0.368);
        const stand = pivot(0, 0, tall ? BACK_Z : FRONT_Z, plinth, text);
        const object = (PRIZES[award.place] || (() => badge(award.place)))();
        if (tall) object.scale.setScalar(1.06); else object.scale.setScalar(0.92);
        const shiny = object.children[0], tilt = object.rotation.x;
        ctx.add(stand, object);
        const t = { i, award, tall, height, slot: tall ? order : order - best.length, stand, object, shiny, tilt, mode: 'home', k: 1, from: { x: 0, y: 0, z: 0 }, hop: 1, glow: 0, over: false };
        [object, stand].forEach(o => ctx.clickable(o, { cursor: 'admire', onHover(over) { t.over = over; if (over) ctx.sound('tick', { pitch: 1.3 }); }, onClick: () => pick(t) }));
        return t;
    });
    const home = (t) => ({ x: t.stand.position.x, y: t.height, z: t.stand.position.z });

    /* The staff */
    const guard = ctx.penguin({ size: 0.82, wear: ['police'], watch: false, onPoke(bird) { wake(bird); } });
    const chair = bake([
        [G.slab(0.66, 0.07, 0.6, 0.02), C.wood, [0, 0.4, 0]], [G.slab(0.66, 0.8, 0.07, 0.02), C.wood, [0, 0.8, -0.32]],
        ...[[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([a, b]) => [G.box(0.07, 0.4, 0.07), C.plank, [a * 0.27, 0.2, b * 0.24]]),
    ]);
    ctx.add(chair);
    const zs = [0, 1, 2].map(i => { const z = plate(0.26, 0.26, 'z', '#ffffff', { size: 0.9 }); z.material.color.set(0x8fd6ff); ctx.add(z); z.userData.at = i / 3; return z; });
    let awake = 0, naps = 0;
    function wake(bird, line) {
        awake = 4.2;
        bird.mood('shock'); bird.act('hop');
        ctx.sound('hop');
        ctx.say(bird, line || GUARD[naps++ % GUARD.length], 2300);
    }

    const cleaner = ctx.penguin({
        size: 0.74, wear: [['cap', C.violet], 'apron'],
        onPoke(bird, n) { bird.act(['laugh', 'spin', 'nod', 'shake'][n % 4]); bird.mood('happy', 1500); ctx.sound('squawk', { pitch: 1.3, vol: 0.3 }); ctx.say(bird, CLEANER[n % CLEANER.length]); polish = 1.4; },
    });
    const cloth = bake([[G.ball(0.11, 8), 0xfff3a8, [0, 0, 0], [0, 0, 0], [1.2, 0.8, 1]]]);
    cloth.position.set(0, -0.46, 0.03);
    cleaner.arms[0].add(cloth);
    const ladder = bake([[G.box(0.62, 0.42, 0.6), C.wood, [0, 0.21, 0]], [G.box(0.5, 0.42, 0.5), 0xd79a5b, [0.03, 0.63, 0]], [G.box(0.64, 0.05, 0.62), C.plank, [0, 0.4, 0]], [G.box(0.52, 0.05, 0.52), C.plank, [0.03, 0.82, 0]]]);
    ctx.add(ladder);
    let polish = 0;

    /* The thief: away, in, grab, out, caught, flee. Movement is walkTo; this only decides what comes next. */
    const den = pivot();
    ctx.add(den);
    const thief = ctx.penguin({ parent: den, size: 0.76, wear: [['beanie', 0x39424f]], watch: false, onPoke() { if (heist.mode === 'flee' || heist.mode === 'caught') { ctx.sound('squawk'); return; } caught(true); } });
    thief.body.add(bake([-0.2, -0.1, 0, 0.1, 0.2].map((y, i) => [G.lathe([[0.36 - Math.abs(y - 0.02) * 0.28, y], [0.36 - Math.abs(y + 0.08) * 0.28, y + 0.1]], 22), i % 2 ? 0x2b3442 : 0xf4f8fb, [0, 0.5, 0.012], [0, 0, 0], [1.1, 1, 1.02]]), BAKED_GLOSS));
    thief.head.add(bake([[G.ring(0.128, 0.034), 0xa58bff, [-0.115, 0.215, 0.235], [0, -0.25, 0]], [G.ring(0.128, 0.034), 0xa58bff, [0.115, 0.215, 0.235], [0, 0.25, 0]], [G.ring(0.288, 0.03), 0xa58bff, [0, 0.215, 0], [Math.PI / 2, 0, 0]]], BAKED_GLOSS));
    const heist = { mode: 'away', t: 7, loot: null, leg: 0, runs: 0 };
    den.visible = false;
    const there = (x, z) => Math.hypot(thief.group.position.x - x, thief.group.position.z - z) < 0.04;
    function drop(t) {
        t.from = { x: t.object.position.x, y: t.object.position.y, z: t.object.position.z };
        t.mode = 'falling'; t.k = 0;
    }
    function caught(byVisitor) {
        const loud = byVisitor ? 1 : 0.12;
        heist.mode = 'caught'; heist.t = 0.75;
        thief.halt(); thief.mood('shock'); thief.act('hop'); thief.turnTo(0);
        if (heist.loot) { drop(heist.loot); heist.loot = null; ctx.sound('clack', { vol: loud }); }
        ctx.say(byVisitor ? thief : whisper, THIEF[heist.runs++ % THIEF.length], 2000);
        ring(loud);
    }
    const whisper = pivot(0, 1.35, 0); // a bubble from here makes no noise
    thief.group.add(whisper);
    let alarm = 0;
    function ring(vol) { alarm = 2.2; ctx.sound('alarm', { vol: 0.8 * vol }); if (awake <= 0) { awake = 4; guard.mood('shock'); guard.act('hop'); if (vol === 1) ctx.say(guard, GUARD[naps++ % GUARD.length], 2300); } }

    /* A visitor picks a trophy. Too many too fast sets off the alarm. */
    const note = pivot();
    ctx.add(note);
    let picked = null, fuss = 0;
    function pick(t) {
        picked = t;
        t.hop = 0; t.glow = 2.2;
        ctx.sound('coin', { pitch: t.tall ? 1 : 1.2 });
        ctx.burst(t.object, 'confetti', t.tall ? 22 : 12, 1, 0.8);
        ctx.say(note, t.award.title, 2600);
        document.dispatchEvent(new CustomEvent('trophies:pick', { detail: { i: t.i } }));
        if (heist.loot === t) caught(true);
        else if (++fuss > 4) { fuss = 0; ring(1); }
    }

    let shape = 0, view = fit(1.6);
    function layout() {
        shape = ctx.camera.aspect;
        view = fit(shape);
        const outer = view.back[3], side = outer + 0.86, span = side * 2 + 0.75, step = Math.max(view.gap * 1.02, 1.03);
        trophies.forEach(t => { t.stand.position.x = t.tall ? view.back[t.slot] : (t.slot - 1.5) * step; });
        const seat = -Math.min(1.5 * step + 1.2, view.w / 2 - 0.5);
        guard.group.position.set(seat, 0.43, FRONT_Z - 0.02);
        chair.position.set(seat, 0, FRONT_Z - 0.05);
        guard.group.rotation.y = chair.rotation.y = 0.35;
        ladder.position.set(side - 0.08, 0, BACK_Z - 0.05);
        cleaner.group.position.set(side - 0.05, 0.84, BACK_Z - 0.05);
        cleaner.group.rotation.y = -0.75;
        [floor, carpet].forEach(o => { o.scale.x = Math.min(span, view.w - 0.1); });
        wall.scale.x = Math.min(span + 0.7, view.w * 1.02);
        lamps.forEach((l, i) => l.position.set((i ? 1 : -1) * (Math.min(span, view.w) / 2 - 0.3), 3.02, WALL_Z + 0.14));
    }
    const reach = ctx.lights.sun.shadow.camera;
    Object.assign(reach, { left: -6, right: 6 });
    reach.updateProjectionMatrix();

    function sneak(dt) {
        const h = heist, p = thief.group.position;
        h.t -= dt;
        if (h.mode === 'away') {
            if (h.t > 0) return;
            const cups = trophies.filter(t => t.tall && t.mode === 'home');
            if (!cups.length) { h.t = 4; return; }
            h.loot = null; h.aim = cups[Math.floor(Math.random() * cups.length)];
            h.mode = 'in'; h.leg = 0;
            den.visible = true;
            p.set(DOOR.x, 0, DOOR.z);
            thief.stop(); thief.mood('');
            thief.walkTo(0, LANE_Z, { speed: 0.75 });
        } else if (h.mode === 'in') {
            const x = h.aim.stand.position.x;
            if (h.leg === 0 && there(0, LANE_Z)) { h.leg = 1; thief.walkTo(x, LANE_Z, { speed: 0.7, face: Math.PI }); }
            else if (h.leg === 1 && there(x, LANE_Z)) { h.mode = 'grab'; h.t = 0.9; thief.act('hop', 700); }
        } else if (h.mode === 'grab') {
            if (h.t < 0.5 && !h.loot && h.aim.mode === 'home') { h.loot = h.aim; h.loot.mode = 'carried'; h.loot.k = 0; h.loot.from = { ...home(h.loot) }; thief.mood('happy'); ctx.sound('pop', { vol: 0.12 }); }
            if (h.t < 0) { h.mode = 'out'; thief.walkTo(0, LANE_Z, { speed: 0.55 }); }
        } else if (h.mode === 'out') {
            if (there(0, LANE_Z)) caught(false);
        } else if (h.mode === 'caught') {
            if (h.t < 0) { h.mode = 'flee'; h.leg = 0; thief.walkTo(0, LANE_Z, { speed: 3.4, hop: true }); }
        } else if (h.leg === 0) {
            if (there(0, LANE_Z)) { h.leg = 1; thief.walkTo(DOOR.x, DOOR.z, { speed: 3.4, hop: true }); }
        } else if (there(DOOR.x, DOOR.z)) { h.mode = 'away'; h.t = 10 + Math.random() * 7; den.visible = false; }
    }

    let idle = 5;
    function update(dt, now) {
        if (ctx.camera.aspect !== shape) layout();
        sneak(dt);
        fuss = Math.max(0, fuss - dt * 0.9);
        idle -= dt;
        if (idle < 0) {
            idle = 6 + Math.random() * 5;
            if (Math.random() < 0.5) polish = 1.6; else if (awake <= 0) { guard.act('shiver'); ctx.sound('snore', { vol: 0.12 }); }
        }

        // Tiptoes with both flippers up; loot rides on the head.
        if (den.visible) {
            const busy = heist.mode === 'grab' || heist.mode === 'out';
            thief.arms.forEach((arm, i) => { arm.rotation.z += (i ? 1 : -1) * (busy ? 2.45 : heist.mode === 'in' ? 0.9 : 0); });
            if (heist.mode === 'in' || heist.mode === 'out') thief.head.rotation.y += Math.sin(now / 260) * 0.45;
        }

        trophies.forEach(t => {
            const p = t.object.position, h = home(t);
            t.k = Math.min(1, t.k + dt * (t.mode === 'falling' ? 1.5 : 4));
            t.hop = Math.min(1, t.hop + dt * 1.35);
            t.glow = Math.max(0, t.glow - dt);
            let roll = 0;
            if (t.mode === 'carried') {
                const q = thief.group.position, y = q.y + 1.12 + thief.body.position.y;
                p.set(lerp(t.from.x, q.x, t.k), lerp(t.from.y, y, t.k), lerp(t.from.z, q.z, t.k));
                roll = Math.sin(now / 190) * 0.12;
            } else {
                if (t.mode === 'falling') {
                    p.set(lerp(t.from.x, h.x, smooth(t.k)), lerp(t.from.y, h.y, t.k) + Math.sin(t.k * Math.PI) * 0.8, lerp(t.from.z, h.z, smooth(t.k)));
                    roll = (1 - t.k) * 7;
                    if (t.k >= 1) { t.mode = 'home'; t.hop = 0.5; ctx.sound('ding', { vol: 0.25 }); }
                } else p.set(h.x, h.y, h.z);
                p.y += Math.sin(t.hop * Math.PI) * 0.34;
            }
            const buff = t.slot === 3 && t.tall && t.mode === 'home' && polish > 0 ? Math.sin(now / 45) * 0.05 : 0;
            t.object.rotation.set(t.tilt, t.hop < 1 ? smooth(t.hop) * Math.PI * 2 : buff * 3, roll + buff);
            t.shiny.material = t.glow > 0 || t.over ? lit : BAKED_GLOSS;
        });
        if (picked) note.position.copy(picked.object.position).setY(picked.object.position.y + (picked.tall ? 0.72 : 0.36));

        // The guard dozes on the chair and starts up when something happens.
        awake = Math.max(0, awake - dt);
        const dozing = awake === 0;
        if (dozing && guard.feeling !== 'sleep') guard.mood('sleep');
        if (dozing) { guard.body.rotation.z += 0.13; guard.body.rotation.x -= 0.1; }
        guard.look(!dozing && den.visible ? thief.group.position : null);
        zs.forEach(z => {
            z.userData.at = (z.userData.at + dt * 0.28) % 1;
            const a = z.userData.at, g = guard.group.position;
            z.position.set(g.x + 0.22 + a * 0.35 + Math.sin(a * 9) * 0.05, g.y + 1.1 + a * 0.75, g.z + 0.1);
            z.scale.setScalar(dozing ? Math.max(0.001, Math.sin(a * Math.PI) * 1.1) : 0.001);
        });

        polish = Math.max(0, polish - dt);
        cleaner.arms[0].rotation.x -= 1.25;
        cleaner.arms[0].rotation.z += Math.sin(now / (polish > 0 ? 45 : 210)) * 0.35 - 0.1;

        alarm = Math.max(0, alarm - dt);
        lamps.forEach((l, i) => l.material.color.set(alarm > 0 && Math.sin(now / 80 + i * Math.PI) > 0 ? 0xff5f6d : 0x7a2f3a));
    }
    return { update };
}

export default {
    view(aspect) { const { w, h, low } = fit(aspect); return { w, h, y: h / 2 - low, z: -0.4, deep: 0.3, pitch: 0.15, turn: 0.5 }; },
    hint: 'turn',
    build,
};
