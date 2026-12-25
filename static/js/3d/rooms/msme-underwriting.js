/* MSME Underwriting: only a plan so far, so the room is a building site. A fish shop in five slices
   stands on five jacks, one per part of the planned score. Pull a jack and the whole shop feels it. */

import { BAKED_GLOSS, C, CircleGeometry, G, bake, clamp, drawn, ease, glow, mesh, MeshBasicMaterial, pivot, sign, smooth } from '3d/kit';
import { doll } from '3d/penguin';
import { pushButton } from '3d/props';

const size = { w: 3.2, h: 2.3, d: 2.9 };
const back = -size.d;
const PARTS = [
    { word: 'REVENUE', fix: 'Sell more fish first.' },
    { word: 'CASH', fix: 'Find the cash first. Any cash.' },
    { word: 'PAYING', fix: 'Pay the bills first.' },
    { word: 'NETWORK', fix: 'Make some friends first.' },
    { word: 'PAPERS', fix: 'Do the paperwork first.' },
];
const LETTERS = 'FISH!';
const STRIPES = [C.coral, 0xf6fbff];
const SHOP_Z = -1.95;
const bay = (i) => -0.26 + i * 0.39;
const lift = (v) => 0.14 + v * 0.0062; // jack height for a value from 0 to 100
const LEVELS = [[85, 'party'], [65, 'steady'], [53, 'wobbly'], [0, 'bad']];
const levelOf = (score) => LEVELS.find(([from]) => score >= from)[1];
const MOODS = { party: 'happy', steady: '', wobbly: 'shock', bad: 'sad' };
const LINES = {
    party: ['We are level! We are LOADED!', 'Free fish! No, wait. Cheap fish!', 'Nobody touch anything. Ever.'],
    steady: ['Steady. Nobody breathe.', 'Standing! Mostly upright!', 'This is fine. Actually fine.'],
    wobbly: ['It creaked. Did you hear it creak?', 'Busy, yes. Balanced, no.', 'Who took a leg off my shop?'],
    bad: ['My fish! They are leaving me!', 'We are open. Wide open.', 'New idea: a floor shop.'],
    builder: ['It is only a plan. Mind the plan.', 'Built so far: this sign.', 'I measured twice. Then lunch.'],
    stuck: ['It was wet. It said wet.', 'I live here now.', 'Send soup. And a chisel.'],
};

function build(ctx) {
    let said = 0;
    const line = (kind) => LINES[kind][said++ % LINES[kind].length];
    const demo = () => (window.Portfolio.demos || {})['msme-underwriting'];

    /* The building site: scaffolding, cones, a big sign and cement nobody has dried. */
    const pole = 0xffc233, plank = 0xc48a4d;
    ctx.add(bake([
        ...[-0.56, 1.5].flatMap(x => [-2.32, -1.62].map(z => [G.rod(0.028, 2.0, 8), pole, [x, 1.0, z]])),
        ...[-0.56, 1.5].flatMap(x => [0.5, 1.2].map(y => [G.rod(0.022, 0.7, 6), pole, [x, y, -1.97], [Math.PI / 2, 0, 0]])),
        ...[-0.56, 1.5].map(x => [G.rod(0.02, 0.98, 6), pole, [x, 0.85, -1.97], [0.78, 0, 0]]),
        [G.rod(0.026, 2.1, 8), pole, [0.47, 1.98, -2.32], [0, 0, Math.PI / 2]],
        [G.slab(2.2, 0.05, 0.62, 0.02), 0x7d7466, [0.52, 0.025, SHOP_Z]],
        ...[[-1.42, -0.42], [1.42, -1.2]].flatMap(([x, z]) => [[G.slab(0.24, 0.03, 0.24, 0.01), 0xff7a2f, [x, 0.015, z]], [G.cone(0.09, 0.28, 14), 0xff7a2f, [x, 0.16, z]], [G.rod(0.066, 0.05, 14, 0.052), 0xffffff, [x, 0.16, z]]]),
        [G.slab(0.4, 0.06, 0.18, 0.02), 0xb4573f, [-1.36, 0.03, -2.45]], [G.slab(0.4, 0.06, 0.18, 0.02), 0xc9674c, [-1.32, 0.09, -2.45]], [G.slab(0.4, 0.06, 0.18, 0.02), 0xb4573f, [-1.37, 0.15, -2.45]],
    ]));
    const banner = pivot(0.47, 1.98, -2.3, bake([[G.slab(1.98, 0.3, 0.04, 0.02), 0x1b2733, [0, 0, 0]]]));
    const plan = sign(1.9, 0.24, { bg: '#ffc233', color: '#1b1206', size: 0.7, font: 'Bricolage Grotesque' }).write('PLAN ONLY. NOT BUILT YET.');
    plan.position.z = 0.024;
    banner.add(plan);
    ctx.add(banner);

    const wet = bake([[G.slab(0.86, 0.05, 0.6, 0.02), plank, [0, 0.02, 0]], [G.slab(0.76, 0.056, 0.5, 0.02), 0xb9c0c4, [0, 0.022, 0]], ...[[-0.26, 0.1], [-0.16, -0.02], [-0.04, 0.1]].map(([x, z]) => [G.ball(0.045, 10), 0x949da3, [x, 0.05, z], [0, 0, 0], [0.8, 0.15, 1.2]])]);
    const pit = pivot(0.94, 0, -0.66, wet);
    const warn = sign(0.5, 0.17, { bg: '#0b1a2c', color: '#ffd36b', size: 0.62, font: 'Bricolage Grotesque' }).write('WET CEMENT');
    warn.position.set(0.94, 0.12, -0.32);
    const stuck = pivot(1.1, -0.13, -0.68, doll({ size: 0.52, wear: 'hardhat' }));
    stuck.rotation.y = -0.35;
    ctx.add(pit, warn, stuck);
    let sink = 0;
    ctx.clickable(stuck, {
        cursor: 'help',
        onClick() { sink = 1; ctx.sound('splat', { pitch: 0.8 }); ctx.say(stuck, line('stuck'), 2000); },
    });

    /* The gauge. */
    const face = drawn(256, 256, (g) => {
        g.fillStyle = '#fdf6e6'; g.fillRect(0, 0, 256, 256);
        g.lineWidth = 30;
        [['#e5484d', 0, 0.53], ['#ffb02e', 0.53, 0.65], ['#7fd08a', 0.65, 0.85], ['#2fae6a', 0.85, 1]].forEach(([color, a, b]) => { g.strokeStyle = color; g.beginPath(); g.arc(128, 132, 88, Math.PI * (1 + a), Math.PI * (1 + b)); g.stroke(); });
    });
    const dial = mesh(new CircleGeometry(0.37, 32), new MeshBasicMaterial({ map: face }), -1.08, 1.56, back + 0.09);
    dial.castShadow = false;
    const needle = pivot(-1.08, 1.545, back + 0.12, bake([[G.box(0.035, 0.27, 0.015), 0x1b2733, [0, 0.12, 0]], [G.ball(0.045, 12), 0x1b2733]]));
    const total = sign(0.4, 0.22, { bg: null, color: '#1b2733', size: 0.95, font: 'Bricolage Grotesque', weight: 800 });
    total.position.set(-1.08, 1.36, back + 0.1);
    ctx.add(bake([[G.rod(0.43, 0.06, 32), 0x25384a, [-1.08, 1.56, back + 0.05], [Math.PI / 2, 0, 0]]]), dial, needle, total);

    /* The shop: five slices, each on its own jack. */
    let values = [78, 72, 85, 60, 70], weak = 3, level = 'steady';
    const slices = PARTS.map((part, i) => {
        const x = bay(i), stripe = STRIPES[i % 2], other = STRIPES[(i + 1) % 2];
        const steel = glow(0xa9b8d6);
        const ram = mesh(G.rod(0.055, 1, 12), steel, x, 0.5, SHOP_Z);
        ctx.add(ram);
        const house = bake([
            [G.slab(0.37, 0.05, 0.5, 0.015), plank],
            [G.box(0.37, 0.7, 0.04), 0x7fc4c9, [0, 0.36, -0.22]], [G.slab(0.37, 0.3, 0.13, 0.02), 0x2f7f86, [0, 0.17, 0.17]], [G.slab(0.37, 0.035, 0.2, 0.01), 0xf6fbff, [0, 0.335, 0.17]],
            [G.box(0.185, 0.03, 0.46), stripe, [-0.092, 0.74, 0.03], [0.3, 0, 0]], [G.box(0.185, 0.03, 0.46), other, [0.092, 0.74, 0.03], [0.3, 0, 0]],
            [G.rod(0.0925, 0.02, 14), stripe, [-0.092, 0.67, 0.25], [Math.PI / 2, 0, 0]], [G.rod(0.0925, 0.02, 14), other, [0.092, 0.67, 0.25], [Math.PI / 2, 0, 0]],
        ]);
        const letter = sign(0.3, 0.28, { bg: '#ffc233', color: '#1b1206', size: 0.95, font: 'Bricolage Grotesque', weight: 800 }).write(LETTERS[i]);
        letter.position.set(0, 0.94, 0.03);
        const label = sign(0.35, 0.25, { bg: '#0b1a2c', color: '#eaf8ff', size: 0.46, font: 'Bricolage Grotesque' });
        label.position.set(0, 0.17, 0.24);
        const board = bake([[G.slab(0.33, 0.31, 0.03, 0.02), 0x5b3b1e, [0, 0.94, 0.01]]]);
        const top = pivot(x, lift(values[i]), SHOP_Z, house, board, letter, label);
        const grip = pivot(x, 0.1, SHOP_Z + 0.32, bake([[G.rod(0.07, 0.3, 14), C.red, [0, 0, 0], [0, 0, Math.PI / 2]], [G.rod(0.075, 0.05, 14), 0xffffff, [-0.09, 0, 0], [0, 0, Math.PI / 2]], [G.rod(0.075, 0.05, 14), 0xffffff, [0.09, 0, 0], [0, 0, Math.PI / 2]]], BAKED_GLOSS));
        const unit = pivot(0, 0, 0, top, grip);
        ctx.add(unit);
        const fish = bake([[G.ball(0.075, 12), [C.sky, C.beak, C.coral, C.aurora, C.violet][i], [0, 0, 0], [0, 0, 0], [1.3, 0.65, 0.5]], [G.cone(0.05, 0.08, 4), [C.sky, C.beak, C.coral, C.aurora, C.violet][i], [-0.12, 0, 0], [0, 0, -Math.PI / 2], [1, 1, 0.4]], [G.ball(0.014, 6), 0x101820, [0.06, 0.015, 0.034]]], BAKED_GLOSS);
        ctx.add(fish);
        const s = { part, x, top, ram, steel, label, grip, fish, high: lift(values[i]), out: 0, kick: 0 };
        // Drag a slice up or down, or tap it to pump its jack. Both turn the dial on the page.
        const set = (v) => { const d = demo(), next = clamp(Math.round(v / 5) * 5, 0, 100); if (d && next !== values[i]) d.set(i, next); };
        let from = 0, y0 = 0;
        ctx.clickable(unit, {
            cursor: 'pull',
            onHover: (over) => grip.scale.setScalar(over ? 1.2 : 1),
            onClick() { s.kick = 1; ctx.sound('clack'); set(values[i] >= 100 ? 0 : values[i] + 20); },
            drag: {
                start(p) { y0 = p.y; from = values[i]; ctx.sound('gate', { vol: 0.6 }); },
                move(p) { set(from + (p.y - y0) / 0.0062); },
                end() { s.kick = 0.6; ctx.sound('thud', { vol: 0.5 }); },
            },
        });
        return s;
    });

    /* The people. */
    const keeper = ctx.penguin({
        x: -0.74, z: -1.34, turn: 0.35, size: 0.66, wear: [['apron', 0xf3ead5], ['bowtie', C.coral]],
        onPoke(bird) { bird.act('shiver'); bird.mood('shock', 1500); ctx.say(bird, line(level)); },
    });
    const builder = ctx.penguin({
        x: -1.28, z: -0.98, turn: 0.4, size: 0.62, wear: ['hardhat', 'vest'],
        onPoke(bird, n) { bird.act(n % 2 ? 'laugh' : 'nod'); ctx.say(bird, line('builder')); },
    });
    const scroll = bake([
        [G.slab(0.4, 0.26, 0.015, 0.005), 0x2f6fc4],
        ...[-0.2, 0.2].map(x => [G.rod(0.025, 0.28, 10), 0x7fb0ee, [x, 0, 0.01]]),
        [G.box(0.18, 0.012, 0.018), 0xffffff, [0, -0.06, 0]],
        ...[-0.08, 0.08].map(x => [G.box(0.012, 0.1, 0.018), 0xffffff, [x, -0.01, 0]]),
        [G.cone(0.13, 0.07, 4), 0xffffff, [0, 0.075, 0], [0, Math.PI / 4, 0], [1, 1, 0.1]],
    ]);
    scroll.position.set(0, 0.04, 0.05);
    scroll.rotation.x = -0.3;
    builder.hands.add(scroll);

    [['shop-steady', 'STEADY', C.green], ['shop-broke', 'BROKE', C.beak], ['shop-new', 'NEW', C.sky]]
        .forEach(([action, label, color], i) => pushButton(ctx, { x: -0.62 + i * 0.48, z: -0.22, action, label, color, height: 0.24, size: 0.95 }));

    /* What the demo says. Heights, tilt, needle and fish all ease toward it in update(). */
    function read(e) {
        values = e.values;
        weak = values[e.weakest] < 100 ? e.weakest : -1;
        slices.forEach((s, i) => s.label.write(`${s.part.word}\n${values[i]}`, i === weak ? '#ffb3ba' : '#eaf8ff', i === weak ? '#5a141b' : '#0b1a2c'));
        total.write(String(e.score));
        score = e.score;
        return levelOf(e.score);
    }
    let score = 74, tilt = 0, shown = 74, spin = 0, party = 0, rest = 6, turn = 0, lastTalk = -9, clock = 0;
    function react() {
        keeper.mood(MOODS[level]);
        if (level === 'party') {
            party = 3;
            ctx.sound('tada'); ctx.sound('cheer');
            ctx.burst(banner, 'confetti', 34, 1.2, -0.5);
            keeper.act('dance'); builder.act('cheer');
        } else if (level === 'steady') { ctx.sound('yes'); keeper.act('nod'); builder.act('nod'); } else if (level === 'wobbly') { ctx.sound('womp', { vol: 0.7 }); keeper.act('shiver'); builder.act('shake'); } else { ctx.sound('crash'); keeper.act('bonk'); builder.act('hop'); }
        if (level !== 'party') party = 0;
        ctx.say(keeper, line(level), 2500);
        lastTalk = clock;
    }
    const start = ctx.state();
    if (start) {
        level = read(start);
        shown = score;
        keeper.mood(MOODS[level]);
        slices.forEach((s, i) => { s.high = lift(values[i]); });
    }
    ctx.on(e => {
        rest = 7;
        const before = level, was = weak;
        level = read(e);
        if (e.changed >= 0) ctx.sound('tick', { pitch: 0.6 + values[e.changed] / 100 });
        // A dial can fire many times a second: only news gets a speech.
        if (level !== before || e.changed < 0) react();
        else if (weak !== was && weak >= 0 && clock - lastTalk > 2.5) { ctx.say(builder, PARTS[weak].fix, 2200); builder.act('point'); lastTalk = clock; }
    });

    const IDLE = [
        () => { sink = Math.max(sink, 0.5); },
        () => { keeper.act('shiver'); },
        () => { if (weak >= 0) { slices[weak].kick = 0.8; ctx.say(builder.head, PARTS[weak].fix, 2400); builder.talk(900); } },
        () => { builder.act('nod'); },
        () => { spin = 1; },
    ];

    function update(dt, now) {
        clock += dt;
        rest -= dt;
        if (rest < 0) { rest = 4.5 + Math.random() * 3; IDLE[turn++ % IDLE.length](); }
        party = Math.max(0, party - dt);
        spin = Math.max(0, spin - dt * 1.4);
        const lean = level === 'bad' ? 0.075 : level === 'wobbly' ? 0.03 : 0;
        tilt = ease(tilt, lean, 3, dt);
        slices.forEach((s, i) => {
            s.high = ease(s.high, lift(values[i]), 9, dt);
            s.kick = Math.max(0, s.kick - dt * 2.2);
            const shaky = i === weak ? 1 : 0;
            const y = s.high + (party > 0 ? Math.abs(Math.sin(now / 140 + i * 0.7)) * 0.05 : 0) - Math.sin(s.kick * Math.PI) * 0.04;
            s.top.position.y = y;
            s.top.rotation.z = -tilt + shaky * Math.sin(now / 70) * 0.012 * (1 + Math.sin(now / 600)) + Math.sin(s.kick * 18) * 0.03 * s.kick;
            s.ram.scale.y = y;
            s.ram.position.y = y / 2;
            s.steel.color.set(shaky ? (Math.sin(now / 160) > 0 ? 0xff5f6d : 0xffb3ba) : 0xa9b8d6);
            s.grip.position.y = y + 0.01;
            // A fish stays on its counter while the slice is high enough; in a bad shop most slide off.
            const off = values[i] < 30 || (level === 'bad' && values[i] < 60);
            s.out = clamp(s.out + (off ? dt * 1.5 : -dt * 2.5), 0, 1);
            const k = smooth(s.out), flop = k > 0.98 ? Math.abs(Math.sin(now / 150 + i * 2)) * 0.06 : 0;
            s.fish.position.set(s.x + Math.sin(i * 5) * 0.06 * k, (y + 0.395) * (1 - k * k) + 0.05 * k + Math.sin(k * Math.PI) * 0.12 + flop, SHOP_Z + 0.18 + k * (0.52 + (i % 2) * 0.16));
            s.fish.rotation.set(-1.35 * k, Math.sin(now / 900 + i) * 0.2 + i * k, k > 0.98 ? Math.sin(now / 110 + i) * 0.25 : 0);
        });
        shown = ease(shown, score, 5, dt);
        needle.rotation.z = Math.PI / 2 - (shown / 100) * Math.PI + (level === 'bad' ? Math.sin(now / 60) * 0.03 : 0) + Math.sin(spin * 20) * 0.1 * spin;
        total.scale.setScalar(1 + Math.min(0.25, Math.abs(shown - score) * 0.02));
        sink = Math.max(0, sink - dt * 1.3);
        stuck.position.y = -0.13 + Math.sin(sink * Math.PI) * 0.09;
        stuck.rotation.z = Math.sin(now / 700) * 0.05 + Math.sin(sink * 22) * 0.14 * sink;
    }
    return { update };
}

export default { size, wall: 0x9a5a52, pitch: 0.14, build };
