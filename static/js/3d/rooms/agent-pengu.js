/* Agent Pengu: a penguin living on a giant laptop, sorting whatever you ask into three pipes. Chat gets
   an answer, a lookup gets read-only eyes, a task gets the arm, a guard and an undo stack. */

import {
    BAKED_GLOSS, C, CatmullRomCurve3, G, TubeGeometry, Vector3, bake, ball, clamp, ease, gloss, glow, mesh, pivot, sign, smooth,
} from '3d/kit';
import { lampBall, pushButton } from '3d/props';

const size = { w: 3.9, h: 2.4, d: 3 };
const back = -size.d;
const KINDS = {
    chat: { color: C.aurora, label: 'CHAT', mouth: [0.1, 1.2], bend: [0.06, 1.46] },
    lookup: { color: C.sky, label: 'LOOKUP', mouth: [0.86, 1.36], bend: [0.6, 1.72] },
    task: { color: C.beak, label: 'TASK', mouth: [1.48, 1.58], bend: [1.14, 1.92] }, // high, so its sign clears the arm's elbow
};
const SWITCH = [-0.12, 1.84];
const BENCH = { x: 1.42, y: 0.5, z: -1.72 };
const TRAY = { x: 1.62, y: 0.3, z: -0.74 };
const ARM = { x: 1.74, y: 0.62, z: -2.42, link: 0.78 };
const POST = { x: 0.02, z: -0.82 };
const REST = new Vector3(1.12, 1.06, -1.95);
const ALERT = new Vector3(0.76, 0.52, -1.02);

const LINES = {
    chat: ['RAM is where I keep things I forget.', 'RAM: a desk. Yours is messy.', 'Short term memory. What was the question?'],
    lookup: ['Found it. Under F, for fish.', 'I looked. I did not touch.', 'It was behind the other resume.'],
    task: ['Three go in, one comes out.', 'You asked, I merged.', 'Photo first. Then the squashing.'],
    eager: ['And now I tidy up the originals!', 'Nobody needs the originals, right?', 'Ooh, a red button!'],
    guard: ['STOP. Nobody asked for that.', 'Step away from the button.', 'Merge, yes. Delete, no.'],
    undo: ['Rewind! It never happened.', 'Back in its place. Who, me?', 'Un-squashing. Mind your flippers.'],
    empty: ['Nothing to undo. I checked twice.', 'The stack is empty. Like my lunchbox.'],
};

// How the agent hears each request.
const TOLD = { chat: 'WHAT IS\nRAM?', lookup: 'FIND\nRESUME', task: 'MERGE\nPDFS', eager: 'MERGE!\nMERGE!' };

function build(ctx) {
    let said = 0;
    const line = (kind) => LINES[kind][said++ % LINES[kind].length];

    /* The laptop he lives on. */
    ctx.add(bake([
        [G.slab(1.35, 0.1, 0.95, 0.04), 0xcfd8e2, [-1.18, 0.05, -2.08]],
        ...[0, 1, 2].flatMap(r => Array.from({ length: 7 }, (_, i) => [G.slab(0.13, 0.03, 0.13, 0.02), 0x3d4f63, [-1.67 + i * 0.163 + r * 0.02, 0.11, -2.32 + r * 0.165]])),
        [G.slab(0.4, 0.012, 0.2, 0.005), 0xb3c0ce, [-1.2, 0.104, -1.76]],
        [G.slab(1.35, 0.98, 0.07, 0.04), 0xcfd8e2, [-1.18, 0.6, -2.62], [-0.12, 0, 0]], [G.slab(1.24, 0.86, 0.02, 0.01), 0x06263a, [-1.18, 0.605, -2.586], [-0.12, 0, 0]],
    ], BAKED_GLOSS));
    const screen = sign(0.9, 0.82, { size: 0.36, bg: '#06263a', color: '#6dffb0' }).write('HELLO.\nASK ME');
    screen.position.set(-1.36, 0.605, -2.572);
    screen.rotation.x = -0.12;
    ctx.add(screen);

    /* The pipes: one way in, three ways out, and a switch between them. */
    const at = (x, y, z = back + 0.12) => new Vector3(x, y, z);
    const inlet = [at(-1.9, 2.16), at(-1.2, 2.12), at(-0.6, 1.98), at(...SWITCH)];
    const pipe = (points, color) => ctx.add(mesh(new TubeGeometry(new CatmullRomCurve3(points), 26, 0.075, 9), gloss(color)));
    pipe(inlet, 0xdbe6f2);
    Object.values(KINDS).forEach(k => {
        const down = at(...k.mouth);
        pipe([at(...SWITCH), at(...k.bend), down], k.color);
        k.path = new CatmullRomCurve3([...inlet, at(...k.bend), down].map(p => p.clone().setZ(back + 0.24)));
        k.angle = Math.atan2(k.bend[1] - SWITCH[1], k.bend[0] - SWITCH[0]);
        const plate = sign(0.52, 0.17, { bg: '#0b1a2c', color: `#${k.color.toString(16).padStart(6, '0')}`, size: 0.66, font: 'Bricolage Grotesque' }).write(k.label);
        plate.position.set(k.mouth[0], k.mouth[1] - 0.2, back + 0.05);
        ctx.add(plate);
    });
    ctx.add(bake(Object.values(KINDS).map(k => [G.rod(0.13, 0.12, 16, 0.09), 0xe9eef2, [k.mouth[0], k.mouth[1], back + 0.13]]), BAKED_GLOSS));
    const points = pivot(...SWITCH, back + 0.22, bake([[G.rod(0.15, 0.06, 20), 0x25384a, [0, 0, 0], [Math.PI / 2, 0, 0]], [G.slab(0.24, 0.07, 0.05, 0.02), C.coral, [0.08, 0, 0.05]], [G.cone(0.075, 0.12, 4), C.coral, [0.23, 0, 0.05], [0, 0, -Math.PI / 2], [1, 1, 0.5]]], BAKED_GLOSS));
    ctx.add(points);

    // Chat comes out of a horn on the wall.
    const horn = pivot(0.1, 0.72, back + 0.1, bake([[G.rod(0.05, 0.3, 14, 0.19), C.aurora, [0, 0, 0.16], [Math.PI / 2, 0, 0]], [G.ring(0.19, 0.025), 0xffffff, [0, 0, 0.31]], [G.slab(0.16, 0.16, 0.08, 0.03), 0x25384a]], BAKED_GLOSS));
    ctx.add(horn);

    // Lookup is a filing cabinet that only opens for eyes.
    ctx.add(bake([
        [G.slab(0.52, 0.94, 0.42, 0.03), 0x6fa7c4, [0.88, 0.47, -2.68]],
        ...[0.16, 0.46].flatMap(y => [[G.slab(0.45, 0.26, 0.04, 0.02), 0x8cc3de, [0.88, y, -2.465]], [G.slab(0.16, 0.035, 0.03, 0.01), 0x25384a, [0.88, y + 0.05, -2.435]]]),
    ]));
    const drawer = pivot(0.88, 0.76, -2.465, bake([
        [G.slab(0.45, 0.26, 0.04, 0.02), 0xa5d9f0], [G.box(0.4, 0.2, 0.34), 0x3f6f88, [0, -0.02, -0.18]],
        [G.box(0.32, 0.12, 0.02), C.paper, [0, 0.11, -0.1]], [G.box(0.32, 0.12, 0.02), 0xf6fbff, [0.02, 0.13, -0.18]], [G.box(0.3, 0.12, 0.02), C.beak, [-0.02, 0.12, -0.26]],
    ]));
    const only = sign(0.38, 0.15, { bg: '#f6fbff', color: '#1d5f86', size: 0.62, font: 'Bricolage Grotesque' }).write('READ ONLY');
    only.position.set(0, 0, 0.024);
    drawer.add(only);
    ctx.add(drawer);

    /* The workbench: three files, the arm, the undo stack and a button that should not be there. */
    ctx.add(bake([
        [G.slab(0.86, 0.06, 0.46, 0.03), 0xe0a961, [BENCH.x, BENCH.y - 0.03, BENCH.z]], [G.box(0.76, BENCH.y - 0.06, 0.34), 0x7a4b8c, [BENCH.x, (BENCH.y - 0.06) / 2, BENCH.z]],
        [G.rod(0.17, 0.62, 16, 0.12), 0x33506a, [ARM.x, 0.31, ARM.z]],
        [G.slab(0.46, 0.05, 0.36, 0.02), C.aurora, [TRAY.x, TRAY.y - 0.025, TRAY.z]], [G.box(0.3, TRAY.y - 0.05, 0.22), 0x2b7a58, [TRAY.x, (TRAY.y - 0.05) / 2, TRAY.z]],
        [G.rod(0.15, 0.32, 16, 0.12), 0x25384a, [ALERT.x, 0.16, ALERT.z]], [G.rod(0.17, 0.05, 20), C.beak, [ALERT.x, 0.33, ALERT.z]],
    ]));
    const pages = [C.coral, C.sky, C.violet].map((color, i) => {
        const p = bake([[G.slab(0.21, 0.035, 0.28, 0.01), 0xf6fbff], [G.box(0.212, 0.037, 0.07), color, [0, 0, -0.08]], [G.box(0.14, 0.038, 0.012), 0x9fb0c0, [0, 0, 0.02]], [G.box(0.14, 0.038, 0.012), 0x9fb0c0, [0, 0, 0.07]]]);
        ctx.add(p);
        return { p, x: BENCH.x + (i - 1) * 0.27, y: BENCH.y + 0.02, turn: (i - 1) * -0.12 };
    });
    const clip = bake([[G.ring(0.06, 0.013), C.beak, [0, 0, 0], [0, 0, 0], [0.7, 1.3, 1]]], BAKED_GLOSS);
    ctx.add(clip);
    // Snapshots, oldest at the bottom.
    const snaps = [0, 1, 2].map(() => {
        const p = bake([[G.slab(0.3, 0.03, 0.26, 0.01), 0xffffff], [G.box(0.24, 0.032, 0.17), 0x3a86b8, [0, 0, -0.02]], ...[C.coral, C.sky, C.violet].map((c, i) => [G.box(0.05, 0.034, 0.08), c, [(i - 1) * 0.07, 0, -0.02]])]);
        ctx.add(p);
        return { p, k: 0 };
    });
    const undoTag = sign(0.44, 0.16, { bg: '#0b1a2c', color: '#8dffc4', size: 0.66, font: 'Bricolage Grotesque' }).write('SNAPS 0');
    undoTag.position.set(TRAY.x, 0.14, TRAY.z + 0.12);
    ctx.add(undoTag);
    const danger = pivot(ALERT.x, 0.35, ALERT.z, ball(0.115, C.red, 0, 0.02, 0));
    danger.children[0].scale.y = 0.7;
    // A bigger target for thumbs: never drawn, but it can be tapped, and it covers the label too.
    const pad = mesh(G.box(0.42, 0.44, 0.34), C.red, 0, -0.08, 0.04);
    pad.visible = false;
    danger.add(pad);
    const dangerTag = sign(0.34, 0.14, { bg: '#3a0d12', color: '#ffb3ba', size: 0.66, font: 'Bricolage Grotesque' }).write('DELETE');
    dangerTag.position.set(ALERT.x, 0.17, ALERT.z + 0.155);
    const lamp = lampBall(0.045, 0xc22f3a, ALERT.x + 0.2, 0.36, ALERT.z);
    ctx.add(danger, dangerTag, lamp, bake([[G.rod(0.012, 0.34, 6), 0xe9eef2, [ALERT.x + 0.2, 0.17, ALERT.z]]]));

    // The arm: two links and a mitten, bent so that the mitten reaches `hand`.
    const fore = pivot(0, 0, ARM.link, bake([[G.slab(0.09, 0.09, ARM.link, 0.03), 0xf6fbff, [0, 0, ARM.link / 2]], [G.ball(0.085, 12), 0x33506a], [G.slab(0.17, 0.07, 0.16, 0.035), C.beak, [0, -0.02, ARM.link]], [G.slab(0.05, 0.06, 0.1, 0.02), C.beak, [0.1, -0.02, ARM.link - 0.02], [0, 0.5, 0]]], BAKED_GLOSS));
    const upper = pivot(0, 0, 0, bake([[G.slab(0.11, 0.11, ARM.link, 0.03), C.coral, [0, 0, ARM.link / 2]], [G.ball(0.12, 14), 0x33506a]], BAKED_GLOSS), fore);
    const arm = pivot(ARM.x, ARM.y, ARM.z, upper);
    ctx.add(arm);
    const hand = REST.clone(), goal = REST.clone(), reach = new Vector3();
    function bend() {
        reach.copy(hand).sub(arm.position);
        const flat = Math.hypot(reach.x, reach.z), far = clamp(Math.hypot(flat, reach.y), 0.2, ARM.link * 2 - 0.02);
        arm.rotation.y = Math.atan2(reach.x, reach.z);
        upper.rotation.x = -(Math.atan2(reach.y, flat) + Math.acos(far / (2 * ARM.link)));
        fore.rotation.x = Math.PI - Math.acos(1 - (far * far) / (2 * ARM.link * ARM.link));
    }

    /* The crew. */
    const agent = ctx.penguin({
        x: -0.62, y: 0.1, z: -1.9, turn: -0.12, size: 0.7, wear: ['headset', ['bowtie', C.coral]],
        lines: ['I live here. The rent is electricity.', 'Three pipes, one brain. Mostly pipes.', 'Ask me anything. I will ask the pipe.'],
    });
    const clerk = ctx.penguin({ x: 0.47, z: -2.12, turn: 0.35, size: 0.6, wear: ['glasses', ['scarf', C.sky]], lines: ['Look with your eyes, not your flippers.', 'I may read it. I may not chew it.', 'Everything is filed. Somewhere.'] });
    const lens = bake([[G.ring(0.11, 0.02), C.gold, [0, 0.12, 0]], [G.rod(0.018, 0.17, 8), C.plank, [0, -0.07, 0]]], BAKED_GLOSS);
    lens.add(mesh(G.rod(0.1, 0.01, 18), glow(0xcdf4ff, { transparent: true, opacity: 0.45 })));
    lens.children[0].rotation.x = Math.PI / 2;
    lens.children[0].position.y = 0.12;
    lens.children[0].castShadow = false;
    lens.position.set(0.24, 0.08, 0);
    clerk.hands.add(lens);
    const guard = ctx.penguin({ ...POST, turn: 0.15, size: 0.64, wear: ['police'], lines: ['Nobody deletes on my watch.', 'I guard one button. It is a good button.', 'Did you ask for that? Did you?'] });
    const stop = bake([[G.rod(0.17, 0.03, 8), C.red, [0, 0.2, 0], [Math.PI / 2, Math.PI / 8, 0]], [G.slab(0.22, 0.05, 0.036, 0.01), 0xffffff, [0, 0.2, 0]], [G.rod(0.016, 0.3, 6), 0xe9eef2, [0, -0.08, -0.01]]], BAKED_GLOSS);
    guard.hands.add(stop);
    const lever = pivot(-0.24, 0.06, -1.98, bake([[G.rod(0.022, 0.5, 8), 0xe9eef2, [0, 0.25, 0]], [G.ball(0.065, 12), C.coral, [0, 0.52, 0]]], BAKED_GLOSS));
    ctx.add(lever, bake([[G.slab(0.2, 0.1, 0.24, 0.03), 0x25384a, [-0.24, 0.05, -1.98]]]));

    /* What can be pressed. */
    [['ask-chat', 'CHAT', C.green], ['ask-lookup', 'FIND', C.sky], ['ask-task', 'MERGE', C.beak]]
        .forEach(([action, label, color], i) => pushButton(ctx, { x: -1.5 + i * 0.52, z: -0.24, action, label, color, height: 0.26, size: 0.98 }));
    ctx.clickable(danger, {
        cursor: 'do not',
        onHover: (over) => danger.scale.setScalar(over ? 1.25 : 1),
        onClick() { ctx.sound('click', { pitch: 0.5 }); ctx.tween(240, k => { danger.position.y = 0.35 - Math.sin(k * Math.PI) * 0.05; }); ctx.press('ask-eager'); },
    });
    pushButton(ctx, { x: 1.05, z: -0.24, action: 'undo', label: 'UNDO', color: C.violet, height: 0.26, size: 0.98 });

    /* What the demo says, and what is on the bench. `journal` is the truth; the rest eases toward it. */
    let journal = 0, stacked = 0, job = 0, merged = false, melt = 0, pause = 0;
    let rest = 6, turn = 0, open = 0, look = 0, sway = 0, pick = KINDS.chat.angle;
    const count = (n) => { stacked = n; undoTag.write(`SNAPS ${n}`); };

    function chat() {
        ctx.sound('yes');
        screen.write('CHAT\nNO TOOLS');
        ctx.tween(700, k => { horn.scale.setScalar(1 + Math.sin(k * 30) * 0.12 * (1 - k)); });
        ctx.burst(horn, 'bubble', 8, 0.6, 0.1);
        agent.act('nod'); agent.mood('happy', 1600);
        ctx.say(horn, line('chat'), 2800);
    }
    async function lookup() {
        const mine = ++look;
        open = 1;
        ctx.sound('slide');
        screen.write('LOOKUP\nREAD ONLY');
        clerk.turnTo(1.15);
        clerk.act('nod', 1300);
        await ctx.wait(700);
        if (mine !== look) return;
        ctx.say(clerk, line('lookup'), 2600);
        clerk.mood('happy', 1500);
        await ctx.wait(1700);
        if (mine !== look) return;
        open = 0;
        clerk.turnTo(0.35);
        ctx.sound('clack');
    }
    async function task(e) {
        const mine = ++job;
        merged = false; melt = 0; pause = 0.35;
        goal.copy(REST);
        guard.halt().walkTo(POST.x, POST.z, { face: 0.15 });
        ctx.sound('click', { pitch: 1.8 });
        screen.write('TASK\nSNAPSHOT');
        count(journal);
        await ctx.wait(350);
        if (mine !== job) return;
        merged = journal > 0;
        ctx.sound('gate');
        ctx.say(agent, line('task'), 2200);
        await ctx.wait(1300);
        if (mine !== job) return;
        ctx.sound('stamp');
        screen.write('MERGED');
        if (!e.blocked) return;
        await ctx.wait(450);
        if (mine !== job) return;
        // The eager part: one flipper too far.
        ctx.say(agent, line('eager'), 1100);
        agent.mood('happy', 1500);
        goal.copy(ALERT).setX(ALERT.x + 0.12);
        guard.walkTo(0.4, -0.78, { speed: 2, face: 0.35 });
        await ctx.wait(850);
        if (mine !== job) return;
        ctx.sound('alarm');
        ctx.sound('bonk');
        guard.act('cheer', 1100); guard.mood('angry', 2200);
        ctx.say(guard, line('guard'), 2600);
        screen.write('BLOCKED', '#ff8a96');
        agent.mood('shock', 1600);
        goal.copy(REST);
        hand.y += 0.28;
        await ctx.wait(2000);
        if (mine !== job) return;
        guard.walkTo(POST.x, POST.z, { face: 0.15 });
        screen.write('SORRY.\nASK ME');
    }
    async function undo(e) {
        const mine = ++job;
        goal.copy(REST);
        guard.halt().walkTo(POST.x, POST.z, { face: 0.15 });
        count(e.journal);
        if (!e.undone) {
            merged = false;
            ctx.sound('no');
            agent.act('shake');
            screen.write('NOTHING\nTO UNDO');
            ctx.say(agent, line('empty'), 2300);
            return;
        }
        merged = false;
        ctx.sound('reel');
        ctx.sound('whoosh', { pitch: 0.7 });
        screen.write('UNDO\n<< << <<');
        agent.act('spin');
        ctx.say(agent, line('undo'), 2300);
        await ctx.wait(1500);
        // Earlier merges still stand.
        if (mine === job) merged = journal > 0;
    }
    const ARRIVE = { chat, lookup, task };

    /* Messages roll down the pipes as balls. When all are busy the next one is delivered by hand. */
    const balls = [0, 1, 2, 3].map(() => {
        const m = ball(0.1, 0xffffff, 0, 0, 0, 14);
        m.material = m.material.clone();
        const holder = pivot(0, 0, 0, m);
        holder.visible = false;
        ctx.add(holder);
        return { m, holder, e: null, t: 0 };
    });
    const tint = { chat: C.aurora, lookup: C.sky, task: C.beak, eager: C.red };
    function ask(e) {
        const free = balls.find(b => !b.e);
        agent.act('push', 480);
        ctx.sound('pop');
        if (!free) { ARRIVE[e.kind](e); return; }
        const last = Math.min(0, ...balls.filter(b => b.e).map(b => b.t));
        free.e = e;
        free.t = balls.some(b => b.e && b !== free && b.t < 0.25) ? last - 0.25 : 0;
        free.m.material.color.set(tint[e.key] || C.beak);
        screen.write(TOLD[e.key]);
    }
    const start = ctx.state();
    if (start) { journal = start.journal; count(journal); merged = journal > 0; melt = merged ? 1 : 0; snaps.forEach((s, i) => { s.k = i < journal ? 1 : 0; }); }
    ctx.on(e => { journal = e.journal; rest = 9; if (e.action === 'undo') undo(e); else ask(e); });

    const IDLE = [
        () => { guard.act('shake', 1400); },
        () => { agent.act('hop'); },
        () => { sway = 1; clerk.act('nod'); },
        () => { ctx.say(agent.head, ['The cursor blinked at me first.', 'I am 90 percent pipe.', 'Quiet today. Too quiet.'][turn % 3], 2400); agent.talk(900); },
        () => { clerk.mood('sleep', 2600); },
    ];
    const spot = new Vector3();

    function update(dt, now) {
        rest -= dt;
        if (rest < 0) { rest = 4.5 + Math.random() * 3; IDLE[turn++ % IDLE.length](); }

        // The balls, and the switch that turns for each of them.
        balls.forEach(b => {
            b.holder.visible = !!b.e && b.t >= 0;
            if (!b.e) return;
            const kind = KINDS[b.e.kind], before = b.t;
            b.t += dt / 1.35;
            if (b.t < 0) return;
            if (before < 0.3 && b.t >= 0.3) { pick = kind.angle; agent.act('push', 500); ctx.sound('clack'); ctx.tween(500, k => { lever.rotation.z = Math.sin(k * Math.PI) * 0.7; }); }
            kind.path.getPoint(clamp(b.t, 0, 1), b.m.position);
            b.m.rotation.z -= dt * 9;
            b.m.scale.setScalar(clamp((1.08 - b.t) * 9, 0.05, 1));
            if (b.t >= 1) { const e = b.e; b.e = null; b.holder.visible = false; ctx.sound('bubble'); ARRIVE[e.kind](e); }
        });
        points.rotation.z = ease(points.rotation.z, pick, 14, dt);
        drawer.position.z = ease(drawer.position.z, -2.465 + open * 0.24, 8, dt);

        // Files: apart, or squashed into one with a clip on it.
        pause = Math.max(0, pause - dt);
        if (!pause) melt = clamp(melt + (merged ? dt / 1.1 : -dt / 0.6), 0, 1);
        pages.forEach((f, i) => {
            const k = smooth(clamp(melt * 1.7 - Math.abs(i - 1) * 0.35 - (i === 0 ? 0.35 : 0), 0, 1));
            f.p.position.set(f.x + (BENCH.x - f.x) * k, f.y + k * i * 0.036 + Math.sin(k * Math.PI) * 0.2, BENCH.z + 0.02);
            f.p.rotation.y = f.turn * (1 - k) + k * (i - 1) * 0.05;
        });
        clip.visible = melt > 0.97;
        clip.position.set(BENCH.x - 0.05, BENCH.y + 0.09, BENCH.z + 0.13);
        // Snapshots fly between the bench and the stack.
        snaps.forEach((s, i) => {
            s.k = clamp(s.k + (i < stacked ? dt : -dt) / 0.75, 0, 1);
            const k = smooth(s.k);
            s.p.visible = s.k > 0;
            s.p.position.set(BENCH.x + (TRAY.x - BENCH.x) * k, BENCH.y + 0.12 + (TRAY.y + 0.02 + i * 0.045 - BENCH.y - 0.12) * k + Math.sin(k * Math.PI) * 0.5, BENCH.z + (TRAY.z - BENCH.z) * k);
            s.p.rotation.set(Math.sin(k * Math.PI) * 0.9, (1 - k) * 3 + (i - 1) * 0.16, 0);
            s.p.scale.setScalar(clamp(s.k * 5, 0.05, 1));
        });

        // The arm: patting files while they merge, else swaying about.
        sway = Math.max(0, sway - dt * 0.6);
        const working = merged ? melt < 1 : melt > 0;
        if (working && goal.equals(REST)) spot.set(BENCH.x + Math.sin(now / 130) * 0.2, BENCH.y + 0.24 + Math.abs(Math.sin(now / 90)) * 0.12, BENCH.z);
        else spot.copy(goal).add(reach.set(Math.sin(now / 900) * 0.05 + Math.sin(sway * 20) * 0.15 * sway, Math.sin(now / 700) * 0.04, 0));
        hand.set(ease(hand.x, spot.x, 7, dt), ease(hand.y, spot.y, 7, dt), ease(hand.z, spot.z, 7, dt));
        bend();
        lamp.material.color.set(!goal.equals(REST) && Math.sin(now / 60) > 0 ? 0xffd0d4 : 0xc22f3a);
    }
    return { update };
}

export default { size, wall: 0x3b5a8c, pitch: 0.14, build };
