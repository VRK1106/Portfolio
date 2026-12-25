/* Skills: four waiters, each with one layer of the stack piled on a tray. Click a crate to hear where
   the skill was used; bump a waiter too often and the tower comes down. The boxes and trays are placed
   fresh every frame from each crate's state, so any number of clicks ends in a tidy tower. */

import { BAKED, C, G, MeshBasicMaterial, Mesh, PlaneGeometry, bake, bakeGeometry, clamp, drawn, ease, lerp, mesh, outBack, pivot, smooth } from '3d/kit';

const CRATE = { w: 1.46, h: 0.4, d: 0.86 };
const STAFF = [
    { color: 0x6dffb0, tint: '#e6fff1', wear: [['bowtie', C.red]], tray: 1.36, hold: true, says: ['Careful. This is the backend.', 'I carry the server. Literally.'] },
    { color: 0x9ff0ff, tint: '#ebfcff', wear: ['glasses', ['bowtie', C.violet]], tray: 1.36, hold: true, says: ['My model says: do not touch.', 'I predicted you would do that.'] },
    { color: 0xb69cff, tint: '#f2ecff', wear: ['captain', ['bowtie', C.beak]], tray: 1.41, says: ['Containers go on the ship. Slowly.', 'Do not rock the boat.'] },
    { color: 0xffb02e, tint: '#fff3d9', wear: ['chef', 'apron', ['bowtie', C.coral]], tray: 1.66, says: ['Careful, the hardware is hot.', 'Three crates. Still my personal best.'] },
];
const CRASHED = ['Stack overflow!', 'It worked on my tray.', 'Nobody saw that.', 'Gravity was not in the spec.', 'There goes my tip.'];
const REBUILT = ['There. Nobody breathe.', 'Good as new. Mostly.', 'Rebuilt. Please stop helping.'];
const BUSY = ['I am busy cleaning up!', 'Not now!', 'You did this.'];

// Four columns across the box, as wide as the text below them; a phone gets narrower crates.
function fit(aspect) {
    const w = Math.max(4.75 * aspect, 5.3), col = aspect < 1.3 ? 1.2 : w * 0.245;
    // `low` is the space below the ice, for the hint on the page: two lines of it on a phone.
    return { w, h: w / aspect, low: aspect < 1.3 ? 1 : 0.62, col, crate: Math.min(CRATE.w, col - 0.12) };
}

const usedIn = (used) => (used.length > 2 ? `${used.slice(0, 2).join(', ')} and ${used.length - 2} more` : used.join(', ') || 'Still in training.');

// The name on the front of a crate. `wide` is the crate's width on screen, so letters keep their shape.
function label(name, tint) {
    const texture = drawn(512, 112, () => {});
    let wide = CRATE.w, last = 0;
    const draw = () => {
        const g = texture.image.getContext('2d'), pull = CRATE.w / wide;
        const lines = name.length > 14 && name.includes('-') ? name.split(/(?<=-)/) : [name];
        g.setTransform(1, 0, 0, 1, 0, 0);
        g.fillStyle = tint;
        g.fillRect(0, 0, 512, 112);
        g.scale(pull, 1);
        g.fillStyle = '#10202f';
        g.textAlign = 'center';
        g.textBaseline = 'middle';
        let letter = lines.length > 1 ? 52 : 82;
        g.font = `700 ${letter}px "Bricolage Grotesque", sans-serif`;
        const widest = Math.max(...lines.map(l => g.measureText(l).width)), room = 480 / pull;
        if (widest > room) { letter *= room / widest; g.font = `700 ${letter}px "Bricolage Grotesque", sans-serif`; }
        lines.forEach((l, i) => g.fillText(l, 256 / pull, 60 + (i - (lines.length - 1) / 2) * letter * 0.92));
        texture.needsUpdate = true;
    };
    if (document.fonts) document.fonts.ready.then(draw);
    return { texture, fit(w) { if (w !== last) { wide = last = w; draw(); } } };
}

function build(ctx) {
    const groups = JSON.parse(ctx.box.dataset.groups || '[]');
    const lit = BAKED.clone();
    lit.emissive.set(0x4a4a30);
    const plate = new PlaneGeometry(CRATE.w * 0.82, CRATE.h * 0.66);
    const crates = [];

    const floor = bake([
        [G.box(1, 0.16, 2.1), 0xd9f4fc, [0, -0.08, -0.3]],
        [G.box(0.985, 0.2, 2), 0x7cc4e0, [0, -0.25, -0.32]],
    ]);
    const snow = bake([[-0.46, -0.7, 0.34], [-0.25, -0.95, 0.22], [0.02, -0.9, 0.3], [0.26, -0.98, 0.24], [0.47, -0.75, 0.36], [0.37, 0.6, 0.09], [-0.38, 0.62, 0.1]]
        .map(([x, z, r]) => [G.ball(r, 10), 0xf4fbff, [x * 10, 0, z], [0, 0, 0], [1.5, 0.75, 0.8]]));
    ctx.add(floor, snow);

    const waiters = groups.slice(0, STAFF.length).map((group, n) => {
        const job = STAFF[n];
        const home = pivot();
        ctx.add(home);
        const bird = ctx.penguin({ parent: home, size: 0.95, wear: job.wear, onPoke: () => poke(me) });
        const tray = bake([[G.rod(0.62, 0.05, 28, 0.66), 0xe3ebf4, [0, 0, 0]], [G.ring(0.64, 0.03), 0xb9c8da, [0, 0.03, 0], [Math.PI / 2, 0, 0]]]);
        home.add(tray);
        const body = bakeGeometry([
            [G.box(CRATE.w, CRATE.h, CRATE.d), job.color],
            ...[-1, 1].flatMap(s => [
                [G.box(CRATE.w * 1.01, 0.03, CRATE.d * 1.02), C.plank, [0, s * (CRATE.h / 2 - 0.01), 0]],
                [G.box(0.05, CRATE.h, CRATE.d * 1.02), C.plank, [s * (CRATE.w / 2 - 0.018), 0, 0]],
            ]),
        ]);
        const me = { n, job, home, bird, tray, says: 0, mode: 'fine', t: 0, shake: 0, hold: 1, tilt: 0, stare: 0, next: 0, x: 0 };
        me.crates = group.skills.map((skill, i) => {
            const text = label(skill.name, job.tint);
            const front = new Mesh(plate, new MeshBasicMaterial({ map: text.texture }));
            front.position.z = CRATE.d * 0.516;
            const box = mesh(body, BAKED);
            const object = pivot(0, 0, 0, box, front);
            home.add(object);
            const crate = { skill, i, me, box, object, text, mode: 'stack', k: 0, pop: 1, wiggle: 0, glow: 0, hover: 0, over: false, twist: Math.sin(n * 7 + i * 5) * 0.07, v: { x: 0, y: 0, z: 0, spin: 0 }, from: null };
            crates.push(crate);
            ctx.clickable(object, {
                cursor: 'where?',
                onHover(over) { crate.over = over; if (over) ctx.sound('tick', { pitch: 0.8 + i * 0.08 }); },
                onClick: () => pick(crate),
            });
            return crate;
        });
        return me;
    });

    // One bubble for all crates; it follows the crate that was picked last.
    const note = pivot();
    ctx.add(note);
    let picked = null;

    function pick(crate) {
        const { me, skill } = crate;
        picked = crate;
        crate.pop = 0;
        crate.glow = 2.6;
        if (crate.mode === 'rest' || crate.mode === 'fall') { crate.mode = 'fall'; crate.v = { x: 0, y: 2.6, z: 0, spin: 4 }; }
        ctx.sound('pop', { pitch: 0.8 + crate.i * 0.1 });
        ctx.sound('squawk', { pitch: 1 + me.n * 0.08, vol: 0.5 });
        me.bird.talk(1100);
        me.bird.mood(skill.used.length ? 'happy' : 'shock', 1600);
        ctx.say(note, usedIn(skill.used), 2800);
        document.dispatchEvent(new CustomEvent('stack:pick', { detail: { skill: skill.name } }));
    }
    document.addEventListener('stack:show', (e) => {
        const crate = crates.find(c => c.skill.name === (e.detail && e.detail.skill));
        if (!crate) return;
        crate.wiggle = 1;
        crate.glow = Math.max(crate.glow, 1.4);
    });

    function poke(me) {
        if (me.mode !== 'fine') {
            me.bird.act('shake'); me.bird.mood('angry', 1200);
            ctx.say(me.bird, BUSY[me.says++ % BUSY.length], 1600);
            return;
        }
        me.shake += 1;
        if (me.shake > 1.75) { crash(me); return; }
        ctx.sound('boing', { pitch: 0.9 + me.n * 0.1 });
        me.bird.mood('shock', 1200);
        ctx.say(me.bird, me.job.says[me.says++ % me.job.says.length], 1900);
    }
    let crashes = 0;
    function crash(me) {
        me.mode = 'down'; me.t = 0; me.shake = 0;
        ctx.sound('crash');
        me.bird.act('hop'); me.bird.mood('shock');
        ctx.say(me.bird, CRASHED[crashes++ % CRASHED.length], 2400);
        const side = Math.random() < 0.5 ? -1 : 1;
        me.crates.forEach((c, i) => {
            const way = i % 2 ? side : -side;
            c.mode = 'fall';
            c.v = { x: way * (0.7 + Math.random() * 0.7), y: 0.4 + Math.random() * 1.1, z: i % 3 === 2 ? -1 : 1 + Math.random() * 0.7, spin: way * -(3 + Math.random() * 4) };
        });
        waiters.forEach(w => { if (w !== me && w.mode === 'fine') { w.stare = 2.4; w.bird.watch = false; w.bird.look(me.home.position.clone().setY(0.5)); w.bird.mood(w.n % 2 ? 'happy' : 'shock', 2200); w.shake += 0.3; } });
    }

    // Lines the waiters up with the columns of the page.
    let shape = 0, view = fit(1.6);
    function layout() {
        shape = ctx.camera.aspect;
        view = fit(shape);
        waiters.forEach(w => { w.home.position.x = (w.n - (waiters.length - 1) / 2) * view.col; });
        waiters.forEach(w => { w.tray.scale.setScalar(clamp(view.crate / 1.3, 0.8, 1)); });
        floor.scale.x = view.w * 0.92;
        snow.scale.x = view.w * 0.088;
        crates.forEach(c => { c.object.scale.x = view.crate / CRATE.w; c.text.fit(view.crate); });
    }
    const reach = ctx.lights.sun.shadow.camera;
    Object.assign(reach, { left: -7.5, right: 7.5 });
    reach.updateProjectionMatrix();

    // Where crate i of a tower stands now, given how far the waiter leans.
    function slot(me, i, lean) {
        const up = me.job.tray * 0.95 + 0.05 + me.bird.body.position.y * 0.95;
        return { x: me.x + lean * (0.4 + i * (i + 1) * 0.075), y: up + (i + 0.5) * CRATE.h, z: 0, tip: -lean * (i + 1) * 0.16 };
    }
    // The floor under a falling crate, or the crates that already lie there.
    function ground(crate) {
        const p = crate.object.position, a = crate.object.rotation.z;
        let y = (Math.abs(Math.cos(a)) * CRATE.h + Math.abs(Math.sin(a)) * view.crate) / 2;
        const half = y - CRATE.h / 2;
        crate.me.crates.forEach(o => {
            const q = o.object.position;
            if (o !== crate && o.mode === 'rest' && Math.abs(q.x - p.x) < view.crate * 0.8 && Math.abs(q.z - p.z) < CRATE.d * 0.8) y = Math.max(y, q.y + CRATE.h + half);
        });
        return y;
    }

    let idle = 5;
    function gag() {
        const free = waiters.filter(w => w.mode === 'fine' && w.shake < 0.2);
        if (!free.length) return;
        const w = free[Math.floor(Math.random() * free.length)], what = Math.floor(Math.random() * 4);
        if (what === 0) { w.shake += 0.8; w.bird.mood('shock', 1500); }
        else if (what === 1) { w.bird.act('shiver'); w.shake += 0.6; }
        else if (what === 2) { w.bird.mood('sleep', 1900); w.nod = 1.9; }
        else { const top = w.crates[w.crates.length - 1]; if (top) top.wiggle = 1; w.bird.mood('bored', 1600); }
    }

    function update(dt, now) {
        if (ctx.camera.aspect !== shape) layout();
        idle -= dt;
        if (idle < 0) { idle = 5 + Math.random() * 4; gag(); }

        waiters.forEach(me => {
            const { bird, tray, n } = me;
            me.t += dt;
            me.shake = Math.max(0, me.shake - dt * 0.34);
            if (me.stare > 0 && (me.stare -= dt) <= 0) bird.watch = true;
            if (me.nod > 0 && (me.nod -= dt) <= 0) { me.shake += 1.1; bird.mood('shock', 900); } // woke up just in time
            const calm = Math.sin(now / 900 + n * 1.7) * 0.055;
            const lean = me.mode === 'fine' ? calm + Math.sin(now / 150 + n) * me.shake * 0.17 : calm * 0.4;
            me.x = ease(me.x, lean * 0.7, 14, dt);
            bird.group.position.x = me.x;
            bird.body.rotation.z -= lean * 0.5;

            me.hold = ease(me.hold, me.mode === 'down' ? 0 : 1, 9, dt);
            const flap = Math.sin(now / 90) * Math.min(0.35, me.shake * 0.2);
            bird.arms.forEach((arm, k) => { arm.rotation.z = lerp(arm.rotation.z, (k ? 1 : -1) * ((me.job.hold ? 2.72 : 1.55) + (k ? flap : -flap)), me.hold); });
            const seat = slot(me, 0, lean);
            me.tilt = ease(me.tilt, me.mode === 'down' ? 0.5 : 0, 8, dt);
            tray.position.set(seat.x, seat.y - CRATE.h / 2 - 0.03, 0);
            tray.rotation.z = -lean * 0.3 + me.tilt;

            if (me.mode === 'down' && me.t > 2.1) { me.mode = 'mend'; me.t = 0; me.next = 0; bird.mood('sad'); }
            if (me.mode === 'mend') {
                const c = me.crates[me.next];
                if (c && me.t > 0.2) {
                    me.t = 0; me.next++;
                    c.mode = 'home'; c.k = 0;
                    c.from = { x: c.object.position.x, y: c.object.position.y, z: c.object.position.z, tip: c.object.rotation.z };
                    ctx.sound('pop', { pitch: 0.7 + me.next * 0.12 });
                } else if (!c && me.t > 0.5) {
                    me.mode = 'fine'; me.shake = 0;
                    bird.mood('happy', 1800); bird.act('nod');
                    ctx.sound('ding');
                    ctx.say(bird, REBUILT[(crashes + n) % REBUILT.length], 1800);
                }
            }

            me.crates.forEach((c, i) => {
                const { object, v } = c, p = object.position, s = slot(me, i, lean);
                if (c.mode === 'stack') { p.set(s.x, s.y, s.z); object.rotation.set(0, c.twist, s.tip); }
                else if (c.mode === 'home') {
                    c.k = Math.min(1, c.k + dt * 2.6);
                    const k = smooth(c.k);
                    p.set(lerp(c.from.x, s.x, k), lerp(c.from.y, s.y, outBack(c.k)) + Math.sin(c.k * Math.PI) * 0.5, lerp(c.from.z, s.z, k) + Math.sin(c.k * Math.PI) * 0.7);
                    object.rotation.set(0, c.twist + k * Math.PI * 2, lerp(c.from.tip, s.tip, k));
                    if (c.k >= 1) c.mode = 'stack';
                } else if (c.mode === 'fall') {
                    v.y -= 11 * dt;
                    p.x += v.x * dt; p.y += v.y * dt; p.z += v.z * dt;
                    // Not too far from the waiter, and never past the edge of the picture.
                    const edge = view.w * 0.46 - view.crate / 2, at = me.home.position.x;
                    const x = clamp(p.x, Math.max(-view.col * 0.42, -edge - at), Math.min(view.col * 0.42, edge - at));
                    if (x !== p.x) { p.x = x; v.x *= -0.5; }
                    p.z = clamp(p.z, -0.85, 0.6);
                    object.rotation.z += v.spin * dt;
                    const y = ground(c);
                    if (p.y < y) {
                        p.y = y;
                        if (v.y < -1.6) { ctx.sound('clack', { pitch: 0.5 + i * 0.05, vol: Math.min(1, -v.y / 6) }); v.y *= -0.34; v.x *= 0.6; v.z *= 0.6; v.spin *= 0.5; } else c.mode = 'rest';
                    }
                } else {
                    // Lies down flat, name to the front.
                    object.rotation.z = ease(Math.atan2(Math.sin(object.rotation.z), Math.cos(object.rotation.z)), 0, 14, dt);
                    p.y = ease(p.y, ground(c), 14, dt);
                }

                if (c.pop < 1) {
                    c.pop = Math.min(1, c.pop + dt * 1.5);
                    const out = Math.sin(c.pop * Math.PI);
                    p.z += out * 0.6;
                    p.y += out * 0.06;
                    if (c.mode === 'stack') object.rotation.y += smooth(c.pop) * Math.PI * 2;
                }
                if (c.wiggle > 0) {
                    c.wiggle = Math.max(0, c.wiggle - dt * 1.4);
                    object.rotation.z += Math.sin(now / 38) * 0.07 * c.wiggle;
                    p.z += c.wiggle * 0.12;
                }
                c.glow = Math.max(0, c.glow - dt);
                c.hover = ease(c.hover, c.over ? 1 : 0, 16, dt);
                p.z += c.hover * 0.14;
                c.box.material = c.glow > 0 || c.over ? lit : BAKED;
            });
        });
        if (picked) note.position.copy(picked.object.position).add(picked.me.home.position);
    }
    return { update };
}

export default {
    view(aspect) { const { w, h, low } = fit(aspect); return { w, h, y: h / 2 - low, pitch: 0.12, turn: 0.45 }; },
    hint: 'turn',
    build,
};
