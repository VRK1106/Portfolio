/* host.js — what a scene can do besides draw: penguins that react, things to click and drag, speech
   bubbles, tweens that pause with the scene, sounds and links to the demo controls on the page.
   stage.js (one scene in a box) and iceberg.js (the whole home scene) each own a host; a scene only
   sees the `ctx` that host.scope() returns. */

import { Plane, Raycaster, Vector2, Vector3, clamp, ease } from '3d/kit';
import { penguin } from '3d/penguin';

const P = window.Portfolio;
const sound = (name, opts) => { if (P.sound) P.sound.play(name, opts); };

// What a penguin does when poked, unless its scene says otherwise.
const POKES = [
    ['hop', 'happy', 'Hey! Personal space.'], ['spin', 'happy', 'Do that again.'], ['shake', 'angry', 'I am on the clock.'],
    ['laugh', 'happy', 'That tickles!'], ['wave', 'happy', 'Oh, a visitor!'], ['bonk', 'dizzy', 'Ow. HR will hear about this.'],
    ['nod', 'happy', 'Yes, I am the engineer.'], ['shiver', 'sad', 'Is it cold in here?'],
];

// `edges()` is the part of the overlay, left and right, that nothing on the page covers; without it, all of it.
export function createHost({ camera, overlay, rect, edges = null }) {
    const things = [], birds = new Set(), bubbles = new Map(), tweens = new Set(), scopes = new Set();
    const ray = new Raycaster(), at = new Vector2(2, 2), plane = new Plane(), hitPoint = new Vector3(), v = new Vector3(), dir = new Vector3();
    const gaze = new Vector3();
    let inside = false, held = null, hot = null, now = performance.now();

    // Only the parents count: an object that is itself invisible is a click area on purpose.
    const seen = (o) => { for (let p = o.parent; p; p = p.parent) if (!p.visible) return false; return true; };
    const aim = (e) => {
        const b = rect();
        at.set(((e.clientX - b.left) / b.width) * 2 - 1, 1 - ((e.clientY - b.top) / b.height) * 2);
        ray.setFromCamera(at, camera);
    };
    function pick() {
        const live = things.filter(t => (!host.only || host.only(t)) && seen(t.object));
        const hits = ray.intersectObjects(live.map(t => t.object), true);
        for (const h of hits) {
            for (let o = h.object; o; o = o.parent) {
                const t = live.find(l => l.object === o);
                if (t) return { thing: t, point: h.point };
            }
        }
        return null;
    }
    // Where an object is on screen: in the overlay's pixels, and on the page.
    function screen(object, lift = 0) {
        const b = rect();
        if (object.isVector3) v.copy(object); else { object.updateWorldMatrix(true, false); v.set(0, lift, 0).applyMatrix4(object.matrixWorld); }
        v.project(camera);
        const x = (v.x * 0.5 + 0.5) * b.width, y = (0.5 - v.y * 0.5) * b.height;
        return { x, y, pageX: x + b.left, pageY: y + b.top, ahead: v.z < 1 };
    }

    function say(who, text, ms = 2400) {
        const bird = who.group ? who : null;
        const object = bird ? bird.group : who;
        let b = bubbles.get(object);
        if (!b) {
            const el = document.createElement('span');
            el.className = 'pengu-say';
            overlay.appendChild(el);
            b = { el, object, lift: bird ? 1.5 : 0.4 };
        }
        // Last in, last in the map: labels() gives the newest line its place first.
        bubbles.delete(object);
        bubbles.set(object, b);
        b.push = null;
        b.el.textContent = text;
        b.el.classList.remove('show');
        b.w = b.el.offsetWidth; b.h = b.el.offsetHeight;
        b.el.classList.add('show');
        b.until = now + ms;
        if (bird) { bird.talk(Math.min(ms, 300 + text.length * 32)); if (!host.quiet) sound('squawk', { pitch: 1.25 / (bird.group.scale.x + 0.25), vol: 0.5 }); }
    }

    const host = {
        gaze, screen, say,
        only: null, // only(thing) may switch some things off, such as the rooms the visitor isn't in
        quiet: false, // set by the owner while the scene is off screen
        scope(root, size, id) {
            const mine = { things: [], birds: [], demo: [] };
            const ctx = {
                root, size, id, gaze, say, screen,
                quiet: false, // the same for one room of the iceberg
                sound(name, opts) { if (!host.quiet && !ctx.quiet) sound(name, opts); },
                birds: () => mine.birds,
                overlay: () => overlay,
                add(...objects) { root.add(...objects); return objects[0]; },
                /* A penguin that watches the pointer and reacts when poked. Extra options:
                   lines: ['...'] what it says in turn; onPoke(bird, n) replaces the reaction; watch: false. */
                penguin({ lines, onPoke, watch = true, parent = root, ...look } = {}) {
                    const bird = penguin(look);
                    parent.add(bird.group);
                    bird.watch = watch;
                    birds.add(bird); mine.birds.push(bird);
                    let n = 0;
                    const first = Math.floor(Math.random() * POKES.length);
                    ctx.clickable(bird.hit, {
                        cursor: 'poke',
                        onClick() {
                            if (onPoke) { onPoke(bird, n++); return; }
                            const [move, mood, line] = POKES[(first + n) % POKES.length];
                            bird.act(move);
                            bird.mood(mood, 1800);
                            say(bird, lines ? lines[n % lines.length] : line);
                            n++;
                        },
                    });
                    return bird;
                },
                removePenguin(bird) {
                    birds.delete(bird);
                    [things, mine.things].forEach(list => { const i = list.findIndex(t => t.object === bird.hit); if (i >= 0) list.splice(i, 1); });
                    bird.group.removeFromParent();
                },
                /* clickable(object, fn) or clickable(object, { onClick, onHover(bool), cursor,
                   drag: { start(point), move(point), end(velocity) } }). onClick gets the point too; points are in root's space. */
                clickable(object, use) {
                    const thing = { object, cursor: 'click', ...(typeof use === 'function' ? { onClick: use } : use), root };
                    things.push(thing); mine.things.push(thing);
                    return () => { const i = things.indexOf(thing); if (i >= 0) things.splice(i, 1); };
                },
                /* tween(ms, k => {...}, easing) runs k from 0 to 1; resolves at the end. */
                tween(ms, step, easing = (t) => t) {
                    return new Promise(done => tweens.add({ t: 0, ms, step, easing, done, owner: mine }));
                },
                wait(ms) { return ctx.tween(ms, () => {}); },
                // 2D particles at an object's place on screen: 'bubble' | 'snow' | 'drop' | 'confetti'.
                burst(object, kind = 'confetti', count = 16, power = 1, lift = 0.6) {
                    const s = screen(object, lift);
                    P.fx.burst(s.pageX, s.pageY, kind, count, power);
                },
                /* The project's demo on the page: press('small') clicks its [data-do="small"] button, so the
                   rules stay in one place; on(fn) hears each result; state() is where it stands now. */
                press(action) {
                    const b = document.querySelector(`[data-demo="${id}"] [data-do="${action}"]`);
                    if (b) b.click();
                    return !!b;
                },
                on(fn) {
                    const hear = (e) => fn(e.detail);
                    document.addEventListener(`demo:${id}`, hear);
                    mine.demo.push(() => document.removeEventListener(`demo:${id}`, hear));
                },
                state: () => (P.demos && P.demos[id] ? P.demos[id].state() : null),
            };
            scopes.add(mine);
            ctx.dispose = () => {
                mine.demo.forEach(off => off());
                mine.things.forEach(t => { const i = things.indexOf(t); if (i >= 0) things.splice(i, 1); });
                mine.birds.forEach(b => birds.delete(b));
                tweens.forEach(t => { if (t.owner === mine) tweens.delete(t); });
            };
            return ctx;
        },
        // Pointer input. down() returns true when something was taken, so the owner must not turn the view.
        hover(e) {
            aim(e);
            inside = true;
            if (held) return held.thing;
            const found = pick();
            const next = found && found.thing;
            if (next !== hot) {
                if (hot && hot.onHover) hot.onHover(false);
                hot = next;
                if (hot && hot.onHover) hot.onHover(true);
            }
            return hot;
        },
        leave() { inside = false; if (hot && hot.onHover) hot.onHover(false); hot = null; },
        down(e) {
            aim(e);
            const found = pick();
            if (!found) return false;
            held = { thing: found.thing, point: found.point, x: e.clientX, y: e.clientY, moved: false, trail: [] };
            if (found.thing.drag) {
                camera.getWorldDirection(dir);
                plane.setFromNormalAndCoplanarPoint(dir, found.point);
            }
            return true;
        },
        move(e) {
            if (!held) return false;
            aim(e);
            if (!held.moved && Math.hypot(e.clientX - held.x, e.clientY - held.y) > 6) {
                held.moved = true;
                if (held.thing.drag && held.thing.drag.start && ray.ray.intersectPlane(plane, hitPoint)) held.thing.drag.start(held.thing.root.worldToLocal(hitPoint.clone()));
            }
            if (held.moved && held.thing.drag && ray.ray.intersectPlane(plane, hitPoint)) {
                const p = held.thing.root.worldToLocal(hitPoint.clone());
                held.trail.push({ p, t: performance.now() });
                if (held.trail.length > 6) held.trail.shift();
                held.thing.drag.move(p);
            }
            return !!held.thing.drag;
        },
        up(e) {
            if (!held) return false;
            const { thing, point, moved, trail } = held;
            held = null;
            if (moved && thing.drag) {
                const a = trail[0], b = trail[trail.length - 1];
                const velocity = new Vector3();
                if (a && b && b.t - a.t > 8 && performance.now() - b.t < 90) velocity.copy(b.p).sub(a.p).multiplyScalar(1000 / (b.t - a.t));
                if (thing.drag.end) thing.drag.end(velocity);
            } else if (!moved && e.type === 'pointerup' && thing.onClick) thing.onClick(thing.root.worldToLocal(point.clone()));
            return true;
        },
        get draggable() { return !!held && !!held.thing.drag; },
        get dragging() { return !!held && held.moved && !!held.thing.drag; },
        get busy() { return !!held; },
        frame(dt, time) {
            now = time;
            tweens.forEach(t => {
                t.t += dt * 1000;
                const k = Math.min(1, t.t / t.ms);
                t.step(t.easing(k));
                if (k >= 1) { tweens.delete(t); t.done(); }
            });
            // The pointer as a place in front of the scene, for eyes to follow.
            camera.getWorldPosition(gaze);
            if (inside) { ray.setFromCamera(at, camera); gaze.addScaledVector(ray.ray.direction, 5); }
            birds.forEach(b => {
                if (!seen(b.hit)) return;
                if (b.watch) b.look(inside ? gaze : null);
                b.update(dt, now);
            });
        },
        // After the camera is set for this frame.
        labels(dt = 0.016) {
            if (!bubbles.size) return;
            const b = rect(), { left, right } = edges ? edges() : { left: 0, right: b.width };
            const placed = [];
            [...bubbles].reverse().forEach(([key, s]) => {
                if (now > s.until || !s.object.parent) {
                    s.el.classList.remove('show');
                    if (now > s.until + 400) { s.el.remove(); bubbles.delete(key); }
                    return;
                }
                const p = screen(s.object, s.lift);
                const x = clamp(p.x, left + s.w / 2 + 6, Math.max(left + s.w / 2 + 6, right - s.w / 2 - 6)), foot = clamp(p.y, s.h + 8, Math.max(s.h + 8, b.height - 4));
                // A speaker who has left the view takes the line along.
                const shown = p.ahead && seen(s.object) && p.x > left - 30 && p.x < right + 30 && p.y > 0 && p.y < b.height + 30;
                // Two penguins talking at once: the older line moves clear of the newer one, up, or down if there is no room.
                let up = foot, down = foot;
                if (shown) {
                    const near = placed.filter(o => Math.abs(o.x - x) < (o.w + s.w) / 2 + 6);
                    const hits = (y) => near.find(o => y > o.y - o.h - 12 && y - s.h - 12 < o.y);
                    for (let o = hits(up), n = 0; o && n < 8; o = hits(up), n++) up = o.y - o.h - 12;
                    for (let o = hits(down), n = 0; o && n < 8; o = hits(down), n++) down = o.y + s.h + 12.5;
                }
                const push = (up - s.h > 4 ? up : down) - foot;
                s.push = s.push === null ? push : ease(s.push, push, 12, dt);
                const y = foot + s.push;
                if (shown) placed.push({ x, y: foot + push, w: s.w, h: s.h });
                s.el.style.transform = `translate(${(x - s.w / 2).toFixed(1)}px, ${(y - s.h).toFixed(1)}px)`;
                s.el.style.setProperty('--tail', `${clamp(p.x - x + s.w / 2, 14, s.w - 14).toFixed(0)}px`);
                s.el.style.visibility = shown ? '' : 'hidden';
            });
        },
    };
    return host;
}
