/* Placement QA: a records vault with a bouncer. The asker changes outfit with the role key, and the demo
   on the page decides what that key may see: the vault opens, or it very much does not. */

import {
    BAKED_GLOSS, C, CircleGeometry, G, InstancedMesh, MeshBasicMaterial, Object3D, PlaneGeometry,
    bake, clamp, drawn, ease, glow, lerp, mesh, outBack, pivot, rng, sign, smooth,
} from '3d/kit';
import { doll } from '3d/penguin';
import { computer, desk, lampBall, pushButton } from '3d/props';

const size = { w: 4.1, h: 2.6, d: 3.4 };
const HALF = Math.PI / 2;
const VAULT = { x: -0.15, y: 0.88, r: 0.72, z: -2.84 };
const ASKER = { x: 0.02, z: -1.06, turn: 0.1 };
const BOUNCER = { x: 0.92, z: -1.95, turn: -0.3 };
const INSIDE = { x: VAULT.x, z: -3.12 };
const JAR = { x: -1.5, y: 0.02, z: -1.32 };

// What the asker wears for each key, and what it thinks of that.
const ROLES = {
    student: { label: 'STUDENT', color: C.red, wear: ['grad', ['scarf', C.red]], line: 'Student mode. Already tired.' },
    placement: { label: 'OFFICER', color: 0x5b93e8, wear: ['glasses', ['tie', 0x5b93e8]], line: 'Officer mode. Fear my tie.' },
    developer: { label: 'DEV', color: C.beak, wear: ['headphones', 'lanyard'], line: 'Dev mode. It works on my machine.' },
};
const QUESTIONS = [['DRIVE', C.green], ['MARKS', C.sky], ['BEST', C.beak], ['RANK', C.coral], ['NOTES', C.violet]];
const LINES = {
    yes: ['You are on the list. In you go.', 'Key checks out. Mind the step.', 'Fine. But no running in there.'],
    no: ['Other people’s marks? No.', 'Not with a student key.', 'Nice hat. Still no.'],
    none: ['I see nothing on your shelf.', 'Public papers only, for you.', 'I found a moth. That is all.'],
    beg: ['Worth a try.', 'But I asked so nicely!', 'My cousin is a developer!'],
    joy: ['Knowledge!', 'I have the answer! What was it?', 'Look, Mum, a document!'],
    knock: ['Hello? Is it lunch yet?', 'Who is it? I am a vault.', 'Knock again, I dare you.', 'It is dark. I love it.'],
};

function build(ctx) {
    const back = -size.d;

    /* ---------- The vault ---------- */
    const { r } = VAULT, front = VAULT.z;
    ctx.add(bake([
        [G.lathe([[r, 0], [r + 0.16, 0], [r + 0.16, 0.5], [r, 0.5], [r, 0]], 36), 0x8fa6c4, [VAULT.x, VAULT.y, back + 0.02], [HALF, 0, 0]],
        [G.ring(r + 0.08, 0.05, Math.PI * 2, 40), C.gold, [VAULT.x, VAULT.y, front - 0.04]],
        ...Array.from({ length: 10 }, (_, i) => [G.ball(0.035, 8), 0xe9eef2, [VAULT.x + Math.sin(i * 0.628) * (r + 0.08), VAULT.y + Math.cos(i * 0.628) * (r + 0.08), front + 0.02]]),
        [G.slab(1.5, 0.12, 0.62, 0.04), 0x7a6cc0, [VAULT.x, 0.06, front - 0.22]],
        [G.slab(0.9, 0.06, 0.24, 0.03), 0x9a8ce0, [VAULT.x, 0.03, front + 0.2]],
    ]));
    // Behind the door: shelves of records in golden light.
    const shelves = drawn(256, 256, (g) => {
        const rand = rng(5);
        g.fillStyle = '#ffd98a'; g.fillRect(0, 0, 256, 256);
        for (let y = 0; y < 5; y++) {
            for (let x = 6; x < 250; x += 15) { const h = 26 + rand() * 13; g.fillStyle = ['#e07a5f', '#7f9cf0', '#5fc39a', '#fff6df', '#b69cff'][Math.floor(rand() * 5)]; g.fillRect(x, 47 + y * 51 - h, 12, h); }
            g.fillStyle = '#a5672f'; g.fillRect(0, 47 + y * 51, 256, 6);
        }
    });
    const inside = mesh(new CircleGeometry(r + 0.01, 32), new MeshBasicMaterial({ map: shelves }), VAULT.x, VAULT.y, back + 0.03);
    inside.castShadow = false;
    // The light it throws on the floor when the door is open.
    const pool = drawn(128, 128, (g) => {
        const fade = g.createRadialGradient(64, 0, 4, 64, 0, 124);
        fade.addColorStop(0, 'rgba(255, 224, 150, 1)'); fade.addColorStop(0.5, 'rgba(255, 205, 110, .55)'); fade.addColorStop(1, 'rgba(255, 190, 90, 0)');
        g.fillStyle = fade; g.beginPath(); g.moveTo(34, 0); g.lineTo(94, 0); g.lineTo(128, 128); g.lineTo(0, 128); g.fill();
    });
    const beam = mesh(new PlaneGeometry(2.5, 1.9), new MeshBasicMaterial({ map: pool, transparent: true, opacity: 0, depthWrite: false }), VAULT.x, 0.014, front + 0.98);
    beam.rotation.x = -HALF;
    beam.castShadow = beam.receiveShadow = false;
    ctx.add(inside, beam);

    // The door swings on its left edge; the wheel turns first.
    const wheel = pivot(r, 0, 0.13, bake([
        [G.ring(0.25, 0.035, Math.PI * 2, 28), C.gold], [G.rod(0.07, 0.1, 14), C.gold, [0, 0, 0], [HALF, 0, 0]],
        ...[0, 1, 2].flatMap(i => [[G.rod(0.022, 0.62, 8), C.gold, [0, 0, 0], [0, 0, i * Math.PI / 3]], ...[-1, 1].map(s => [G.ball(0.045, 8), C.red, [Math.sin(i * Math.PI / 3) * -0.31 * s, Math.cos(i * Math.PI / 3) * 0.31 * s, 0]])]),
    ], BAKED_GLOSS));
    const door = pivot(VAULT.x - r, VAULT.y, front, bake([
        [G.rod(r - 0.02, 0.14, 36), 0xb9c9e2, [r, 0, 0], [HALF, 0, 0]], [G.ring(r - 0.1, 0.04, Math.PI * 2, 36), 0x7f97b8, [r, 0, 0.07]],
        [G.rod(0.4, 0.03, 28), 0xd5e0f0, [r, 0, 0.075], [HALF, 0, 0]],
        ...Array.from({ length: 8 }, (_, i) => [G.ball(0.04, 8), 0xe9eef2, [r + Math.sin(i * 0.785 + 0.39) * 0.52, Math.cos(i * 0.785 + 0.39) * 0.52, 0.07]]),
        [G.rod(0.05, 0.5, 10), 0x7f97b8, [-0.02, 0, 0.03]],
    ], BAKED_GLOSS), wheel);
    ctx.add(door);
    // A house rule (left of the ceiling lamp, which would hide it), and a clock that is always nearly lunch.
    const RULE_X = VAULT.x - 0.45;
    const rule = sign(1.3, 0.3, { bg: '#ffd36b', color: '#2a1c4d', size: 0.62, font: 'Bricolage Grotesque' }).write('NO KEY, NO PEEKING');
    rule.position.set(RULE_X, 2.25, back + 0.06);
    const hand = pivot(1.55, 2.08, back + 0.09, bake([[G.box(0.03, 0.2, 0.02), C.ink, [0, 0.08, 0]]]));
    ctx.add(rule, hand, bake([
        [G.slab(1.4, 0.4, 0.05, 0.03), C.bark, [RULE_X, 2.25, back + 0.03]],
        [G.rod(0.3, 0.05, 28), C.gold, [1.55, 2.08, back + 0.03], [HALF, 0, 0]], [G.rod(0.25, 0.06, 28), 0xfffaf0, [1.55, 2.08, back + 0.03], [HALF, 0, 0]],
        ...[0, 1, 2, 3].map(i => [G.box(0.03, 0.06, 0.02), C.ink, [1.55 + Math.sin(i * HALF) * 0.2, 2.08 + Math.cos(i * HALF) * 0.2, back + 0.07], [0, 0, i * HALF]]),
        [G.box(0.03, 0.13, 0.02), C.red, [1.52, 2.12, back + 0.08], [0, 0, 0.5]],
    ]));
    // The lamp above it says what the role check thinks.
    const siren = lampBall(0.09, 0xffd36b, 0, 0.1, 0);
    const alarm = pivot(VAULT.x, VAULT.y + r + 0.16, front - 0.1, bake([[G.rod(0.12, 0.08, 14), 0x25384a, [0, 0.02, 0]]]), siren);
    ctx.add(alarm);

    /* ---------- Documents, and the mincer that turns them into dots ---------- */
    const CABINET = { x: -1.66, z: -3.05 };
    ctx.add(bake([
        [G.slab(0.66, 1.5, 0.54, 0.04), 0x2f8fa3, [CABINET.x, 0.75, CABINET.z]],
        ...[0, 1, 3].flatMap(i => [[G.slab(0.58, 0.32, 0.04, 0.02), 0x5cc3d6, [CABINET.x, 0.2 + i * 0.36, CABINET.z + 0.27]], [G.box(0.18, 0.035, 0.04), 0xe9eef2, [CABINET.x, 0.25 + i * 0.36, CABINET.z + 0.3]]]),
        [G.slab(0.34, 0.24, 0.3, 0.02), C.wood, [CABINET.x - 0.1, 1.62, CABINET.z]], [G.box(0.26, 0.3, 0.02), 0xfffaf0, [CABINET.x - 0.1, 1.78, CABINET.z - 0.05], [0.1, 0, 0.1]], [G.box(0.26, 0.28, 0.02), 0xf3ead5, [CABINET.x - 0.08, 1.76, CABINET.z + 0.04], [-0.1, 0, -0.12]],
    ]));
    const drawer = pivot(CABINET.x, 0.92, CABINET.z + 0.27, bake([
        [G.slab(0.58, 0.32, 0.04, 0.02), 0x5cc3d6], [G.box(0.18, 0.035, 0.04), 0xe9eef2, [0, 0.05, 0.03]], [G.box(0.5, 0.2, 0.44), 0x1f6675, [0, -0.04, -0.24]],
        ...[0, 1, 2, 3].map(i => [G.box(0.42, 0.26, 0.02), [0xfffaf0, C.gold, 0xfffaf0, C.coral][i], [(i % 2) * 0.03, 0.06, -0.09 - i * 0.09], [0.1, 0, 0]]),
    ]));
    const docsTag = sign(0.62, 0.16, { bg: '#0b1a2c', color: '#eaf8ff', size: 0.62, font: 'Bricolage Grotesque' }).write('DOCUMENTS');
    docsTag.position.set(CABINET.x, 1.43, CABINET.z + 0.31);
    ctx.add(drawer, docsTag);

    const mincer = pivot(-1.5, 0, -1.92, bake([
        [G.slab(0.5, 0.34, 0.42, 0.04), C.wood, [0, 0.17, 0]], [G.rod(0.08, 0.16, 12), 0xe9eef2, [0, 0.4, 0]],
        [G.rod(0.17, 0.44, 18), C.coral, [0, 0.58, 0.02], [HALF, 0, 0]], [G.rod(0.2, 0.06, 18), 0xe9eef2, [0, 0.58, 0.26], [HALF, 0, 0]],
        [G.rod(0.09, 0.3, 16, 0.24), C.coral, [0, 0.84, -0.02]], [G.box(0.24, 0.3, 0.02), 0xfffaf0, [0.03, 1.02, -0.02], [0.1, 0.3, 0.15]], [G.box(0.2, 0.26, 0.02), C.gold, [-0.06, 1.0, 0.03], [-0.1, -0.2, -0.2]],
    ], BAKED_GLOSS));
    const crank = pivot(0.2, 0.58, 0, bake([[G.rod(0.03, 0.16, 8), 0xe9eef2, [0.06, 0, 0], [0, 0, HALF]], [G.box(0.03, 0.26, 0.04), 0xe9eef2, [0.13, 0.11, 0]], [G.rod(0.035, 0.12, 8), C.red, [0.19, 0.22, 0], [0, 0, HALF]]]));
    mincer.add(crank);
    // The jar of dots: what the papers mean, in glowing specks.
    const DOTS = 16, spot = new Object3D(), rand = rng(11);
    const dotHome = Array.from({ length: DOTS }, () => { const a = rand() * 6.3, q = Math.sqrt(rand()) * 0.13; return [Math.sin(a) * q, 0.07 + rand() * 0.27, Math.cos(a) * q, rand() * 6]; });
    const dots = new InstancedMesh(G.ball(0.026, 8), glow(0x8dffd0), DOTS);
    dots.frustumCulled = false;
    const glass = mesh(G.rod(0.19, 0.42, 20), glow(0xcfeeff, { transparent: true, opacity: 0.28, depthWrite: false }), 0, 0.21, 0);
    glass.castShadow = false;
    const jar = pivot(JAR.x, JAR.y, JAR.z, dots, glass, bake([[G.rod(0.2, 0.04, 20), 0xe9eef2, [0, 0.0, 0]], [G.ring(0.185, 0.02), 0xe9eef2, [0, 0.42, 0], [HALF, 0, 0]]]));
    ctx.add(mincer, jar);

    /* ---------- The computer that writes the answer ---------- */
    const table = desk(0.86, 0.6, 0.56, 0xd99a5b);
    table.position.set(1.6, 0, -2.98);
    const pc = computer({ x: 1.6, y: 0.6, z: -3.05, turn: -0.12, w: 0.84, color: 0x8dffd0 });
    const localTag = sign(0.5, 0.16, { bg: '#0b1a2c', color: '#ffd36b', size: 0.62, font: 'Bricolage Grotesque' }).write('LOCAL AI');
    localTag.position.set(1.74, 0.44, -2.69);
    const helper = doll({ size: 0.36, wear: 'headset' });
    helper.position.set(1.6, 1.24, -3.06);
    ctx.add(table, pc, localTag, helper);

    /* ---------- Costume stands and question buttons along the front ---------- */
    const costumes = {
        student: [[G.dome(0.13), 0x25304a, [0, 0, 0]], [G.box(0.34, 0.03, 0.34), 0x25304a, [0, 0.13, 0], [0, 0.5, 0]], [G.rod(0.008, 0.14, 5), C.gold, [0.15, 0.07, 0.1]], [G.ball(0.028, 8), C.gold, [0.15, 0, 0.1]]],
        placement: [[G.rod(0.02, 0.16, 8), C.plank, [0, 0.06, -0.03]], [G.box(0.24, 0.03, 0.03), C.plank, [0, 0.15, -0.03]], [G.ball(0.05, 8), 0x5b93e8, [0, 0.15, 0.01]], [G.cone(0.085, 0.28, 4), 0x5b93e8, [0, 0, 0.02], [0, 0, 0], [1, 1, 0.35]]],
        developer: [[G.ring(0.14, 0.022, Math.PI), 0x4a5f78, [0, 0.03, 0]], [G.rod(0.065, 0.06, 14), C.beak, [-0.14, 0.02, 0], [0, 0, HALF]], [G.rod(0.065, 0.06, 14), C.beak, [0.14, 0.02, 0], [0, 0, HALF]]],
    };
    const stands = {};
    Object.entries(ROLES).forEach(([id, { label }], i) => {
        const halo = mesh(G.ring(0.2, 0.022), glow(0x6f64a8), 0, 0.31, 0);
        halo.rotation.x = HALF;
        halo.castShadow = false;
        const item = pivot(0, 0.42, 0, bake(costumes[id], BAKED_GLOSS));
        const tag = sign(0.42, 0.17, { bg: '#0b1a2c', color: '#eaf8ff', size: 0.62, font: 'Bricolage Grotesque' }).write(label);
        tag.position.set(0, 0.15, 0.2);
        const stand = pivot(-1.72 + i * 0.5, 0, -0.32, bake([[G.rod(0.17, 0.28, 18, 0.15), 0x7a6cc0, [0, 0.14, 0]], [G.rod(0.2, 0.05, 20), 0xe9eef2, [0, 0.29, 0]]]), halo, item, tag);
        ctx.add(stand);
        stands[id] = { halo, item, stand };
        ctx.clickable(stand, {
            cursor: 'wear',
            onHover: (over) => stand.scale.setScalar(over ? 1.1 : 1),
            onClick() { ctx.sound('click'); ctx.press(`role-${id}`); },
        });
    });
    QUESTIONS.forEach(([label, color], i) => pushButton(ctx, { x: 0 + i * 0.42, z: -0.32, action: `ask-${i}`, label, color, height: 0.3, size: 0.92 }));

    /* ---------- The cast ---------- */
    const bouncer = ctx.penguin({
        ...BOUNCER, size: 0.86, wear: ['shades', ['bowtie', C.red]],
        onPoke(bird, n) { bird.act(['shake', 'nod', 'bonk'][n % 3]); ctx.sound('bonk', { pitch: 0.7, vol: 0.4 }); ctx.say(bird, ['Do not touch the suit.', 'Yes, I sleep in these glasses.', 'Role first. Hugs never.'][n % 3]); },
    });
    const asker = ctx.penguin({
        ...ASKER, size: 0.72,
        onPoke(bird, n) { bird.act(['hop', 'spin', 'laugh'][n % 3]); bird.mood('happy', 1500); ctx.say(bird, ['I only want my marks.', 'Do these clothes work on him?', 'Act natural. Act natural.'][n % 3]); },
    });
    const librarian = ctx.penguin({ ...INSIDE, y: 0.14, size: 0.62, wear: ['glasses', ['apron', 0x9fe0b8]], lines: ['Shhh. This is a vault.', 'Alphabetical. By smell.', 'Put it back where you found it.'] });
    const record = bake([[G.slab(0.32, 0.4, 0.05, 0.02), C.gold], [G.box(0.24, 0.3, 0.06), 0xfffaf0, [0.02, 0.01, 0]], [G.box(0.16, 0.03, 0.07), C.coral, [0.02, 0.09, 0]], [G.box(0.16, 0.03, 0.07), 0x9fb4c8, [0.02, 0.02, 0]], [G.box(0.12, 0.03, 0.07), 0x9fb4c8, [0, -0.05, 0]]]);
    const coin = bake([[G.rod(0.13, 0.035, 22), C.gold, [0, 0, 0], [HALF, 0, 0]], [G.rod(0.085, 0.045, 18), 0xffb02e, [0, 0, 0], [HALF, 0, 0]]], BAKED_GLOSS);
    const weed = bake([0, 1, 2, 3, 4].map(i => [G.ring(0.13 + i * 0.008, 0.011, Math.PI * 2, 12), i % 2 ? 0xd8a860 : 0xb9803f, [0, 0, 0], [i * 0.9, i * 1.3, i]]));
    ctx.add(record, coin, weed);

    /* ---------- State ---------- */
    const start = ctx.state();
    const model = { role: start ? start.role : 'student' };
    let run = 0, busy = false, turn = 0, open = 0, light = 0, cranking = 0, lampMode = 'wait', crankAt = 0;

    const dress = () => {
        asker.bare();
        ROLES[model.role].wear.forEach(w => (Array.isArray(w) ? asker.wear(...w) : asker.wear(w)));
        Object.entries(stands).forEach(([id, s]) => { s.item.visible = id !== model.role; s.halo.material.color.set(id === model.role ? C.aurora : 0x6f64a8); });
    };
    const put = (bird, { x, z, turn: angle }) => { bird.halt().stop().mood(''); bird.group.position.set(x, 0, z); bird.group.rotation.y = angle; bird.turnTo(angle); };
    const setDoor = (v) => { open = v; door.rotation.y = -v * 1.5; };

    // Puts everything where the model says it belongs, whatever was going on.
    function settle() {
        run++;
        busy = false;
        light = cranking = 0;
        lampMode = 'wait';
        setDoor(0);
        put(asker, ASKER);
        put(bouncer, BOUNCER);
        put(librarian, { ...INSIDE, turn: 0 });
        record.visible = coin.visible = weed.visible = false;
        record.scale.setScalar(1);
        drawer.position.z = CABINET.z + 0.27;
        helper.position.y = 1.24;
        pc.screen.write('ASK ME');
        dress();
    }

    // A sequence stops dead the moment a newer event starts.
    function sequence() {
        const mine = run;
        const live = (promise) => new Promise(ok => promise.then(v => { if (mine === run && v !== false) ok(v); }));
        return {
            tween: (ms, step, easing) => live(ctx.tween(ms, k => { if (mine === run) step(k); }, easing)),
            wait: (ms) => live(ctx.wait(ms)),
            walk: (bird, x, z, how) => live(bird.walkTo(x, z, how)),
        };
    }
    // Throws a thing from one place to another in an arc.
    const toss = (tween, thing, a, b, high, ms) => {
        thing.visible = true;
        return tween(ms, k => { thing.position.set(lerp(a[0], b[0], k), lerp(a[1], b[1], k) + Math.sin(k * Math.PI) * high, lerp(a[2], b[2], k)); thing.rotation.set(k * 7, k * 5, 0); });
    };

    async function change() {
        const { tween, wait } = sequence();
        busy = true;
        ctx.sound('whoosh', { pitch: 1.4 });
        asker.act('spin');
        await tween(300, () => {});
        dress();
        ctx.sound('pop');
        ctx.burst(asker.group, 'snow', 16, 0.9, 0.7);
        const { item } = stands[model.role];
        item.visible = false;
        asker.mood('happy', 1800);
        ctx.say(asker, ROLES[model.role].line, 2100);
        bouncer.act('nod');
        await wait(700);
        busy = false;
    }

    async function allow(line) {
        const { tween, wait, walk } = sequence();
        // Paper into dots, dots light up.
        cranking = 1;
        pc.screen.write('SEARCHING');
        ctx.sound('reel');
        ctx.burst(jar, 'bubble', 8, 0.6, 0.4);
        await tween(700, k => { drawer.position.z = CABINET.z + 0.27 + Math.sin(k * Math.PI) * 0.3; });
        cranking = 0;
        lampMode = 'yes';
        ctx.sound('ding');
        bouncer.act('nod');
        ctx.say(bouncer, line(LINES.yes), 1900);
        await wait(500);
        // The wheel, the door, the light.
        ctx.sound('unlock');
        await tween(620, k => { wheel.rotation.z = -smooth(k) * Math.PI * 2; });
        ctx.sound('gate', { pitch: 0.7 });
        light = 1;
        await tween(680, k => setDoor(smooth(k)));
        // The librarian comes out and throws it over the bouncer.
        record.visible = true;
        record.rotation.set(0, 0, 0);
        librarian.mood('happy');
        const hold = () => { const p = librarian.group.position; record.position.set(p.x + 0.02, p.y + 0.36, p.z + 0.3); };
        hold();
        await Promise.all([walk(librarian, VAULT.x + 0.08, front + 0.28, { speed: 1.2, face: 0.7 }), tween(620, hold)]);
        librarian.act('push');
        ctx.sound('throw');
        const p = librarian.group.position;
        await toss(tween, record, [p.x + 0.1, 0.6, p.z + 0.25], [1.56, 1.05, -2.78], 0.75, 640);
        record.visible = false;
        ctx.sound('chomp');
        ctx.tween(300, k => { helper.position.y = 1.24 + Math.sin(k * Math.PI) * 0.22; });
        // The computer writes, the asker gets a slip.
        for (const text of ['HMM', 'HMM...', 'TYPING']) { pc.screen.write(text); ctx.sound('key'); await wait(190); }
        pc.screen.write('ANSWER!', '#ffd36b');
        ctx.sound('throw', { pitch: 1.3 });
        await toss(tween, record, [1.5, 1.05, -2.6], [ASKER.x, 0.85, ASKER.z + 0.25], 0.55, 560);
        record.visible = false;
        ctx.sound('coin');
        ctx.sound('yes');
        ctx.burst(asker.group, 'confetti', 26, 1.1, 0.9);
        coin.visible = true;
        asker.turnTo(ASKER.turn);
        asker.mood('happy');
        asker.act('cheer');
        ctx.say(asker, line(LINES.joy), 1900);
        ctx.tween(1300, k => { coin.position.set(ASKER.x, 1.12 + outBack(Math.min(1, k * 2)) * 0.26, ASKER.z); coin.rotation.y = k * 18; coin.scale.setScalar(clamp((1 - k) * 5, 0.01, 1)); });
        // Everything back behind the door.
        await walk(librarian, INSIDE.x, INSIDE.z, { speed: 1.4, face: 0 });
        light = 0;
        await tween(520, k => setDoor(1 - smooth(k)));
        ctx.sound('lock');
        await tween(400, k => { wheel.rotation.z = smooth(k) * Math.PI * 2; });
        await wait(250);
        settle();
    }

    async function refuse(line) {
        const { tween, wait, walk } = sequence();
        lampMode = 'no';
        ctx.sound('alarm');
        pc.screen.write('REFUSED', '#ff8a96');
        bouncer.mood('angry');
        await walk(bouncer, VAULT.x + 0.35, -2.3, { speed: 2.4, face: 0.2 });
        bouncer.act('shake');
        ctx.sound('no');
        ctx.say(bouncer, line(LINES.no), 2100);
        await wait(550);
        // The asker takes it well.
        asker.mood('shock');
        asker.act('slip');
        ctx.sound('slide');
        await tween(300, () => {});
        ctx.sound('thud');
        ctx.burst(asker.group, 'snow', 10, 0.7, 0.1);
        await wait(1150);
        asker.turnTo(ASKER.turn);
        asker.mood('sad');
        ctx.say(asker, line(LINES.beg), 1900);
        lampMode = 'wait';
        await walk(bouncer, BOUNCER.x, BOUNCER.z, { speed: 1.4, face: BOUNCER.turn });
        await wait(1000);
        settle();
    }

    // Not refused: a student key never searches the internal notes, so there is nothing to find.
    async function nothing(line) {
        const { tween, wait } = sequence();
        cranking = 1;
        pc.screen.write('SEARCHING');
        ctx.sound('reel');
        await tween(800, k => { drawer.position.z = CABINET.z + 0.27 + Math.sin(k * Math.PI) * 0.3; });
        cranking = 0;
        pc.screen.write('NOTHING\nFOUND', '#ffd36b');
        ctx.sound('womp', { vol: 0.7 });
        bouncer.act('shake');
        ctx.say(bouncer, line(LINES.none), 2200);
        asker.mood('bored');
        weed.visible = true;
        await tween(2300, k => {
            weed.position.set(lerp(-1.8, 1.8, k), 0.15 + Math.abs(Math.sin(k * 15)) * 0.16, -0.68);
            weed.rotation.z = -k * 24;
            weed.scale.setScalar(clamp(Math.min(k, 1 - k) * 12, 0.01, 1));
        });
        weed.visible = false;
        asker.turnTo(ASKER.turn);
        asker.mood('sad');
        ctx.say(asker, 'Was that a tumbleweed?', 1700);
        await wait(1400);
        settle();
    }

    dress();
    settle();
    ctx.on(e => {
        settle();
        if (e.action === 'role') { model.role = e.role; change(); return; }
        const n = turn++, line = (list) => list[n % list.length];
        busy = true;
        ctx.sound('hop');
        asker.act('hop');
        asker.turnTo(1.1);
        ctx.say(asker, e.text, 2300);
        const { wait } = sequence();
        wait(850).then(() => (e.open ? allow(line) : e.needs === 'internal' ? nothing(line) : refuse(line)));
    });

    /* ---------- Things to click that are not buttons ---------- */
    let knocks = 0;
    ctx.clickable(door, {
        cursor: 'knock',
        onClick() {
            ctx.sound('bonk', { pitch: 0.6 });
            ctx.tween(350, k => { alarm.rotation.z = Math.sin(k * 25) * 0.12 * (1 - k); });
            if (!busy) ctx.tween(500, k => { if (!busy) wheel.rotation.z = Math.sin(k * 14) * 0.25 * (1 - k); });
            ctx.say(door, LINES.knock[knocks++ % LINES.knock.length], 2000);
            if (!busy) bouncer.mood('angry', 1500);
        },
    });
    ctx.clickable(mincer, { cursor: 'crank', onClick() { ctx.sound('reel'); crankAt += 9; ctx.burst(jar, 'bubble', 10, 0.7, 0.4); ctx.say(jar, 'Fresh meaning, minced daily.', 1700); } });
    ctx.clickable(jar, { cursor: 'shake', onClick() { ctx.sound('bubble'); ctx.tween(500, k => { jar.rotation.z = Math.sin(k * 24) * 0.2 * (1 - k); }); ctx.burst(jar, 'bubble', 8, 0.7, 0.4); } });
    ctx.clickable(drawer, { cursor: 'open', onClick() { ctx.sound('clack'); if (!busy) ctx.tween(900, k => { if (!busy) drawer.position.z = CABINET.z + 0.27 + Math.sin(k * Math.PI) * 0.34; }); ctx.say(drawer, 'Filed under F, for fish.', 1700); } });
    ctx.clickable(pc, { cursor: 'poke', onClick() { ctx.sound('key'); ctx.sound('beep', { pitch: 1.4 }); ctx.tween(350, k => { pc.rotation.z = Math.sin(k * 22) * 0.05 * (1 - k); }); if (!busy) { const m = run; pc.screen.write('HEHE'); ctx.wait(1100).then(() => { if (m === run && !busy) pc.screen.write('ASK ME'); }); } } });
    ctx.clickable(helper, { cursor: 'poke', onClick() { ctx.sound('squawk', { pitch: 1.6 }); ctx.tween(450, k => { helper.position.y = 1.24 + Math.sin(k * Math.PI) * 0.26; helper.rotation.y = smooth(k) * Math.PI * 2; }); ctx.say(helper, 'I am the local part.', 1700); } });

    /* ---------- Idle life ---------- */
    let clock = 0, idleAt = 5200, idle = 0;
    // The asker tries it on.
    async function sneak() {
        const { wait, walk } = sequence();
        await walk(asker, 0, -1.85, { speed: 0.55, face: Math.PI });
        bouncer.mood('angry', 1600);
        bouncer.turnTo(-0.9);
        ctx.say(bouncer.head, 'Ahem.', 1500);
        asker.act('hop');
        asker.mood('shock', 1200);
        await wait(700);
        await walk(asker, ASKER.x, ASKER.z, { speed: 1.5, face: ASKER.turn });
        bouncer.turnTo(BOUNCER.turn);
    }
    const GAGS = [
        () => sneak(),
        () => { ctx.sound('bonk', { pitch: 0.6, vol: 0.12 }); ctx.tween(600, k => { if (!busy) wheel.rotation.z = Math.sin(k * 14) * 0.2 * (1 - k); }); ctx.say(door, LINES.knock[knocks++ % LINES.knock.length], 2000); },
        () => { bouncer.act('nod'); asker.act('shiver'); },
        () => { crankAt += 6; ctx.burst(jar, 'bubble', 4, 0.4, 0.4); },
        () => { asker.act('dance'); asker.mood('happy', 2200); bouncer.act('shake'); },
        () => { ctx.tween(1400, k => { if (!busy) drawer.position.z = CABINET.z + 0.27 + Math.sin(k * Math.PI) * 0.22; }); },
    ];

    function update(dt, now) {
        librarian.group.visible = open > 0.03;
        librarian.group.position.y = librarian.group.position.z < front + 0.08 ? 0.14 : ease(librarian.group.position.y, 0.05, 10, dt);
        beam.material.opacity = ease(beam.material.opacity, light * 0.85, 7, dt);
        beam.visible = beam.material.opacity > 0.01;
        crankAt += cranking * dt * 16;
        crank.rotation.x = ease(crank.rotation.x, crankAt, 9, dt);
        siren.material.color.set(lampMode === 'yes' ? C.aurora : lampMode === 'no' ? (Math.sin(now / 60) > 0 ? 0xff4655 : 0xffd0d4) : 0xffd36b);
        siren.scale.setScalar(lampMode === 'no' ? 1.2 + Math.sin(now / 60) * 0.25 : 1);
        hand.rotation.z = -now / 9000;
        const lively = 1 + cranking * 2.5;
        dotHome.forEach(([x, y, z, p], i) => {
            spot.position.set(x + Math.sin(now / 900 * lively + p) * 0.02, y + Math.sin(now / 700 * lively + p * 2) * 0.03, z);
            spot.scale.setScalar(1 + Math.sin(now / 300 + p) * 0.25 + cranking * 0.4);
            spot.updateMatrix();
            dots.setMatrixAt(i, spot.matrix);
        });
        dots.instanceMatrix.needsUpdate = true;
        clock += dt * 1000;
        if (busy) idleAt = clock + 4500;
        else if (clock > idleAt) { idleAt = clock + 7000 + Math.random() * 4000; GAGS[idle++ % GAGS.length](); }
    }

    return {
        update,
        steps: [[CABINET.x, 1.0, CABINET.z + 0.35, 4, -84], [JAR.x, 0.26, JAR.z, 4, 30], [VAULT.x, 0.7, INSIDE.z, -44, 40], [VAULT.x, VAULT.y + r + 0.26, front, 42, -58], [1.56, 1.0, -2.8, -10, -34]],
    };
}

export default { size, wall: 0x5a4c96, pitch: 0.13, build };
