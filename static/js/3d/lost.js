/* 404: a penguin on a very small floe in open water, with a map held upside down and a compass that has
   given up. Everything floats on one wave function; the floe is pushed about by clicks on the water and
   always drifts back, and the penguin always ends up on the floe again. */

import {
    BAKED_GLOSS, C, G, Mesh, MeshLambertMaterial, PlaneGeometry, RingGeometry, Vector3,
    bake, clamp, drawn, ease, glow, lerp, mesh, pivot, smooth,
} from '3d/kit';

const HOME = { x: 0, z: 0.75 }, TOP = 0.2;
const SHOVED = ['Hey! I had just found north!', 'That is not helping.', 'I was closer before.', 'Who is driving this thing?', 'Stop steering! I am steering!', 'Wrong way. I think. Is it?'];
const MAP = ['This says we are in a sandwich.', 'I am not lost. I am early.', 'North is the soggy bit.', 'It worked in the other ocean.'];
const LIFTED = ['Put me down! Gently!', 'I can see my house from here! No.', 'Is this the lift?'];
const WET = ['Cold. Very cold.', 'I meant to check the water.', 'There is a fish in my ear.'];
const FAKE = ['Boo. Please do not tell anyone.', 'It is a costume. I made it myself.', 'I am a shark. A small one. Go away.'];

// How far apart the letters float: close together on a phone.
function fit(aspect) {
    const w = Math.max(4.35 * aspect, 5.6);
    return { w, h: w / aspect, wide: Math.min(w * 0.96, 9.8), step: clamp(w * 0.26, 1.72, 2.5) };
}
const swell = (x, z, now) => Math.sin(x * 0.9 + now / 900) * 0.06 + Math.sin(z * 1.4 - now / 1100 + x * 0.4) * 0.05 + Math.sin(x * 2.3 + z * 1.7 + now / 700) * 0.018;

function letter(kind) {
    const ice = 0xa8e2f5, parts = kind === '4'
        ? [[G.slab(0.42, 2.7, 0.55, 0.07), ice, [0.34, 0.65, 0]], [G.slab(1.62, 0.42, 0.5, 0.07), ice, [0, 0.52, 0]], [G.slab(0.42, 1.55, 0.5, 0.07), ice, [-0.52, 1.18, 0], [0, 0, -0.16]],
            [G.slab(0.46, 0.13, 0.6, 0.05), 0xffffff, [0.34, 2, 0]], [G.slab(0.46, 0.13, 0.55, 0.05), 0xffffff, [-0.4, 1.95, 0], [0, 0, -0.16]], [G.slab(0.3, 0.08, 0.54, 0.03), 0xffffff, [0.68, 0.75, 0]], [G.slab(0.5, 0.08, 0.54, 0.03), 0xffffff, [-0.12, 0.75, 0]]]
        : [[G.ring(0.72, 0.25, Math.PI * 2, 18), ice, [0, 0.72, 0], [0, 0, 0], [0.9, 1.36, 1.1]],
            ...[-2, -1, 0, 1, 2].map(k => [G.ball(0.25, 14), 0xffffff, [Math.sin(k * 0.3) * 0.68, 0.74 + Math.cos(k * 0.3) * 1.08, 0], [0, 0, -k * 0.35], [1.05, 0.72, 1.12]])];
    return bake(parts);
}

function build(ctx) {
    /* The water: a cut-out piece of sea, wide enough for the box. */
    const paintSea = (color, opacity) => new MeshLambertMaterial({ color, flatShading: true, transparent: true, opacity });
    const sea = new Mesh(new PlaneGeometry(1, 5, 44, 18).rotateX(-Math.PI / 2).translate(0, 0, -0.45), paintSea(0x4fb8e0, 0.88));
    const edge = new Mesh(new PlaneGeometry(1, 0.55, 44, 1).translate(0, -0.275, 2.05), paintSea(0x2c86b8, 0.92));
    sea.receiveShadow = true;
    ctx.add(sea, edge);

    const letters = ['4', '0', '4'].map((kind, i) => {
        const object = pivot(0, 0, -1.55, letter(kind));
        ctx.add(object);
        const l = { object, i, dunk: 1, spin: 1, warm: 0, over: false };
        ctx.clickable(object, {
            cursor: 'dunk', onHover(over) { l.over = over; },
            onClick() { if (l.dunk > 0.6) l.dunk = 0; l.spin = 0; ctx.sound('splash', { pitch: 0.8 + i * 0.2, vol: 0.7 }); ctx.burst(object, 'drop', 14, 1.2, 0.3); ripple(object.position.x, object.position.z + 0.4); lad.mood('shock', 1100); },
        });
        return l;
    });

    /* The floe and what is on it */
    const floe = pivot(HOME.x, 0, HOME.z, bake([
        [G.rod(0.98, 0.16, 9, 0.92), 0xffffff, [0, TOP - 0.08, 0]], [G.rod(0.8, 0.36, 9, 0.96), 0x9fdcf1, [0, -0.06, 0]], [G.ball(0.13, 8), 0xffffff, [-0.66, TOP, -0.35], [0, 0, 0], [1.5, 0.7, 1]],
    ]));
    ctx.add(floe);
    const compass = pivot(0.68, TOP + 0.13, 0.36, bake([
        [G.rod(0.24, 0.09, 22), 0xd99a2e, [0, 0, 0], [Math.PI / 2, 0, 0]], [G.rod(0.2, 0.02, 22), 0xfff8e4, [0, 0, 0.045], [Math.PI / 2, 0, 0]], [G.ring(0.05, 0.016), 0xd99a2e, [0, 0.28, 0]],
        ...[0, 1, 2, 3].map(i => [G.box(0.018, 0.05, 0.01), C.ink, [Math.sin(i * Math.PI / 2) * 0.16, Math.cos(i * Math.PI / 2) * 0.16, 0.058], [0, 0, i * Math.PI / 2]]),
    ], BAKED_GLOSS));
    const needle = pivot(0, 0, 0.07, bake([[G.cone(0.028, 0.16, 4), C.red, [0, 0.08, 0], [0, 0, 0], [1, 1, 0.4]], [G.cone(0.028, 0.16, 4), 0x33506a, [0, -0.08, 0], [Math.PI, 0, 0], [1, 1, 0.4]]]));
    compass.add(needle);
    compass.rotation.set(-0.45, -0.25, 0);
    compass.scale.setScalar(1.1);
    floe.add(compass);
    let whirl = 0, spring = 1, norths = 0;
    ctx.clickable(compass, { cursor: 'north?', onClick() { whirl = 1; spring = 0; ctx.sound('boing', { pitch: 1.5 }); ctx.say(compass, ['North. Or south.', 'It says yes.', 'Definitely that way. And that way.'][norths++ % 3], 1700); } });

    const lad = ctx.penguin({ parent: floe, x: -0.12, y: TOP, z: 0, size: 0.98, wear: [['scarf', C.red]] });
    const chart = drawn(300, 200, (g, w, h) => {
        g.fillStyle = '#f6e6bd'; g.fillRect(0, 0, w, h);
        g.fillStyle = '#8fd0e6'; g.fillRect(12, 12, w - 24, h - 24);
        g.fillStyle = '#9ccf8a'; g.beginPath(); g.ellipse(88, 78, 52, 32, 0.4, 0, 7); g.ellipse(212, 116, 44, 30, -0.5, 0, 7); g.fill();
        g.strokeStyle = '#d9484f'; g.lineWidth = 6; g.setLineDash([12, 9]); g.beginPath(); g.moveTo(70, 150); g.quadraticCurveTo(140, 60, 232, 104); g.stroke();
        g.setLineDash([]); g.beginPath(); g.moveTo(222, 94); g.lineTo(244, 116); g.moveTo(244, 94); g.lineTo(222, 116); g.stroke();
        g.fillStyle = '#3b2411'; g.font = '800 46px "Bricolage Grotesque", sans-serif'; g.textAlign = 'center'; g.fillText('MAP', 150, 60);
        g.strokeStyle = 'rgba(120,90,40,.35)'; g.lineWidth = 3; [100, 200].forEach(x => { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, h); g.stroke(); });
    });
    const map = mesh(new PlaneGeometry(0.66, 0.44), glow(0xffffff, { map: chart }), 0, 0.07, 0.075);
    const sheet = pivot(0, 0.07, 0.06, bake([[G.box(0.68, 0.46, 0.012), 0xf0dfb4, [0, 0, 0]]]), map);
    map.position.set(0, 0, 0.009);
    map.castShadow = false;
    sheet.rotation.set(-0.35, 0, Math.PI);
    lad.hands.add(sheet);
    const feet = lad.group.children.slice(1, 3);
    // A larger grip around the penguin, so it can be poked and also picked up.
    const grip = mesh(G.rod(0.5, 1.5, 8).translate(0, 0.72, 0), 0xffffff);
    grip.visible = false;
    lad.group.add(grip);

    /* Penguin: 'sit' on the floe, 'held' by the visitor, 'fall', 'swim' for a moment, 'leap' back. */
    let state = 'sit', t = 0, fall = 0, turned = 0, mapTurn = 0, pokes = 0, lifts = 0, dips = 0, land = 1, pointing = 0;
    const from = new Vector3(), hand = new Vector3(), me = lad.group.position, seat = new Vector3(-0.12, TOP, 0);
    const become = (next) => { state = next; t = 0; from.copy(me); };
    ctx.clickable(grip, {
        cursor: 'poke or lift',
        onClick() {
            if (state !== 'sit') { ctx.sound('squawk'); return; }
            ctx.say(lad, MAP[pokes % MAP.length], 2300);
            ctx.sound('paper');
            lad.mood(['happy', 'bored', 'angry', 'happy'][pokes % 4], 1600);
            turned += pokes % 3 === 0 ? 1 : 0;
            pokes++;
        },
        drag: {
            start() { become('held'); hand.copy(me).applyMatrix4(floe.matrix); lad.mood('shock'); ctx.sound('pop'); ctx.say(lad, LIFTED[lifts++ % LIFTED.length], 1700); },
            move(p) { hand.set(clamp(p.x, -view.wide / 2 + 0.6, view.wide / 2 - 0.6), clamp(p.y - 0.75, 0, 1.6), clamp(p.z, 0, 1.4)); },
            end() { if (state === 'held') { become('fall'); fall = 0; } },
        },
    });

    /* The terrible shark */
    const fin = bake([[G.cone(0.24, 0.52, 4), 0x8496ab, [0, 0.2, 0], [0, 0, 0.32], [1, 1, 0.3]], [G.box(0.03, 0.03, 0.36), C.beak, [0.02, -0.06, 0]]], BAKED_GLOSS);
    const fish = bake([
        [G.ball(0.21, 16), C.coral, [0, -0.22, 0], [0, 0, 0], [1.3, 0.9, 0.62]], [G.ball(0.16, 12), 0xffe3d6, [0.05, -0.28, 0], [0, 0, 0], [1.25, 0.75, 0.68]], [G.cone(0.14, 0.19, 4), C.coral, [-0.34, -0.22, 0], [0, 0, -Math.PI / 2], [1, 1, 0.35]],
        ...[-1, 1].flatMap(s => [[G.ball(0.062, 10), 0xffffff, [0.15, -0.16, s * 0.1]], [G.ball(0.032, 8), C.ink, [0.175, -0.155, s * 0.148]]]), [G.rod(0.03, 0.02, 10), 0xb23a4a, [0.27, -0.25, 0], [0, 0, Math.PI / 2]],
    ], BAKED_GLOSS);
    const feel = mesh(G.ball(0.42, 8), 0xffffff);
    feel.visible = false;
    const shark = pivot(0, 0, 0, fin, fish, feel);
    ctx.add(shark);
    let round = 2.4, jump = 1, jumps = 0;
    ctx.clickable(shark, { cursor: 'shark?', onClick() { if (jump > 0.75) jump = 0; ctx.sound('splash', { pitch: 1.3 }); ctx.sound('squawk', { pitch: 1.7, vol: 0.4 }); ctx.burst(shark, 'drop', 12, 1, 0); ctx.say(shark, FAKE[jumps++ % FAKE.length], 2300); ripple(shark.position.x, shark.position.z); } });

    /* A message in a bottle */
    const jar = pivot(0, 0, 0, mesh(G.lathe([[0, 0], [0.13, 0], [0.145, 0.04], [0.145, 0.3], [0.06, 0.44], [0.055, 0.56], [0, 0.56]], 16).translate(0, -0.28, 0), glow(0xb6f7e4, { transparent: true, opacity: 0.55, depthWrite: false })),
        bake([[G.rod(0.055, 0.27, 10), 0xfff3d2, [0, -0.1, 0]], [G.ring(0.058, 0.013), C.red, [0, -0.1, 0], [Math.PI / 2, 0, 0]], [G.rod(0.05, 0.1, 8, 0.06), 0xc48a4d, [0, 0.31, 0]]]));
    jar.scale.setScalar(1.15);
    const bottle = pivot(0, 0, 1.62, jar);
    ctx.add(bottle);
    let drift = 0.35, told = 0;
    ctx.clickable(bottle, { cursor: 'read', onClick() { told = 3; pointing = 3; ctx.sound('pop'); ctx.sound('paper'); ctx.say(bottle, 'Home is that way.', 2800); if (state === 'sit') lad.mood('happy', 2600); } });

    /* Clicking the water pushes the floe away from that place */
    const rings = Array.from({ length: 5 }, () => { const m = new Mesh(new RingGeometry(0.86, 1, 30).rotateX(-Math.PI / 2), glow(0xffffff, { transparent: true, opacity: 0, depthWrite: false })); m.renderOrder = 3; ctx.add(m); return { m, k: 1 }; });
    let nextRing = 0;
    function ripple(x, z) { const r = rings[nextRing++ % rings.length]; r.k = 0; r.m.position.set(x, 0.09, z); }
    const push = { x: 0, z: 0, spin: 0, tilt: 0 }, splashAt = pivot();
    ctx.add(splashAt);
    let shoves = 0, quiet = 0;
    const shove = {
        cursor: 'push',
        onClick(hit) {
            const dx = floe.position.x - hit.x, dz = floe.position.z - hit.z, d = Math.max(0.5, Math.hypot(dx, dz)), power = 3.4 / (0.6 + d * 0.55);
            push.x += (dx / d) * power; push.z += (dz / d) * power * 0.6; push.spin += (dx >= 0 ? 1 : -1) * 0.9; push.tilt = 0.3;
            ripple(hit.x, hit.z);
            splashAt.position.copy(hit);
            ctx.burst(splashAt, 'drop', 14, 1.1, 0.1);
            ctx.sound('splash', { pitch: 1 + Math.random() * 0.3 });
            if (state !== 'sit') return;
            lad.mood(shoves % 2 ? 'angry' : 'shock', 1500);
            if (quiet <= 0) { ctx.say(lad, SHOVED[shoves++ % SHOVED.length], 1900); quiet = 1.1; }
        },
    };
    ctx.clickable(sea, shove);
    ctx.clickable(edge, shove);

    let shape = 0, view = fit(2);
    function layout() {
        shape = ctx.camera.aspect;
        view = fit(shape);
        sea.scale.x = edge.scale.x = view.wide;
        letters.forEach(l => { l.object.position.x = (l.i - 1) * view.step; });
    }

    let idle = 6;
    function update(dt, now) {
        if (ctx.camera.aspect !== shape) layout();
        t += dt;
        quiet -= dt;

        /* Water */
        [sea, edge].forEach(m => {
            const v = m.geometry.attributes.position;
            for (let i = 0; i < v.count; i++) if (m === sea || i < v.count / 2) v.setY(i, swell(v.getX(i) * view.wide, v.getZ(i), now));
            v.needsUpdate = true;
        });
        rings.forEach(({ m }, i) => { const r = rings[i]; r.k = Math.min(1, r.k + dt * 0.9); m.scale.setScalar(0.15 + r.k * 1.5); m.material.opacity = (1 - r.k) * 0.7; });

        /* Floe: pushed, slowed by the water, pulled home by a current */
        const f = floe.position, reach = view.wide / 2 - 1.1;
        push.x += (HOME.x - f.x) * 0.75 * dt; push.z += (HOME.z - f.z) * 1.5 * dt;
        const slow = Math.exp(-1.1 * dt);
        push.x *= slow; push.z *= slow; push.spin *= slow; push.tilt *= Math.exp(-1.6 * dt);
        f.x += push.x * dt; f.z += push.z * dt;
        if (Math.abs(f.x) > reach) { f.x = clamp(f.x, -reach, reach); push.x *= -0.5; }
        if (f.z < 0.05 || f.z > 1.05) { f.z = clamp(f.z, 0.05, 1.05); push.z *= -0.5; }
        f.y = swell(f.x, f.z, now) - push.tilt * 0.1 + Math.sin(now / 160) * push.tilt * 0.12 - (land < 1 ? Math.sin(land * Math.PI) * 0.14 : 0);
        land = Math.min(1, land + dt * 2.5);
        floe.rotation.y = ease(floe.rotation.y + push.spin * dt, 0, 0.8, dt);
        floe.rotation.z = Math.sin(now / 1000) * 0.035 - push.x * 0.05 + Math.sin(now / 130) * push.tilt * 0.16;
        floe.rotation.x = Math.sin(now / 1250 + 1) * 0.03 + push.z * 0.05;

        /* Penguin. Its place is measured from the floe, which it belongs to and which may have turned. */
        floe.updateMatrix();
        if (state === 'held') { me.lerp(hand.clone().applyMatrix4(floe.matrix.clone().invert()), 1 - Math.exp(-16 * dt)); lad.body.rotation.z += Math.sin(now / 90) * 0.12; }
        else if (state === 'fall') {
            fall += 12 * dt;
            me.y -= fall * dt;
            const over = Math.hypot(me.x, me.z) < 1.05;
            if (over && me.y <= TOP) { become('leap'); t = 0.4; land = 0; push.tilt = 0.25; ctx.sound('thud'); ctx.say(lad, 'Thank you. Do not do that again.', 1900); }
            else if (me.y + f.y <= -0.35) { become('swim'); const wet = me.clone().applyMatrix4(floe.matrix); ctx.sound('splash'); ctx.burst(lad.group, 'drop', 20, 1.4, 0.5); ripple(wet.x, wet.z); }
        } else if (state === 'swim') { me.y = -0.5 - f.y + Math.sin(now / 140) * 0.06; if (t > 0.9) { become('leap'); ctx.sound('hop'); ctx.say(lad, WET[dips++ % WET.length], 2000); } }
        else if (state === 'leap') {
            const k = clamp(t / 0.55, 0, 1);
            me.lerpVectors(from, seat, smooth(k));
            me.y += Math.sin(k * Math.PI) * Math.max(0, 0.9 - (from.y > 0 ? 0.8 : 0));
            if (k >= 1) { me.copy(seat); state = 'sit'; land = 0; lad.mood(''); lad.act('shiver'); }
        } else me.copy(seat);
        const sitting = state === 'sit' ? 1 : 0;
        if (sitting) lad.body.position.y -= 0.13;
        feet.forEach((leg, i) => { leg.rotation.x = sitting ? -1.05 + Math.sin(now / 420 + i * 2) * 0.09 : Math.sin(now / 80 + i * Math.PI) * 0.7; leg.position.z = sitting ? 0.27 : 0.04; });
        sheet.visible = state === 'sit';
        mapTurn = ease(mapTurn, turned * Math.PI * 2, 5, dt); // all the way round, so it is upside down again
        sheet.rotation.z = Math.PI + mapTurn + Math.sin(now / 800) * 0.05;
        pointing = Math.max(0, pointing - dt);
        lad.arms.forEach((arm, i) => {
            if (!sitting) { arm.rotation.z += (i ? 1 : -1) * (1.5 + Math.sin(now / 45 + i) * 0.6); return; }
            if (pointing > 0 && i === 0) { arm.rotation.z -= 1.4 + Math.sin(now / 130) * 0.1; return; }
            arm.rotation.x -= 0.95; arm.rotation.z += i ? -0.05 : 0.05;
        });

        /* Compass */
        whirl = Math.max(0, whirl - dt * 0.4);
        spring = Math.min(1, spring + dt * 1.1);
        needle.rotation.z -= (Math.sin(now / 1700) * 3 + Math.sin(now / 460) * 4 + whirl * 34) * dt;
        needle.position.z = 0.07 + Math.abs(Math.sin(spring * Math.PI * 3)) * (1 - spring) * 0.4;

        /* Shark: round and round, out of the water when it is found out */
        jump = Math.min(1, jump + dt * 0.62);
        round += dt * (jump < 1 ? 0.12 : 0.55);
        const rx = Math.min(2.3, view.wide / 2 - 0.55), sx = Math.sin(round) * rx, sz = 0.72 + Math.cos(round) * 1.02, up = smooth(clamp(Math.min(jump * 5, (1 - jump) * 4), 0, 1));
        shark.position.set(sx, swell(sx, sz, now) + 0.03 + up * 0.62 + (jump < 1 ? Math.sin(now / 150) * 0.04 : 0), sz);
        shark.rotation.y = Math.atan2(Math.sin(round) * 1.02, Math.cos(round) * rx) + up * Math.sin(now / 200) * 0.3;
        fish.scale.setScalar(Math.max(0.001, up)); // no peeking under the water
        shark.rotation.z = up * Math.sin(now / 90) * 0.14;

        /* Bottle: floats from right to left, dips under at the ends */
        told = Math.max(0, told - dt);
        if (!told) drift = (drift + dt / 34) % 1;
        const bx = lerp(view.wide / 2 - 0.35, -view.wide / 2 + 0.35, drift), sink = 1 - clamp(Math.min(drift, 1 - drift) * 16, 0, 1);
        bottle.position.set(bx, swell(bx, 1.62, now) + 0.06 - sink * 0.6, 1.62);
        jar.rotation.z = ease(jar.rotation.z, told ? Math.PI / 2 : 0.55 + Math.sin(now / 700) * 0.2, 8, dt);

        letters.forEach(l => {
            l.dunk = Math.min(1, l.dunk + dt * 0.75);
            l.spin = Math.min(1, l.spin + dt * 0.8);
            l.warm = ease(l.warm, l.over ? 1 : 0, 10, dt);
            const o = l.object, dip = Math.sin(l.dunk * Math.PI * 3) * (1 - l.dunk) * 0.85;
            o.position.y = swell(o.position.x, -1.55, now) * 1.6 - dip + l.warm * 0.08 - 0.02;
            o.rotation.set(0, Math.sin(now / 1500 + l.i * 2) * 0.09 + (l.i === 1 ? smooth(l.spin) * Math.PI * 2 : 0), Math.sin(now / 1200 + l.i * 2.1) * 0.045 + dip * 0.12);
        });

        idle -= dt;
        if (idle < 0) {
            idle = 5 + Math.random() * 5;
            const what = Math.floor(Math.random() * 4);
            if (state !== 'sit') return;
            if (what === 0) turned++;
            else if (what === 1) { lad.act('shiver'); lad.mood('sad', 1500); }
            else if (what === 2) { lad.act('shake'); lad.mood('bored', 1800); }
            else { lad.mood('shock', 1600); spring = 0.3; }
        }
    }
    return { update };
}

export default {
    view(aspect) { const { w, h } = fit(aspect); return { w, h, y: aspect < 1.3 ? 0.95 : 0.62, z: 0, deep: 0.6, pitch: 0.24, turn: 0.4 }; },
    hint: 'turn',
    build,
};
