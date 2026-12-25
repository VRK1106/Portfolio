/* colony.js — the landing scene: the penguins who run this website, on the tip of the iceberg.
   A DJ (the site's music), a queue for the diving board, a fisher, a sleeper and a developer who
   deploys on Fridays. Click the snow to throw some; they throw back. */

import {
    BAKED_GLOSS, C, CatmullRomCurve3, G, TorusGeometry, Vector3, bake, ball, box, clamp, cone, glow, lerp, mesh, outBack, pivot, rng, rod, sign, slab, smooth,
} from '3d/kit';
import { crate } from '3d/props';

const P = window.Portfolio;
export const DECK = 1.1; // the height they stand on; the sea is y = 0
const STAGE = DECK + 0.3;
const BOARD = 2.35;
const SPOTS = [[4.85, BOARD, -0.7], [3.75, BOARD, -0.7], [2.75, DECK, 0.05]]; // the queue: end of the board, behind it, on the ice

export function buildColony(ctx, ice, camera) {
    const pick = (list) => list[Math.floor(Math.random() * list.length)];
    const add = ctx.add;

    /* ---------- The set ---------- */
    // Stage for the DJ, with speakers, flags and two record decks.
    const wood = 0xb8763d;
    add(bake([
        [G.slab(3.1, 0.56, 1.5, 0.08), wood, [-0.35, DECK + 0.25, -1.35]],
        [G.slab(1.75, 0.66, 0.5, 0.06), 0x243b58, [-0.35, STAGE + 0.54, -0.95]],
        [G.slab(1.85, 0.07, 0.6, 0.03), 0xf6fbff, [-0.35, STAGE + 0.9, -0.95]],
        ...[-1.55, 0.85].flatMap(x => [
            [G.slab(0.72, 1.15, 0.5, 0.06), 0x2d3f56, [x, STAGE + 0.8, -1.3]],
            [G.rod(0.27, 0.05, 20), 0x101b2a, [x, STAGE + 0.58, -1.04], [Math.PI / 2, 0, 0]],
            [G.rod(0.15, 0.05, 18), 0x101b2a, [x, STAGE + 1.1, -1.04], [Math.PI / 2, 0, 0]],
        ]),
    ], BAKED_GLOSS));
    const cones = [-1.55, 0.85].map(x => { const c = cone(0.21, 0.12, C.beak, x, STAGE + 0.58, -0.99, 18); c.rotation.x = -Math.PI / 2; add(c); return c; });
    const records = [-0.75, 0.05].map(x => {
        const r = bake([[G.rod(0.2, 0.03, 22), 0x101b2a], [G.rod(0.07, 0.035, 14), C.coral], [G.box(0.05, 0.037, 0.02), 0xffffff, [0.13, 0, 0]]], BAKED_GLOSS);
        r.position.set(x, STAGE + 0.95, -0.93);
        return add(r);
    });
    const banner = sign(1.3, 0.34, { bg: '#ffb02e', color: '#1e1100', size: 0.56, font: 'Bricolage Grotesque', weight: 800 }).write('press play');
    banner.position.set(-0.35, STAGE + 0.55, -0.69);
    add(banner);
    const flags = [C.red, C.beak, C.aurora, C.sky, C.violet];
    add(bake([
        [G.rod(0.035, 2.5, 8), wood, [-2.2, STAGE + 1.2, -1.75]], [G.rod(0.035, 2.5, 8), wood, [1.5, STAGE + 1.2, -1.75]],
        ...Array.from({ length: 11 }, (_, i) => {
            const t = (i + 0.5) / 11, sag = Math.sin(t * Math.PI) * 0.42;
            return [G.cone(0.11, 0.24, 3), flags[i % 5], [lerp(-2.2, 1.5, t), STAGE + 2.24 - sag, -1.74], [Math.PI, 0, 0], [1, 1, 0.25]];
        }),
    ]));

    // The diving board.
    add(bake([
        ...[[3.2, -1.1], [3.2, -0.3], [3.85, -1.1], [3.85, -0.3]].map(([x, z]) => [G.rod(0.05, BOARD - 0.9, 8), 0xdfe9f0, [x, 0.9 + (BOARD - 0.9) / 2, z]]),
        ...[0, 1, 2, 3].map(i => [G.box(0.06, 0.05, 0.75), 0xdfe9f0, [3.16 - i * 0.1, DECK + 0.98 - i * 0.28, -0.7]]),
        [G.slab(1, 0.08, 1, 0.03), C.sky, [3.55, BOARD - 0.06, -0.7]],
    ]));
    const board = pivot(3.6, BOARD - 0.02, -0.7, slab(1.75, 0.06, 0.55, 0.03, C.red, 0.9, 0, 0));
    add(board);
    const warn = sign(0.92, 0.42, { bg: '#fff7e0', color: '#8c1429', size: 0.62, font: 'Bricolage Grotesque', weight: 800 }).write('no pushing');
    warn.position.set(3.55, DECK + 0.62, -0.17);
    add(warn);

    // The notice board that keeps score.
    let days = 0;
    const board2 = sign(1.35, 0.86, { bg: '#fff7e0', color: '#23201a', size: 0.5, font: 'Bricolage Grotesque', weight: 800 });
    const count = () => board2.write(`days without\nan incident: ${days}`);
    count();
    board2.position.set(0, 1.42, 0.05);
    add(pivot(-3.1, DECK - 0.1, -1.1, bake([[G.rod(0.05, 1.9, 8), wood, [-0.5, 0.95, 0]], [G.rod(0.05, 1.9, 8), wood, [0.5, 0.95, 0]], [G.slab(1.5, 1, 0.07, 0.03), wood, [0, 1.42, 0]]]), board2)).rotation.y = 0.28;
    let peace = 0;
    const incident = () => { peace = 0; if (days) { days = 0; count(); } };

    // A deckchair, a coder's desk and a bucket.
    add(bake([
        [G.slab(0.62, 0.05, 0.95, 0.02), C.coral, [-1.55, DECK + 0.32, 0.55], [0.12, 0.5, 0]],
        [G.slab(0.62, 0.05, 0.85, 0.02), C.coral, [-1.86, DECK + 0.62, 0], [1.05, 0.5, 0, 'YXZ']],
        ...[[-1.3, 0.95], [-1.72, 0.18]].map(([x, z]) => [G.box(0.72, 0.05, 0.05), wood, [x, DECK + 0.18, z], [0, 0.5, 0]]),
    ]));
    const desk = crate(0.4, C.wood);
    desk.position.set(0.5, DECK + 0.2, 0.8);
    const lid = sign(0.52, 0.32, { size: 0.52 }).write('npm install');
    lid.position.set(0, 0.2, 0.02);
    const laptop = pivot(0.5, DECK + 0.42, 0.78, bake([[G.slab(0.58, 0.03, 0.38, 0.01), 0xd6e2ea, [0, 0, -0.16]], [G.slab(0.58, 0.38, 0.03, 0.01), 0xd6e2ea, [0, 0.2, 0]]], BAKED_GLOSS), lid);
    laptop.rotation.y = desk.rotation.y = 0.35;
    add(desk, laptop);
    const bucket = bake([[G.rod(0.15, 0.3, 14, 0.19), C.sky, [0, 0.15, 0]], [G.ring(0.19, 0.02), 0xffffff, [0, 0.3, 0], [Math.PI / 2, 0, 0]], [G.ball(0.12, 10), C.steel, [0, 0.3, 0], [0, 0, 0.6], [1, 0.5, 0.4]]]);
    bucket.position.set(-3.55, DECK, 0.75);
    add(bucket);

    /* ---------- The crew ---------- */
    const at = (x, z, y = DECK) => ({ x, y, z });
    const tracks = new Set();
    const dj = ctx.penguin({
        ...at(-0.35, -1.42, STAGE + 0.22), wear: [['headphones', C.beak], 'shades'],
        onPoke(bird) {
            const s = P.sound;
            if (!s) return;
            if (!s.on) { s.set(true); ctx.say(bird, 'Finally. One, two, squawk!'); } else ctx.say(bird, `Next up: ${s.next()}`, 3000);
            tracks.add(s.tune);
            if (tracks.size === 3) P.unlock('band');
            bird.act('spin');
            birds.forEach(b => { if (!b.busy && b !== sleeper) b.act('dance'); });
        },
    });
    const coder = ctx.penguin({
        ...at(-0.02, 0.62), turn: 0.35, size: 0.76, wear: ['glasses', ['beanie', C.violet]],
        onPoke: deploy,
    });
    const fisher = ctx.penguin({ ...at(-3.15, 1.05), turn: -0.75, size: 0.8, wear: [['cap', C.green], ['scarf', C.beak]], onPoke: fish });
    const sleeper = ctx.penguin({ ...at(-1.72, 0.32, DECK + 0.3), turn: 0.5, size: 0.72, wear: ['nightcap'], watch: false, onPoke: wake });
    sleeper.mood('sleep');
    sleeper.group.rotation.x = -0.5;
    const queue = [
        ctx.penguin({ x: SPOTS[0][0], y: SPOTS[0][1], z: SPOTS[0][2], turn: 0.55, size: 0.78, wear: ['goggles'], onPoke: push }),
        ctx.penguin({ x: SPOTS[1][0], y: SPOTS[1][1], z: SPOTS[1][2], turn: 0.55, size: 0.78, wear: ['lifering'], onPoke: push }),
        ctx.penguin({ x: SPOTS[2][0], y: SPOTS[2][1], z: SPOTS[2][2], turn: 0.4, size: 0.78, wear: [['cap', C.coral]], onPoke: push }),
    ];
    const slider = ctx.penguin({ x: -2.2, y: 4.3, z: -2.9, size: 0.72, wear: [['scarf', C.aurora]], lines: ['Again! Again!', 'Did you see that? Did you?', 'I have no brakes.'] });
    const birds = [dj, coder, fisher, ...queue, slider];

    /* ---------- The diving board: somebody always gets pushed ---------- */
    let diving = false, bounce = 0;
    const WAITING = ['It looks cold.', 'I left the oven on.', 'Is it deep? It looks deep.', 'You go first.', 'I am a penguin, not a fish.'];
    const FALLING = ['I was not REA', 'NOT THE BEAAAK', 'I regret evvverything', 'Tell my egg I love iiit', 'WHO DID THAAAT'];
    async function push() {
        if (diving) { ctx.sound('squawk', { pitch: 1.3 }); return; }
        diving = true;
        incident();
        const [diver, pusher, third] = queue;
        diver.look(null).mood('shock');
        ctx.say(diver, 'Wait. Wait wait wait.', 900);
        await ctx.wait(650);
        pusher.act('push');
        await ctx.wait(250);
        ctx.sound('boing');
        ctx.say(diver, pick(FALLING), 1500);
        bounce = 1;
        const g = diver.group, from = g.position.clone();
        await ctx.tween(1050, k => {
            g.position.set(from.x + k * 1.05, from.y + Math.sin(Math.min(1, k * 1.6) * Math.PI) * 0.9 - Math.max(0, k - 0.3) * 4.6, from.z + k * 0.6);
            g.rotation.z = -k * Math.PI * 1.1;
        });
        ctx.sound('splash');
        ctx.burst(diver.group, 'drop', 26, 1.5, 0.4);
        P.unlock('diver');
        pusher.mood('happy', 2500);
        ctx.say(pusher, pick(['Who, me?', 'He slipped.', 'Next, please.', 'Gravity did it.']), 1700);
        // Swims under the ice and hops back out, soaked.
        const path = new CatmullRomCurve3([g.position.clone(), new Vector3(5.6, -1.7, 1), new Vector3(4.4, -1.1, 2.6), new Vector3(3.2, 0.2, 2.6), new Vector3(2.7, DECK, 1.1)]);
        diver.mood('dizzy');
        const swim = ctx.tween(2300, k => { path.getPoint(smooth(k), g.position); g.rotation.set(1.2 * (1 - k), lerp(-2.2, -0.4, k), 0); }).then(() => {
            g.rotation.set(0, -0.4, 0);
            g.position.y = DECK;
            ctx.sound('hop');
            diver.act('shiver').then(() => diver.mood(''));
            ctx.say(diver, pick(['Four out of ten.', 'It WAS cold.', 'My turn to push.', 'I am telling the captain.']), 1800);
        });
        pusher.walkTo(SPOTS[0][0], SPOTS[0][2], { speed: 0.8, face: 0.55 });
        await ctx.wait(700);
        climb(third);
        await swim;
        await ctx.wait(700);
        await diver.walkTo(SPOTS[2][0], SPOTS[2][2], { speed: 1, face: 0.4 });
        queue.push(queue.shift());
        diving = false;
    }
    async function climb(bird) {
        const g = bird.group;
        await bird.walkTo(2.75, -0.7, { speed: 1.4, face: Math.PI / 2 });
        const from = g.position.clone();
        ctx.sound('hop', { pitch: 1.2 });
        await ctx.tween(700, k => { g.position.set(lerp(from.x, SPOTS[1][0], k), lerp(DECK, BOARD, k) + Math.abs(Math.sin(k * Math.PI * 3)) * 0.12, SPOTS[1][2]); });
        g.position.y = BOARD;
        bird.turnTo(0.55);
    }

    /* ---------- The developer ---------- */
    let deploying = false;
    async function deploy(bird) {
        if (deploying) { ctx.sound('no'); return; }
        deploying = true;
        ctx.say(bird, pick(['Deploying. On a Friday.', 'It is only one line.', 'Tests are for land birds.']), 1700);
        lid.write('deploying');
        for (let i = 0; i < 5; i++) { ctx.sound('key'); await ctx.wait(170); }
        await ctx.wait(500);
        incident();
        ctx.sound('alarm');
        lid.write('it broke', '#ff5f6d');
        bird.mood('shock');
        ctx.burst(laptop, 'snow', 18, 1, 0.3);
        await ctx.tween(500, k => { laptop.rotation.z = Math.sin(k * 40) * 0.12 * (1 - k); });
        await ctx.wait(300);
        ctx.say(bird, pick(['It works on my iceberg.', 'We call that a feature.', 'Nobody saw that.']), 2200);
        bird.act('shake');
        await ctx.wait(1500);
        lid.write('rolled back');
        bird.mood('');
        await ctx.wait(1600);
        lid.write('npm install');
        deploying = false;
    }

    /* ---------- Fishing ---------- */
    const pole = rod(0.018, 1.9, wood, 0, 0.72, 0, 6);
    pole.castShadow = false;
    const reel = pivot(0.28, 0.1, 0.05, pole);
    reel.rotation.x = 0.95;
    fisher.hands.add(reel);
    const line = mesh(G.rod(0.008, 1, 4).translate(0, -0.5, 0), glow(0xeaf8ff));
    line.castShadow = false;
    const CATCHES = [
        ['A boot. Again.', () => bake([[G.slab(0.2, 0.34, 0.2, 0.05), 0x7a4a2a, [0, 0.1, 0]], [G.slab(0.2, 0.14, 0.4, 0.05), 0x7a4a2a, [0, -0.08, 0.1]]])],
        ['A fish! No. A sock.', () => bake([[G.pill(0.08, 0.26), C.coral, [0, 0.05, 0]], [G.pill(0.08, 0.14), 0xffffff, [0, -0.12, 0.08], [1.2, 0, 0]]])],
        ['A floppy disk. Vintage.', () => bake([[G.slab(0.36, 0.36, 0.05, 0.02), 0x3a6fc4], [G.box(0.2, 0.13, 0.055), 0xe8edf2, [0, 0.1, 0]], [G.box(0.26, 0.14, 0.055), 0xf3ead5, [0, -0.09, 0]]])],
        ['Dinner!', () => bake([[G.ball(1, 14), C.sky, [0, 0, 0], [0, 0, 0], [0.11, 0.22, 0.07]], [G.cone(0.12, 0.16, 4), C.sky, [0, -0.26, 0], [0, 0, 0], [1, 1, 0.3]]], BAKED_GLOSS)],
    ];
    const tip = new Vector3(), hook = pivot(0, 0, 0, ball(0.06, C.red, 0, 0, 0));
    add(line, hook);
    let fishing = false, casts = 0, depth = 1.35;
    async function fish(bird) {
        if (fishing) return;
        fishing = true;
        const [text, make] = CATCHES[casts++ % CATCHES.length];
        ctx.say(bird, pick(['Shh. I have a bite.', 'Something big!', 'Do not scare it.']), 1100);
        await ctx.tween(700, k => { depth = 1.35 + Math.abs(Math.sin(k * 12)) * 0.3; });
        ctx.sound('reel');
        const prize = make();
        prize.position.y = -0.2;
        hook.add(prize);
        await ctx.tween(700, k => { depth = lerp(1.5, 0.35, smooth(k)); });
        ctx.burst(hook, 'drop', 10, 0.7, 0);
        ctx.sound(casts % CATCHES.length === 0 ? 'yes' : 'womp');
        ctx.say(bird, text, 2200);
        bird.act(casts % CATCHES.length === 0 ? 'cheer' : 'shake');
        await ctx.wait(2000);
        await ctx.tween(300, k => prize.scale.setScalar(1 - k * 0.99));
        prize.removeFromParent();
        await ctx.tween(500, k => { depth = lerp(0.35, 1.35, outBack(k)); });
        ctx.sound('bubble', { vol: 0.5 });
        fishing = false;
    }

    /* ---------- The sleeper ---------- */
    let awake = false, naps = 0;
    async function wake(bird) {
        if (awake) return;
        awake = true;
        bird.mood(naps % 2 ? 'angry' : 'shock');
        ctx.sound('squawk', { pitch: 1.3 });
        ctx.say(bird, ['I was testing the chair.', 'FIVE more minutes.', 'I was in a meeting.', 'Is it Monday?'][naps++ % 4], 2000);
        await ctx.tween(450, k => { bird.group.position.y = DECK + 0.3 + Math.sin(k * Math.PI) * 0.5; });
        await ctx.wait(1700);
        bird.mood('sleep');
        awake = false;
    }

    /* ---------- A belly slide down the peak ---------- */
    const run = new CatmullRomCurve3([[-2.2, 4.28, -2.9], [-2.05, 3.7, -2.35], [-2.15, 2.3, -1.75], [-2.05, 1.35, -0.95], [-1, DECK, 0.95], [0.15, DECK, 1.45], [1.6, DECK, 1.75], [2.5, 0.7, 2.3], [3, -0.9, 2.6]].map(p => new Vector3(...p)));
    const tangent = new Vector3();
    let slides = 0;
    async function slide() {
        const g = slider.group;
        slider.mood('happy');
        ctx.say(slider, ['Wheeeee!', 'Look, no flippers!', 'Coming through!'][slides++ % 3], 1500);
        ctx.sound('slide', { vol: 0.6 });
        slider.act('slide');
        await ctx.tween(2300, k => {
            const u = k * k * 0.75 + k * 0.25;
            run.getPoint(u, g.position);
            run.getTangent(u, tangent);
            g.rotation.set(0, Math.atan2(tangent.x, tangent.z), 0);
            g.position.y += 0.02;
        });
        ctx.sound('splash', { vol: 0.6, pitch: 1.2 });
        ctx.burst(g, 'drop', 18, 1.2, 0.3);
        await ctx.wait(1500);
        // Back at the top by the time anyone looks.
        slider.stop().mood('');
        run.getPoint(0, g.position);
        g.rotation.set(0, 0.2, 0);
        g.scale.setScalar(0.01);
        ctx.sound('pop', { vol: 0.4 });
        await ctx.tween(350, k => g.scale.setScalar(0.72 * outBack(k)));
    }

    /* ---------- Snowballs ---------- */
    let thrown = 0;
    const eye = new Vector3(), ahead = new Vector3();
    const inFront = (down, away) => { // a point just under the visitor's nose, in the scene's space
        camera.getWorldPosition(eye);
        camera.getWorldDirection(ahead);
        return ctx.root.worldToLocal(eye.addScaledVector(ahead, away).add(new Vector3(0.4, -down, 0)));
    };
    async function toss(point) {
        thrown++;
        const from = inFront(1.6, 4), snow = ball(0.13, 0xffffff, 0, 0, 0, 10);
        ctx.add(snow);
        ctx.sound('throw');
        await ctx.tween(420, k => { snow.position.lerpVectors(from, point, k); snow.position.y += Math.sin(k * Math.PI) * 0.7; });
        ctx.sound('splat');
        ctx.burst(snow, 'snow', 14, 1, 0);
        snow.removeFromParent();
        const near = [...birds, sleeper].filter(b => !b.busy && b.group.position.distanceTo(point) < 1.5).sort((a, b) => a.group.position.distanceTo(point) - b.group.position.distanceTo(point))[0];
        if (thrown % 3 === 0) { revenge(near && near !== sleeper ? near : coder); return; }
        if (near === sleeper) wake(sleeper);
        else if (near) { near.act('bonk'); near.mood('angry', 1500); ctx.say(near, pick(['Oi!', 'I am at work!', 'You missed. Mostly.', 'That one had a rock in it.']), 1500); }
    }
    async function revenge(bird) {
        incident();
        bird.mood('angry', 2200);
        ctx.say(bird, pick(['Right. That is it.', 'You started this.', 'My turn.']), 900);
        await ctx.wait(700);
        bird.act('push');
        const from = bird.group.position.clone().add(new Vector3(0, 0.8, 0.5)), to = inFront(0.05, 1.6), snow = ball(0.16, 0xffffff, 0, 0, 0, 10);
        ctx.add(snow);
        ctx.sound('throw', { pitch: 0.8 });
        await ctx.tween(520, k => { snow.position.lerpVectors(from, to, k * k); snow.position.y += Math.sin(k * Math.PI) * 0.8; });
        snow.removeFromParent();
        ctx.sound('splat', { pitch: 0.7 });
        // It lands on the visitor's screen.
        const s = ctx.screen(to.applyMatrix4(ctx.root.matrixWorld)), splat = document.createElement('span');
        splat.className = 'splat';
        splat.setAttribute('aria-hidden', 'true');
        splat.style.left = `${clamp(s.pageX, innerWidth * 0.35, innerWidth * 0.85)}px`;
        splat.style.top = `${clamp(s.pageY, innerHeight * 0.25, innerHeight * 0.6)}px`;
        splat.addEventListener('animationend', () => splat.remove());
        document.body.appendChild(splat);
        bird.act('cheer');
    }
    ice.forEach(m => ctx.clickable(m, { cursor: 'throw', onClick: toss }));

    /* ---------- Life goes on ---------- */
    const rand = rng(Date.now() % 1000);
    let nextSlide = 5, nextGag = 9, nextSnore = 2, nextDance = 0;
    return {
        update(dt, now) {
            peace += dt;
            if (peace > 25) { peace = 0; days++; count(); }
            const music = P.sound && P.sound.on;
            const beat = music ? Math.abs(Math.sin(now / 280)) : 0;
            cones.forEach(c => c.scale.setScalar(1 + beat * 0.22));
            records.forEach((r, i) => { if (music) r.rotation.y -= dt * (3.4 + i); });
            banner.write(music ? P.sound.tune : 'press play');
            if (music && now > nextDance) { nextDance = now + 1500; [dj, ...birds].forEach(b => { if (!b.busy && !(diving && queue.includes(b)) && (b === dj || rand() < 0.35)) b.act('dance'); }); }

            bounce = Math.max(0, bounce - dt * 0.9);
            board.rotation.z = -0.03 + Math.sin(now / 45) * 0.09 * bounce;

            // The line hangs from the tip of the rod.
            tip.set(0, 1.67, 0);
            reel.updateWorldMatrix(true, false);
            ctx.root.worldToLocal(reel.localToWorld(tip));
            line.position.copy(tip);
            line.scale.set(1, depth, 1);
            hook.position.set(tip.x, tip.y - depth, tip.z);
            hook.rotation.z = Math.sin(now / 500) * 0.12;

            if ((nextSlide -= dt) < 0) { nextSlide = 15 + rand() * 9; slide(); }
            if ((nextSnore -= dt) < 0) { nextSnore = 3.4; if (!awake) { ctx.say(sleeper.head, ['z', 'zz', 'zzz'][Math.floor(rand() * 3)], 1300); } }
            if ((nextGag -= dt) < 0) {
                nextGag = 14 + rand() * 8;
                if (!diving) { const d = queue[0]; d.act(rand() < 0.5 ? 'shiver' : 'shake'); ctx.say(d, pick(WAITING), 2400); }
            }
        },
    };
}
