/* AI Learning Platform: an exam booth, a webcam with a very large eye, and a student with ideas.
   The demo on the page counts the infractions; the first is a warning, the second drops the shutter. */

import { BAKED_GLOSS, C, G, MeshBasicMaterial, PlaneGeometry, bake, ball, clamp, drawn, ease, glow, mesh, outBack, outBounce, pivot, rod, sign, slab } from '3d/kit';
import { computer, lampBall, pushButton } from '3d/props';

const size = { w: 3.7, h: 2.4, d: 3 };
const SEAT = { x: -0.26, z: -1.78 };
const BOOTH = { x: -0.42, z: -0.82, w: 1.5, top: 2.02 };
const AISLE = -1.52; // the way round the booth, along the left wall
const FACE = "'Bricolage Grotesque', sans-serif";

const LINES = {
    behave: ['The answer is fish. It is always fish.', 'I am being so good right now.', 'My flipper hurts. That is learning.'],
    fine: ['One face. No fish. Carry on.', 'Good. Suspiciously good.', 'I saw nothing. I looked twice.'],
    absent: ['I was checking the door. It works.', 'I needed air. And a snack.', 'This is not what leaving looks like.'],
    second_person: ['Psst. It is C.', 'Psst. What was the question?', 'Pretend I am a coat.'],
    phone: ['It is my mum. She is a fish.', 'This is a calculator. With gills.', 'One second. It is ringing.'],
    tab_switch: ['It is research! Marine research!', 'How did that get there?', 'Shh, this is the good bit.'],
    warn: ['WARNING! One more and it closes.', 'I saw that. The eye saw that.', 'First strike. There is no third.'],
    close: ['That is two. Exam CLOSED.', 'Zero! A lovely round zero.', 'Shutter! Drop the shutter!'],
    over: ['It is already closed.', 'You cannot fail twice. Sadly.', 'Press NEW for a new exam.'],
    faint: ['Zero is a number. A round one.', 'Tell my notes I loved them.', 'I peaked in nursery.'],
    reset: ['New exam. New me. Same fish.', 'Clean record! Do not breathe on it.', 'This time I shall sit still.'],
};

// A phone shaped like a fish, or a fish shaped like a phone.
const fishPhone = () => {
    const face = mesh(new PlaneGeometry(0.17, 0.1), glow(0xbff4ff), 0.015, 0, 0.042);
    face.castShadow = false;
    return pivot(0, 0, 0, bake([
        [G.slab(0.3, 0.16, 0.07, 0.05), C.coral], [G.cone(0.1, 0.13, 4), C.coral, [-0.2, 0, 0], [0, 0, -Math.PI / 2], [1, 1, 0.35]],
        [G.cone(0.05, 0.08, 4), C.beak, [0.01, 0.1, 0], [0, 0, 0], [1, 1, 0.4]], [G.ball(0.022, 8), 0xffffff, [0.12, 0.03, 0.035]], [G.ball(0.011, 6), 0x101820, [0.125, 0.03, 0.055]],
    ], BAKED_GLOSS), face);
};

function build(ctx) {
    const back = -size.d;
    let lit = 0, closed = false, run = 0, blare = 0, said = 0;
    // Things a gag switches on; every new event switches them all off first.
    const want = { fish: 0, friend: 0, phone: 0, door: 0, shut: 0 };
    const now = { ...want };
    const line = (kind) => LINES[kind][said++ % LINES[kind].length];

    /* The booth: desk, posts and the rolled-up shutter. */
    const left = BOOTH.x - BOOTH.w / 2, right = BOOTH.x + BOOTH.w / 2;
    ctx.add(bake([
        [G.slab(1.2, 0.07, 0.5, 0.03), 0xf0c27a, [-0.45, 0.5, -1.24]],
        ...[[-0.98, -1.44], [0.08, -1.44], [-0.98, -1.06], [0.08, -1.06]].map(([x, z]) => [G.box(0.07, 0.47, 0.07), 0x8a5a30, [x, 0.235, z]]),
        [G.rod(0.2, 0.12, 16), C.coral, [SEAT.x, 0.06, SEAT.z]],
        ...[left, right].flatMap(x => [[G.box(0.08, BOOTH.top, 0.08), C.beak, [x, BOOTH.top / 2, BOOTH.z]], [G.slab(0.2, 0.05, 0.24, 0.02), 0xd98f1d, [x, 0.025, BOOTH.z]]]),
        [G.rod(0.085, BOOTH.w - 0.04, 14), 0xe9eef2, [BOOTH.x, BOOTH.top, BOOTH.z], [0, 0, Math.PI / 2]],
        [G.slab(0.12, 0.24, 0.24, 0.04), C.beak, [left, BOOTH.top, BOOTH.z]], [G.slab(0.12, 0.24, 0.24, 0.04), C.beak, [right, BOOTH.top, BOOTH.z]],
        [G.slab(0.32, 0.012, 0.24, 0.005), 0xffffff, [-0.28, 0.545, -1.2], [0, 0.1, 0]], [G.box(0.22, 0.004, 0.012), 0x7f93a8, [-0.28, 0.554, -1.24], [0, 0.1, 0]], [G.box(0.22, 0.004, 0.012), 0x7f93a8, [-0.28, 0.554, -1.19], [0, 0.1, 0]],
    ]));
    // The shutter unrolls: the panel grows down from the roll and shows ever more of its picture.
    const picture = drawn(512, 640, (g, w, h) => {
        for (let y = 0; y < h; y += 40) { g.fillStyle = '#dfe7ee'; g.fillRect(0, y, w, 34); g.fillStyle = '#aebccb'; g.fillRect(0, y + 34, w, 6); }
        g.strokeStyle = g.fillStyle = '#e5333f';
        g.lineWidth = 58;
        g.beginPath(); g.ellipse(w / 2, h * 0.49, 112, 156, 0, 0, Math.PI * 2); g.stroke();
        g.textAlign = 'center'; g.textBaseline = 'middle';
        g.font = `800 76px ${FACE}`;
        g.fillText('EXAM CLOSED', w / 2, h * 0.12);
    });
    const drop = BOOTH.top - 0.06;
    const shutter = mesh(new PlaneGeometry(BOOTH.w - 0.08, drop).translate(0, -drop / 2, 0), new MeshBasicMaterial({ map: picture, side: 2 }), BOOTH.x, BOOTH.top, BOOTH.z);
    const lip = slab(BOOTH.w - 0.06, 0.07, 0.08, 0.03, C.coral, BOOTH.x, BOOTH.top, BOOTH.z);
    ctx.add(shutter, lip);

    // The monitor. Flip it round and there is a fish on it.
    const pc = computer({ x: -0.84, y: 0.53, z: -1.34, turn: 0.2, text: 'Q1\n2 + 2 = ?', w: 0.56 });
    const swimmer = pivot(0, 0, 0.02, bake([[G.ball(0.07, 12), C.beak, [0, 0, 0], [0, 0, 0], [1.2, 0.8, 0.2]], [G.cone(0.05, 0.07, 4), C.coral, [-0.1, 0, 0], [0, 0, -Math.PI / 2], [1, 1, 0.3]], [G.ball(0.014, 6), 0x101820, [0.05, 0.015, 0.014]]], glow(0xffffff, { vertexColors: true })));
    const video = pivot(0, 0.252, 0.168, mesh(new PlaneGeometry(0.46, 0.29), glow(0x1878c0)), mesh(new PlaneGeometry(0.46, 0.05), glow(0xf2d9a0), 0, -0.12, 0.002), swimmer);
    video.children.forEach(o => { o.castShadow = false; });
    pc.add(video);
    ctx.add(pc);

    // A way out, for a student in a hurry.
    const hole = mesh(new PlaneGeometry(0.62, 1.16), glow(0x2a1238), -1.42, 0.6, back + 0.015);
    const door = pivot(-1.72, 0, back + 0.05, bake([[G.slab(0.6, 1.16, 0.05, 0.02), 0x57b98a, [0.3, 0.59, 0]], [G.slab(0.4, 0.38, 0.06, 0.02), 0x49a378, [0.3, 0.85, 0]], [G.slab(0.4, 0.38, 0.06, 0.02), 0x49a378, [0.3, 0.33, 0]], [G.ball(0.035, 10), C.gold, [0.52, 0.58, 0.05]]]));
    const exit = sign(0.46, 0.18, { bg: '#0b3b26', color: '#8dffc4', size: 0.66, font: 'Bricolage Grotesque' }).write('EXIT');
    exit.position.set(-1.42, 1.33, back + 0.03);
    ctx.add(hole, door, exit);

    // The box where a friend is definitely not hiding.
    const lair = pivot(0.84, 0, -2.38, bake([
        [G.box(0.5, 0.42, 0.03), 0xc98f52, [0, 0.21, 0.2]], [G.box(0.5, 0.42, 0.03), 0xb57d43, [0, 0.21, -0.2]], [G.box(0.03, 0.42, 0.42), 0xb57d43, [-0.25, 0.21, 0]], [G.box(0.03, 0.42, 0.42), 0xb57d43, [0.25, 0.21, 0]],
        [G.box(0.5, 0.02, 0.17), 0xd9a263, [0, 0.4, 0.28], [0.7, 0, 0]], [G.box(0.17, 0.02, 0.42), 0xd9a263, [0.32, 0.4, 0], [0, 0, -0.6]],
    ]));
    const lairTag = sign(0.38, 0.22, { bg: '#f3ead5', color: '#16202c', size: 0.5, font: 'Bricolage Grotesque' }).write('NOT A\nFRIEND');
    lairTag.position.set(0.05, 0.17, 0.225);
    lair.add(lairTag);
    ctx.add(lair);

    // The webcam: a tripod with an eye that follows whoever is up to something.
    const eye = pivot(1.22, 1.42, -2.0);
    eye.rotation.order = 'YXZ';
    const iris = mesh(G.ball(0.12, 20), glow(0x39b6e8), 0, 0, 0.172);
    iris.scale.z = 0.3;
    iris.castShadow = false;
    const lid = mesh(G.dome(0.222, 20), 0x4a5b70);
    eye.add(ball(0.21, 0xffffff, 0, 0, 0, 24), iris, ball(0.06, 0x101820, 0, 0, 0.165, 12), ball(0.018, 0xffffff, 0.03, 0.035, 0.216, 8), lid);
    ctx.add(eye, bake([
        ...[0, 1, 2].map(i => [G.rod(0.022, 0.95, 6), 0x33506a, [1.22 + Math.sin(i * 2.09 + 1.57) * 0.17, 0.46, -2 + Math.cos(i * 2.09 + 1.57) * 0.17], [-Math.cos(i * 2.09 + 1.57) * 0.36, 0, Math.sin(i * 2.09 + 1.57) * 0.36]]),
        [G.rod(0.035, 0.36, 8), 0x33506a, [1.22, 1.04, -2]], [G.ring(0.13, 0.03), C.coral, [1.22, 1.2, -2], [Math.PI / 2, 0, 0]],
    ]));

    // The strikes on the wall, right of where the booth's post stands in front of it, and the alarm.
    ctx.add(bake([[G.slab(1.06, 0.5, 0.07, 0.04), 0x3a2344, [1.3, 2.02, back + 0.04]]]));
    const tally = sign(0.56, 0.36, { bg: '#1b0f22', color: '#ffd36b', size: 0.5, font: 'Bricolage Grotesque' }).write('STRIKES\n0 of 2');
    tally.position.set(1.15, 2.02, back + 0.085);
    const strikes = [1.55, 1.72].map(x => lampBall(0.075, 0x5a3a66, x, 2.02, back + 0.11));
    const beacon = pivot(0.12, 2.02, back + 0.1, rod(0.1, 0.05, 0xe9eef2, 0, -0.08, 0));
    const flash = lampBall(0.09, 0x8f3040, 0, 0, 0);
    beacon.add(flash);
    ctx.add(tally, ...strikes, beacon);

    /* The people. */
    const student = ctx.penguin({
        x: SEAT.x, y: 0.12, z: SEAT.z, size: 0.72, wear: [['beanie', C.sky]],
        onPoke(bird, n) {
            if (closed) { ctx.say(bird, ['Five more minutes.', 'I am one with the floor.', 'Is it over?'][n % 3]); ctx.sound('snore', { vol: 0.5 }); return; }
            bird.act('hop'); bird.mood('shock', 1200);
            ctx.say(bird, ['I was not asleep!', 'Do not help me. It is watching.', 'Is it fish? It feels like fish.'][n % 3]);
        },
    });
    const friend = ctx.penguin({ x: 0.84, y: 0.12, z: -2.4, turn: -0.45, size: 0.6, wear: ['shades', ['scarf', C.violet]], lines: ['I am a coat.', 'You did not see me.'] });
    const examiner = ctx.penguin({ x: 1.4, z: -1.06, turn: -0.5, size: 0.76, wear: ['glasses', ['tie', C.red], 'grad'], lines: ['Eyes on your own fish.', 'I failed this exam once. Good exam.', 'The camera does the work. I do the face.'] });
    friend.group.visible = false;
    const phone = fishPhone(), held = fishPhone();
    phone.position.set(0.04, 0.58, -1.08);
    phone.rotation.set(-0.9, 0.2, 0.1);
    held.position.set(0.17, 0.24, 0.08);
    student.hands.add(held);
    // A phone is small for a thumb: this is never drawn, but it can be tapped.
    const pad = mesh(G.box(0.42, 0.32, 0.2), C.coral);
    pad.visible = false;
    phone.add(pad);
    ctx.add(phone);

    /* What can be pressed. Everything goes through the buttons on the page. */
    const touch = (object, action, cursor, sound, grow = 1.08) => ctx.clickable(object, {
        cursor,
        onHover: (over) => object.scale.setScalar(over ? grow : 1),
        onClick() { ctx.sound(sound); ctx.press(action); },
    });
    touch(pc, 'tab_switch', 'switch tab', 'click');
    touch(lair, 'second_person', 'open', 'paper');
    touch(phone, 'phone', 'answer', 'beep', 1.3);
    touch(door, 'absent', 'leave', 'clack', 1.04);
    pushButton(ctx, { x: 0.74, z: -0.22, action: 'behave', label: 'BEHAVE', color: C.green, height: 0.26, size: 0.98 });
    pushButton(ctx, { x: 1.28, z: -0.22, action: 'reset', label: 'NEW', color: C.beak, height: 0.26, size: 0.98 });
    let blink = 0, stares = 0;
    ctx.clickable(eye, {
        cursor: 'poke',
        onHover: (over) => eye.scale.setScalar(over ? 1.1 : 1),
        onClick() { blink = 1; ctx.sound('boing', { pitch: 1.4 }); ctx.say(eye, ['Ow. My whole face.', 'I never blink. That was a wink.', 'I see you. Both of you.'][stares++ % 3], 2000); },
    });

    /* Acting it out. `run` counts events: a gag stops as soon as a newer event has started. */
    const show = (n) => {
        lit = n;
        tally.write(`STRIKES\n${n} of 2`);
        strikes.forEach((s, i) => s.material.color.set(i < n ? 0xff4d5e : 0x5a3a66));
    };
    const seated = () => Math.abs(student.group.position.x - SEAT.x) < 0.05 && Math.abs(student.group.position.z - SEAT.z) < 0.05;
    async function sitDown(mine) {
        student.stop().mood('');
        const { x, z } = student.group.position;
        if (seated()) { student.halt().turnTo(0); return; }
        if (z > -1.4) {
            if (x > AISLE + 0.1) await student.walkTo(AISLE, z, { speed: 2.6 });
            if (mine !== run) return;
            await student.walkTo(AISLE, SEAT.z, { speed: 2.6 });
            if (mine !== run) return;
        }
        await student.walkTo(SEAT.x, SEAT.z, { speed: 2.4, face: 0 });
    }
    async function collapse(mine) {
        want.shut = 1;
        ctx.sound('crash');
        ctx.say(examiner, line('close'), 2600);
        examiner.act('cheer');
        student.mood('shock');
        await student.walkTo(AISLE, SEAT.z, { speed: 2.6 });
        if (mine !== run) return;
        await student.walkTo(AISLE, -0.42, { speed: 2.6 });
        if (mine !== run) return;
        await student.walkTo(-0.62, -0.42, { speed: 2, face: Math.PI / 2 });
        if (mine !== run) return;
        ctx.say(student, line('faint'), 2600);
        student.mood('dizzy');
        await ctx.wait(500);
        if (mine !== run) return;
        student.act('faint');
        ctx.sound('thud');
        ctx.sound('womp', { vol: 0.8 });
    }
    // The culprit gets a word in first, then the examiner.
    function alarm(mine, e, culprit) {
        show(e.infractions);
        blare = 1.3;
        ctx.sound('alarm');
        examiner.act('point'); examiner.mood('angry', 2400);
        student.mood('shock', 1500);
        ctx.say(culprit, line(e.sight), 1500);
        ctx.wait(1500).then(() => { if (mine === run && !e.closed) ctx.say(examiner, line('warn')); });
    }
    const GAGS = {
        async absent(mine, e) {
            want.door = 1;
            student.mood('happy');
            ctx.sound('slide');
            await student.walkTo(-1.42, -2.42, { speed: 2.3, face: 0.4 });
            if (mine !== run) return;
            alarm(mine, e, student);
        },
        async second_person(mine, e) {
            want.friend = 1;
            ctx.sound('pop', { pitch: 0.8 });
            await ctx.wait(550);
            if (mine !== run) return;
            student.act('shake');
            alarm(mine, e, friend);
        },
        async phone(mine, e) {
            want.phone = 1;
            student.mood('happy');
            ctx.sound('beep', { pitch: 1.7 });
            await ctx.wait(650);
            if (mine !== run) return;
            alarm(mine, e, student);
        },
        async tab_switch(mine, e) {
            want.fish = 1;
            student.mood('happy');
            ctx.sound('bubble');
            await ctx.wait(750);
            if (mine !== run) return;
            alarm(mine, e, student);
        },
    };
    const tidy = () => { want.fish = want.friend = want.phone = want.door = 0; };

    async function check(e) {
        if (e.wasClosed) {
            examiner.act('shake');
            ctx.sound('no');
            ctx.say(examiner, line('over'));
            return;
        }
        const mine = ++run;
        tidy();
        closed = e.closed;
        const home = sitDown(mine);
        if (!e.violation) {
            show(e.infractions);
            examiner.act('nod'); examiner.mood('happy', 1600);
            ctx.say(examiner, line('fine'), 1500);
            await home;
            if (mine !== run) return;
            for (let i = 0; i < 4; i++) {
                ctx.sound('key');
                if (i % 2 === 0) ctx.burst(student.head, 'drop', 4, 0.4, 0.4);
                await student.act('push', 400);
                if (mine !== run) return;
            }
            ctx.say(student, line('behave'));
            return;
        }
        show(e.infractions - 1);
        await GAGS[e.sight](mine, e);
        if (mine !== run) return;
        await ctx.wait(e.closed ? 1500 : 2200);
        if (mine !== run) return;
        tidy();
        if (e.closed) collapse(mine); else sitDown(mine);
    }
    function reset() {
        const mine = ++run;
        tidy();
        want.shut = 0;
        closed = false;
        blare = 0;
        show(0);
        ctx.sound('gate');
        ctx.say(student, line('reset'));
        examiner.act('nod');
        sitDown(mine);
    }
    ctx.on(e => (e.action === 'reset' ? reset() : check(e)));

    // The demo may have started before the room did.
    const state = ctx.state();
    if (state) {
        show(state.infractions);
        if (state.closed) {
            closed = true;
            want.shut = now.shut = 1;
            student.group.position.set(-0.62, 0, -0.42);
            student.group.rotation.y = Math.PI / 2;
            student.mood('dizzy').act('faint', 1);
        }
    }

    let rest = 6, turn = 0;
    const IDLE = [
        () => { blink = 1; },
        () => { if (!closed) student.act('push', 500); },
        () => { examiner.act('nod'); },
        () => { if (!closed) { student.mood('sleep', 1500); ctx.wait(1500).then(() => { if (!closed) student.act('hop'); }); } },
        () => { ctx.say(examiner.head, closed ? 'Mind the student.' : 'Tick. Tock. That is me, not a clock.', 2400); examiner.talk(900); },
    ];

    function update(dt, time) {
        rest = student.busy || blare > 0 ? 6 : rest - dt;
        if (rest < 0) { rest = 4 + Math.random() * 3; IDLE[turn++ % IDLE.length](); }

        Object.keys(want).forEach(k => { const speed = k === 'shut' ? (want.shut ? 1.5 : 2.2) : k === 'fish' ? 2.2 : 4; now[k] += clamp(want[k] - now[k], -speed * dt, speed * dt); });
        // Shutter.
        const fall = want.shut ? outBounce(now.shut) : now.shut, open = Math.max(0.02, fall);
        shutter.visible = fall > 0.02;
        shutter.scale.y = open;
        picture.repeat.y = open;
        lip.position.y = BOOTH.top - drop * Math.max(0.05, fall) + 0.02;
        // Monitor: one full turn, with the picture swapped while its back is showing.
        pc.rotation.y = 0.2 + now.fish * Math.PI * 2;
        video.visible = now.fish > 0.5;
        pc.screen.visible = !video.visible;
        swimmer.position.set(Math.sin(time / 420) * 0.09, Math.sin(time / 260) * 0.05, 0.02);
        swimmer.rotation.y = Math.cos(time / 420) > 0 ? 0 : Math.PI;
        // Friend, phone and door.
        friend.group.visible = now.friend > 0.02;
        friend.group.scale.setScalar(0.6 * Math.max(0.02, want.friend ? outBack(now.friend) : now.friend));
        held.visible = now.phone > 0.05;
        held.scale.setScalar(Math.max(0.05, now.phone) * 1.8);
        phone.visible = !held.visible;
        door.rotation.y = -now.door * 1.25;
        // The student stands on a stool only while at the desk.
        student.group.position.y = ease(student.group.position.y, Math.hypot(student.group.position.x - SEAT.x, student.group.position.z - SEAT.z) < 0.25 ? 0.12 : 0, 14, dt);
        // The eye.
        const p = student.group.position, bored = Math.sin(time / 2600) > 0.55 && blare <= 0;
        const dx = (bored ? 0.6 : p.x) - eye.position.x, dz = (bored ? 4 : p.z + 1.5) - eye.position.z;
        eye.rotation.y = ease(eye.rotation.y, clamp(Math.atan2(dx, dz), -0.55, 0.55), 6, dt);
        eye.rotation.x = ease(eye.rotation.x, clamp(Math.atan2(eye.position.y - (bored ? 1.7 : 0.75), Math.hypot(dx, dz)), -0.4, 0.32), 6, dt);
        blink = Math.max(0, blink - dt * 3.5);
        lid.rotation.x = -1.2 + Math.sin(blink * Math.PI) * 2.2 + (blare > 0 ? 0.35 : 0);
        // The alarm.
        blare = Math.max(0, blare - dt);
        const hot = blare > 0 && Math.sin(time / 55) > 0;
        flash.material.color.set(hot ? 0xffd0d4 : blare > 0 ? 0xff3348 : 0x8f3040);
        flash.scale.setScalar(hot ? 1.35 : 1);
        iris.material.color.set(blare > 0 ? 0xff4d5e : lit ? 0xffa53a : 0x39b6e8);
    }
    return { update };
}

export default { size, wall: 0x7a4a86, pitch: 0.14, build };
