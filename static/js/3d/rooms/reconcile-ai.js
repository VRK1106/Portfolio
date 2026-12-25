/* ReconcileAI: an accounts office run by penguins. An invoice drops onto a see-saw, a guard stamps it
   with a pogo stamp, and it ends up in the ledger or on the desk of a very tired penguin. The demo on
   the page decides which; this only acts it out. */

import {
    BAKED_GLOSS, C, CircleGeometry, G, InstancedMesh, MeshBasicMaterial, Object3D, PlaneGeometry,
    bake, clamp, drawn, ease, gloss, glow, lerp, mesh, outBack, pivot, rng, sign, smooth,
} from '3d/kit';
import { desk, pushButton } from '3d/props';

const size = { w: 4.1, h: 2.6, d: 3.4 };
const LINE = -2.0;                       // the invoices travel along this z
const SAW = { x: -1.15, y: 0.46, arm: 0.5, rest: 0.2 };
const STAMP = { x: 0.12, y: 0.55, z: -2.76 };
const BELT_Y = 0.52;
const AGENT_X = 0.8;
const BOOK = { x: 1.5, y: 0.98, z: -2.62 };
const PILE = { x: 0.72, z: -0.82, max: 16, sheet: 0.045 };

const LINES = {
    good: ['It balances! I may cry.', 'Level. Nobody breathe.', 'Look at that. Maths!'],
    tax: ['The sums! THE SUMS!', 'Tax does not add uuuup!', 'I have always hated maths!'],
    gstin: ['Letter 14 is not a Z. Nice try.', 'This GSTIN is mostly wishes.', 'I have eaten better numbers.'],
    twin: ['We have met. Twice.', 'I am seeing double.', 'One of you is a photocopy.'],
    paper: ['We are different people!', 'Never seen him before.', 'He is copying ME.'],
    agent: ['I have tools and I will use them.', 'Magnifier says yes.', 'Checked it twice. For fun.'],
    review: ['Another one. Lovely.', 'I was about to go home.', 'Put it with its friends.', 'Do these things breed?', 'My coffee has given up too.', 'I count sheep. They are invoices.'],
};

/* An invoice with a face: feet, a sheet and a drawing that changes with its mood. */
function invoice() {
    const face = drawn(256, 320, () => {});
    const front = mesh(new PlaneGeometry(0.44, 0.55), new MeshBasicMaterial({ map: face }), 0, 0.345, 0.026);
    front.castShadow = false;
    const group = pivot(0, 0, 0, bake([
        [G.box(0.46, 0.57, 0.04), 0xfffaf0, [0, 0.345, 0]],
        ...[-0.1, 0.1].map(x => [G.ball(1, 10), C.beak, [x, 0.03, 0.05], [0, 0, 0], [0.07, 0.035, 0.1]]),
    ]), front);
    group.draw = (number, mood, stamp) => {
        const g = face.image.getContext('2d');
        g.fillStyle = '#fffaf0'; g.fillRect(0, 0, 256, 320);
        g.fillStyle = '#24508a'; g.fillRect(0, 0, 256, 62);
        g.fillStyle = '#ffffff'; g.font = '800 40px "JetBrains Mono", monospace'; g.textAlign = 'center'; g.textBaseline = 'middle';
        g.fillText(number, 128, 33);
        g.fillStyle = '#c9d3dd';
        [[226, 170], [250, 204], [274, 130]].forEach(([y, w]) => g.fillRect(26, y, w, 11));
        g.fillStyle = mood === 'worried' ? '#e5484d' : '#2f9e6b'; g.fillRect(182, 270, 50, 19);
        // Eyes, then a mouth.
        g.strokeStyle = '#16202c'; g.lineWidth = 8; g.lineCap = 'round';
        [84, 172].forEach((x, i) => {
            if (mood === 'dizzy') { [[-17, -17, 17, 17], [17, -17, -17, 17]].forEach(([a, b, c, d]) => { g.beginPath(); g.moveTo(x + a, 118 + b); g.lineTo(x + c, 118 + d); g.stroke(); }); return; }
            if (mood === 'happy') { g.beginPath(); g.arc(x, 126, 21, Math.PI * 1.1, Math.PI * 1.9); g.stroke(); return; }
            g.fillStyle = '#16202c'; g.beginPath(); g.ellipse(x, 116, 17, 23, 0, 0, 7); g.fill();
            g.fillStyle = '#ffffff'; g.beginPath(); g.arc(x + 6, 107, 7, 0, 7); g.fill();
            if (mood === 'worried') { const s = i ? 1 : -1; g.beginPath(); g.moveTo(x - 20 * s, 74); g.lineTo(x + 18 * s, 86); g.stroke(); }
        });
        g.beginPath();
        if (mood === 'worried' || mood === 'dizzy') g.arc(128, 194, 24, Math.PI * 1.15, Math.PI * 1.85); else g.arc(128, 160, 27, Math.PI * 0.12, Math.PI * 0.88);
        g.stroke();
        if (stamp) {
            const ink = stamp === 'BLOCKED' ? '#d62f3a' : '#12915a';
            g.save(); g.translate(128, 236); g.rotate(-0.2);
            g.fillStyle = 'rgba(255, 250, 240, .92)'; g.fillRect(-116, -36, 232, 72);
            g.strokeStyle = ink; g.lineWidth = 9; g.strokeRect(-116, -36, 232, 72);
            g.fillStyle = ink; g.font = '800 48px "JetBrains Mono", monospace'; g.fillText(stamp, 0, 4);
            g.restore();
        }
        face.needsUpdate = true;
    };
    return group;
}

function build(ctx) {
    const back = -size.d;
    const HALF = Math.PI / 2;

    // Where the invoices come from: a pipe out of the back wall.
    const pipeX = SAW.x + SAW.arm;
    const pipe = pivot(pipeX, 0, 0, bake([
        [G.rod(0.27, 0.62, 18), 0x3f9d7a, [0, 1.93, LINE]], [G.ball(0.28, 16), 0x3f9d7a, [0, 2.2, LINE]],
        [G.rod(0.27, 1.4, 18), 0x3f9d7a, [0, 2.2, LINE - 0.7], [HALF, 0, 0]],
        [G.rod(0.34, 0.12, 20), 0x57d69a, [0, 1.6, LINE]], [G.rod(0.33, 0.1, 20), 0x57d69a, [0, 2.2, back + 0.06], [HALF, 0, 0]],
    ], BAKED_GLOSS));
    const pipeTag = sign(0.6, 0.17, { bg: '#0b1a2c', color: '#eaf8ff', size: 0.62, font: 'Bricolage Grotesque' }).write('INVOICES');
    pipeTag.position.set(0, 1.95, LINE + 0.285);
    pipe.add(pipeTag);
    ctx.add(pipe);

    // The see-saw: an accountant on one end, the invoice on the other.
    ctx.add(bake([[G.cone(0.32, SAW.y, 4), C.beak, [SAW.x, SAW.y / 2, LINE], [0, Math.PI / 4, 0]], [G.slab(0.72, 0.05, 0.66, 0.02), 0x25384a, [SAW.x, 0.025, LINE]]]));
    const plank = pivot(SAW.x, SAW.y, LINE, bake([
        [G.slab(1.36, 0.07, 0.5, 0.03), C.coral, [0, 0.02, 0]], [G.rod(0.06, 0.54, 12), 0xe9eef2, [0, 0, 0], [HALF, 0, 0]],
        ...[-1, 1].map(s => [G.slab(0.4, 0.03, 0.44, 0.015), 0xfff2c4, [s * SAW.arm, 0.065, 0]]),
    ], BAKED_GLOSS));
    ctx.add(plank);

    // The belt, with slats that move, and the slide for anything a person must look at.
    ctx.add(bake([
        [G.slab(1.5, 0.12, 0.56, 0.05), 0x25384a, [0.46, BELT_Y - 0.07, LINE]],
        ...[-0.2, 1.1].flatMap(x => [-0.2, 0.2].map(z => [G.box(0.07, BELT_Y - 0.1, 0.07), 0x6f87a3, [x, (BELT_Y - 0.1) / 2, LINE + z]])),
        ...[-0.29, 0.29].map(z => [G.box(1.5, 0.05, 0.03), C.beak, [0.46, BELT_Y - 0.02, LINE + z]]),
        [G.slab(0.52, 0.04, 0.86, 0.02), C.sky, [0.62, 0.36, -1.38], [0.34, -0.16, 0]],
        ...[-1, 1].map(s => [G.slab(0.04, 0.1, 0.86, 0.02), 0xe9eef2, [0.62 + s * 0.26, 0.39, -1.38], [0.34, -0.16, 0]]),
    ]));
    const slats = bake(Array.from({ length: 9 }, (_, i) => [G.box(0.03, 0.012, 0.5), 0x5a7896, [-0.18 + i * 0.16, BELT_Y - 0.006, LINE]]));
    slats.castShadow = false;
    ctx.add(slats);

    // Boxes to stand on, and the tools on the wall.
    ctx.add(bake([
        [G.slab(0.82, STAMP.y, 0.56, 0.04), 0x24508a, [STAMP.x, STAMP.y / 2, STAMP.z]], [G.box(0.83, 0.06, 0.57), C.beak, [STAMP.x, STAMP.y - 0.09, STAMP.z]],
        [G.slab(0.6, 0.42, 0.5, 0.04), C.wood, [AGENT_X, 0.21, STAMP.z]], [G.box(0.61, 0.05, 0.51), C.plank, [AGENT_X, 0.34, STAMP.z]],
        [G.slab(0.98, 0.56, 0.05, 0.03), 0xe0b070, [AGENT_X - 0.02, 2.08, back + 0.05]],
        [G.box(0.06, 0.34, 0.04), 0xe9eef2, [0.5, 2.05, back + 0.1], [0, 0, 0.3]], [G.ring(0.07, 0.028, 4.6, 12), 0xe9eef2, [0.44, 2.25, back + 0.1], [0, 0, 2]],
        [G.slab(0.22, 0.34, 0.05, 0.02), 0x33506a, [0.78, 2.08, back + 0.1]], [G.box(0.16, 0.07, 0.02), C.aurora, [0.78, 2.18, back + 0.13]],
        ...[0, 1, 2, 3, 4, 5].map(i => [G.box(0.04, 0.04, 0.02), i === 5 ? C.red : 0xffffff, [0.725 + (i % 3) * 0.055, 2.09 - Math.floor(i / 3) * 0.07, back + 0.13]]),
        [G.box(0.05, 0.42, 0.03), C.violet, [1.02, 2.08, back + 0.1], [0, 0, -0.25]], [G.box(0.3, 0.05, 0.03), C.violet, [1.06, 1.9, back + 0.1], [0, 0, -0.25]],
    ]));

    // The confidence dial.
    const DIAL = { x: 1.58, y: 1.86 };
    const dial = pivot(DIAL.x, DIAL.y, back + 0.05, bake([
        [new CircleGeometry(0.4, 26, -0.12, Math.PI + 0.24), 0xe9eef2, [0, 0, 0.01]],
        ...[[C.green, 0], [C.beak, 1], [C.red, 2]].map(([c, i]) => [new CircleGeometry(0.34, 10, i * Math.PI / 3 + 0.02, Math.PI / 3 - 0.04), c, [0, 0, 0.02]]),
        [new CircleGeometry(0.15, 16, 0, Math.PI), 0xe9eef2, [0, 0, 0.03]],
    ]));
    const needle = pivot(0, 0, 0.05, bake([[G.box(0.035, 0.32, 0.02), C.ink, [0, 0.14, 0]], [G.ball(0.05, 10), C.ink]]));
    const dialTag = sign(0.62, 0.17, { bg: '#0b1a2c', color: '#eaf8ff', size: 0.62, font: 'Bricolage Grotesque' }).write('HOW SURE?');
    dialTag.position.set(0, -0.15, 0.03);
    dial.add(needle, dialTag);
    ctx.add(dial);

    // The ledger: a huge book on a stand. Its pages say what is in it.
    const page = (s) => {
        const text = sign(0.4, 0.46, { bg: '#fffaf0', color: '#16324a', size: 0.34, font: 'Bricolage Grotesque', px: 320 });
        text.position.set(s * 0.215, 0, 0.032);
        return Object.assign(pivot(0, 0, 0, bake([[G.slab(0.45, 0.54, 0.03, 0.012), C.red, [s * 0.225, 0, -0.01]], [G.slab(0.42, 0.5, 0.04, 0.012), 0xfffaf0, [s * 0.215, 0, 0.01]]]), text), { text });
    };
    const pages = [page(-1), page(1)];
    const book = pivot(BOOK.x, BOOK.y, BOOK.z, ...pages);
    book.rotation.x = -0.5;
    ctx.add(book, bake([[G.rod(0.09, 0.8, 12), C.plank, [BOOK.x, 0.42, BOOK.z - 0.1]], [G.rod(0.26, 0.06, 18), C.bark, [BOOK.x, 0.03, BOOK.z - 0.1]], [G.slab(0.8, 0.04, 0.4, 0.02), C.plank, [BOOK.x, 0.8, BOOK.z - 0.08], [1.07, 0, 0]]]));

    // The review desk: a pile, a cold coffee and a counter.
    const table = desk(0.92, 0.4, 0.42);
    table.position.set(1.42, 0, -0.56);
    const mug = pivot(1.72, 0.4, -0.55, bake([[G.rod(0.08, 0.15, 14), 0x7fd8ff, [0, 0.075, 0]], [G.rod(0.066, 0.01, 14), C.bark, [0, 0.15, 0]], [G.ring(0.045, 0.014), 0x7fd8ff, [0.09, 0.08, 0]]], BAKED_GLOSS));
    const count = sign(0.86, 0.19, { bg: '#0b1a2c', color: '#ffd36b', size: 0.62, font: 'Bricolage Grotesque' });
    count.position.set(1.42, 0.27, -0.34);
    ctx.add(table, mug, count);
    const sheets = new InstancedMesh(G.box(0.46, 0.034, 0.56), gloss(0xfffaf0), PILE.max);
    sheets.castShadow = false;
    sheets.receiveShadow = true;
    const rand = rng(8), spot = new Object3D();
    for (let i = 0; i < PILE.max; i++) {
        spot.position.set((rand() - 0.5) * 0.09, 0.09 + i * PILE.sheet, (rand() - 0.5) * 0.09);
        spot.rotation.set((rand() - 0.5) * 0.07, (rand() - 0.5) * 0.9, (rand() - 0.5) * 0.07);
        spot.updateMatrix();
        sheets.setMatrixAt(i, spot.matrix);
    }
    sheets.computeBoundingSphere(); // while all of them count, so clicks always find the pile
    const pile = pivot(0, 0, 0, sheets);
    const corner = pivot(PILE.x, 0, PILE.z, bake([[G.slab(0.6, 0.07, 0.66, 0.02), C.plank, [0, 0.035, 0]]]), pile);
    ctx.add(corner);

    // Buttons at the front edge.
    [['good', 'GOOD', C.green], ['total', 'SUMS', C.beak], ['gstin', 'GSTIN', C.coral], ['duplicate', 'TWIN', C.violet], ['reset', 'RESET', C.sky]]
        .forEach(([action, label, color], i) => pushButton(ctx, { x: -1.74 + i * 0.44, z: -0.3, action, label, color, height: 0.32, size: 0.95 }));

    /* ---------- The staff ---------- */
    const accountant = ctx.penguin({
        parent: plank, x: -SAW.arm, y: 0.08, turn: 0.35, size: 0.6, wear: ['glasses', ['bowtie', C.red]],
        onPoke(bird, n) { sawKick += 3.4; ctx.sound('boing'); bird.mood('shock', 900); ctx.say(bird, ['Do not rock the accounts!', 'I weigh the truth. And fish.', 'Whoa! Whoa! Whoa!'][n % 3]); },
    });
    const lens = pivot(0.02, 0.1, 0.12, bake([[G.ring(0.2, 0.035), C.gold], [G.rod(0.035, 0.34, 10), C.plank, [0, -0.36, 0]]], BAKED_GLOSS), mesh(new CircleGeometry(0.19, 22), glow(0xbfefff, { transparent: true, opacity: 0.35 })));
    lens.visible = false;
    accountant.hands.add(lens);

    // The stamp and its guard move as one: it is a pogo stick.
    const pogo = pivot(STAMP.x, STAMP.y, STAMP.z, bake([
        [G.slab(0.66, 0.05, 0.54, 0.02), C.red, [0, 0.025, 0]], [G.slab(0.72, 0.13, 0.6, 0.05), C.wood, [0, 0.115, 0]],
        [G.rod(0.045, 0.5, 12), 0xe9eef2, [0, 0.42, 0.19]], [G.rod(0.04, 0.4, 12), C.red, [0, 0.66, 0.19], [0, 0, HALF]],
        ...[-1, 1].map(s => [G.ball(0.06, 10), C.red, [s * 0.2, 0.66, 0.19]]),
    ], BAKED_GLOSS));
    ctx.add(pogo);
    const guard = ctx.penguin({
        parent: pogo, y: 0.18, z: -0.09, size: 0.56, wear: ['police'],
        onPoke(bird, n) { hopStamp(); ctx.say(bird, ['Boing. I mean: halt.', 'This stamp has no brakes.', 'Rules are rules. Boing.'][n % 3]); },
    });
    const agent = ctx.penguin({ x: AGENT_X, y: 0.42, z: STAMP.z, size: 0.56, wear: ['headset', 'apron'], lines: LINES.agent });
    const lookingGlass = bake([[G.ring(0.15, 0.03), C.gold, [0.2, 0.2, 0.05]], [G.rod(0.03, 0.26, 8), C.plank, [0.2, -0.07, 0.05]]], BAKED_GLOSS);
    agent.hands.add(lookingGlass);
    const reviewer = ctx.penguin({
        x: 1.42, z: -0.98, size: 0.62, wear: ['nightcap'],
        onPoke(bird, n) { bird.act(['shake', 'nod', 'shiver'][n % 3]); ctx.say(bird, model.pile ? LINES.review[n % LINES.review.length] : ['Hm? I was checking my eyelids.', 'No pile. Do not jinx it.', 'Shh. It is so quiet.'][n % 3]); },
    });

    /* ---------- The invoice, its twin and the handcuffs ---------- */
    const papers = [invoice(), invoice()];
    const cuffs = bake([-1, 1].flatMap(s => [[G.ring(0.075, 0.02, Math.PI * 2, 14), C.steel, [s * 0.1, 0.2, 0.06], [0, 0.4, 0]], [G.ring(0.03, 0.011, Math.PI * 2, 8), C.steel, [s * 0.02, 0.2, 0.06]]]), BAKED_GLOSS);
    const load = pivot(0, 0, 0, ...papers, cuffs);
    ctx.add(load);
    const show = (number, mood, stamp) => papers.forEach(p => p.draw(number, mood, stamp));

    /* ---------- State ---------- */
    const start = ctx.state();
    const model = { ledger: start ? start.ledger : 1, pile: 0 };
    let run = 0, busy = false, riding = false, turn = 0;
    let tilt = SAW.rest, tiltGoal = SAW.rest, sawKick = 0;     // the see-saw is a spring
    let dialGoal = 0.5, dialAt = 0.5, beltSpeed = 0, hopping = false;

    const setPile = (n) => { sheets.count = Math.min(n, PILE.max); count.write(n ? `TO CHECK: ${n}` : 'ALL CLEAR'); };
    const setBook = (n) => pages.forEach((p, i) => p.text.write(n > i ? `DEMO/04${i + 1}\nOK` : '...'));
    const setPages = (open) => { pages[0].rotation.y = (1 - open) * 1.5; pages[1].rotation.y = -(1 - open) * 1.5; };
    const tired = () => (model.pile === 0 ? 'sleep' : model.pile < 5 ? 'bored' : 'sad');

    // Puts everything where the model says it belongs, whatever was going on.
    function settle() {
        run++;
        busy = riding = hopping = false;
        load.visible = false;
        load.scale.set(1, 1, 1);
        load.rotation.set(0, 0, 0);
        lens.visible = false;
        tiltGoal = SAW.rest; dialGoal = 0.5; beltSpeed = 0;
        pogo.position.set(STAMP.x, STAMP.y, STAMP.z);
        pogo.rotation.set(0, 0, 0);
        [accountant, guard, agent, reviewer].forEach(b => b.stop());
        accountant.group.position.set(-SAW.arm, 0.08, 0);
        accountant.group.rotation.y = 0.35;
        accountant.turnTo(0.35);
        [accountant, guard, agent].forEach(b => b.mood(''));
        reviewer.mood(tired());
        mug.rotation.z = 0;
        setPile(model.pile);
        setBook(model.ledger);
        setPages(1);
    }

    // A sequence stops dead the moment a newer event starts.
    function sequence() {
        const mine = run;
        const live = (promise) => new Promise(ok => promise.then(v => { if (mine === run) ok(v); }));
        return {
            tween: (ms, step, easing) => live(ctx.tween(ms, k => { if (mine === run) step(k); }, easing)),
            wait: (ms) => live(ctx.wait(ms)),
        };
    }

    // One jump of the stamp: in place, or onto the invoice and back.
    async function hopStamp() {
        if (busy || hopping) return;
        hopping = true;
        const { tween } = sequence();
        ctx.sound('boing', { pitch: 0.9, vol: 0.6 });
        await tween(480, k => { pogo.position.y = STAMP.y + Math.sin(k * Math.PI) * 0.4; pogo.rotation.z = Math.sin(k * Math.PI * 2) * 0.12; });
        ctx.sound('thud', { vol: 0.5 });
        hopping = false;
    }

    async function play(e) {
        const { tween, wait } = sequence();
        const n = turn++, line = (list) => list[n % list.length];
        const twin = e.found.includes('DUPLICATE_INVOICE'), sums = e.found.includes('TAX_ARITHMETIC_MISMATCH');
        busy = true;
        // One sheet, or two in handcuffs.
        papers[1].visible = cuffs.visible = twin;
        papers.forEach((p, i) => { p.position.x = twin ? (i ? -0.22 : 0.22) : 0; p.scale.setScalar(twin ? 0.9 : 1.15); });
        show(e.number, 'plain');
        load.visible = true;
        reviewer.mood(tired());

        // Out of the pipe and onto the see-saw.
        ctx.sound('whoosh', { pitch: 1.2 });
        ctx.tween(260, k => { pipe.scale.x = pipe.scale.z = 1 + Math.sin(k * Math.PI) * 0.12; pipe.position.z = (pipe.scale.z - 1) * -LINE; });
        const seat = SAW.y + 0.08 + Math.sin(tilt) * SAW.arm;
        await tween(360, k => { load.position.set(pipeX, lerp(1.55, seat, k * k), LINE); load.scale.set(1, 1.15 - k * 0.15, 1); });
        riding = true;
        ctx.sound('thud', { pitch: sums ? 0.7 : 1.2, vol: 0.7 });
        if (sums) {
            // Much heavier than it says it is.
            tiltGoal = -0.4; sawKick = -7;
            show(e.number, 'worried');
            ctx.sound('boing', { pitch: 1.4 });
            accountant.mood('shock');
            accountant.act('spin', 1100);
            ctx.say(accountant, line(LINES.tax), 2000);
            const fly = (up) => accountant.group.position.set(-SAW.arm - up * 0.4, 0.08 + up, 0); // straight up, though the plank leans
            await tween(560, k => fly((1 - (1 - k) ** 2) * 0.95));
            await tween(480, k => fly((1 - k * k) * 0.95));
            ctx.sound('bonk');
            sawKick = 4;
            accountant.mood('dizzy');
            await wait(450);
        } else {
            tiltGoal = 0; sawKick = -2.5;
            await wait(420);
            if (e.ok) {
                ctx.sound('ding');
                show(e.number, 'happy');
                accountant.mood('happy');
                accountant.act('cheer');
                ctx.say(accountant, line(LINES.good), 1900);
                await wait(700);
            } else {
                // A closer look through the big magnifier.
                accountant.turnTo(1.25);
                lens.visible = true;
                ctx.sound('pop');
                await tween(320, k => lens.scale.setScalar(Math.max(0.01, k)), outBack);
                await wait(250);
                show(e.number, 'worried');
                accountant.mood('shock');
                ctx.sound('no');
                ctx.say(accountant, line(twin ? LINES.twin : LINES.gstin), 2000);
                if (twin) await tween(700, k => { load.rotation.y = Math.sin(k * 26) * 0.12 * (1 - k); }); else await tween(700, k => { load.position.x = pipeX; papers[0].position.x = Math.sin(k * 60) * 0.02 * (1 - k); });
                if (twin) ctx.say(load, line(LINES.paper), 1700);
                await wait(twin ? 900 : 250);
                accountant.mood('bored');
            }
        }

        // A hop to the belt, and along to the stamp.
        riding = false;
        lens.visible = false;
        accountant.turnTo(0.35);
        tiltGoal = SAW.rest; sawKick = 2;
        ctx.sound('hop');
        const from = load.position.clone();
        load.rotation.z = 0;
        await tween(380, k => { load.position.set(lerp(from.x, STAMP.x - 0.2, k), lerp(from.y, BELT_Y, k) + Math.sin(k * Math.PI) * 0.35, LINE); });
        beltSpeed = 0.55;
        await tween(320, k => { load.position.x = STAMP.x - 0.2 * (1 - k); });
        beltSpeed = 0;

        // The stamp jumps on it.
        guard.mood(e.ok ? 'happy' : 'angry');
        ctx.sound('boing', { pitch: 0.8 });
        const flat = 0.16;
        await tween(430, k => {
            pogo.position.z = lerp(STAMP.z, LINE, smooth(k));
            pogo.position.y = lerp(STAMP.y, BELT_Y + 0.66 * flat, k ** 3) + Math.sin(k * Math.PI) * 0.62;
            if (k > 0.86) load.scale.y = lerp(1, flat, (k - 0.86) / 0.14);
        });
        ctx.sound('stamp');
        ctx.sound('thud', { vol: 0.6 });
        ctx.burst(load, e.ok ? 'confetti' : 'snow', 12, 0.8, 0.1);
        show(e.number, e.ok ? 'happy' : 'dizzy', e.ok ? 'PASSED' : 'BLOCKED');
        await wait(170);
        await tween(420, k => {
            pogo.position.z = lerp(LINE, STAMP.z, smooth(k));
            pogo.position.y = lerp(BELT_Y + 0.66 * flat, STAMP.y, k) + Math.sin(k * Math.PI) * 0.6;
            load.scale.y = lerp(flat, 1, outBack(Math.min(1, k * 1.6)));
        });
        ctx.sound('thud', { vol: 0.35 });
        load.scale.y = 1;

        if (e.ok) {
            // Past the agent and the dial, into the book.
            beltSpeed = 0.7;
            await tween(700, k => { load.position.x = lerp(STAMP.x, AGENT_X - 0.3, smooth(k)); });
            beltSpeed = 0;
            agent.mood('happy');
            agent.act('push');
            ctx.say(agent, line(LINES.agent), 1700);
            ctx.sound('ding', { pitch: 1.3, vol: 0.6 });
            dialGoal = 0.93;
            await wait(750);
            ctx.sound('hop', { pitch: 1.2 });
            const at = load.position.clone();
            await tween(560, k => {
                load.position.set(lerp(at.x, BOOK.x, k), lerp(at.y, BOOK.y - 0.16, k) + Math.sin(k * Math.PI) * 0.55, lerp(at.z, BOOK.z + 0.18, k));
                load.rotation.x = -k * 0.5;
                load.scale.setScalar(1 - k * 0.35);
            });
            load.visible = false;
            ctx.sound('clack', { pitch: 0.6 });
            await tween(170, k => setPages(1 - k));
            setBook(model.ledger);
            ctx.sound('yes');
            ctx.burst(book, 'confetti', 26, 1.1, 0.2);
            await tween(420, setPages, outBack);
            [accountant, guard, agent].forEach(b => b.act('cheer'));
            await wait(1500);
        } else {
            // Down the slide, onto the pile.
            beltSpeed = 0.7;
            await tween(420, k => { load.position.x = lerp(STAMP.x, 0.54, smooth(k)); });
            beltSpeed = 0;
            dialGoal = 0.1;
            reviewer.mood('shock');
            ctx.sound('slide');
            const top = 0.09 + Math.min(model.pile - 1, PILE.max - 1) * PILE.sheet;
            await tween(620, k => {
                load.position.set(lerp(0.54, PILE.x, k), lerp(BELT_Y, top, k * k) + Math.sin(k * Math.PI) * 0.12, lerp(LINE, PILE.z + 0.26, k));
                load.rotation.x = -smooth(k) * (HALF - 0.02);
            });
            ctx.sound('paper');
            ctx.sound('thud', { pitch: 1.4, vol: 0.4 });
            load.visible = false;
            setPile(model.pile);
            ctx.tween(300, k => { pile.scale.y = 1 - Math.sin(k * Math.PI) * 0.12; });
            reviewer.mood(tired());
            reviewer.act(model.pile % 5 === 0 ? 'bonk' : 'shake');
            if (model.pile % 5 === 0) ctx.sound('womp', { vol: 0.6 });
            ctx.say(reviewer, LINES.review[(model.pile - 1) % LINES.review.length], 2300);
            await wait(1500);
        }
        settle();
    }

    async function clear() {
        const { tween, wait } = sequence(), had = sheets.count;
        busy = true;
        ctx.sound('whoosh');
        ctx.burst(corner, 'snow', 10 + had, 1.3, 0.3);
        await tween(380, k => { pile.position.y = k * k * 1.2; pile.rotation.y = k * 5; pile.scale.setScalar(Math.max(0.01, 1 - k)); });
        pile.position.y = 0; pile.rotation.y = 0; pile.scale.setScalar(1);
        settle();
        reviewer.mood('happy', 2600);
        reviewer.act('cheer');
        ctx.sound('cheer', { vol: 0.7 });
        ctx.say(reviewer, ['Clean desk! So this is peace.', 'Free! Until the next button.', 'Quick, turn off the lights.'][turn++ % 3], 2300);
        await wait(10);
    }

    ctx.on(e => {
        pile.position.y = 0; pile.rotation.y = 0; pile.scale.setScalar(1);
        settle();
        if (e.action === 'reset') {
            const had = model.pile;
            model.ledger = 1; model.pile = 0;
            settle();
            setPile(had);
            clear();
            return;
        }
        if (e.ok) model.ledger++; else model.pile++;
        play(e);
    });
    settle();

    /* ---------- Things to click that are not buttons ---------- */
    let flips = 0;
    ctx.clickable(plank, { cursor: 'wobble', onClick() { sawKick += 4; ctx.sound('boing'); accountant.mood('shock', 900); } });
    ctx.clickable(dial, { cursor: 'flick', onClick() { dialAt = 1.25; ctx.sound('reel'); ctx.say(agent, ['Hey! I had that calibrated.', 'I am 100% sure you did that.'][flips++ % 2], 1800); } });
    ctx.clickable(book, {
        cursor: 'read',
        onClick() { ctx.sound('paper'); const m = run; ctx.tween(420, k => { if (m === run) setPages(1 - Math.sin(k * Math.PI) * 0.7); }); ctx.say(book, model.ledger > 1 ? 'Two entries. A thriller.' : 'One entry. Gripping stuff.', 1900); },
    });
    ctx.clickable(pipe, { cursor: 'knock', onClick() { ctx.sound('clack', { pitch: 0.5 }); ctx.tween(400, k => { pipe.rotation.z = Math.sin(k * 30) * 0.02 * (1 - k); }); ctx.burst(plank, 'snow', 6, 0.5, 1); } });
    ctx.clickable(corner, { cursor: 'poke', onClick() { ctx.sound('paper'); ctx.tween(380, k => { pile.rotation.z = Math.sin(k * 22) * 0.05 * (1 - k); }); ctx.say(reviewer, model.pile ? 'Please do not feed the pile.' : 'Lovely, empty, perfect floor.', 1800); } });
    ctx.clickable(mug, { cursor: 'sip', onClick() { ctx.sound('bubble'); ctx.tween(500, k => { mug.rotation.z = Math.sin(k * Math.PI) * 0.5; }); reviewer.mood('shock', 1200); ctx.say(reviewer, 'That is my last coffee.', 1700); } });

    /* ---------- Idle life ---------- */
    let idleAt = 5000, idle = 0, clock = 0;
    // A quiet aside: the bubble hangs on the head, so there is no squawk.
    const mutter = (bird, text) => { bird.talk(700); ctx.say(bird.head, text, 2200); };
    const GAGS = [
        () => { if (!model.pile) { ctx.sound('snore', { vol: 0.12 }); mutter(reviewer, 'Zzz... carry the one... zzz'); } else reviewer.act('shiver'); },
        () => hopStamp(),
        () => { sawKick = 2.6; accountant.mood('shock', 900); },
        () => { agent.act('spin'); agent.mood('happy', 1500); },
        () => { mutter(guard, 'Nothing to stamp. My feet itch.'); hopStamp(); },
        () => { dialAt += 0.35; agent.act('nod'); },
    ];

    function update(dt, now) {
        // The see-saw springs toward where the weights want it.
        sawKick += ((tiltGoal - tilt) * 70 - sawKick * 5) * dt;
        tilt = clamp(tilt + sawKick * dt, -0.44, 0.44);
        plank.rotation.z = tilt;
        if (riding) {
            load.position.set(SAW.x + Math.cos(tilt) * SAW.arm - Math.sin(tilt) * 0.08, SAW.y + 0.08 + Math.sin(tilt) * SAW.arm, LINE);
            load.rotation.z = tilt;
        }
        dialAt = ease(dialAt, dialGoal + Math.sin(now / 420) * 0.025, 5, dt);
        needle.rotation.z = lerp(HALF, -HALF, dialAt);
        slats.position.x = (slats.position.x + beltSpeed * dt) % 0.16;
        // Both flippers on the handlebar.
        guard.arms.forEach((a, i) => { a.rotation.x = -1.25; a.rotation.z = (i ? 1 : -1) * 0.1; });
        clock += dt * 1000;
        if (busy) idleAt = clock + 4500;
        else if (clock > idleAt) { idleAt = clock + 6000 + Math.random() * 4000; GAGS[idle++ % GAGS.length](); }
    }

    return {
        update,
        steps: [[pipeX, 1.62, LINE + 0.3, -46, -30], [STAMP.x, 0.95, STAMP.z + 0.3, -52, 40], [AGENT_X, 1.05, STAMP.z + 0.2, -8, -84], [DIAL.x, DIAL.y, back + 0.15, -6, -72], [1.42, 0.5, -0.5, -16, 32]],
    };
}

export default { size, wall: 0xa04f43, pitch: 0.13, build };
