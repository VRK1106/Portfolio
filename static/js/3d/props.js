/* props.js — furniture several rooms share. */

import { C, G, bake, ball, box, glow, pivot, sign } from '3d/kit';

/* An arcade button on a small stand. Clicking it presses the demo's button of the same name.
   pushButton(ctx, { x, z, action: 'small', label: 'S', color }) */
export function pushButton(ctx, { x = 0, y = 0, z = 0, action, label = '', color = C.red, size = 1, height = 0.42, turn = 0, onPress } = {}) {
    const stand = bake([
        [G.rod(0.17, height, 14, 0.14), 0x25384a, [0, height / 2, 0]],
        [G.rod(0.19, 0.07, 18), 0xe9eef2, [0, height, 0]],
    ]);
    const cap = ball(0.13, color, 0, height + 0.04, 0);
    cap.scale.y = 0.75;
    // Never drawn, only clicked: a finger needs more room than the button itself.
    const reach = box(0.42, height + 0.36, 0.44, color, 0, height / 2 + 0.1, 0.04);
    reach.visible = false;
    const group = pivot(x, y, z, stand, cap, reach);
    if (label) {
        const tag = sign(0.36, 0.17, { bg: '#0b1a2c', color: '#eaf8ff', size: 0.62, font: 'Bricolage Grotesque' }).write(label);
        tag.position.set(0, height * 0.5, 0.185);
        group.add(tag);
    }
    group.scale.setScalar(size);
    group.rotation.y = turn;
    ctx.add(group);
    ctx.clickable(group, {
        cursor: label || 'press',
        onHover(over) { const s = over ? 1.15 : 1; cap.scale.set(s, s * 0.75, s); },
        onClick() {
            ctx.sound('click', { pitch: 0.7 });
            ctx.tween(220, k => { cap.position.y = height + 0.04 - Math.sin(k * Math.PI) * 0.08; });
            if (onPress) onPress(); else ctx.press(action);
        },
    });
    return group;
}

// An old computer that shows a line of text: const pc = computer(); pc.screen.write('OK').
export function computer({ x = 0, y = 0, z = 0, turn = 0, color = 0x6dffb0, text = '', w = 0.7 } = {}) {
    const screen = sign(w * 0.82, w * 0.52, { color: `#${color.toString(16).padStart(6, '0')}` }).write(text);
    screen.position.set(0, w * 0.45, 0.166);
    const group = pivot(x, y, z, bake([
        [G.slab(w, w * 0.74, 0.32, 0.05), 0xd9d2c0, [0, w * 0.44, 0]],
        [G.slab(w * 0.9, w * 0.6, 0.02, 0.03), 0x1b2733, [0, w * 0.45, 0.155]],
        [G.slab(w * 0.9, 0.05, 0.26, 0.02), 0xcfc7b2, [0, 0.03, 0.3]],
    ]), screen);
    group.rotation.y = turn;
    group.screen = screen;
    return group;
}

export const desk = (w, h, d, color = C.wood) => bake([
    [G.slab(w, 0.07, d, 0.03), color, [0, h - 0.035, 0]],
    ...[[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([a, b]) => [G.box(0.07, h - 0.07, 0.07), C.plank, [a * (w / 2 - 0.08), (h - 0.07) / 2, b * (d / 2 - 0.08)]]),
]);

export const crate = (s, color = C.wood) => bake([
    [G.box(s, s, s), color],
    ...[-1, 1].flatMap(k => [[G.box(s * 1.04, s * 0.13, s * 1.04), C.plank, [0, k * s * 0.44, 0]], [G.box(s * 0.12, s, s * 1.04), C.plank, [k * s * 0.46, 0, 0]]]),
]);

// A lamp whose colour can be set: lampBall(0.08, 0xff5f6d).material.color.set(...)
export const lampBall = (r, color, x = 0, y = 0, z = 0) => { const m = ball(r, glow(color), x, y, z, 12); m.castShadow = false; return m; };
