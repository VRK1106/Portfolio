/* ShellSense: one giant keyboard, two penguins for hands. Whatever is typed on the page shows up on the
   big bar; the demo sorts it. A phrase rule sends it straight to the cannon, the classifier has to think,
   and a guard with a mallet handles the rest. */

import {
    BAKED_GLOSS, BufferAttribute, BufferGeometry, C, CircleGeometry, Color, G, InstancedMesh, MeshBasicMaterial, Object3D, PlaneGeometry,
    bake, clamp, drawn, ease, gloss, glow, lerp, mesh, outBack, outBounce, pivot, rng, sign, smooth,
} from '3d/kit';
import { lampBall, pushButton } from '3d/props';

const size = { w: 3.9, h: 2.4, d: 3 };
const HALF = Math.PI / 2;
const PITCH = 0.3, TILT = 0.17, KEY_TOP = 0.15;
const BAR = { x: 0, y: 1.17, w: 2.5, h: 0.64 };
const GUARD = { x: -1.58, z: -2.4, turn: 0.5 };
const FIRER = { x: 1.12, z: -2.42, turn: -0.3 };

// Every key: what it types, its row, its first column and how many columns it takes.
const KEYS = [];
['1234567890<', 'qwertyuiop+', 'asdfghjkl-*', 'zxcvbnm./()'].forEach((row, r) => [...row].forEach((ch, c) => KEYS.push({ ch, r, c, w: 1 })));
KEYS.push({ ch: '%', r: 4, c: 0, w: 1 }, { ch: '=', r: 4, c: 1, w: 1 }, { ch: ' ', r: 4, c: 2, w: 6 }, { ch: 'enter', r: 4, c: 8, w: 3 });
KEYS.forEach(k => { k.x = (k.c + k.w / 2 - 5.5) * PITCH; k.z = -(4.5 - k.r) * PITCH; k.down = 0; k.lift = 0; });
const keyFor = (ch) => Math.max(0, KEYS.findIndex(k => k.ch === ch.toLowerCase()) >= 0 ? KEYS.findIndex(k => k.ch === ch.toLowerCase()) : KEYS.length - 2);
const ENTER = KEYS.length - 1, BACKSPACE = 10;

const LINES = {
    ok: ['Done, by cannon!', 'Next request, please.', 'Boom. Sorted.', 'I love my job.'],
    asks: ['Hold it. I need a yes first.', 'Are you sure? I always ask.', 'Not without your yes.'],
    no: ['Nope. Bonk.', 'Not on my keyboard.', 'I waited all day for that.', 'Mallet says no.'],
    zero: ['Nobody divides by zero here!', 'Zero on the loose! Stand back!'],
    empty: ['It is blank. Like my mind.', 'You have to ask for something.'],
};

function build(ctx) {
    const back = -size.d;

    /* ---------- The keyboard ---------- */
    const board = pivot(0, 0.05, -0.5);
    board.rotation.x = TILT;
    board.add(bake([
        [G.slab(3.46, 0.12, 1.66, 0.05), 0x20444a, [0, 0.0, -0.75]], [G.slab(3.36, 0.03, 1.56, 0.02), 0x12292e, [0, 0.055, -0.75]],
        ...[-1, 1].map(s => [G.slab(0.22, 0.3, 0.2, 0.04), 0x20444a, [s * 1.5, -0.14, -1.46]]),
    ]));
    ctx.add(board);
    const caps = new InstancedMesh(G.slab(PITCH - 0.03, 0.1, PITCH - 0.03, 0.035), gloss(0xffffff), KEYS.length);
    caps.castShadow = false;
    caps.receiveShadow = true;
    caps.frustumCulled = false;
    const tint = new Color(), spot = new Object3D();
    const colorOf = ({ ch }) => (ch === 'enter' ? C.coral : ch === '<' ? C.violet : /[0-9]/.test(ch) ? 0xa6e6ff : /[a-z ]/.test(ch) ? 0xfdf6e6 : C.gold);
    KEYS.forEach((k, i) => caps.setColorAt(i, tint.set(colorOf(k))));
    // All the letters share one texture and one mesh; each key owns four corners of it.
    const CELL = 128, ACROSS = 8, DOWN = 6;
    const letters = drawn(ACROSS * CELL, DOWN * CELL, (g) => {
        g.fillStyle = '#0c2a33'; g.textAlign = 'center'; g.textBaseline = 'middle';
        KEYS.forEach(({ ch, w }, i) => {
            const text = { enter: 'ENTER', '<': '←', ' ': '' }[ch] ?? ch.toUpperCase();
            g.save();
            g.translate((i % ACROSS + 0.5) * CELL, (Math.floor(i / ACROSS) + 0.54) * CELL);
            if (w > 1) g.scale(1 / 2.6, 1);
            g.font = `800 ${w > 1 ? 84 : 100}px "Bricolage Grotesque", sans-serif`;
            g.fillText(text, 0, 0);
            g.restore();
        });
    });
    const corners = new Float32Array(KEYS.length * 12), uvs = new Float32Array(KEYS.length * 8), faces = [];
    KEYS.forEach((k, i) => {
        const u = (i % ACROSS) / ACROSS, v = 1 - (Math.floor(i / ACROSS) + 1) / DOWN;
        uvs.set([u, v, u + 1 / ACROSS, v, u + 1 / ACROSS, v + 1 / DOWN, u, v + 1 / DOWN], i * 8);
        faces.push(i * 4, i * 4 + 1, i * 4 + 2, i * 4, i * 4 + 2, i * 4 + 3);
    });
    const letterGeo = new BufferGeometry();
    letterGeo.setAttribute('position', new BufferAttribute(corners, 3));
    letterGeo.setAttribute('uv', new BufferAttribute(uvs, 2));
    letterGeo.setIndex(faces);
    const legend = mesh(letterGeo, new MeshBasicMaterial({ map: letters, transparent: true, depthWrite: false }));
    legend.castShadow = legend.receiveShadow = false;
    legend.frustumCulled = false;
    board.add(caps, legend);
    function placeKey(k, i) {
        const y = KEY_TOP - 0.05 - k.down * 0.065 + k.lift * 0.025, hw = k.w > 1 ? 0.3 : 0.115, hd = 0.115;
        spot.position.set(k.x, y, k.z);
        spot.scale.set((k.w * PITCH - 0.03) / (PITCH - 0.03), 1, 1);
        spot.updateMatrix();
        caps.setMatrixAt(i, spot.matrix);
        const t = y + 0.052;
        corners.set([k.x - hw, t, k.z + hd, k.x + hw, t, k.z + hd, k.x + hw, t, k.z - hd, k.x - hw, t, k.z - hd], i * 12);
    }
    KEYS.forEach(placeKey);

    /* ---------- The bar on the wall ---------- */
    const view = drawn(1024, 262, () => {});
    const glass = mesh(new PlaneGeometry(BAR.w, BAR.h), new MeshBasicMaterial({ map: view }), 0, 0, 0.05);
    const caret = mesh(new PlaneGeometry(0.035, 0.2), glow(0xe8f4ff), 0, 0.13, 0.056);
    glass.castShadow = caret.castShadow = false;
    const bar = pivot(BAR.x, BAR.y, back + 0.06, bake([[G.slab(BAR.w + 0.16, BAR.h + 0.16, 0.1, 0.07), 0xe9f3f2, [0, 0, -0.01]], [G.slab(0.5, 0.05, 0.12, 0.02), C.beak, [0, -BAR.h / 2 - 0.07, 0.02]]], BAKED_GLOSS), glass, caret);
    ctx.add(bar);
    let drawnKey = '';
    // Long lines keep their end, where the typing happens.
    const fit = (text, n) => (text.length > n ? `…${text.slice(1 - n)}` : text);
    function show(text, note, ink) {
        const key = `${text}|${note}|${ink}`;
        if (key === drawnKey) return;
        drawnKey = key;
        const g = view.image.getContext('2d');
        g.fillStyle = '#05131f'; g.fillRect(0, 0, 1024, 262);
        g.textBaseline = 'middle'; g.textAlign = 'left';
        g.font = '700 82px "JetBrains Mono", monospace';
        g.fillStyle = '#6dffb0'; g.fillText('>', 34, 80);
        g.fillStyle = text ? '#e8f4ff' : '#5d7c92'; g.fillText(fit(text, 18) || (note ? '' : 'type a request'), 104, 80);
        caret.position.x = -BAR.w / 2 + ((104 + g.measureText(fit(text, 18)).width + 14) / 1024) * BAR.w;
        g.font = `700 ${note.length > 16 ? 68 : 88}px "JetBrains Mono", monospace`;
        g.fillStyle = ink || '#6dffb0'; g.fillText(fit(note, 22), 34, 190);
        view.needsUpdate = true;
    }

    /* ---------- The pipeline above it: parsers, classifier, confidence dial ---------- */
    const LINE_Y = 1.98, wallZ = back + 0.1;
    // In the order the app tries them. A kind that is not here has no rule, so it goes on to the classifier.
    const PARSERS = ['FILES', 'CLEAN', 'TIMER', 'CONVERT', 'MATHS'];
    const RULE = { files: 0, cleanup: 1, timers: 2, zones: 3, units: 3, maths: 4 };
    const parserX = (i) => -1.66 + i * 0.4;
    const BRAIN = { x: 0.68 }, DIAL = { x: 1.32, y: 1.9 };
    ctx.add(bake([
        [G.rod(0.035, 3.1, 10), 0xe9f3f2, [-0.13, LINE_Y, wallZ - 0.04], [0, 0, HALF]], [G.rod(0.035, 1.4, 10), 0xe9f3f2, [1.68, 1.28, wallZ - 0.04]],
        ...PARSERS.map((_, i) => [G.slab(0.36, 0.4, 0.12, 0.05), [C.coral, C.green, C.violet, 0x5b93e8, C.beak][i], [parserX(i), LINE_Y, wallZ]]),
        [G.rod(0.2, 0.07, 20), 0xe9f3f2, [BRAIN.x, LINE_Y - 0.22, wallZ + 0.04]],
        [new CircleGeometry(0.36, 26, -0.12, Math.PI + 0.24), 0xe9f3f2, [DIAL.x, DIAL.y, wallZ + 0.01]],
        ...[C.green, C.beak, C.red].map((c, i) => [new CircleGeometry(0.31, 10, i * Math.PI / 3 + 0.02, Math.PI / 3 - 0.04), c, [DIAL.x, DIAL.y, wallZ + 0.02]]),
    ]));
    const parsers = PARSERS.map((name, i) => {
        const tag = sign(0.33, 0.13, { bg: '#0b1a2c', color: '#eaf8ff', size: 0.62, font: 'Bricolage Grotesque' }).write(name);
        tag.position.set(parserX(i), LINE_Y - 0.08, wallZ + 0.066);
        const lamp = lampBall(0.05, 0x3d5a63, parserX(i), LINE_Y + 0.08, wallZ + 0.08);
        ctx.add(tag, lamp);
        return lamp;
    });
    const needle = pivot(DIAL.x, DIAL.y, wallZ + 0.05, bake([[G.box(0.03, 0.29, 0.02), C.ink, [0, 0.13, 0]], [G.ball(0.045, 10), C.ink]]));
    const dialTag = sign(0.52, 0.14, { bg: '#0b1a2c', color: '#eaf8ff', size: 0.62, font: 'Bricolage Grotesque' }).write('HOW SURE?');
    dialTag.position.set(DIAL.x, DIAL.y - 0.13, wallZ + 0.04);
    // The classifier is a jar of balls that cannot sit still.
    const rand = rng(21);
    const ideas = Array.from({ length: 11 }, (_, i) => ({ a: rand() * 6.3, r: 0.05 + rand() * 0.08, y: rand(), c: [C.coral, C.beak, C.green, C.sky, C.violet][i % 5] }));
    const thoughts = new InstancedMesh(G.ball(0.045, 8), gloss(0xffffff), ideas.length);
    thoughts.castShadow = false;
    thoughts.frustumCulled = false;
    ideas.forEach((t, i) => thoughts.setColorAt(i, tint.set(t.c)));
    const dome = mesh(G.ball(0.23, 18), glow(0xd6fbff, { transparent: true, opacity: 0.25, depthWrite: false }), 0, 0, 0);
    dome.castShadow = false;
    const brain = pivot(BRAIN.x, LINE_Y + 0.03, wallZ + 0.12, thoughts, dome);
    const packet = lampBall(0.075, 0x6dffb0, 0, LINE_Y, wallZ + 0.16);
    ctx.add(needle, dialTag, brain, packet);

    /* ---------- The cannon that delivers answers ---------- */
    const barrel = pivot(1.62, 0.34, -2.38, bake([
        [G.lathe([[0, -0.2], [0.15, -0.18], [0.19, -0.05], [0.15, 0.2], [0.17, 0.48], [0.21, 0.52], [0.15, 0.53], [0.12, 0.4]], 22), C.coral, [0, 0, 0]],
        [G.ring(0.165, 0.025), C.gold, [0, 0.12, 0], [HALF, 0, 0]], [G.ring(0.18, 0.025), C.gold, [0, 0.42, 0], [HALF, 0, 0]],
    ], BAKED_GLOSS));
    barrel.rotation.z = 0.45;
    barrel.rotation.x = 0.25;
    ctx.add(barrel, bake([
        ...[-0.17, 0.17].flatMap(z => [[G.rod(0.2, 0.07, 18), C.wood, [1.64, 0.2, -2.38 + z], [HALF, 0, 0]], [G.rod(0.06, 0.09, 10), C.gold, [1.64, 0.2, -2.38 + z], [HALF, 0, 0]]]),
        [G.slab(0.42, 0.1, 0.24, 0.03), C.plank, [1.64, 0.22, -2.38]],
    ]));

    // One button per kind of task, in front of the keyboard. Each press asks for the next example.
    [
        { action: 'files', label: 'FILES', color: C.coral }, { action: 'zones', label: 'TIME', color: 0x5b93e8 },
        { action: 'timers', label: 'TIMER', color: C.violet }, { action: 'cleanup', label: 'CLEAN', color: C.green },
        { action: 'windows', label: 'PC', color: C.red }, { action: 'units', label: 'UNITS', color: C.sky }, { action: 'maths', label: 'MATHS', color: C.beak },
    ].forEach((b, i) => pushButton(ctx, { ...b, x: (i - 3) * 0.44, z: -0.24, height: 0.24, size: 0.92 }));

    /* ---------- The hands, the guard and the gunner ---------- */
    const hand = (x, z, wear, lines) => {
        const bird = ctx.penguin({
            parent: board, x, y: KEY_TOP, z, size: 0.46, wear: [wear],
            onPoke(b, n) { b.act(['spin', 'laugh', 'shake'][n % 3]); b.mood('happy', 1400); ctx.say(b, lines[n % lines.length]); },
        });
        return { bird, x, z, y: KEY_TOP, hop: 0 };
    };
    const hands = [
        hand(-0.75, -0.75, ['beanie', C.red], ['I am the left hand.', 'Do you know how far Q is?', 'I type with my feet.']),
        hand(0.75, -0.75, ['beanie', C.sky], ['I am the right hand.', 'P is a long way from home.', 'He never does the space bar.']),
    ];
    const guard = ctx.penguin({
        ...GUARD, size: 0.68, wear: ['police'],
        onPoke(bird, n) { if (!busy) swing(0.9); ctx.sound('whoosh'); ctx.say(bird, ['I read everything. With this.', 'Requests in, nonsense out.', 'Want to see my mallet trick?'][n % 3]); },
    });
    const mallet = pivot(0.1, 0, 0.02, bake([[G.rod(0.035, 0.66, 10), C.wood, [0, 0.3, 0]], [G.rod(0.17, 0.4, 18), C.red, [0, 0.66, 0], [HALF, 0, 0]], [G.rod(0.18, 0.06, 18), C.gold, [0, 0.66, 0.15], [HALF, 0, 0]], [G.rod(0.18, 0.06, 18), C.gold, [0, 0.66, -0.15], [HALF, 0, 0]]], BAKED_GLOSS));
    const extinguisher = pivot(0.05, -0.1, 0.06, bake([[G.pill(0.13, 0.26), C.red, [0, 0.1, 0]], [G.rod(0.05, 0.1, 10), 0x25384a, [0, 0.36, 0]], [G.box(0.05, 0.04, 0.2), 0x25384a, [0, 0.41, 0.03]], [G.cone(0.06, 0.18, 10), 0x25384a, [0, 0.33, 0.2], [-HALF, 0, 0]]], BAKED_GLOSS));
    guard.hands.add(mallet, extinguisher);
    const gunner = ctx.penguin({
        ...FIRER, size: 0.58, wear: ['goggles', ['scarf', C.beak]],
        onPoke(bird, n) { bird.act('hop'); bird.mood('happy', 1400); ctx.say(bird, ['I press the big button. That is it.', 'It is loaded with confetti. I hope.', 'Stand in front. It is fine.'][n % 3]); },
    });

    // What a refused message turns into, and smoke or foam.
    const wreck = sign(1.5, 0.27, { bg: '#e5484d', color: '#ffffff', size: 0.6 });
    wreck.material.side = 2;
    ctx.add(wreck);
    const PUFFS = 16, puffPaint = glow(0xffffff, { transparent: true, opacity: 0.92 });
    const puffs = new InstancedMesh(G.ball(0.1, 10), puffPaint, PUFFS);
    puffs.castShadow = false;
    puffs.frustumCulled = false;
    ctx.add(puffs);
    const puffAt = (fn) => { for (let i = 0; i < PUFFS; i++) { fn(spot, i); spot.updateMatrix(); puffs.setMatrixAt(i, spot.matrix); } puffs.instanceMatrix.needsUpdate = true; };

    /* ---------- State ---------- */
    const start = ctx.state();
    const model = { text: start ? start.typed : '', note: '', ink: '' };
    let run = 0, busy = false, turn = 0, sureGoal = 0.5, sureAt = 0.5, thinking = 0, stirred = 0, wander = 1500, clock = 0, idleAt = 6000, idle = 0;

    function settle() {
        run++;
        busy = false;
        sureGoal = 0.5; thinking = 0;
        packet.visible = wreck.visible = puffs.visible = extinguisher.visible = false;
        mallet.visible = true;
        guard.hands.rotation.set(0, 0, 0);
        guard.halt().stop().mood('');
        guard.group.position.set(GUARD.x, 0, GUARD.z);
        guard.group.rotation.y = GUARD.turn;
        guard.turnTo(GUARD.turn);
        gunner.stop().mood('');
        hands.forEach(h => h.bird.stop().mood(''));
        parsers.forEach(l => l.material.color.set(0x3d5a63));
        bar.rotation.z = 0; bar.position.y = BAR.y;
        barrel.position.set(1.62, 0.34, -2.38);
        show(model.text, model.note, model.ink);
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

    // A key goes down, and the nearer hand jumps on it.
    function tap(i, loud = 1) {
        const k = KEYS[i];
        k.down = 1;
        const h = hands[k.w > 1 ? (Math.abs(hands[0].x - k.x) < Math.abs(hands[1].x - k.x) ? 0 : 1) : k.x < 0 ? 0 : 1];
        h.x = k.x; h.z = k.z; h.hop = 1;
        if (loud) ctx.sound('key', { pitch: 0.8 + k.c * 0.04, vol: loud });
    }
    const swing = (power) => { const m = run; return ctx.tween(520, k => { if (m === run) guard.hands.rotation.x = k < 0.45 ? -smooth(k / 0.45) * 0.8 : k < 0.62 ? lerp(-0.8, power, (k - 0.45) / 0.17) : lerp(power, 0, smooth((k - 0.62) / 0.38)); }); };
    const shakeBar = (much) => { const m = run; ctx.tween(520, k => { if (m === run) bar.rotation.z = Math.sin(k * 34) * much * (1 - k); }); };

    async function play(e, before) {
        const { tween, wait } = sequence();
        const n = turn++, line = (list) => list[n % list.length];
        busy = true;
        // Type it out, unless the visitor already did.
        const typed = e.typed;
        if (typed !== before && typed) {
            let done = 0;
            await tween(clamp(typed.length * 95, 300, 1500), k => {
                const upTo = Math.min(typed.length, Math.ceil(k * typed.length));
                if (upTo > done) { tap(keyFor(typed[upTo - 1])); done = upTo; show(typed.slice(0, done), ''); }
            });
        }
        show(typed, '');
        // Both hands on Enter.
        hands.forEach((h, i) => { h.x = KEYS[ENTER].x + (i ? 0.24 : -0.24); h.z = KEYS[ENTER].z; h.hop = 1.6; });
        await wait(230);
        KEYS[ENTER].down = 1.3;
        ctx.sound('clack', { pitch: 0.7 });
        ctx.sound('thud', { vol: 0.5 });
        if (!typed.trim()) {
            ctx.sound('no');
            show(typed, model.note, model.ink);
            guard.act('shake');
            ctx.say(guard, line(LINES.empty), 2000);
            await wait(1500);
            settle();
            return;
        }
        // Up the pipe, past the parsers, as far as the one whose rule fits. No rule: on to the classifier and its dial.
        const stop = RULE[e.kind] ?? PARSERS.length, ruled = stop < PARSERS.length;
        const goal = ruled ? parserX(stop) : BRAIN.x;
        packet.visible = true;
        packet.material.color.set(C.aurora);
        let lit = -1;
        await tween(180 + (goal + 1.9) * 240, k => {
            packet.position.x = lerp(-1.9, goal, k);
            const i = Math.min(stop, PARSERS.length - 1, Math.floor((packet.position.x - parserX(0) + 0.2) / 0.4));
            if (i <= lit) return;
            if (lit >= 0) parsers[lit].material.color.set(0x3d5a63);
            lit = i;
            parsers[i].material.color.set(0xffd36b);
            ctx.sound('tick', { pitch: 0.8 + i * 0.15 });
        });
        if (ruled) {
            parsers[stop].material.color.set(C.aurora);
            ctx.sound('ding', { vol: 0.5 });
            await wait(260);
        } else {
            parsers[lit].material.color.set(0x3d5a63);
            thinking = 1;
            ctx.sound('bubble');
            await wait(420);
            thinking = 0;
            sureGoal = e.sure === null ? 0.06 : e.sure / 100;
            await tween(300, k => { packet.position.x = lerp(BRAIN.x, DIAL.x, k); });
            await wait(250);
        }
        packet.visible = false;
        if (e.asks) await askFirst(wait, line);
        else if (e.ok) await deliver(tween, wait, line);
        else if (e.zero) await foam(tween, wait, line);
        else await whack(tween, wait, line, typed);
        settle();
    }

    // Anything that cannot be taken back waits for a yes: no cannon, and the guard stands in the way.
    async function askFirst(wait, line) {
        ctx.sound('alarm', { vol: 0.4 });
        show(model.text, model.note, model.ink);
        guard.mood('angry');
        guard.act('nod');
        gunner.mood('shock');
        gunner.act('shake');
        ctx.say(guard, line(LINES.asks), 2300);
        await wait(2400);
    }

    async function deliver(tween, wait, line) {
        gunner.act('push');
        ctx.sound('click');
        await wait(260);
        ctx.sound('cannon', { vol: 0.7 });
        ctx.sound('tada');
        show(model.text, model.note, model.ink);
        ctx.burst(barrel, 'confetti', 34, 1.5, 0.5);
        ctx.burst(bar, 'confetti', 22, 1.1, 0);
        ctx.say(gunner, line(LINES.ok), 1900);
        gunner.mood('happy');
        guard.mood('happy');
        hands.forEach(h => { h.bird.mood('happy'); h.bird.act('cheer'); });
        ctx.tween(260, k => { bar.position.y = BAR.y + Math.sin(k * Math.PI) * 0.05; });
        await tween(420, k => { barrel.position.set(1.62 + (1 - k) * 0.1 * Math.min(1, k * 12), 0.34, -2.38); }, outBack);
        gunner.act('cheer');
        guard.act('nod');
        await wait(1500);
    }

    async function whack(tween, wait, line, text) {
        // The guard hops over and hits the message off the bar.
        guard.mood('angry');
        guard.turnTo(HALF);
        ctx.sound('alarm', { vol: 0.6 });
        hands.forEach(h => h.bird.mood('shock'));
        gunner.mood('shock');
        const hit = swing(0.75);
        ctx.sound('throw', { pitch: 0.7 });
        await tween(270, k => { guard.group.position.set(GUARD.x + k * 0.22, Math.sin(k * HALF) * 0.5, GUARD.z); });
        ctx.sound('bonk');
        ctx.sound('crash', { vol: 0.5 });
        shakeBar(0.09);
        ctx.burst(bar, 'snow', 14, 1.1, 0);
        show('', model.note, model.ink);
        wreck.write(fit(text, 18));
        wreck.visible = true;
        wreck.scale.setScalar(1);
        const fall = tween(900, k => {
            wreck.position.set(0.1 + k * 0.2, lerp(BAR.y + 0.12, 0.5, outBounce(k)), back + 0.2 + smooth(Math.min(1, k * 1.6)) * 0.66);
            wreck.rotation.set(-k * 0.35, 0, -0.5 * Math.sin(Math.min(1, k * 1.4) * HALF));
        });
        await tween(260, k => { guard.group.position.set(GUARD.x + (1 - k) * 0.22, Math.cos(k * HALF) * 0.5, GUARD.z); });
        ctx.sound('thud');
        ctx.say(guard, line(LINES.no), 2000);
        await Promise.all([hit, fall]);
        guard.turnTo(GUARD.turn);
        guard.act('nod');
        await wait(700);
        await tween(260, k => wreck.scale.setScalar(Math.max(0.01, 1 - k)));
        ctx.sound('pop');
        wreck.visible = false;
        show(model.text, model.note, model.ink);
        await wait(700);
    }

    async function foam(tween, wait, line) {
        // The bar smokes, then disappears under foam.
        const wild = rng(turn);
        const spots = Array.from({ length: PUFFS }, () => [wild() * 2.2 - 1.1, wild() * 0.5 - 0.25, wild()]);
        puffPaint.color.set(0x8796a3);
        puffs.visible = true;
        ctx.sound('alarm');
        show(model.text, '!?', '#ff8a96');
        shakeBar(0.04);
        [gunner, ...hands.map(h => h.bird)].forEach(b => { b.mood('shock'); b.act('shiver'); });
        await tween(900, k => puffAt((o, i) => {
            const [x, , p] = spots[i], q = (k * 1.6 + p) % 1;
            o.position.set(x * 0.8 + Math.sin(q * 5 + p * 9) * 0.06, BAR.y + 0.1 + q * 0.75, back + 0.22 + p * 0.12);
            o.scale.setScalar(Math.sin(q * Math.PI) * 1.15 * Math.min(1, k * 4) + 0.001);
        }));
        mallet.visible = false;
        extinguisher.visible = true;
        guard.mood('angry');
        guard.turnTo(1.25);
        ctx.say(guard, line(LINES.zero), 2200);
        ctx.sound('splash', { pitch: 1.3 });
        ctx.sound('slide');
        puffPaint.color.set(0xffffff);
        await tween(850, k => puffAt((o, i) => {
            const [x, y, p] = spots[i], q = clamp(k * 1.9 - p * 0.9, 0, 1);
            o.position.set(lerp(GUARD.x + 0.35, x, q), lerp(0.55, BAR.y + y, q) + Math.sin(q * Math.PI) * 0.25, lerp(GUARD.z + 0.1, back + 0.2, q));
            o.scale.setScalar(q > 0 ? 0.4 + q * 1.5 : 0.001);
        }));
        show(model.text, model.note, model.ink);
        await wait(700);
        ctx.sound('bubble');
        await tween(700, k => puffAt((o, i) => { const [x, y] = spots[i]; o.position.set(x, BAR.y + y - k * k * 0.5, back + 0.2); o.scale.setScalar(Math.max(0.001, 1.9 * (1 - k))); }));
        await wait(500);
    }

    ctx.on(e => {
        const before = model.text;
        settle();
        model.text = e.typed;
        if (e.action === 'type') {
            // The page is being typed on: the bar follows at once, the hands do their best.
            model.note = model.ink = '';
            show(model.text, '');
            tap(e.typed.length < before.length ? BACKSPACE : keyFor(e.typed.slice(-1) || ' '));
            busy = false;
            idleAt = clock + 5000;
            return;
        }
        model.note = e.note;
        model.ink = e.asks || !e.typed.trim() ? '#ffd36b' : e.ok ? '#6dffb0' : '#ff8a96';
        play(e, before);
    });
    settle();

    /* ---------- Things to click that are not buttons ---------- */
    const cap = G.box(PITCH, 0.12, PITCH), unseen = new MeshBasicMaterial();
    KEYS.forEach((k, i) => {
        const hit = mesh(cap, unseen, k.x, KEY_TOP - 0.05, k.z);
        hit.scale.x = k.w;
        hit.visible = hit.castShadow = false; // never drawn, but the pointer still finds it
        board.add(hit);
        ctx.clickable(hit, {
            cursor: 'hop',
            onHover: (over) => { k.lift = over ? 1 : 0; },
            onClick() { tap(i); ctx.sound('pop', { pitch: 0.6 + (k.c + (4 - k.r) * 2) * 0.07, vol: 0.6 }); ctx.burst(hit, 'snow', 3, 0.4, 0.1); },
        });
    });
    ctx.clickable(barrel, { cursor: 'fire', onClick() { ctx.sound('cannon', { vol: 0.5 }); ctx.burst(barrel, 'confetti', 22, 1.3, 0.5); gunner.mood('shock', 1200); gunner.act('hop'); ctx.say(gunner, ['Hey! That is my one job!', 'Friendly fire!', 'We had one shot left. Had.'][stirred++ % 3], 1800); } });
    ctx.clickable(brain, { cursor: 'stir', onClick() { ctx.sound('bubble'); thinking = 1; const m = run; ctx.wait(900).then(() => { if (m === run && !busy) thinking = 0; }); ctx.say(brain, ['Let me think about fish.', 'I have eleven thoughts.', 'Stop shaking the brain.'][stirred++ % 3], 1700); } });
    ctx.clickable(bar, { cursor: 'tap', onClick() { ctx.sound('tick'); if (!busy) shakeBar(0.02); ctx.say(bar, 'Type on the page, I copy.', 1700); } });

    /* ---------- Idle life ---------- */
    const mutter = (bird, text) => { bird.talk(700); ctx.say(bird.head, text, 2200); };
    const GAGS = [
        () => { hands[0].bird.act('dance'); hands[1].bird.act('dance'); },
        () => { guard.mood('happy', 1600); swing(0.5); },
        () => { mutter(guard, 'Come on. Type something evil.'); },
        () => { gunner.act('nod'); sureAt += 0.3; },
        () => { tap(ENTER, 0); hands[1].bird.act('spin'); },
        () => { mutter(gunner, 'Fuse: checked. Eyebrows: gone.'); },
    ];

    function update(dt, now) {
        // Keys spring back; hands chase the last key they were given.
        KEYS.forEach((k, i) => { placeKey(k, i); k.down = k.down < 0.01 ? 0 : k.down * Math.exp(-7 * dt); });
        caps.instanceMatrix.needsUpdate = letterGeo.attributes.position.needsUpdate = true;
        hands.forEach((h, i) => {
            const p = h.bird.group.position, other = hands[1 - i];
            // Never both on the same spot.
            const x = Math.abs(h.x - other.x) < 0.36 && Math.abs(h.z - other.z) < 0.3 ? h.x + (i ? 0.18 : -0.18) : h.x;
            const dx = x - p.x;
            p.x = ease(p.x, clamp(x, -1.5, 1.5), 15, dt);
            p.z = ease(p.z, h.z, 15, dt);
            h.hop = Math.max(0, h.hop - dt * 5.5);
            p.y = KEY_TOP + Math.sin(Math.min(1, h.hop) * Math.PI) * 0.2 * Math.max(1, h.hop);
            h.bird.group.rotation.y = ease(h.bird.group.rotation.y, clamp(dx * 2, -0.9, 0.9), 10, dt);
            const flap = h.hop > 0 ? 1.2 : 0;
            h.bird.arms.forEach((a, s) => { a.rotation.z += (s ? 1 : -1) * flap; });
        });
        // The guard keeps a grip on whatever it holds.
        guard.arms.forEach(a => { a.rotation.x = -1.15 + guard.hands.rotation.x * 0.8; });
        sureAt = ease(sureAt, sureGoal + Math.sin(now / 420) * 0.025, 6, dt);
        needle.rotation.z = lerp(HALF, -HALF, sureAt);
        const fizz = thinking ? 7 : 1;
        ideas.forEach((t, i) => {
            t.a += dt * fizz * (0.5 + t.y);
            spot.position.set(Math.cos(t.a) * t.r * 1.15, (t.y - 0.6) * 0.2 + Math.abs(Math.sin(now / 500 + t.a * 2)) * (thinking ? 0.14 : 0.03), Math.sin(t.a) * t.r);
            spot.scale.setScalar(1);
            spot.updateMatrix();
            thoughts.setMatrixAt(i, spot.matrix);
        });
        thoughts.instanceMatrix.needsUpdate = true;
        caret.visible = !busy && !model.note && Math.sin(now / 190) > -0.2;
        // Between jobs the hands potter about, silently.
        clock += dt * 1000;
        if (busy) { idleAt = clock + 4500; wander = clock + 1200; return; }
        if (clock > wander) {
            wander = clock + 900 + Math.random() * 1500;
            const left = Math.random() < 0.5, near = KEYS.map((k, i) => i).filter(i => (KEYS[i].x < 0) === left && KEYS[i].w === 1 && KEYS[i].r > 0);
            tap(near[Math.floor(Math.random() * near.length)], 0);
        }
        if (clock > idleAt) { idleAt = clock + 7000 + Math.random() * 4000; GAGS[idle++ % GAGS.length](); }
    }

    return {
        update,
        steps: [[-0.6, 0.35, -1.1, -30, 34], [-1.2, LINE_Y, wallZ + 0.1, -10, -58], [BRAIN.x, LINE_Y, wallZ + 0.15, -8, -22], [DIAL.x, DIAL.y + 0.1, wallZ + 0.1, 12, 48], [1.55, 0.6, -2.35, -40, 26]],
    };
}

export default { size, wall: 0x2c7a6c, pitch: 0.13, build };
