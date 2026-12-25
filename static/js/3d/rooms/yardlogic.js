/* YardLogic: a gate, a yard with 12 slots, and penguins who drive badly. The demo on the page picks
   the slot; the cars act it out one at a time. */

import {
    BAKED_GLOSS, C, CircleGeometry, CurvePath, CylinderGeometry, G, Group, LineCurve3, MeshBasicMaterial, PlaneGeometry,
    QuadraticBezierCurve3, Vector3, bake, box, clamp, drawn, glow, mesh, pivot, rng, sign, smooth,
} from '3d/kit';
import { doll } from '3d/penguin';
import { computer, lampBall, pushButton } from '3d/props';

const GATE_X = -2.75;
const AISLE_X = -1.75;
const COLUMNS = [-0.55, 0.7, 1.95, 3.2];
const ROWS = {
    A: { lane: -0.62, z: -1.35, len: 0.95, size: 'Small' },
    B: { lane: -2.2, z: -3, len: 1.15, size: 'Medium' },
    C: { lane: -3.98, z: -4.95, len: 1.5, size: 'Large' },
};
const size = { w: 8.4, h: 2.9, d: 6 };
const DRIVERS = ['Beep beep!', 'Which one is the brake?', 'I have a licence. Probably.', 'Wheee!', 'Is this the fish drive-through?', 'Parallel parking? No thanks.'];
const REFUSED = ['But I drove all the way from Norway!', 'I will park on YOU then.', 'Fine. I will circle until 2028.'];

function car(kind) {
    const [w, l, color] = { Small: [0.5, 0.7, C.beak], Medium: [0.56, 0.94, C.coral], Large: [0.64, 1.32, C.green] }[kind];
    const parts = [[G.slab(w, 0.2, l, 0.07), color, [0, 0.21, 0]], [G.slab(w * 1.04, 0.05, l * 1.02, 0.02), 0xe9eef2, [0, 0.13, 0]]];
    if (kind === 'Large') parts.push([G.slab(w * 1.02, 0.52, l * 0.52, 0.05), C.snow, [0, 0.54, -l * 0.22]], [G.box(w * 1.03, 0.09, l * 0.5), C.sky, [0, 0.56, -l * 0.22]]);
    else parts.push([G.slab(w * 0.8, 0.12, 0.05, 0.02), 0xbfe9f7, [0, 0.36, l * 0.2], [-0.4, 0, 0]], [G.slab(w * 0.8, 0.2, 0.1, 0.04), C.navy, [0, 0.36, -l * 0.27]]);
    [-1, 1].forEach(s => {
        [-0.3, 0.3].forEach(k => parts.push([G.rod(0.12, 0.09, 14), 0x101820, [s * w * 0.5, 0.12, k * l], [0, 0, Math.PI / 2]], [G.rod(0.05, 0.1, 8), 0xe9eef2, [s * w * 0.5, 0.12, k * l], [0, 0, Math.PI / 2]]));
        parts.push([G.ball(0.05, 8), 0xfff2c4, [s * w * 0.32, 0.24, l * 0.5]]);
    });
    const g = new Group();
    const driver = doll({ size: 0.36, wear: kind === 'Large' ? 'cap' : 'goggles' });
    driver.position.set(0, 0.2, kind === 'Large' ? l * 0.2 : -l * 0.04);
    g.add(bake(parts, BAKED_GLOSS), driver);
    g.userData = { driver, y: 0.2 };
    return g;
}

// Straight stretches joined by rounded corners, on the floor.
function route(points) {
    const path = new CurvePath();
    const v = points.map(([x, z]) => new Vector3(x, 0, z));
    let from = v[0];
    for (let i = 1; i < v.length - 1; i++) {
        const back = v[i - 1].clone().sub(v[i]), on = v[i + 1].clone().sub(v[i]);
        const r = Math.min(0.42, back.length() / 2, on.length() / 2);
        const a = v[i].clone().addScaledVector(back.normalize(), r), b = v[i].clone().addScaledVector(on.normalize(), r);
        path.add(new LineCurve3(from, a));
        path.add(new QuadraticBezierCurve3(a, v[i], b));
        from = b;
    }
    path.add(new LineCurve3(from, v[v.length - 1]));
    return path;
}

function build(ctx) {
    const back = -size.d;
    // Floor lanes and slots.
    const slots = {};
    Object.entries(ROWS).forEach(([row, { z, len, lane }]) => {
        const strip = box(5.4, 0.012, 0.62, C.slate, 1.35, 0.008, lane);
        strip.castShadow = false;
        ctx.add(strip);
        COLUMNS.forEach((x, i) => {
            const id = row + (i + 1);
            const line = glow(0xbfe9f7);
            const frame = bake([[G.box(0.035, 0.012, len), 0xffffff, [-0.46, 0, 0]], [G.box(0.035, 0.012, len), 0xffffff, [0.46, 0, 0]], [G.box(0.95, 0.012, 0.035), 0xffffff, [0, 0, -len / 2]]], line);
            frame.castShadow = false;
            const tag = sign(0.56, 0.28, { bg: null, color: '#d9f4fc', size: 0.6, font: 'Bricolage Grotesque' }).write(id);
            tag.position.y = 0.012;
            tag.rotation.x = -Math.PI / 2;
            const mark = pivot(x, 0.015, z, frame, tag);
            ctx.add(mark);
            slots[id] = { x, z, row, line, mark };
        });
    });
    const lanes = bake([[G.box(0.62, 0.012, 3.9), C.slate, [AISLE_X, 0.01, -2.3]], [G.box(2.6, 0.012, 0.62), C.slate, [-3.0, 0.009, ROWS.A.lane]]]);
    lanes.castShadow = false;
    ctx.add(lanes);

    // The gate: camera, arm and lamp.
    const arm = pivot(GATE_X, 0.62, ROWS.A.lane - 0.5, bake(Array.from({ length: 6 }, (_, i) => [G.box(0.07, 0.08, 0.17), i % 2 ? 0x1b2733 : C.beak, [0, 0, 0.1 + i * 0.17]])));
    const lamp = lampBall(0.08, 0xff5f6d, GATE_X, 1.42, ROWS.A.lane - 0.5);
    ctx.add(box(0.22, 1.35, 0.22, 0xe9eef2, GATE_X, 0.67, ROWS.A.lane - 0.55), arm, lamp);
    const eye = pivot(GATE_X - 0.05, 1.2, ROWS.A.lane - 0.34, box(0.3, 0.2, 0.2, 0x25384a, 0, 0, 0), mesh(new CylinderGeometry(0.07, 0.07, 0.1, 10).rotateZ(Math.PI / 2), C.ice, -0.19, 0, 0));
    eye.rotation.y = -0.5;
    ctx.add(eye);
    const tunnel = mesh(new CircleGeometry(0.62, 18, 0, Math.PI), glow(0x07131f), -size.w / 2 + 0.02, 0, ROWS.A.lane);
    tunnel.rotation.y = Math.PI / 2;
    tunnel.scale.y = 1.5;
    ctx.add(tunnel);

    // The computer that reads the plate, the wall map that packs the yard, and the QR stand.
    const pc = computer({ x: -3.25, y: 0.62, z: back + 0.45, turn: 0.25, text: 'READY', w: 0.85 });
    ctx.add(box(0.95, 0.62, 0.55, 0x25384a, -3.25, 0.31, back + 0.4), pc);
    const cells = {};
    ctx.add(box(3.5, 1.05, 0.08, 0x16293a, 1.3, 1.35, back + 0.08));
    Object.keys(slots).forEach(id => {
        cells[id] = mesh(new PlaneGeometry(0.62, 0.22), glow(0x2f5570), 0.15 + (Number(id[1]) - 1) * 0.77, 1.67 - 'ABC'.indexOf(slots[id].row) * 0.32, back + 0.13);
        ctx.add(cells[id]);
    });
    const qr = drawn(66, 66, (g) => {
        const rand = rng(3);
        g.fillStyle = '#fff'; g.fillRect(0, 0, 66, 66); g.fillStyle = '#0b1a2c';
        for (let y = 0; y < 9; y++) for (let x = 0; x < 9; x++) if (rand() < 0.5) g.fillRect(6 + x * 6, 6 + y * 6, 6, 6);
        [[6, 6], [42, 6], [6, 42]].forEach(([x, y]) => { g.fillRect(x, y, 18, 18); g.fillStyle = '#fff'; g.fillRect(x + 3, y + 3, 12, 12); g.fillStyle = '#0b1a2c'; g.fillRect(x + 6, y + 6, 6, 6); });
    });
    ctx.add(box(0.08, 0.8, 0.08, 0xe9eef2, -2.3, 0.4, -1.92), box(0.5, 0.5, 0.05, 0xe9eef2, -2.3, 0.98, -1.9), mesh(new PlaneGeometry(0.42, 0.42), new MeshBasicMaterial({ map: qr }), -2.3, 0.98, -1.86));

    // Buttons at the front edge send each size.
    [['small', 'S', C.beak], ['medium', 'M', C.coral], ['large', 'L', C.green]].forEach(([action, label, color], i) => pushButton(ctx, { x: 0.35 + i * 0.6, z: -0.16, action, label, color, height: 0.3, size: 0.9 }));

    // The crew.
    const keeper = ctx.penguin({ x: -3.5, z: -1.75, turn: 0.6, wear: ['hardhat', 'vest'], lines: ['Papers, please.', 'One camera, zero slot sensors.', 'I lift this arm all day. Look at my flipper.'] });
    const clerk = ctx.penguin({ x: -2.45, z: back + 0.85, turn: -0.4, size: 0.8, wear: ['glasses', ['tie', C.coral]], lines: ['Reading plates. This one says FISH-1.', 'Smallest slot that fits. That is the trick.', 'Do not touch my keyboard.'] });
    const sweeper = ctx.penguin({
        x: 3.85, z: -2.2, turn: -0.9, size: 0.72, wear: [['cap', C.violet]],
        onPoke(bird, n) { bird.act('spin'); ctx.say(bird, ['Everybody out! I am sweeping.', 'Closing time!', 'Out, out, out!'][n % 3]); ctx.press('reset'); },
    });

    /* The cars: one passes the gate at a time, then drives itself to the slot the demo chose. */
    const traffic = [];
    let open = 0, blink = 0, honks = 0;
    const STOP = 0.95; // how far in a car waits for the arm

    const pathTo = (slot) => {
        const row = ROWS[slot.row], start = [-size.w / 2 - 0.5, ROWS.A.lane];
        return slot.row === 'A'
            ? route([start, [slot.x, ROWS.A.lane], [slot.x, slot.z]])
            : route([start, [AISLE_X, ROWS.A.lane], [AISLE_X, row.lane], [slot.x, row.lane], [slot.x, slot.z]]);
    };
    function newCar(kind) {
        const body = car(kind);
        const forget = ctx.clickable(body, {
            cursor: 'honk',
            onClick() {
                ctx.sound('beep', { pitch: kind === 'Large' ? 0.6 : kind === 'Medium' ? 0.85 : 1.2 });
                const { driver, y } = body.userData;
                ctx.tween(400, k => { driver.position.y = y + Math.sin(k * Math.PI) * 0.3; driver.rotation.y = k * Math.PI * 2; });
                ctx.say(body, DRIVERS[honks++ % DRIVERS.length], 1800);
            },
        });
        body.userData.forget = forget;
        ctx.add(body);
        return body;
    }
    function send({ size: kind, slot }) {
        const body = newCar(kind), target = slot ? slots[slot] : null;
        const path = target ? pathTo(target) : route([[-size.w / 2 - 0.5, ROWS.A.lane], [0, ROWS.A.lane]]);
        body.visible = false;
        traffic.push({ body, path, target, slot, kind, at: 0, length: path.getLength(), state: 'queue', wait: 0 });
    }
    function mark(id, color) { slots[id].line.color.set(color); cells[id].material.color.set(color); }
    function park(id) {
        const body = newCar(ROWS[slots[id].row].size);
        body.position.set(slots[id].x, 0, slots[id].z);
        body.rotation.y = Math.PI;
        traffic.push({ body, state: 'parked', slot: id });
        mark(id, C.beak);
    }
    function remove(i) { const c = traffic[i]; c.body.userData.forget(); c.body.removeFromParent(); traffic.splice(i, 1); }
    function clear() {
        traffic.forEach(c => { c.state = 'leaving'; });
        Object.keys(slots).forEach(id => { mark(id, 0xbfe9f7); cells[id].material.color.set(0x2f5570); });
        ctx.sound('whoosh');
        pc.screen.write('EMPTY');
        sweeper.act('cheer');
    }
    // Cars parked in the demo before the scene was ready.
    const now = ctx.state();
    if (now) now.taken.forEach(park);
    ctx.on(e => (e.action === 'reset' ? clear() : send(e)));

    const tangent = new Vector3();
    function place(c) {
        const u = clamp(c.at / c.length, 0, 1);
        c.path.getPointAt(u, c.body.position);
        c.path.getTangentAt(u, tangent);
        c.body.rotation.y = Math.atan2(tangent.x, tangent.z);
    }

    function update(dt, time) {
        if (!traffic.some(c => ['in', 'gate', 'refused', 'back'].includes(c.state))) {
            const next = traffic.find(c => c.state === 'queue');
            if (next) { next.state = 'in'; next.body.visible = true; ctx.sound('car', { pitch: next.kind === 'Large' ? 0.7 : 1.1 }); pc.screen.write('SCAN...'); }
        }
        let want = 0;
        for (let i = traffic.length - 1; i >= 0; i--) {
            const c = traffic[i];
            if (c.state === 'in') {
                c.at += dt * 2.2;
                if (c.at >= STOP) {
                    c.at = STOP; c.wait = 0;
                    if (c.target) { c.state = 'gate'; ctx.sound('gate'); pc.screen.write(`${c.kind[0]} > ${c.slot}`); clerk.act('nod'); } else {
                        c.state = 'refused';
                        ctx.sound('no');
                        pc.screen.write('FULL', '#ff7a8a');
                        keeper.act('shake'); keeper.mood('angry', 2000);
                        ctx.say(c.body, REFUSED[honks++ % REFUSED.length], 2200);
                    }
                }
                place(c);
            } else if (c.state === 'gate') {
                want = 1;
                if (open > 0.9) c.state = 'drive';
            } else if (c.state === 'refused') {
                c.wait += dt; blink = 1;
                c.body.rotation.z = Math.sin(time / 40) * 0.03;
                if (c.wait > 1.3) { c.state = 'back'; c.body.rotation.z = 0; }
            } else if (c.state === 'back') {
                c.at -= dt * 1.8;
                place(c);
                if (c.at <= 0) { remove(i); blink = 0; }
            } else if (c.state === 'drive') {
                if (c.at < 2.1) want = 1;
                const left = c.length - c.at;
                c.at += dt * clamp(left * 2.4, 0.35, 3);
                place(c);
                if (left < 0.01) {
                    c.state = 'parked';
                    mark(c.slot, C.aurora);
                    ctx.sound('ding');
                    ctx.wait(1500).then(() => { if (c.state === 'parked') mark(c.slot, C.beak); });
                }
            } else if (c.state === 'leaving') {
                c.body.scale.multiplyScalar(Math.max(0, 1 - dt * 7));
                if (c.body.scale.x < 0.03) remove(i);
            }
        }
        open = clamp(open + (want ? dt * 3 : -dt * 2), 0, 1);
        arm.rotation.x = -smooth(open) * 1.35;
        lamp.material.color.set(want ? C.aurora : blink && Math.sin(time / 70) > 0 ? 0xffffff : 0xff5f6d);
        // The gatekeeper lifts a flipper with the arm.
        keeper.arms[1].rotation.z += smooth(open) * 2;
    }
    return {
        update,
        // Where each step of the project's flow sits, in the order of the case study.
        steps: [[GATE_X - 0.05, 1.3, -1, -40, 62], [-3.25, 1.3, back + 0.6, -10, -26], [1.3, 1.6, back + 0.2, 0, -26], [-2.3, 1.15, -1.8, 62, -14], [0.6, 0.12, ROWS.B.lane, 30, 26]],
    };
}

export default { size, wall: 0x3c6078, pitch: 0.29, build };
