/* Contact: the post office on the seabed. The clerk stamps a letter for the chosen topic, it goes into a
   bottle, and a brass cannon sends the bottle to the surface. Clicking the cannon only asks the page to
   fire ("post:fire"); the page decides and answers with "post:send". `shot` is the time since that. */

import { BAKED_GLOSS, C, G, bake, ball, clamp, ease, glow, lerp, mesh, outBack, pivot, sign, smooth } from '3d/kit';
import { lampBall } from '3d/props';

const FUSE = 0.62, LOAD = 0.24; // seconds from the order to the boom, and to the powder being in
const LEAN = 0.3, GUN = { x: 0.62, y: 0.66, z: 0.1 }, MOUTH = 1.02;
const POST = { x: 1.88, z: 0.32 }; // where the trainee belongs
const TOPICS = [
    [/bug/i, 'BUG', 0xff6f7f, ['A bug? Save me a wing.', 'Bugs go in the crunchy pile.']],
    [/project/i, 'PLAN', 0x7fd8ff, ['Ooh. This one has diagrams.', 'A project! Hold my stamp.']],
    [/job|role|team|work/i, 'JOB', 0x6dffb0, ['A job? Everybody look busy.', 'Important mail. Stand up straight.']],
    [/hello|hi\b/i, 'HI', 0xffb02e, ['Hello to you too.', 'My favourite kind of letter.']],
];
const CLERK = ['Next!', 'Form 27 is for whales. Next!', 'I also stamp foreheads.', 'Lunch break is until Tuesday.'];
const TRAINEE = ['I only dropped it twice.', 'Is this the pepper or the powder?', 'They said there would be a desk.', 'My eyebrows were here yesterday.'];
const BOOMED = ['Am I on fire?', 'Tastes like Tuesday.', 'Can I work in sorting?', 'I heard a flash and saw a bang.'];

function build(ctx) {
    /* ---------- The office ---------- */
    const stripes = Array.from({ length: 7 }, (_, i) => [G.box(0.36, 0.05, 0.8), i % 2 ? 0xfff6ea : C.red, [-2.83 + i * 0.355, 2.36, -0.62], [0.42, 0, 0]]);
    const frills = Array.from({ length: 7 }, (_, i) => [G.rod(0.177, 0.05, 14), i % 2 ? 0xfff6ea : C.red, [-2.83 + i * 0.355, 2.19, -0.25], [Math.PI / 2, 0, 0]]);
    const mail = [0xfff3d2, 0xbfe9f7, 0xffd1d6, 0xd8f7e4], holes = [];
    for (let r = 0; r < 3; r++) for (let c = 0; c < 5; c++) {
        holes.push([G.box(0.36, 0.3, 0.04), 0x123247, [-2.58 + c * 0.42, 1.02 + r * 0.36, -0.98]]);
        if ((r * 5 + c) % 3) holes.push([G.box(0.24, 0.17, 0.05), mail[(r + c) % 4], [-2.58 + c * 0.42, 0.98 + r * 0.36, -0.95], [0, 0, (c - 2) * 0.06]]);
    }
    ctx.add(bake([
        [G.box(2.5, 2.45, 0.14), 0x3f7f9c, [-1.76, 1.22, -1.08]], [G.box(0.12, 2.5, 0.2), C.wood, [-3, 1.25, -1.02]], [G.box(0.12, 2.5, 0.2), C.wood, [-0.52, 1.25, -1.02]],
        ...holes, ...stripes, ...frills,
        [G.slab(2.1, 0.09, 0.74, 0.03), 0xd79a5b, [-1.85, 0.68, 0.24]], [G.box(1.98, 0.66, 0.58), C.wood, [-1.85, 0.33, 0.22]],
        ...[-0.66, 0, 0.66].map(x => [G.box(0.05, 0.6, 0.02), C.plank, [-1.85 + x, 0.32, 0.52]]), [G.box(0.9, 0.24, 0.6), C.plank, [-1.85, 0.12, -0.5]],
    ]));
    const name = sign(1.34, 0.32, { bg: '#0f2c42', color: '#ffd36b', size: 0.66, font: 'Bricolage Grotesque', px: 220 }).write('Post office');
    name.position.set(-1.68, 0.36, 0.535);
    ctx.add(name);

    // The seabed, with sacks of mail and things that grow.
    ctx.add(bake([
        [G.slab(6.1, 0.2, 2.5, 0.1), 0xe2cc9c, [0, -0.1, -0.1]], [G.slab(5.9, 0.2, 2.35, 0.1), 0xb59a68, [0, -0.23, -0.1]],
        ...[[-2.74, 0.84, 0.27, 0xd8c39a], [-0.42, 0.86, 0.23, 0xcbb387]].flatMap(([x, z, r, color]) => [[G.ball(r, 12), color, [x, r * 0.85, z], [0, 0, 0], [1, 1.1, 0.85]], [G.cone(r * 0.5, r * 0.6, 8), color, [x, r * 2, z], [Math.PI, 0, 0]], [G.ring(r * 0.27, 0.025), C.red, [x, r * 1.8, z], [Math.PI / 2, 0, 0]], [G.box(r * 0.9, r * 0.6, 0.02), 0xfff6ea, [x + 0.03, r * 2.35, z], [0, 0.3, 0.3]]]),
        ...[[2.75, -0.85, 1.15], [2.35, -1, 0.75], [0.1, -1.05, 0.5]].flatMap(([x, z, h]) => [[G.rod(0.09, h, 7, 0.06), 0xff8fa0, [x, h / 2, z]], [G.rod(0.05, h * 0.5, 6, 0.04), 0xff8fa0, [x + h * 0.16, h * 0.66, z], [0, 0, -0.7]], [G.rod(0.05, h * 0.45, 6, 0.04), 0xff8fa0, [x - h * 0.15, h * 0.5, z], [0, 0, 0.7]], [G.ball(0.1, 8), 0xffb3bf, [x, h, z]], [G.ball(0.07, 8), 0xffb3bf, [x + h * 0.33, h * 0.84, z]], [G.ball(0.07, 8), 0xffb3bf, [x - h * 0.3, h * 0.66, z]]]),
        [G.ball(0.55, 8), 0x5f93ad, [1.5, 0.1, -1.05], [0, 0.4, 0], [1.4, 0.9, 0.6]], [G.ball(0.4, 7), 0x74aac3, [2.1, 0.1, -0.95], [0, 0, 0], [1.2, 0.9, 0.6]],
        [G.rod(0.24, 0.44, 14, 0.2), 0x9a5b32, [2.72, 0.22, -0.1]], [G.ring(0.235, 0.025), C.ink, [2.72, 0.12, -0.1], [Math.PI / 2, 0, 0]], [G.ring(0.225, 0.025), C.ink, [2.72, 0.33, -0.1], [Math.PI / 2, 0, 0]], [G.ball(0.18, 10), 0x2a2f38, [2.72, 0.42, -0.1], [0, 0, 0], [1, 0.45, 1]],
    ]));
    const label = sign(0.32, 0.15, { bg: '#fff3d2', color: '#3b2411', size: 0.72, font: 'Bricolage Grotesque', px: 300 }).write('Pepper?');
    label.position.set(2.72, 0.225, 0.135);
    ctx.add(label);

    // The pneumatic tube: capsules race up, fresh bottles come down.
    const TUBE = { x: -0.18, z: -0.78 };
    const glass = mesh(G.rod(0.27, 5.2, 20), glow(0xbdeeff, { transparent: true, opacity: 0.26, depthWrite: false }), TUBE.x, 3.05, TUBE.z);
    glass.castShadow = false;
    glass.renderOrder = 2;
    const capsule = bake([[G.pill(0.12, 0.2), C.coral, [0, 0, 0]], [G.rod(0.135, 0.06, 14), C.gold, [0, 0.1, 0]], [G.rod(0.135, 0.06, 14), C.gold, [0, -0.1, 0]]], BAKED_GLOSS);
    ctx.add(glass, capsule, bake([[G.rod(0.32, 0.45, 18, 0.3), C.gold, [TUBE.x, 0.22, TUBE.z]], [G.ring(0.275, 0.035), C.gold, [TUBE.x, 1.3, TUBE.z], [Math.PI / 2, 0, 0]], [G.ring(0.275, 0.035), C.gold, [TUBE.x, 2.5, TUBE.z], [Math.PI / 2, 0, 0]]], BAKED_GLOSS));
    let rush = 1;
    ctx.clickable(glass, { cursor: 'whoosh', onClick() { rush = 0; ctx.sound('whoosh', { pitch: 1.4 }); } });

    /* ---------- The cannon ---------- */
    const barrel = pivot(0, 0, 0, bake([
        [G.lathe([[0, -0.46], [0.09, -0.44], [0.11, -0.36], [0.24, -0.32], [0.33, -0.2], [0.34, 0], [0.31, 0.3], [0.27, 0.7], [0.26, 0.86], [0.33, 0.92], [0.33, 1.02], [0.24, 1.02], [0.22, 0.7]], 26), 0xe0a33c],
        [G.ring(0.335, 0.03), 0xb9782f, [0, 0.05, 0], [Math.PI / 2, 0, 0]], [G.ring(0.29, 0.03), 0xb9782f, [0, 0.56, 0], [Math.PI / 2, 0, 0]], [G.ball(0.1, 12), 0xe0a33c, [0, -0.5, 0]],
        [G.rod(0.06, 0.8, 10), 0xb9782f, [0, 0.06, 0], [Math.PI / 2, 0, 0]],
    ], BAKED_GLOSS));
    barrel.rotation.z = -LEAN;
    const fuse = bake([[G.rod(0.016, 0.26, 6), 0xf3ead5, [0.36, -0.12, 0.12], [0, 0, -1]]]);
    barrel.add(fuse);
    const ember = lampBall(0.06, 0xffd23f);
    const wheel = (z) => bake([[G.ring(0.36, 0.055), C.plank, [0, 0, 0]], [G.rod(0.09, 0.1, 12), C.gold, [0, 0, 0], [Math.PI / 2, 0, 0]], ...[0, 1, 2].map(i => [G.box(0.05, 0.68, 0.05), C.wood, [0, 0, 0], [0, 0, i * Math.PI / 3]])]).translateZ(z).translateY(-0.25).translateX(-0.05);
    const gun = pivot(GUN.x, GUN.y, GUN.z, barrel, bake([[G.box(0.95, 0.15, 0.5), C.wood, [-0.1, -0.34, 0]], [G.box(0.3, 0.42, 0.09), C.wood, [0, -0.12, 0.33]], [G.box(0.3, 0.42, 0.09), C.wood, [0, -0.12, -0.33]]]), wheel(0.44), wheel(-0.44));
    ctx.add(gun, ember);

    const bottle = pivot(0, 0, 0, mesh(G.lathe([[0, 0], [0.19, 0], [0.21, 0.05], [0.21, 0.46], [0.17, 0.58], [0.085, 0.68], [0.08, 0.86], [0.1, 0.87], [0.1, 0.92], [0, 0.92]], 20), glow(0xb6f7e4, { transparent: true, opacity: 0.45, depthWrite: false })),
        bake([[G.rod(0.085, 0.4, 12), 0xfff3d2, [0, 0.29, 0], [0, 0, 0.1]], [G.ring(0.088, 0.018), C.red, [0, 0.29, 0], [Math.PI / 2, 0, 0]], [G.rod(0.075, 0.15, 10, 0.09), 0xc48a4d, [0, 0.95, 0]]]));
    bottle.children[0].castShadow = false;
    ctx.add(bottle);
    const scroll = bottle.children[1];

    function askToFire() {
        ctx.sound('click', { pitch: 0.7 });
        rattle = 1;
        document.dispatchEvent(new CustomEvent('post:fire'));
    }
    const fire = { cursor: 'fire!', onHover(over) { hover = over; if (over) ctx.sound('tick', { pitch: 0.7 }); }, onClick: askToFire };
    let hover = false, rattle = 0, warm = 0;
    ctx.clickable(gun, fire);
    ctx.clickable(bottle, fire);

    /* ---------- The staff ---------- */
    const clerk = ctx.penguin({
        x: -1.85, y: 0.24, z: -0.36, size: 0.92, wear: [['police', 0x9c3447], 'glasses', ['tie', C.beak]],
        onPoke(bird, n) {
            if (n % 4 === 2) { bird.mood('dizzy', 1500); bird.act('bonk'); ctx.sound('stamp', { pitch: 1.4 }); } else { thump(); bird.act(n % 2 ? 'shake' : 'nod'); }
            ctx.say(bird, CLERK[n % CLERK.length], 2000);
        },
    });
    const stamp = bake([[G.rod(0.05, 0.22, 10), C.plank, [0, 0.06, 0]], [G.ball(0.08, 12), C.plank, [0, 0.19, 0]], [G.slab(0.32, 0.12, 0.26, 0.03), C.red, [0, -0.08, 0]], [G.box(0.3, 0.03, 0.24), C.ink, [0, -0.15, 0]]], BAKED_GLOSS);
    stamp.scale.setScalar(1.4);
    const grip = pivot(0, -0.46, 0.04, stamp);
    clerk.arms[1].add(grip);

    const trainee = ctx.penguin({
        x: POST.x, z: POST.z, turn: -0.55, size: 0.84, wear: [['hardhat', 0xff8a1f]],
        onPoke(bird, n) { bird.act(['shiver', 'hop', 'shake', 'spin'][n % 4]); ctx.sound('pop', { pitch: 0.6 }); soot = Math.max(soot, 0.35); puff(3, bird.group.position.x, 0.75, 0.6, 0.6); ctx.say(bird, TRAINEE[n % TRAINEE.length], 2200); },
    });
    const match = bake([[G.rod(0.018, 0.62, 6), C.wood, [0, -0.28, 0]], [G.ball(0.045, 8), 0xff8a1f, [0, -0.6, 0]]]);
    match.position.y = -0.4;
    trainee.arms[0].add(match);
    // Soot darkens everything but the eyes, so the trainee gets a paint of its own.
    const sooty = BAKED_GLOSS.clone();
    trainee.group.traverse(m => { if (m.isMesh && m.material === BAKED_GLOSS) m.material = sooty; });
    const eyes = bake([-1, 1].map(s => [G.ball(1, 16), 0xffffff, [s * 0.112, 0.215, 0.206], [0, 0, 0], [0.1095, 0.1335, 0.0765]]), BAKED_GLOSS);
    eyes.castShadow = false;
    trainee.head.add(eyes);
    let soot = 0;

    const powder = bake([[G.ball(0.15, 10), 0x3a4250, [0, 0, 0]], [G.cone(0.07, 0.1, 7), 0x3a4250, [0, 0.17, 0], [Math.PI, 0, 0]], [G.ring(0.045, 0.018), C.red, [0, 0.13, 0], [Math.PI / 2, 0, 0]]]);
    powder.position.y = -9;
    ctx.add(powder);

    /* ---------- Letters, smoke and flash ---------- */
    const paper = sign(0.46, 0.3, { bg: '#fff3d2', color: '#c2303c', size: 0.6, font: 'Bricolage Grotesque', px: 260 }).write('');
    const letter = pivot(0, -9, 0, bake([[G.box(0.48, 0.32, 0.02), 0xf0dfb4, [0, 0, -0.012]]]), paper);
    ctx.add(letter);
    const mail0 = { x: -1.62, y: 0.745, z: 0.22 };
    const smoke = Array.from({ length: 12 }, () => { const m = ball(0.2, 0xb9c6d0, 0, -9, 0, 10); m.castShadow = m.receiveShadow = false; ctx.add(m); return { m, t: 1, v: [0, 0, 0], size: 1 }; });
    function puff(n, x, y, z, size) {
        smoke.filter(s => s.t >= 1).concat(smoke).slice(0, n).forEach((s, i) => { const a = i * 2.4; s.t = 0; s.size = size * (0.8 + Math.random() * 0.6); s.m.position.set(x, y, z); s.v = [Math.cos(a) * 1.7 * size, 0.4 + Math.random() * 1.3, Math.sin(a) * 0.8 * size]; });
    }
    const flash = ball(0.42, glow(0xffd97a, { transparent: true, opacity: 0.9 }), 0, -9, 0, 14);
    flash.castShadow = flash.receiveShadow = false;
    ctx.add(flash);

    /* `post` is where the letter is, `flight` where the bottle is, `shot` how long ago the order to fire came. */
    let post = { mode: 'none', k: 0 }, flight = { mode: 'ready', k: 0 }, shot = null, boomed = false, thud = 1, stamped = false, kick = 0, shots = 0, topics = 0, line = 0;
    function thump() { thud = 0; stamped = false; }
    document.addEventListener('post:topic', (e) => {
        const topic = String((e.detail && e.detail.topic) || '');
        const [, word, color, says] = TOPICS.find(([test]) => test.test(topic)) || [0, 'POST', C.gold, ['Next!', 'Stamped. Mostly straight.']];
        paper.write('', '#c2303c', '#fff3d2');
        post = { mode: 'desk', k: 0, word, ink: `#${color.toString(16).padStart(6, '0')}` };
        thump();
        ctx.say(clerk, says[topics++ % says.length], 2000);
    });
    document.addEventListener('post:send', () => {
        shot = 0; boomed = false;
        flight = { mode: 'ready', k: 0 };
        if (post.mode !== 'none') post = { mode: 'none', k: 0 }; // whatever was on its way is in the bottle now
        trainee.stop().halt();
        trainee.group.position.set(POST.x, 0, POST.z);
        trainee.turnTo(-0.75);
        trainee.mood('shock');
        clerk.mood('shock', 1800);
        ctx.sound('slide', { pitch: 1.7, vol: 0.7 });
    });

    const axis = { x: Math.sin(LEAN), y: Math.cos(LEAN) };
    const mouth = (d) => ({ x: GUN.x + axis.x * d, y: gun.position.y + axis.y * d });
    function boom() {
        boomed = true;
        kick = 1; soot = 1; shots++;
        const m = mouth(MOUTH);
        flight = { mode: 'fly', k: 0 };
        flash.position.set(m.x, m.y + 0.1, GUN.z + 0.1);
        flash.scale.setScalar(1.3);
        puff(9, m.x, m.y, GUN.z + 0.1, 1);
        ctx.sound('cannon');
        ctx.burst(bottle, 'bubble', 26, 1.6, 0.4);
        trainee.act('slip', 1700); trainee.mood('dizzy', 2600);
        clerk.act('hop');
    }

    let idle = 5, blow = 0;
    function update(dt, now) {
        /* The shot */
        ember.scale.setScalar(0.001);
        powder.position.y = -9;
        if (shot !== null) {
            shot += dt;
            const k = clamp(shot / FUSE, 0, 1);
            if (!boomed) {
                const a = 0.36 + (1 - k) * 0.12 - k * 0.04, d = -0.12 - k * 0.03;
                ember.position.set(GUN.x + a * axis.y + d * axis.x, gun.position.y - a * axis.x + d * axis.y, GUN.z + 0.16);
                if (shot > LOAD) ember.scale.setScalar(1.1 + Math.sin(now / 25) * 0.4);
                else {
                    const f = shot / LOAD, into = mouth(-0.2);
                    powder.position.set(lerp(POST.x - 0.3, into.x, f), lerp(0.8, into.y, f) + Math.sin(f * Math.PI) * 0.6, lerp(0.6, GUN.z + 0.3, f));
                    powder.rotation.z = f * 7;
                }
                if (shot > LOAD && shot - dt <= LOAD) { rattle = 1; ctx.sound('clack', { pitch: 0.8 }); }
                if (k >= 1) boom();
            } else if (shot > FUSE + 1.5 && line !== shots) { line = shots; ctx.say(trainee, BOOMED[shots % BOOMED.length], 2300); trainee.act('shiver'); }
            else if (shot > FUSE + 3.4) { shot = null; trainee.mood(''); trainee.act('shake'); puff(3, trainee.group.position.x, 0.8, 0.6, 0.5); }
        }
        // Thrown back by the blast, then a slow walk to the post.
        const away = boomed && shot !== null && shot < FUSE + 2.2;
        blow = ease(blow, away ? 1 : 0, away ? 9 : 2.2, dt);
        trainee.group.position.x = POST.x + blow * 0.5;
        const lit = shot !== null && !boomed;
        trainee.arms[0].rotation.z -= lit ? 0.95 : 0.12;
        trainee.arms[0].rotation.x -= lit ? 0.35 : 0;
        trainee.arms[1].rotation.z += lit ? 1.5 : 0;
        if (!lit && !away && Math.abs(blow) < 0.05) trainee.arms[0].rotation.z += Math.sin(now / 800) * 0.05;
        soot = Math.max(0, soot - dt * (shot === null ? 0.4 : 0.05));
        sooty.color.setScalar(1 - Math.min(1, soot * 1.4) * 0.74);

        /* Cannon: warms to the pointer, trembles on the fuse, kicks back */
        kick = ease(kick, 0, 6, dt);
        rattle = Math.max(0, rattle - dt * 2.5);
        warm = ease(warm, hover ? 1 : 0, 12, dt);
        const shake = lit ? 0.03 + (shot / FUSE) * 0.05 : rattle * 0.05;
        gun.position.set(GUN.x - kick * 0.24, GUN.y - kick * 0.1, GUN.z);
        gun.rotation.z = kick * 0.16 + Math.sin(now / 17) * shake;
        barrel.scale.set(1 + warm * 0.05 + kick * 0.16, 1 + warm * 0.05 - kick * 0.2 + (lit ? (shot / FUSE) * -0.08 : 0), 1 + warm * 0.05 + kick * 0.16);
        fuse.visible = !boomed || shot === null;

        /* Bottle: in the mouth of the cannon, on its way up, or coming down the tube for the next letter */
        flight.k += dt;
        const seat = mouth(0.56 + warm * 0.08);
        if (flight.mode === 'ready') { bottle.position.set(seat.x, seat.y, GUN.z); bottle.rotation.set(0, 0, -LEAN + gun.rotation.z); }
        else if (flight.mode === 'fly') {
            const d = 0.56 + flight.k * 9 + flight.k * flight.k * 6, p = mouth(d);
            bottle.position.set(p.x, p.y, GUN.z);
            bottle.rotation.y += dt * 14;
            if (flight.k < 0.5 && Math.floor(flight.k * 22) !== Math.floor((flight.k - dt) * 22)) puff(1, p.x, p.y - 0.1, GUN.z, 0.35);
            if (flight.k > 1.5) { flight = { mode: 'tube', k: 0 }; ctx.sound('whoosh', { pitch: 0.8, vol: 0.35 }); }
        } else if (flight.mode === 'tube') {
            bottle.position.set(TUBE.x, lerp(5, 0.5, Math.min(1, flight.k / 0.6) ** 2), TUBE.z);
            bottle.rotation.set(0, 0, 0);
            if (flight.k > 0.6) { flight = { mode: 'hop', k: 0 }; ctx.sound('pop', { vol: 0.5 }); }
        } else {
            const k = clamp(flight.k / 0.55, 0, 1), s = smooth(k);
            bottle.position.set(lerp(TUBE.x, seat.x, s), lerp(0.5, seat.y, s) + Math.sin(k * Math.PI) * 1, lerp(TUBE.z, GUN.z, s));
            bottle.rotation.set(0, 0, -Math.PI * 2 * s - LEAN * s);
            if (k >= 1) { flight = { mode: 'ready', k: 0 }; rattle = 0.7; ctx.sound('clack', { vol: 0.6 }); }
        }
        bottle.scale.setScalar(1.12);

        /* Clerk: the big stamp comes down, the letter hops into the bottle */
        thud = Math.min(1, thud + dt * 2.3);
        const lift = thud < 0.5 ? smooth(thud * 2) : 1 - smooth(clamp((thud - 0.5) * 7, 0, 1));
        clerk.arms[1].rotation.set(-0.95 - (thud < 1 ? lift * 1.6 : 0), 0, -0.12);
        grip.rotation.x = 0.95 + lift * 0.7;
        clerk.arms[0].rotation.x -= 0.8;
        if (thud > 0.62 && !stamped) {
            stamped = true;
            ctx.sound('stamp');
            clerk.body.position.y -= 0.03;
            if (post.mode === 'desk') paper.write(post.word, '#10202f', post.ink);
        }
        post.k += dt;
        if (post.mode === 'desk') {
            letter.position.set(mail0.x, mail0.y + (1 - outBack(clamp(post.k * 5, 0, 1))) * 0.4, mail0.z);
            letter.rotation.set(-1.15, 0, 0.06);
            letter.scale.setScalar(1);
            if (post.k > 0.95 && flight.mode === 'ready') { post = { mode: 'air', k: 0 }; ctx.sound('paper'); }
        } else if (post.mode === 'air') {
            const k = clamp(post.k / 0.75, 0, 1), s = smooth(k), end = mouth(1.62);
            letter.position.set(lerp(mail0.x, end.x, s), lerp(mail0.y, end.y, s) + Math.sin(k * Math.PI) * 0.75, lerp(mail0.z, GUN.z, s) + Math.sin(k * Math.PI) * 0.4);
            letter.rotation.set(lerp(-1.15, 0, clamp(k * 3, 0, 1)), 0, Math.sin(k * 9) * 0.25);
            letter.scale.setScalar(k < 0.75 ? 1 : 1 - (k - 0.75) * 3.4);
            if (k >= 1) { post = { mode: 'none', k: 0 }; rattle = 0.8; ctx.sound('pop'); }
        } else letter.position.y = -9;
        scroll.rotation.y += dt * 0.5;

        /* Smoke, flash, capsules, small talk */
        smoke.forEach(s => {
            s.t = Math.min(1, s.t + dt * 0.95);
            s.m.position.x += s.v[0] * dt * (1 - s.t); s.m.position.y += s.v[1] * dt; s.m.position.z += s.v[2] * dt * (1 - s.t);
            s.m.scale.setScalar(s.t >= 1 ? 0.001 : Math.sin(Math.min(1, s.t + 0.18) * Math.PI) * 1.4 * s.size);
        });
        flash.scale.setScalar(Math.max(0.001, flash.scale.x - dt * 9));
        rush = Math.min(1, rush + dt * 0.8);
        capsule.position.set(TUBE.x, rush < 1 ? 0.6 + rush * rush * 5 : 0.62, TUBE.z);
        capsule.visible = flight.mode !== 'tube';
        idle -= dt;
        if (idle < 0) {
            idle = 5 + Math.random() * 4;
            const what = Math.floor(Math.random() * 4);
            if (what === 0) rush = 0;
            else if (shot === null && what === 1) { trainee.act('shiver'); trainee.mood('shock', 1300); puff(2, trainee.group.position.x, 0.7, 0.6, 0.4); }
            else if (shot === null && what === 2) { clerk.mood('bored', 2200); clerk.act('nod'); }
            else if (shot === null) { trainee.turnTo(-1.2); trainee.act('push'); ctx.wait(1500).then(() => trainee.turnTo(-0.55)); }
        }
    }
    flash.scale.setScalar(0.001);
    return { update };
}

export default {
    view(aspect) { const h = Math.max(4.1, 6.25 / aspect); return { w: h * aspect, h, y: h / 2 - 0.62, deep: 0.5, pitch: 0.1, turn: 0.45 }; },
    hint: 'turn',
    build,
};
