/* fx.js — motion and interaction: one animation loop drives the cursor, the bubbles and snow on
   every click, magnetic buttons, text effects, the hero name's letter physics, the pinned
   walk through the iceberg's rooms, the swinging crew badge and the message in a bottle.
   Everything here is decoration; the page works without it. */

(function () {
    const P = window.Portfolio;
    const root = document.documentElement;
    const reduce = P.reduceMotion;
    const fine = P.finePointer;
    const $ = (sel, ctx = document) => ctx.querySelector(sel);
    const $$ = (sel, ctx = document) => Array.from(ctx.querySelectorAll(sel));
    const lerp = (a, b, t) => a + (b - a) * t;
    const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
    const debounce = (fn, ms) => { let t; return () => { clearTimeout(t); t = setTimeout(fn, ms); }; };
    const cssVar = (name) => getComputedStyle(root).getPropertyValue(name).trim();

    /* ---------- One animation loop for everything ---------- */
    const tasks = new Set();
    let raf = 0;

    function loop(now) {
        raf = 0;
        tasks.forEach(fn => {
            try { fn(now); } catch (err) { tasks.delete(fn); console.error(err); }
        });
        if (tasks.size && !document.hidden) raf = requestAnimationFrame(loop);
    }

    function onFrame(fn) {
        tasks.add(fn);
        if (!raf) raf = requestAnimationFrame(loop);
        return () => tasks.delete(fn);
    }

    document.addEventListener('visibilitychange', () => {
        if (!document.hidden && tasks.size && !raf) raf = requestAnimationFrame(loop);
    });

    const pointer = { x: innerWidth / 2, y: innerHeight / 2, sx: innerWidth / 2, sy: innerHeight / 2, vx: 0, vy: 0, moved: false, inside: false };
    window.addEventListener('pointermove', e => {
        pointer.vx = e.clientX - pointer.x;
        pointer.vy = e.clientY - pointer.y;
        pointer.x = e.clientX;
        pointer.y = e.clientY;
        pointer.moved = true;
        pointer.inside = true;
    }, { passive: true });
    root.addEventListener('pointerleave', () => { pointer.inside = false; });

    // Scroll position and velocity (px per frame, smoothed) for scroll-reactive motion.
    const scroll = { y: scrollY, last: scrollY, v: 0 };

    onFrame(() => {
        scroll.y = scrollY;
        scroll.v = lerp(scroll.v, scroll.y - scroll.last, 0.18);
        scroll.last = scroll.y;
        pointer.sx = lerp(pointer.sx, pointer.x, 0.14);
        pointer.sy = lerp(pointer.sy, pointer.y, 0.14);
    });

    // Run `fn` only while `el` is on screen.
    function whileVisible(el, fn, margin = '100px') {
        let off = null;
        const io = new IntersectionObserver(([entry]) => {
            if (entry.isIntersecting && !off) off = onFrame(fn);
            else if (!entry.isIntersecting && off) { off(); off = null; }
        }, { rootMargin: margin });
        io.observe(el);
    }

    // scenes.js keeps `surfaceY` up to date: the water line's position on screen (−Infinity when
    // the whole screen is underwater).
    const fx = { onFrame, pointer, scroll, whileVisible, lerp, clamp, cssVar, surfaceY: -Infinity, burst: () => {} };
    P.fx = fx;
    const underwater = (y) => y > fx.surfaceY;

    /* ---------- Cursor ring with contextual labels ---------- */
    function initCursor() {
        const el = $('#cursor');
        if (!el || !fine) return;
        const ring = $('.cursor-ring', el);
        const label = $('#cursor-label');
        root.classList.add('has-cursor');
        el.classList.add('hidden');
        window.addEventListener('pointermove', () => el.classList.remove('hidden'), { once: true });
        let x = pointer.x, y = pointer.y;

        onFrame(() => {
            x = reduce ? pointer.x : lerp(x, pointer.x, 0.22);
            y = reduce ? pointer.y : lerp(y, pointer.y, 0.22);
            ring.style.transform = `translate3d(${x}px, ${y}px, 0)`;
            el.classList.toggle('at-edge', x > innerWidth - 130);
        });

        document.addEventListener('pointerover', e => {
            const target = e.target.closest('a, button, [data-href], [data-cursor], input, label');
            const named = e.target.closest('[data-cursor]');
            const text = named ? named.dataset.cursor : '';
            el.classList.toggle('hover', !!text);
            el.classList.toggle('link', !text && !!target && !target.matches('input'));
            el.classList.toggle('hidden', !!e.target.closest('input, .shell-out, textarea'));
            if (text) label.textContent = text;
        });
        document.addEventListener('pointerdown', () => el.classList.add('down'));
        document.addEventListener('pointerup', () => el.classList.remove('down'));
        root.addEventListener('pointerleave', () => el.classList.add('hidden'));
        root.addEventListener('pointerenter', () => el.classList.remove('hidden'));
    }

    /* ---------- Particles: bubbles underwater, snow above it, splashes at the surface ---------- */
    const parts = [];
    let pctx = null, pcanvas = null, partsOff = null;

    function spawn(p) {
        if (!pctx || parts.length > 400) return;
        parts.push(p);
        if (!partsOff) partsOff = onFrame(drawParts);
    }

    // kind: 'bubble' | 'snow' | 'drop' | 'confetti'; every burst also sends out a ring.
    function burst(x, y, kind = 'bubble', count = 10, power = 1) {
        if (reduce || !pctx) return;
        const ice = cssVar('--ice') || '#9ff0ff';
        for (let i = 0; i < count; i++) {
            const a = (Math.PI * 2 * i) / count + Math.random() * 0.6;
            const speed = (1 + Math.random() * 3) * power;
            if (kind === 'bubble') {
                spawn({ kind, x, y, vx: Math.cos(a) * speed, vy: Math.sin(a) * speed - 1, r: 2 + Math.random() * 5 * power, life: 1, decay: 0.008 + Math.random() * 0.01, wob: Math.random() * 6, color: ice });
            } else if (kind === 'snow') {
                spawn({ kind, x, y, vx: Math.cos(a) * speed * 1.4, vy: Math.sin(a) * speed * 1.4 - 1.5, r: 1.5 + Math.random() * 2.5, life: 1, decay: 0.01 + Math.random() * 0.01, wob: Math.random() * 6, color: '#ffffff' });
            } else if (kind === 'drop') {
                spawn({ kind, x: x + (Math.random() - 0.5) * 30, y, vx: (Math.random() - 0.5) * 6 * power, vy: -(3 + Math.random() * 6) * power, r: 1.5 + Math.random() * 2.5, life: 1, decay: 0.015, color: ice });
            } else if (kind === 'confetti') {
                const colors = ['#ffb02e', '#9ff0ff', '#6dffb0', '#b69cff', '#ff7a8a'];
                spawn({ kind, x, y, vx: Math.cos(a) * speed * 2.5, vy: Math.sin(a) * speed * 2.5 - 3, r: 3 + Math.random() * 3, life: 1, decay: 0.008, rot: Math.random() * 6, color: colors[i % colors.length] });
            }
        }
        spawn({ kind: 'ring', x, y, r: 4, life: 1, decay: 0.045, color: kind === 'snow' ? '#ffffff' : ice });
    }
    fx.burst = burst;

    function drawParts(now) {
        const w = pcanvas.width / pcanvas._dpr, h = pcanvas.height / pcanvas._dpr;
        pctx.clearRect(0, 0, w, h);
        for (let i = parts.length - 1; i >= 0; i--) {
            const p = parts[i];
            p.life -= p.decay;
            if (p.life <= 0 || p.y < -40 || p.y > h + 40) { parts.splice(i, 1); continue; }
            pctx.globalAlpha = Math.min(1, p.life * 1.4);
            if (p.kind === 'ring') {
                p.r += 2.4;
                pctx.strokeStyle = p.color;
                pctx.lineWidth = 1.5;
                pctx.beginPath(); pctx.arc(p.x, p.y, p.r, 0, Math.PI * 2); pctx.stroke();
            } else if (p.kind === 'bubble') {
                p.vx *= 0.93; p.vy = p.vy * 0.95 - 0.06;
                p.x += p.vx + Math.sin(now / 200 + p.wob) * 0.4; p.y += p.vy;
                pctx.strokeStyle = p.color;
                pctx.lineWidth = 1.2;
                pctx.beginPath(); pctx.arc(p.x, p.y, p.r, 0, Math.PI * 2); pctx.stroke();
                pctx.fillStyle = 'rgba(255,255,255,.55)';
                pctx.beginPath(); pctx.arc(p.x - p.r * 0.35, p.y - p.r * 0.35, p.r * 0.25, 0, Math.PI * 2); pctx.fill();
            } else if (p.kind === 'snow') {
                p.vx *= 0.94; p.vy = p.vy * 0.94 + 0.05;
                p.x += p.vx + Math.sin(now / 300 + p.wob) * 0.5; p.y += p.vy;
                pctx.fillStyle = p.color;
                pctx.beginPath(); pctx.arc(p.x, p.y, p.r, 0, Math.PI * 2); pctx.fill();
            } else if (p.kind === 'drop') {
                p.vy += 0.35; p.x += p.vx; p.y += p.vy;
                pctx.fillStyle = p.color;
                pctx.beginPath(); pctx.ellipse(p.x, p.y, p.r * 0.7, p.r * 1.3, Math.atan2(p.vy, p.vx) + Math.PI / 2, 0, Math.PI * 2); pctx.fill();
            } else if (p.kind === 'confetti') {
                p.vx *= 0.97; p.vy = p.vy * 0.97 + 0.18; p.x += p.vx; p.y += p.vy; p.rot += 0.2;
                pctx.save(); pctx.translate(p.x, p.y); pctx.rotate(p.rot);
                pctx.fillStyle = p.color; pctx.fillRect(-p.r, -p.r / 2, p.r * 2, p.r);
                pctx.restore();
            }
        }
        pctx.globalAlpha = 1;
        if (!parts.length) { partsOff(); partsOff = null; pctx.clearRect(0, 0, w, h); }
    }

    function initParticles() {
        pcanvas = $('#fx-layer');
        if (!pcanvas || reduce) return;
        pctx = pcanvas.getContext('2d');
        const size = () => {
            const dpr = Math.min(devicePixelRatio || 1, 2);
            pcanvas._dpr = dpr;
            pcanvas.width = innerWidth * dpr;
            pcanvas.height = innerHeight * dpr;
            pctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        };
        size();
        window.addEventListener('resize', debounce(size, 150));

        // Every click: bubbles under the water, a puff of snow above it.
        document.addEventListener('pointerdown', e => {
            if (e.button > 0 || e.target.closest('.term, input, .tux-body, .badge, #hero-name')) return;
            const big = !!e.target.closest('a, button, [data-href]');
            burst(e.clientX, e.clientY, underwater(e.clientY) ? 'bubble' : 'snow', big ? 12 : 7, big ? 1.2 : 0.8);
        });

        // A trail of bubbles behind a fast-moving pointer underwater.
        let last = 0;
        window.addEventListener('pointermove', e => {
            if (!fine || e.pointerType !== 'mouse') return;
            const now = performance.now();
            const speed = Math.hypot(pointer.vx, pointer.vy);
            if (speed < 9 || now - last < 45 || !underwater(e.clientY)) return;
            last = now;
            spawn({ kind: 'bubble', x: e.clientX, y: e.clientY, vx: -pointer.vx * 0.05, vy: -0.5, r: 1.5 + Math.random() * 3, life: 0.9, decay: 0.012, wob: Math.random() * 6, color: cssVar('--ice') });
        }, { passive: true });
    }

    /* ---------- Buttons: magnetic pull, press ripple ---------- */
    function initButtons() {
        document.addEventListener('pointerdown', e => {
            const btn = e.target.closest('.btn');
            if (!btn || reduce) return;
            const r = btn.getBoundingClientRect();
            const ripple = document.createElement('span');
            ripple.className = 'ripple';
            ripple.style.left = `${e.clientX - r.left}px`;
            ripple.style.top = `${e.clientY - r.top}px`;
            ripple.style.setProperty('--s', Math.ceil(Math.max(r.width, r.height) / 4));
            btn.appendChild(ripple);
            setTimeout(() => ripple.remove(), 700);
        });

        if (reduce || !fine) return;
        $$('.magnetic, .controls .ice-chip').forEach(el => {
            el.addEventListener('pointermove', e => {
                const r = el.getBoundingClientRect();
                const dx = e.clientX - (r.left + r.width / 2);
                const dy = e.clientY - (r.top + r.height / 2);
                el.style.translate = `${dx * 0.22}px ${dy * 0.32}px`;
            });
            el.addEventListener('pointerleave', () => { el.style.translate = ''; });
        });
    }

    /* ---------- Text ---------- */
    // Wrap each word of [data-split] headings so they can rise out of a mask, keeping inner markup.
    function splitWords(el) {
        let index = 0;
        const walk = (node) => {
            Array.from(node.childNodes).forEach(child => {
                if (child.nodeType === Node.TEXT_NODE) {
                    const frag = document.createDocumentFragment();
                    child.textContent.split(/(\s+)/).forEach(part => {
                        if (!part) return;
                        if (/^\s+$/.test(part)) { frag.appendChild(document.createTextNode(' ')); return; }
                        const outer = document.createElement('span');
                        outer.className = 'split-w';
                        outer.setAttribute('aria-hidden', 'true');
                        outer.style.setProperty('--w', index++);
                        const inner = document.createElement('span');
                        inner.textContent = part;
                        outer.appendChild(inner);
                        frag.appendChild(outer);
                    });
                    child.replaceWith(frag);
                } else if (child.nodeType === Node.ELEMENT_NODE) {
                    walk(child);
                }
            });
        };
        el.setAttribute('aria-label', el.textContent.replace(/\s+/g, ' ').trim());
        walk(el);
    }

    // Split about text into words that light up as you scroll past.
    function initScrub() {
        $$('[data-scrub]').forEach(el => {
            const text = el.textContent.trim();
            el.innerHTML = text.split(/\s+/).map(w => `<span class="sw">${w.replace(/[&<>]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c]))}</span>`).join(' ');
            if (reduce) return;
            const spans = $$('.sw', el);
            let lit = -1;
            whileVisible(el, () => {
                const r = el.getBoundingClientRect();
                const start = innerHeight * 0.85;
                const end = innerHeight * 0.35;
                const t = clamp((start - r.top) / (start - end + r.height * 0.6), 0, 1);
                const n = Math.round(t * spans.length);
                if (n === lit) return;
                lit = n;
                spans.forEach((s, i) => s.classList.toggle('lit', i < n));
            }, '0px');
        });
    }

    /* Hero name: every letter is a spring. The pointer pushes letters away (they lean and grow a
       little), a click scatters them, and they always settle back where they belong. Rest
       positions come from offsetLeft/Top, which transforms don't affect, so nothing drifts. */
    function initHeroName() {
        const name = $('#hero-name');
        if (!name) return;
        const letters = $$('.ch i', name);
        if (!letters.length || reduce) return;

        const st = letters.map(() => ({ x: 0, y: 0, r: 0, s: 1, vx: 0, vy: 0, vr: 0, vs: 0, cx: 0, cy: 0, hot: false }));
        let size = 100;

        const measure = () => {
            size = parseFloat(getComputedStyle(name).fontSize) || 100;
            letters.forEach((el, i) => {
                const ch = el.parentElement;
                st[i].cx = ch.offsetLeft + ch.offsetWidth / 2;
                st[i].cy = ch.offsetTop + ch.offsetHeight / 2;
            });
        };
        measure();
        window.addEventListener('resize', debounce(measure, 120));
        if (document.fonts) document.fonts.ready.then(measure);

        whileVisible(name, () => {
            const box = name.getBoundingClientRect();
            const radius = size * 1.25;
            letters.forEach((el, i) => {
                const s = st[i];
                let tx = 0, ty = 0, tr = 0, ts = 1, f = 0;
                if (pointer.inside && pointer.moved) {
                    const dx = pointer.x - (box.left + s.cx);
                    const dy = pointer.y - (box.top + s.cy);
                    const d = Math.hypot(dx, dy) || 1;
                    f = Math.max(0, 1 - d / radius);
                    const push = f * f * size * 0.32;
                    tx = (-dx / d) * push;
                    ty = (-dy / d) * push;
                    tr = (dx > 0 ? -1 : 1) * f * f * 16;
                    ts = 1 + f * 0.12;
                }
                s.vx = (s.vx + (tx - s.x) * 0.14) * 0.76;
                s.vy = (s.vy + (ty - s.y) * 0.14) * 0.76;
                s.vr = (s.vr + (tr - s.r) * 0.12) * 0.78;
                s.vs = (s.vs + (ts - s.s) * 0.16) * 0.72;
                s.x += s.vx; s.y += s.vy; s.r += s.vr; s.s += s.vs;
                el.style.transform = `translate3d(${s.x.toFixed(2)}px, ${s.y.toFixed(2)}px, 0) rotate(${s.r.toFixed(2)}deg) scale(${s.s.toFixed(3)})`;
                const hot = f > 0.45;
                if (hot !== s.hot) { s.hot = hot; el.classList.toggle('hot', hot); }
            });
        }, '0px');

        // Click (or tap): the letters scatter like startled penguins, then waddle home.
        let scatters = 0;
        name.addEventListener('click', e => {
            st.forEach(s => {
                s.vx += (Math.random() - 0.5) * size * 0.9;
                s.vy -= Math.random() * size * 0.7 + size * 0.1;
                s.vr += (Math.random() - 0.5) * 120;
            });
            burst(e.clientX, e.clientY, underwater(e.clientY) ? 'bubble' : 'snow', 18, 1.4);
            scatters++;
            if (scatters === 1) setTimeout(() => P.tuxSay("Hey! Those letters were in order. They'll find their way back."), 300);
            if (scatters === 4) setTimeout(() => P.tuxSay('You really like doing that, huh?'), 300);
        });
    }

    // Numbers count up when they come into view.
    function initCounters() {
        const els = $$('[data-count]');
        if (!els.length || reduce || !('IntersectionObserver' in window)) return;
        const run = (el) => {
            const target = Number(el.dataset.count);
            const t0 = performance.now();
            const off = onFrame(now => {
                const t = Math.min(1, (now - t0) / 1400);
                el.textContent = Math.round(target * (1 - Math.pow(1 - t, 4)));
                if (t >= 1) off();
            });
        };
        const io = new IntersectionObserver(entries => {
            entries.forEach(entry => {
                if (!entry.isIntersecting) return;
                io.unobserve(entry.target);
                run(entry.target);
            });
        }, { threshold: 0.6 });
        els.forEach(el => { el.textContent = '0'; io.observe(el); });
    }

    /* ---------- Work: the iceberg. Wide screens pin it and vertical scroll moves from room to room;
       everywhere else (and on request) the same markup is a plain list. ---------- */
    function initWork() {
        const section = $('#work');
        const pin = $('#work-pin');
        const track = $('#work-track');
        const berg = $('#berg');
        if (!pin || !track || !berg) return;
        const listBtn = $('#work-list');
        const dialog = $('#stop-dialog');
        const dialogBody = $('.stop-dialog-body', dialog);
        const stops = $$('.stop', track);
        const dots = $$('#shelf-map button');
        let enabled = false, asList = false, failed = false, current = -1, opened = null, listPlace = -1, held = null;

        const canPin = () => !failed && !P.scene3d.flat && !!dialog.showModal && innerWidth >= 900 && innerHeight >= 560;
        const step = () => innerHeight * 0.8; // scroll distance from one room to the next
        const pinTop = () => pin.getBoundingClientRect().top + scrollY;
        const goStop = (i) => window.scrollTo(0, pinTop() + clamp(i, 0, stops.length - 1) * step());

        // What 3d/iceberg.js needs to know about the page.
        const canvas = $('#berg-canvas');
        const floe = $('#floe');
        const heroCopy = $('.hero-copy');
        const waterline = () => innerHeight * 0.62;
        const stand = { x: 0, y: 0 };
        let settle = 0;
        const placeFloe = () => {
            floe.style.left = `${stand.x.toFixed(1)}px`;
            floe.style.top = `${stand.y.toFixed(1)}px`;
        };
        const walk = {
            stops, dive: 0, at: 0, current: 0, leave: 0,
            enabled: () => enabled,
            go: goStop,
            left: () => track.getBoundingClientRect().right,
            heroLeft: () => heroCopy.getBoundingClientRect().right,
            waterline: () => waterline() - scrollY,
            // Tux stands on the ice: tux.js follows the floe, so the floe follows the ledge.
            // Until the scene is drawn he waits on the floe itself, then slides over to the ledge.
            ledge: ({ x, y }) => {
                root.classList.add('berg-ready');
                settle = Math.min(1, settle + 0.02);
                stand.x = lerp(stand.x, x - 156, settle);
                stand.y = lerp(stand.y, y - 28 + scrollY, settle);
                placeFloe();
            },
            // To the list, at the project the visitor was looking at.
            fail: () => {
                if (failed) return;
                held = stopInView();
                failed = true;
                layout();
            },
        };
        let dive = '';
        function track3d() {
            walk.dive = clamp(scrollY / Math.max(1, pinTop()), 0, 1);
            // Clamped, not skipped, past the landing: a jump down the page must still fade the hero's hint out.
            const shown = Math.min(walk.dive, 0.4).toFixed(3);
            if (shown !== dive) berg.style.setProperty('--dive', dive = shown);
            walk.at = clamp((scrollY - pinTop()) / step(), 0, stops.length - 1);
            walk.current = Math.round(walk.at);
            walk.leave = clamp((scrollY - pinTop() - (stops.length - 1) * step()) / innerHeight, 0, 1.2);
        }
        let sceneAsked = false;
        function loadScene() {
            if (sceneAsked) return;
            sceneAsked = true;
            import('3d/iceberg')
                .then(scene => scene.start({ canvas, labels: $('#berg-labels'), walk }))
                .then(iceberg => { P.iceberg = iceberg; })
                .catch(err => { console.error(err); walk.fail(); });
        }
        // Standing at every stop, in the iceberg or down the list, unlocks a secret.
        const visited = new Set();
        function visit(stop) {
            visited.add(stop);
            if (visited.size === stops.length) P.unlock('shelf');
        }
        function setCurrent(i) {
            if (i === current) return;
            current = i;
            visit(stops[i]);
            stops.forEach((s, n) => s.classList.toggle('is-near', n === i));
            dots.forEach((d, n) => d.toggleAttribute('aria-current', n === i));
        }

        // The stop under the middle of the screen, or -1 if the visitor is elsewhere.
        function stopInView() {
            const r = section.getBoundingClientRect();
            if (r.top > innerHeight / 2 || r.bottom < innerHeight / 2) return -1;
            if (enabled) return current;
            return stops.findIndex(s => s.getBoundingClientRect().bottom > innerHeight / 2);
        }
        // The list reflows before the resize event arrives, so its place is noted while scrolling.
        window.addEventListener('scroll', () => { if (!enabled) listPlace = stopInView(); }, { passive: true });

        function layout() {
            const keep = held;
            held = null;
            const want = canPin() && !asList;
            if (dialog.open && want !== enabled) dialog.close();
            $$('.xray', track).forEach(x => { if (want) x.hidden = false; else if (!x.dataset.wired) x.hidden = true; });
            root.classList.toggle('berg-on', want);
            pin.classList.toggle('is-pinned', want);
            enabled = want;
            fx.waterAt = want ? waterline : null;
            listBtn.hidden = !canPin();
            $$('.stop-open', track).forEach(b => { b.hidden = !want; });
            if (!want) {
                pin.style.height = '';
                floe.style.left = floe.style.top = '';
                current = -1;
                stops.forEach(s => s.classList.remove('is-near'));
            } else {
                pin.style.height = `${innerHeight * 1.15 + (stops.length - 1) * step()}px`;
                if (!root.classList.contains('berg-ready')) {
                    stand.x = innerWidth * 0.66;
                    stand.y = waterline() - 40;
                }
                placeFloe();
                loadScene();
                track3d();
                setCurrent(walk.current);
            }
            // A resize changes how long the page is, so put the visitor back at the same stop.
            if (stops[keep]) {
                if (want) {
                    window.scrollTo({ top: pinTop() + keep * step(), behavior: 'instant' });
                    setCurrent(keep);
                } else {
                    stops[keep].scrollIntoView({ behavior: 'instant' });
                }
            }
            document.dispatchEvent(new Event('portfolio:layout'));
        }

        document.addEventListener('portfolio:scene', () => { if (P.scene3d.flat) walk.fail(); });
        layout();
        const relayout = debounce(layout, 150);
        window.addEventListener('resize', () => {
            if (held === null) held = enabled ? stopInView() : listPlace;
            relayout();
        });
        window.addEventListener('load', layout);
        if (document.fonts) document.fonts.ready.then(layout);

        listBtn.addEventListener('click', () => {
            asList = !asList;
            listBtn.setAttribute('aria-pressed', String(asList));
            listBtn.textContent = asList ? 'Back to the iceberg' : 'See all as a list';
            layout();
            section.scrollIntoView();
        });

        whileVisible(berg, () => {
            if (!enabled) return;
            track3d();
            setCurrent(walk.current);
        });

        dots.forEach((d, i) => d.addEventListener('click', () => goStop(i)));

        // In the list, a stop is visited once it crosses the middle of the screen.
        if ('IntersectionObserver' in window) {
            const middle = new IntersectionObserver(entries => {
                if (!enabled) entries.forEach(e => { if (e.isIntersecting) visit(e.target); });
            }, { rootMargin: '-49% 0px -49% 0px' });
            stops.forEach(s => middle.observe(s));
        }

        // Left and right walk between stops, only while focus is inside the section.
        section.addEventListener('keydown', e => {
            if (!enabled || dialog.open || e.altKey || e.ctrlKey || e.metaKey) return;
            const move = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0;
            if (!move || e.target.closest('input, textarea, select')) return;
            e.preventDefault();
            goStop(current + move);
        });

        // Opening a stop moves its panel into one modal dialog; closing puts it back.
        track.addEventListener('click', e => {
            const btn = e.target.closest('.stop-open');
            if (!btn) return;
            const panel = btn.nextElementSibling;
            opened = { panel, home: panel.parentElement, btn };
            const name = btn.dataset.name;
            dialog.setAttribute('aria-label', name);
            const title = document.createElement('h3');
            title.textContent = name;
            dialogBody.replaceChildren(title, panel);
            // A lazy image in a panel that was hidden until now may never start loading.
            $$('img[loading="lazy"]', panel).forEach(img => { img.loading = 'eager'; });
            dialog.showModal();
        });
        $('.stop-close', dialog).addEventListener('click', () => dialog.close());
        dialog.addEventListener('click', e => { if (e.target === dialog) dialog.close(); });
        dialog.addEventListener('close', () => {
            if (!opened) return;
            opened.home.appendChild(opened.panel);
            opened.btn.focus({ preventScroll: true });
            opened = null;
        });
    }

    /* ---------- About: the crew badge hangs on a lanyard; grab it, swing it, throw it ---------- */
    function initBadge() {
        const stage = $('#badge-stage');
        const badge = $('#badge');
        const path = $('#lanyard-path');
        if (!stage || !badge || !path) return;

        const anchor = { x: 0, y: -60 };
        const rope = 200;
        let p = { x: 0, y: 0 }, pp = { x: 0, y: 0 };
        let w = 290, dragging = false, grab = { x: 0, y: 0 }, rot = 0;

        const reset = () => {
            w = badge.offsetWidth;
            anchor.x = stage.clientWidth / 2;
            p = { x: anchor.x, y: anchor.y + rope };
            pp = { ...p };
        };

        const draw = () => {
            const dx = p.x - anchor.x, dy = p.y - anchor.y;
            const d = Math.hypot(dx, dy) || 1;
            const target = Math.atan2(-dx, dy) * 180 / Math.PI + (p.x - pp.x) * -1.5;
            rot = lerp(rot, clamp(target, -75, 75), 0.3);
            badge.style.transform = `translate3d(${(p.x - w / 2).toFixed(1)}px, ${p.y.toFixed(1)}px, 0) rotate(${rot.toFixed(2)}deg)`;
            badge.style.setProperty('--sheen', `${(50 + rot * 2.5).toFixed(1)}%`);
            // The strap sags when the badge is pushed toward the anchor.
            const slack = Math.max(0, rope - d);
            const cx = (anchor.x + p.x) / 2 + slack * 0.2;
            const cy = (anchor.y + p.y) / 2 + slack * 0.6;
            path.setAttribute('d', `M${anchor.x.toFixed(1)} ${anchor.y} Q${cx.toFixed(1)} ${cy.toFixed(1)} ${p.x.toFixed(1)} ${(p.y + 8).toFixed(1)}`);
        };

        reset();
        draw();
        window.addEventListener('resize', debounce(() => { reset(); draw(); }, 150));
        if (reduce) return;

        badge.addEventListener('pointerdown', e => {
            e.preventDefault();
            badge.setPointerCapture(e.pointerId);
            const r = stage.getBoundingClientRect();
            grab = { x: e.clientX - r.left - p.x, y: e.clientY - r.top - p.y };
            dragging = true;
        });
        badge.addEventListener('pointermove', e => {
            if (!dragging) return;
            const r = stage.getBoundingClientRect();
            pp = { ...p };
            p = { x: e.clientX - r.left - grab.x, y: e.clientY - r.top - grab.y };
        });
        const release = () => {
            if (!dragging) return;
            dragging = false;
            if (Math.hypot(p.x - pp.x, p.y - pp.y) > 30) P.tuxSay('Careful! That badge has root access.');
        };
        badge.addEventListener('pointerup', release);
        badge.addEventListener('pointercancel', release);

        whileVisible(stage, (now) => {
            if (!dragging) {
                const vx = (p.x - pp.x) * 0.985 + Math.sin(now / 1400) * 0.02;
                const vy = (p.y - pp.y) * 0.985 + 0.55;
                pp = { ...p };
                p = { x: p.x + vx, y: p.y + vy };
            }
            // Keep the badge on its strap (it can stretch a little while you pull it).
            const dx = p.x - anchor.x, dy = p.y - anchor.y;
            const d = Math.hypot(dx, dy) || 1;
            const max = dragging ? rope * 1.5 : rope;
            if (d > max) { p.x = anchor.x + dx / d * max; p.y = anchor.y + dy / d * max; }
            draw();
        });
    }

    /* ---------- Contact: the penguin post office (3d/post.js) fires the message, then the mail app opens ---------- */
    function initPost() {
        const btn = $('#bottle');
        if (!btn) return;
        const topics = $$('.post-topics input');
        const topic = () => (topics.find(t => t.checked) || topics[0]).value;
        const tell = (name) => document.dispatchEvent(new CustomEvent(name, { detail: { topic: topic() } }));
        let sending = false;
        topics.forEach(t => t.addEventListener('change', () => tell('post:topic')));
        btn.addEventListener('click', () => {
            if (sending) return;
            const live = !!$('.post-stage.is-live');
            tell('post:send');
            sending = true;
            // Wait for the bang, so the bottle is on its way when the mail window appears.
            setTimeout(() => {
                sending = false;
                P.openMail(btn.dataset.email, topic());
            }, live ? 1500 : 0);
        });
        document.addEventListener('post:fire', () => btn.click());
    }

    /* ---------- Stages and the text beside them point at each other ---------- */
    function initPairs() {
        const send = (name, detail) => document.dispatchEvent(new CustomEvent(name, { detail }));
        const mark = (items, el) => items.forEach(i => i.classList.toggle('is-picked', i === el));

        const tags = $$('[data-skill]');
        tags.forEach(t => t.addEventListener('pointerenter', () => send('stack:show', { skill: t.dataset.skill })));
        document.addEventListener('stack:pick', e => mark(tags, tags.find(t => t.dataset.skill === e.detail.skill)));

        const steps = $$('[data-step]');
        steps.forEach(li => li.addEventListener('pointerenter', () => send('climb:step', { i: Number(li.dataset.step) })));
        document.addEventListener('climb:step', e => { if (e.detail.from === 'scene') mark(steps, steps[e.detail.i]); });

        const medals = $$('[data-medal]');
        document.addEventListener('trophies:pick', e => mark(medals, medals[e.detail.i]));

        const certs = $$('[data-cert]');
        document.addEventListener('fishing:catch', e => mark(certs, certs.find(c => c.dataset.cert === e.detail.title)));

        const looks = $$('[data-look]');
        const wear = (b) => {
            looks.forEach(l => l.setAttribute('aria-pressed', String(l === b)));
            send('specimen:wear', { look: b.dataset.look });
        };
        looks.forEach(b => b.addEventListener('click', () => wear(b)));
        document.addEventListener('specimen:next', () => wear(looks[(looks.findIndex(l => l.getAttribute('aria-pressed') === 'true') + 1) % looks.length]));
    }

    /* ---------- Experience: the depth line fills down to the middle of the screen ---------- */
    function initDiveLog() {
        const log = $('[data-divelog]');
        if (!log) return;
        if (reduce) {
            log.style.setProperty('--p', 1);
            return;
        }
        const update = () => {
            const r = log.getBoundingClientRect();
            const p = Math.min(1, Math.max(0, (innerHeight * 0.65 - r.top) / r.height));
            log.style.setProperty('--p', p.toFixed(3));
        };
        window.addEventListener('scroll', update, { passive: true });
        window.addEventListener('resize', update);
        update();
    }

    /* ---------- The band: muffled the deeper you are, and started by any [data-sound] button ---------- */
    function initSoundtrack() {
        if (!P.sound) return;
        const buttons = $$('[data-sound]');
        const label = () => buttons.forEach(b => { $('span', b).textContent = P.sound.on ? 'Hush the band' : 'Wake the band'; });
        buttons.forEach(b => b.addEventListener('click', () => P.sound.toggle()));
        document.addEventListener('portfolio:sound', label);
        label();
        const deep = () => P.sound.depth(clamp(scrollY / Math.max(1, root.scrollHeight - innerHeight), 0, 1));
        window.addEventListener('scroll', debounce(deep, 120), { passive: true });
        document.addEventListener('portfolio:sound', deep);
    }

    // Splitting happens now, before core.js observes the headings.
    $$('[data-split]').forEach(splitWords);
    initScrub();

    document.addEventListener('DOMContentLoaded', () => {
        initCursor();
        initParticles();
        initButtons();
        initHeroName();
        initCounters();
        initWork();
        initBadge();
        initPost();
        initPairs();
        initSoundtrack();
        initDiveLog();
    });
})();
