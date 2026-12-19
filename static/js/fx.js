/* fx.js — motion and interaction: one animation loop drives the cursor, the bubbles and snow on
   every click, magnetic buttons, text effects, the hero name's letter physics, the pinned
   shelf walk, the swinging crew badge and the message in a bottle.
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

    /* ---------- Work: the shelf walk. Wide screens pin it and vertical scroll walks along the stops;
       everywhere else (and on request) the same markup is a plain list. ---------- */
    function initWork() {
        const section = $('#work');
        const pin = $('#work-pin');
        const track = $('#work-track');
        if (!pin || !track) return;
        const indexEl = $('#work-index');
        const bar = $('#work-bar');
        const listBtn = $('#work-list');
        const dialog = $('#stop-dialog');
        const dialogBody = $('.stop-dialog-body', dialog);
        const stops = $$('.stop', track);
        const dots = $$('#shelf-map button');
        let distance = 0, x = 0, enabled = false, asList = false, current = -1, opened = null, listPlace = -1, held = null;

        const canPin = () => !reduce && !!dialog.showModal && innerWidth >= 900 && innerHeight >= 560;
        // How far along the walk a stop sits in the middle of the screen.
        const offsetOf = (stop) => clamp(stop.offsetLeft + stop.offsetWidth / 2 - track.parentElement.clientWidth / 2, 0, distance);
        const goStop = (i) => {
            const stop = stops[clamp(i, 0, stops.length - 1)];
            window.scrollTo(0, pin.getBoundingClientRect().top + scrollY + offsetOf(stop));
        };
        // Standing at every big stop, on the walk or down the list, unlocks a secret.
        const bigStops = stops.filter(s => s.classList.contains('stop-big'));
        const visited = new Set();
        function visit(stop) {
            if (!bigStops.includes(stop) || visited.has(stop)) return;
            visited.add(stop);
            if (visited.size === bigStops.length) P.unlock('shelf');
        }
        function setCurrent(i) {
            if (i === current) return;
            current = i;
            visit(stops[i]);
            stops.forEach((s, n) => s.classList.toggle('is-near', n === i));
            dots.forEach((d, n) => d.toggleAttribute('aria-current', n === i));
            if (indexEl) indexEl.textContent = String(i + 1).padStart(2, '0');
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
            if (!want && dialog.open) dialog.close();
            pin.classList.toggle('is-pinned', want);
            enabled = want;
            listBtn.hidden = !canPin();
            $$('.stop-open', track).forEach(b => { b.hidden = !want; });
            if (!want) {
                pin.style.height = '';
                track.style.transform = '';
                current = -1;
                stops.forEach(s => s.classList.remove('is-near'));
            } else {
                // The walk starts and ends with a stop in the middle of the screen.
                const viewport = track.parentElement;
                track.style.paddingInline = `${Math.max(0, (viewport.clientWidth - stops[0].offsetWidth) / 2)}px ${Math.max(0, (viewport.clientWidth - stops[stops.length - 1].offsetWidth) / 2)}px`;
                distance = Math.max(0, track.scrollWidth - viewport.clientWidth);
                pin.style.height = `${innerHeight + distance}px`;
            }
            if (!want) track.style.paddingInline = '';
            // A resize changes how long the walk is, so put the visitor back at the same stop.
            if (stops[keep]) {
                if (want) {
                    x = -offsetOf(stops[keep]);
                    track.style.transform = `translate3d(${x.toFixed(1)}px, 0, 0)`;
                    window.scrollTo({ top: pin.getBoundingClientRect().top + scrollY - x, behavior: 'instant' });
                    setCurrent(keep);
                } else {
                    stops[keep].scrollIntoView({ behavior: 'instant' });
                }
            }
            document.dispatchEvent(new Event('portfolio:layout'));
        }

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
            listBtn.textContent = asList ? 'Walk the shelf' : 'See all as a list';
            layout();
            section.scrollIntoView();
        });

        whileVisible(pin, () => {
            if (!enabled) return;
            const p = distance ? clamp(-pin.getBoundingClientRect().top / distance, 0, 1) : 0;
            x = lerp(x, -p * distance, 0.18);
            track.style.transform = `translate3d(${x.toFixed(1)}px, 0, 0)`;
            pin.style.setProperty('--walk', `${x.toFixed(1)}px`);
            if (bar) bar.style.setProperty('--p', p.toFixed(3));
            let near = 0, best = Infinity;
            stops.forEach((s, i) => {
                const d = Math.abs(offsetOf(s) - p * distance);
                if (d < best) { best = d; near = i; }
            });
            setCurrent(near);
        });

        dots.forEach((d, i) => d.addEventListener('click', () => goStop(i)));

        // In the list, a stop is visited once it crosses the middle of the screen.
        if ('IntersectionObserver' in window) {
            const middle = new IntersectionObserver(entries => {
                if (!enabled) entries.forEach(e => { if (e.isIntersecting) visit(e.target); });
            }, { rootMargin: '-49% 0px -49% 0px' });
            bigStops.forEach(s => middle.observe(s));
        }

        // Left and right walk between stops, only while focus is inside the section.
        section.addEventListener('keydown', e => {
            if (!enabled || dialog.open || e.altKey || e.ctrlKey || e.metaKey) return;
            const step = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0;
            if (!step || e.target.closest('input, textarea, select')) return;
            e.preventDefault();
            goStop(current + step);
        });

        // Keyboard users tabbing into an off-screen stop get walked to it.
        track.addEventListener('focusin', e => {
            if (!enabled || !e.target.matches(':focus-visible')) return;
            const i = stops.indexOf(e.target.closest('.stop'));
            if (i >= 0 && i !== current) goStop(i);
        });

        // Opening a stop moves its panel into one modal dialog; closing puts it back.
        track.addEventListener('click', e => {
            const btn = e.target.closest('.stop-open');
            if (!btn) return;
            const panel = btn.nextElementSibling;
            opened = { panel, home: panel.parentElement, btn };
            const name = btn.getAttribute('aria-label').replace(/^Open /, '');
            dialog.setAttribute('aria-label', name);
            const title = document.createElement('h3');
            title.textContent = name;
            dialogBody.replaceChildren(title, panel);
            // A lazy image in a panel that was hidden until now may never start loading.
            $$('img[loading="lazy"]', panel).forEach(img => { img.loading = 'eager'; });
            loadDemos();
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

        // The demos load only when the section is near.
        let loading = false;
        function loadDemos() {
            if (loading) return;
            loading = true;
            const script = document.createElement('script');
            script.src = section.dataset.demos;
            document.head.appendChild(script);
        }
        if ('IntersectionObserver' in window) {
            const io = new IntersectionObserver(([entry]) => {
                if (entry.isIntersecting) { io.disconnect(); loadDemos(); }
            }, { rootMargin: '600px' });
            io.observe(section);
        } else {
            loadDemos();
        }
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

    /* ---------- Contact: the message in a bottle floats up to the surface, then opens mail ---------- */
    function initBottle() {
        const btn = $('#bottle');
        if (!btn) return;
        const email = btn.dataset.email;
        let sending = false;

        btn.addEventListener('click', () => {
            P.openMail(email, 'Hello from the bottom of your stack');
            if (reduce || sending) return;
            sending = true;
            const art = $('.bottle-art', btn);
            const r = art.getBoundingClientRect();
            const ghost = art.cloneNode(true);
            ghost.classList.add('bottle-flight');
            Object.assign(ghost.style, { left: `${r.left}px`, top: `${r.top}px`, width: `${r.width}px`, height: `${r.height}px`, animation: 'none' });
            document.body.appendChild(ghost);
            btn.classList.add('sent');
            P.tuxSay('Got it! Sending it up to the surface…', 3000);

            const t0 = performance.now();
            const rise = r.top + r.height + 40;
            let lastBubble = 0;
            const off = onFrame(now => {
                const t = Math.min(1, (now - t0) / 1700);
                const e = t * t * (3 - 2 * t);
                const y = -rise * e;
                const x = Math.sin(t * 9) * 18 * (1 - t);
                ghost.style.transform = `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0) rotate(${(Math.sin(t * 7) * 18).toFixed(1)}deg) scale(${(1 - t * 0.35).toFixed(3)})`;
                if (now - lastBubble > 60) {
                    lastBubble = now;
                    burst(r.left + r.width / 2 + x, r.top + r.height + y, 'bubble', 3, 0.6);
                }
                if (t >= 1) {
                    off();
                    ghost.remove();
                    setTimeout(() => { btn.classList.remove('sent'); sending = false; }, 800);
                }
            });
        });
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
        initBottle();
        initDiveLog();
    });
})();
