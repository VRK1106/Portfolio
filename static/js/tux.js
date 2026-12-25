/* tux.js — Tux, the protagonist. He stands on the ice floe in the hero, dives into the water as
   you scroll, then swims alongside you in his outfit for each zone. Drag him and let go to throw
   him (he gets dizzy), click him for hints, and click the fish that swim past to feed him.
   He waves when you come close, looks at your pointer, and falls asleep if you leave him alone. */

(function () {
    const P = window.Portfolio;
    const FX = P.fx;
    if (!FX) return;
    const { onFrame, pointer, scroll, lerp, clamp } = FX;
    const reduce = P.reduceMotion;
    const $ = (sel, ctx = document) => ctx.querySelector(sel);

    const FISH_COLORS = [['#ffb02e', '#e8870a'], ['#9ff0ff', '#4fc3e0'], ['#ff7a8a', '#d63b52'], ['#6dffb0', '#2fbf7a'], ['#b69cff', '#7d5fe0']];
    const FLYING_LINES = ['Wheee!', "Penguins aren't supposed to fly!", 'I see stars… and fish.', 'Again! No, wait—'];

    function init() {
        const actor = $('#tux');
        const body = $('#tux-body');
        const figure = $('#tux-figure');
        if (!actor || !body || !figure) return;
        const pupils = $('.tux-pupils', actor);
        const floe = $('#floe');
        const home = document.body.classList.contains('page-home');
        const panic = document.body.classList.contains('page-panic');

        const t = { x: innerWidth - 120, y: innerHeight - 120, vx: 0, vy: 0, rot: 0, s: 0.8 };
        let shownScale = -1;
        let dragging = false, loose = false, pressed = false, press = null, grabOff = { x: 0, y: 0 };
        let trail = [];
        let returnAt = 0, spinUntil = 0, spinFrom = 0;
        let chase = null;
        let lastInput = performance.now();
        let moodTimer = null, mood = '';
        let wasAbove = null;
        let waved = false;
        let flights = 0;
        const fishes = [];

        /* ----- Pose helpers ----- */
        const wide = () => innerWidth > 900;
        const cornerScale = () => (wide() ? 0.7 : 0.5);
        const corner = () => {
            const s = cornerScale();
            return { x: innerWidth - (wide() ? 110 : 52), y: innerHeight - 70 * s - (wide() ? 26 : panic ? 74 : 8), s }; // on a phone, in line with the depth button; on the 404 page his bubble goes below him
        };
        // Standing on the ice floe (home page only).
        const stage = () => {
            if (!floe) return null;
            const r = floe.getBoundingClientRect();
            if (!r.width) return null;
            const s = clamp(r.width / 300, 0.75, 1.8);
            return { x: r.left + r.width * 0.52, y: r.top + r.height * 0.2 - 64 * s, s };
        };
        // How far into the dive we are: 0 standing on the ice, 1 swimming free.
        const diveProgress = () => (home && floe ? clamp(scrollY / (innerHeight * 0.55), 0, 1) : 1);

        function applyScale(s) {
            if (Math.abs(s - shownScale) < 0.002) return;
            shownScale = s;
            const w = 120 * s, h = 140 * s;
            Object.assign(body.style, { width: `${w}px`, height: `${h}px`, left: `${-w / 2}px`, top: `${-h / 2}px` });
            actor.style.setProperty('--hw', `${w / 2}px`);
            actor.style.setProperty('--hh', `${h / 2}px`);
        }

        function setMood(name, ms) {
            clearTimeout(moodTimer);
            actor.classList.remove('mood-happy', 'mood-sleep', 'mood-dizzy');
            mood = name || '';
            if (name) actor.classList.add(`mood-${name}`);
            if (name && ms) moodTimer = setTimeout(() => setMood(''), ms);
        }

        function flash(cls, ms) {
            actor.classList.remove(cls);
            void actor.offsetWidth;
            actor.classList.add(cls);
            setTimeout(() => actor.classList.remove(cls), ms);
        }

        const sound = (name, opts) => { if (P.sound) P.sound.play(name, opts); };

        /* ----- Fish ----- */
        const underwaterNow = () => !home || scrollY > innerHeight * 0.6;

        function spawnFish(opts = {}) {
            if (reduce || fishes.length > 10) return null;
            const [c1, c2] = FISH_COLORS[Math.floor(Math.random() * FISH_COLORS.length)];
            const dir = opts.dir || (Math.random() < 0.5 ? 1 : -1);
            const el = document.createElement('button');
            el.type = 'button';
            el.className = 'fish';
            el.tabIndex = -1;
            el.setAttribute('aria-label', 'A fish. Click to feed Tux.');
            el.dataset.cursor = 'feed tux';
            el.innerHTML = `<svg viewBox="0 0 46 26" aria-hidden="true"><path class="fish-tail" d="M34 13 L46 2 L43 13 L46 24 Z" fill="${c2}"/><ellipse cx="19" cy="13" rx="18" ry="10" fill="${c1}"/><path d="M17 4 Q24 13 17 22" stroke="rgba(255,255,255,.4)" stroke-width="1.5" fill="none"/><path d="M14 3 Q20 -2 26 4" fill="${c2}"/><circle cx="8" cy="11" r="2.4" fill="#0a1220"/><circle cx="8.8" cy="10.2" r=".8" fill="#fff"/></svg>`;
            document.body.appendChild(el);
            const f = {
                el, dir,
                x: opts.x != null ? opts.x : (dir > 0 ? -60 : innerWidth + 60),
                y: opts.y != null ? opts.y : innerHeight * (0.2 + Math.random() * 0.5),
                speed: 1.3 + Math.random() * 1.2, ph: Math.random() * 6, caught: false,
            };
            el.addEventListener('pointerdown', e => { e.stopPropagation(); });
            el.addEventListener('click', e => {
                e.stopPropagation();
                catchFish(f);
            });
            fishes.push(f);
            return f;
        }

        function catchFish(f) {
            if (f.caught) return;
            f.caught = true;
            chase = { fish: f, until: performance.now() + 3000 };
            setMood('happy');
            sound('squawk', { pitch: 1.3 });
            P.tuxSay('Fish!!', 1200);
        }

        function eat(f) {
            const i = fishes.indexOf(f);
            if (i >= 0) fishes.splice(i, 1);
            f.el.remove();
            chase = null;
            FX.burst(f.x, f.y, 'bubble', 14, 1);
            sound('chomp');
            flash('chomp', 450);
            setMood('happy', 1600);
            let n = 0;
            try { n = Number(P.storage.local.get('fish-eaten') || 0) + 1; } catch (e) { n = 1; }
            P.storage.local.set('fish-eaten', String(n));
            P.tuxSay(n === 1 ? 'Nom! My first fish today. Thank you!' : `Nom! That's fish number ${n}.`, 3000);
            if (n >= 5) P.unlock('fish');
            returnAt = performance.now() + 900;
        }

        function scheduleFish() {
            setTimeout(() => {
                if (!document.hidden && underwaterNow() && fishes.length < 2 && !document.body.classList.contains('shell-open')) spawnFish();
                scheduleFish();
            }, 11000 + Math.random() * 13000);
        }

        /* ----- Interaction ----- */
        function poke() {
            lastInput = performance.now();
            sound('squawk', { pitch: 0.9 + Math.random() * 0.3 });
            if (mood === 'sleep') { setMood('happy', 1200); P.tuxSay('Huh?! I was just resting my eyes.'); return; }
            if (diveProgress() >= 1) t.vy -= 9;
            flash('waving', 1500);
            setMood('happy', 1200);
            P.pokeTux();
        }

        body.addEventListener('pointerdown', e => {
            if (e.button > 0) return;
            e.preventDefault();
            body.setPointerCapture(e.pointerId);
            pressed = true;
            press = { x: e.clientX, y: e.clientY };
            grabOff = { x: e.clientX - t.x, y: e.clientY - t.y };
            trail = [{ x: e.clientX, y: e.clientY, t: performance.now() }];
        });

        body.addEventListener('pointermove', e => {
            if (!pressed) return;
            if (!dragging && Math.hypot(e.clientX - press.x, e.clientY - press.y) > 6 && !reduce) {
                dragging = loose = true;
                sound('honk');
                actor.classList.add('dragging');
                chase = null;
                if (mood === 'sleep') setMood('');
            }
            if (dragging) {
                trail.push({ x: e.clientX, y: e.clientY, t: performance.now() });
                if (trail.length > 6) trail.shift();
            }
        });

        const release = (e) => {
            if (!pressed) return;
            pressed = false;
            if (!dragging) { if (e.type === 'pointerup') poke(); return; }
            dragging = false;
            actor.classList.remove('dragging');
            // Throw with the pointer's recent velocity.
            const a = trail[0], b = trail[trail.length - 1];
            const dt = Math.max(16, b.t - a.t);
            t.vx = clamp(((b.x - a.x) / dt) * 16, -60, 60);
            t.vy = clamp(((b.y - a.y) / dt) * 16, -60, 60);
            returnAt = performance.now() + 1500;
            const speed = Math.hypot(t.vx, t.vy);
            sound(speed > 22 ? 'whoosh' : 'pop');
            if (speed > 22) {
                setMood('dizzy', 2400);
                P.tuxSay(FLYING_LINES[flights % FLYING_LINES.length], 2400);
                flights++;
                if (flights === 3) P.unlock('flyer');
            }
        };
        body.addEventListener('pointerup', release);
        body.addEventListener('pointercancel', release);
        // Keyboard: Enter / Space on the button pokes him (pointer clicks are handled above).
        body.addEventListener('click', e => { if (e.detail === 0) poke(); });

        ['pointermove', 'keydown', 'scroll', 'wheel', 'touchstart'].forEach(ev => window.addEventListener(ev, () => {
            lastInput = performance.now();
            if (mood === 'sleep') {
                setMood('');
                if (Math.random() < 0.5) P.tuxSay("I'm up! I'm up.", 1800);
            }
        }, { passive: true }));

        /* ----- The frame ----- */
        let lastIdle = performance.now();

        function idle(now) {
            if (now - lastIdle < 9000 + Math.random() * 6000) return;
            lastIdle = now;
            if (mood || dragging || chase) return;
            const r = Math.random();
            if (r < 0.4) flash('waving', 1500);
            else if (r < 0.7 && diveProgress() >= 1) t.vy -= 7;
            else { spinFrom = t.rot; spinUntil = now + 700; }
        }

        function frame(now) {
            const p = diveProgress();
            const st = stage();
            const c = corner();
            let rotTarget = 0;

            // Picked up off the ice, he flies free until he lands back on his feet.
            const onIce = st && p < 1;
            if (loose && !dragging && now > returnAt && (!onIce || Math.hypot(st.x - t.x, st.y - t.y) < 14)) {
                loose = false;
                if (onIce) sound('thud');
            }

            if (onIce && !loose) {
                // On the ice, then the dive: a hop up and a head-first plunge to the corner.
                const e = p * p * (3 - 2 * p);
                t.x = lerp(st.x, c.x, e);
                t.y = lerp(st.y, c.y, e) - Math.sin(Math.PI * e) * innerHeight * 0.14;
                t.s = lerp(st.s, c.s, e);
                t.vx = 0; t.vy = 0;
                rotTarget = Math.sin(Math.PI * e) * 160;
                if (p === 0 && !reduce) t.y += Math.sin(now / 900) * 1.5;
                t.rot = reduce ? rotTarget : lerp(t.rot, rotTarget, 0.35);
            } else {
                const rest = onIce ? st : c;
                let tx = rest.x, ty = rest.y;
                if (chase) {
                    tx = chase.fish.x; ty = chase.fish.y;
                    if (Math.hypot(tx - t.x, ty - t.y) < 30 + 40 * t.s || now > chase.until) eat(chase.fish);
                }
                if (dragging) {
                    const last = trail[trail.length - 1];
                    t.vx = last.x - grabOff.x - t.x;
                    t.vy = last.y - grabOff.y - t.y;
                    t.x += t.vx; t.y += t.vy;
                } else if (reduce) {
                    t.x = tx; t.y = ty;
                } else {
                    const k = chase ? 0.05 : (now < returnAt ? 0.002 : 0.018);
                    t.vx = (t.vx + (tx - t.x) * k) * (chase ? 0.86 : 0.93);
                    t.vy = (t.vy + (ty - t.y) * k + (chase ? 0 : Math.sin(now / 650) * 0.04)) * (chase ? 0.86 : 0.93);
                    t.x += t.vx; t.y += t.vy;
                    // Bounce off the edges of the screen.
                    const mx = 60 * t.s, my = 70 * t.s;
                    if ((t.x < mx || t.x > innerWidth - mx || t.y < my || t.y > innerHeight - my) && Math.hypot(t.vx, t.vy) > 6) sound('boing');
                    if (t.x < mx) { t.x = mx; t.vx = Math.abs(t.vx) * 0.6; }
                    if (t.x > innerWidth - mx) { t.x = innerWidth - mx; t.vx = -Math.abs(t.vx) * 0.6; }
                    if (t.y < my) { t.y = my; t.vy = Math.abs(t.vy) * 0.6; }
                    if (t.y > innerHeight - my) { t.y = innerHeight - my; t.vy = -Math.abs(t.vy) * 0.6; }
                }
                t.s = lerp(t.s, rest.s, 0.08);
                const swim = Math.hypot(t.vx, t.vy);
                rotTarget = clamp(t.vx * 2.4, -55, 55) + (swim > 1.5 ? Math.sin(now / 140) * 4 : 0);
                if (Math.abs(scroll.v) > 3 && !dragging) rotTarget += clamp(scroll.v * 1.2, -25, 25);
                if (now < spinUntil) rotTarget = spinFrom + 360 * (1 - (spinUntil - now) / 700);
                t.rot = lerp(t.rot, rotTarget, now < spinUntil ? 1 : 0.15);
                if (!reduce) idle(now);
            }

            const swimming = !reduce && p > 0 && (Math.hypot(t.vx, t.vy) > 1.5 || Math.abs(scroll.v) > 3 || (p > 0 && p < 1));
            actor.classList.toggle('swimming', swimming);
            actor.classList.toggle('off-ice', diveProgress() > .5); // his bubble no longer fits below him (style.css)
            actor.classList.toggle('flip', t.x < Math.min(340, innerWidth / 2));
            applyScale(t.s);
            actor.style.transform = `translate3d(${t.x.toFixed(1)}px, ${t.y.toFixed(1)}px, 0)`;
            figure.style.transform = `scale(${t.s.toFixed(3)}) translate(60px, 70px) rotate(${t.rot.toFixed(1)}deg) translate(-60px, -70px)`;

            // Splash when he crosses the water line.
            if (FX.surfaceY !== -Infinity) {
                const above = t.y < FX.surfaceY;
                if (wasAbove !== null && above !== wasAbove) {
                    sound('splash', { vol: 0.7 });
                    FX.burst(t.x, FX.surfaceY, 'drop', 22, 1.3);
                    FX.burst(t.x, FX.surfaceY + 20, 'bubble', 10, 1);
                }
                wasAbove = above;
            }

            // Eyes follow the pointer; he waves when you come close.
            if (pupils && mood !== 'sleep') {
                const dx = pointer.sx - t.x, dy = pointer.sy - (t.y - 30 * t.s);
                const d = Math.hypot(dx, dy) || 1;
                const k = Math.min(1, d / 260) * 3;
                pupils.setAttribute('transform', `translate(${((dx / d) * k).toFixed(2)} ${((dy / d) * k).toFixed(2)})`);
                if (d < 150 * Math.max(1, t.s) && pointer.moved && !waved && !dragging) { waved = true; flash('waving', 1500); }
                if (d > 320) waved = false;
            }

            // Asleep after a while with nothing happening.
            if (!mood && !dragging && !chase && now - lastInput > 40000) { setMood('sleep'); sound('snore'); }

            // Fish swim across.
            for (let i = fishes.length - 1; i >= 0; i--) {
                const f = fishes[i];
                if (!(chase && chase.fish === f)) {
                    f.x += f.dir * f.speed;
                    f.y += Math.sin(now / 420 + f.ph) * 0.6;
                } else {
                    // A caught fish panics and darts away from Tux.
                    f.x += Math.sign(f.x - t.x || 1) * 1.2;
                    f.y += Math.sin(now / 90) * 1.2;
                }
                f.el.style.transform = `translate3d(${(f.x - 23).toFixed(1)}px, ${(f.y - 13).toFixed(1)}px, 0) scaleX(${f.dir > 0 ? -1 : 1})`;
                if (f.x < -100 || f.x > innerWidth + 100) {
                    if (chase && chase.fish === f) chase = null;
                    f.el.remove();
                    fishes.splice(i, 1);
                }
            }
        }

        onFrame(frame);
        if (!reduce) setTimeout(scheduleFish, 6000);

        document.addEventListener('portfolio:konami', () => {
            for (let i = 0; i < 8; i++) setTimeout(() => spawnFish(), i * 180);
            P.tuxSay('A fish party?! For me?!', 3000);
            setMood('happy', 3000);
        });

        // Shell commands use these.
        P.tux = {
            feed() {
                if (reduce) { P.tuxSay('Nom! (imaginary fish, but thanks)'); return; }
                const dir = t.x > innerWidth / 2 ? 1 : -1;
                const f = spawnFish({ dir, x: t.x - dir * 220, y: clamp(t.y - 40, 80, innerHeight - 80) });
                if (f) setTimeout(() => catchFish(f), 500);
            },
            flip() {
                spinFrom = t.rot;
                spinUntil = performance.now() + 700;
                setMood('happy', 1500);
                if (diveProgress() >= 1) t.vy -= 10;
            },
        };
    }

    document.addEventListener('DOMContentLoaded', init);
})();
