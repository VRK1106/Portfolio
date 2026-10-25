/* core.js — page behaviour: boot, layer tracking, reveals, Tux, secrets, PCB canvas.
   Loaded in <head> (not deferred) so the `js` / `booting` classes land before first paint. */

(function () {
    const root = document.documentElement;
    root.classList.add('js');

    const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const $ = (sel, ctx = document) => ctx.querySelector(sel);
    const $$ = (sel, ctx = document) => Array.from(ctx.querySelectorAll(sel));

    // Storage can throw (private mode, blocked cookies), so every access is guarded.
    const storage = (area) => ({
        get(key) { try { return window[area].getItem(key); } catch (e) { return null; } },
        set(key, value) { try { window[area].setItem(key, value); } catch (e) { /* ignore */ } },
    });
    const local = storage('localStorage');
    const session = storage('sessionStorage');

    // Deep links (#section) skip the boot so visitors land straight on what they asked for.
    const firstVisit = !session.get('booted') && !reduceMotion && !location.hash;
    if (firstVisit) root.classList.add('booting');

    /* ---------- Secrets ---------- */
    const SECRETS = {
        neofetch: { label: 'neofetch', hint: 'Every terminal has a way to show off its specs.' },
        sudo: { label: 'sudo', hint: 'Real admins ask for root.' },
        panic: { label: 'kernel panic', hint: 'There is one command you should never run.' },
        coffee: { label: '/dev/coffee', hint: 'Engineers run on it. Check /dev.' },
        sandwich: { label: 'sandwich', hint: 'An old xkcd knows how to get a sandwich made.' },
        dotfile: { label: 'hidden file', hint: 'Some files only show up with ls -a.' },
        konami: { label: 'konami code', hint: '↑ ↑ ↓ ↓ ← → ← → …' },
        tux: { label: 'tux', hint: 'Tux likes attention. A lot of it.' },
    };

    function foundSecrets() {
        try { return JSON.parse(local.get('secrets') || '[]'); } catch (e) { return []; }
    }

    function renderSecretCount() {
        const count = $('#secret-count');
        const total = $('#secret-total');
        if (count) count.textContent = foundSecrets().length;
        if (total) total.textContent = Object.keys(SECRETS).length;
    }

    function unlock(id) {
        const found = foundSecrets();
        if (!SECRETS[id] || found.includes(id)) return false;
        found.push(id);
        local.set('secrets', JSON.stringify(found));
        renderSecretCount();
        const badge = $('.sb-secrets');
        if (badge) {
            badge.classList.remove('bump');
            void badge.offsetWidth;
            badge.classList.add('bump');
        }
        const total = Object.keys(SECRETS).length;
        toast(`secret unlocked: <b>${SECRETS[id].label}</b> · ${found.length}/${total}`);
        if (found.length === total) {
            setTimeout(() => tuxSay('You found every secret. Respect. Now go say hi through <code>mail</code>.', 9000), 1200);
        }
        return true;
    }

    /* ---------- Toasts ---------- */
    function toast(html) {
        const box = $('#toasts');
        if (!box) return;
        const el = document.createElement('div');
        el.className = 'toast';
        el.innerHTML = html;
        box.appendChild(el);
        setTimeout(() => el.remove(), 3800);
    }

    /* ---------- Boot screen (first visit only, ~1s, skippable) ---------- */
    function runBoot(site, done) {
        const boot = $('#boot');
        const log = $('#boot-log');
        if (!firstVisit || !boot || !log) { done(); return; }

        const d = site.data;
        const modules = Object.values(d.skills).reduce((n, list) => n + list.length, 0);
        const lines = [
            ['[ OK ]', 'Initializing PortfolioOS kernel'],
            ['[ OK ]', `Mounting /usr/projects (${d.projects.length} processes)`],
            ['[ OK ]', `Starting ${d.projects.length} services`],
            ['[ OK ]', `Loading ${modules} kernel modules`],
            ['[ OK ]', 'Probing hardware ports'],
            ['', `Welcome, visitor. Descending into ${d.name}'s stack…`],
        ];

        let i = 0;
        let finished = false;
        let timer;

        function finish() {
            if (finished) return;
            finished = true;
            clearTimeout(timer);
            ['keydown', 'pointerdown', 'wheel', 'touchstart'].forEach(ev => window.removeEventListener(ev, finish));
            session.set('booted', '1');
            boot.classList.add('done');
            done();
            setTimeout(() => root.classList.remove('booting'), 450);
        }

        function next() {
            if (i < lines.length) {
                const [status, text] = lines[i++];
                const row = document.createElement('div');
                row.innerHTML = status ? `${status} <span>${text}</span>` : text;
                log.appendChild(row);
                timer = setTimeout(next, 120);
            } else {
                timer = setTimeout(finish, 280);
            }
        }

        ['keydown', 'pointerdown', 'wheel', 'touchstart'].forEach(ev => window.addEventListener(ev, finish, { passive: true }));
        next();
    }

    /* ---------- Hero: type the command once ---------- */
    function typeHero() {
        const el = $('[data-typed]');
        if (!el || reduceMotion) return;
        const text = el.textContent;
        el.textContent = '';
        let i = 0;
        (function step() {
            if (i < text.length) {
                el.textContent += text[i++];
                setTimeout(step, 75);
            }
        })();
    }

    /* ---------- Layers, gauge, depth ---------- */
    function initLayers() {
        const layers = $$('.layer[data-layer]');
        const links = $$('[data-layer-link]');
        const path = $('#sb-path');
        if (!layers.length) return;

        document.body.dataset.layer = layers[0].dataset.layer;

        const setActive = (section) => {
            const n = section.dataset.layer;
            if (document.body.dataset.layer !== n) document.body.dataset.layer = n;
            links.forEach(a => a.classList.toggle('active', a.dataset.layerLink === n));
            if (path && section.dataset.path) path.textContent = section.dataset.path;
            Portfolio.currentLayer = Number(n);
            layerHint(Number(n));
        };

        if ('IntersectionObserver' in window && layers.length > 1) {
            const io = new IntersectionObserver(entries => {
                entries.forEach(entry => { if (entry.isIntersecting) setActive(entry.target); });
            }, { rootMargin: '-45% 0px -54% 0px' });
            layers.forEach(l => io.observe(l));
        } else {
            setActive(layers[0]);
        }
    }

    function initDepth() {
        const depth = $('#sb-depth');
        const fill = $('#gauge-fill');
        let ticking = false;

        const update = () => {
            ticking = false;
            const max = document.documentElement.scrollHeight - window.innerHeight;
            const p = max > 0 ? Math.min(1, Math.max(0, window.scrollY / max)) : 0;
            if (depth) depth.textContent = Math.round(p * 100);
            if (fill) fill.style.setProperty('--p', p.toFixed(4));
        };

        window.addEventListener('scroll', () => {
            if (!ticking) { ticking = true; requestAnimationFrame(update); }
        }, { passive: true });
        window.addEventListener('resize', update);
        update();
    }

    function initReveal() {
        const items = $$('.reveal');
        if (!('IntersectionObserver' in window)) {
            items.forEach(el => el.classList.add('in'));
            return;
        }
        const io = new IntersectionObserver(entries => {
            entries.forEach(entry => {
                if (entry.isIntersecting) {
                    entry.target.classList.add('in');
                    io.unobserve(entry.target);
                }
            });
        }, { threshold: 0.12, rootMargin: '0px 0px -40px 0px' });
        items.forEach(el => io.observe(el));
    }

    // Cards light up where the pointer is.
    function initSpotlight() {
        $$('.proc').forEach(card => {
            card.addEventListener('pointermove', e => {
                const r = card.getBoundingClientRect();
                card.style.setProperty('--mx', `${e.clientX - r.left}px`);
                card.style.setProperty('--my', `${e.clientY - r.top}px`);
            });
        });
    }

    /* ---------- Small page wiring ---------- */
    function initMisc() {
        const login = $('#login-time');
        if (login) {
            login.textContent = new Date().toLocaleString(undefined, {
                weekday: 'short', month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit',
            });
        }
        const year = $('#year');
        if (year) year.textContent = new Date().getFullYear();

        document.addEventListener('click', e => {
            const btn = e.target.closest('[data-copy]');
            if (!btn) return;
            const value = btn.dataset.copy;
            const ok = () => toast(`copied <b>${value}</b> to clipboard`);
            if (navigator.clipboard) {
                navigator.clipboard.writeText(value).then(ok, () => toast('copy failed — select it manually'));
            }
        });

        // Man pages: ← / → flip between projects.
        const pager = $$('.man-pager a');
        if (pager.length === 2) {
            document.addEventListener('keydown', e => {
                if (e.target.closest('input, textarea') || e.metaKey || e.ctrlKey || e.altKey) return;
                if (e.key === 'ArrowLeft') location.href = pager[0].href;
                if (e.key === 'ArrowRight') location.href = pager[1].href;
            });
        }
    }

    function initKonami() {
        const code = ['ArrowUp', 'ArrowUp', 'ArrowDown', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'ArrowLeft', 'ArrowRight', 'b', 'a'];
        let pos = 0;
        document.addEventListener('keydown', e => {
            const key = e.key.length === 1 ? e.key.toLowerCase() : e.key;
            pos = key === code[pos] ? pos + 1 : (key === code[0] ? 1 : 0);
            if (pos === code.length) {
                pos = 0;
                unlock('konami');
                tuxSay('+30 lives. You clearly grew up with a controller in hand.', 6000);
            }
        });
    }

    /* ---------- Tux ---------- */
    const LAYER_HINTS = [
        "Hi, I'm Tux. Scroll to descend the stack, or press <code>`</code> to open a real shell.",
        'These are running processes. Hit <code>man</code> on one for the full story.',
        'Each service draws its stack as a pipeline. Watch the packet hop.',
        "Every module links to the projects that load it. They're clickable.",
        'Psst… the shell knows <code>neofetch</code>.',
        'Bottom of the stack! Plug into a port, or try <code>sudo hire-me</code> in the shell.',
    ];
    const POKE_HINTS = [
        'Try <code>ls -a</code> in the shell. Some files are hidden.',
        'Ever tried <code>cat /dev/coffee</code>?',
        '<code>htop</code> shows everything that is running.',
        'The Konami code still works on this machine.',
        "Don't run <code>rm -rf /</code>. Seriously.",
        'Click the <code>secrets</code> counter up top for clues.',
    ];
    const shownHints = new Set();
    let bubbleTimer;
    let pokes = 0;

    function tuxSay(html, ms = 6500) {
        const bubble = $('#tux-bubble');
        if (!bubble || document.body.classList.contains('shell-open')) return;
        bubble.innerHTML = html;
        bubble.classList.add('show');
        clearTimeout(bubbleTimer);
        bubbleTimer = setTimeout(() => bubble.classList.remove('show'), ms);
    }

    function layerHint(n) {
        if (!document.body.classList.contains('page-home') || shownHints.has(n)) return;
        // Small screens get only the welcome and the last-layer nudge; bubbles would cover the content.
        if (window.innerWidth < 760 && n !== 0 && n !== 5) return;
        shownHints.add(n);
        // The first hint waits for the hero to settle.
        setTimeout(() => tuxSay(LAYER_HINTS[n]), n === 0 ? 2600 : 500);
    }

    function initTux() {
        const face = $('#tux-face');
        const body = $('#tux-body');
        if (!face || !body) return;

        const faces = ['^v^', '^v^', '^v^', '-v-', '^V^', 'ovo', '>v<', '^<^'];
        if (!reduceMotion) {
            setInterval(() => { face.textContent = faces[Math.floor(Math.random() * faces.length)]; }, 2200);
        }

        body.addEventListener('click', () => {
            pokes++;
            face.textContent = 'o_O';
            if (pokes === 5) {
                unlock('tux');
                tuxSay("OK OK, you found me. Here's a real tip: the shell has tab completion.");
                return;
            }
            tuxSay(POKE_HINTS[(pokes - 1) % POKE_HINTS.length]);
        });

        if (document.body.classList.contains('page-man')) {
            setTimeout(() => tuxSay('Use <kbd>←</kbd> <kbd>→</kbd> to flip through processes.'), 1500);
        } else if (document.body.classList.contains('page-panic')) {
            setTimeout(() => tuxSay('Even I get lost sometimes. Try <code>cd ~</code> in the shell.'), 1200);
        }
    }

    /* ---------- PCB canvas (Layer 5) ---------- */
    function initPCB() {
        const canvas = $('#pcb');
        if (!canvas || !canvas.getContext) return;
        const ctx = canvas.getContext('2d');
        const board = document.createElement('canvas');
        const bctx = board.getContext('2d');
        const GRID = 26;
        const DIRS = [[1, 0], [1, 1], [0, 1], [-1, 1], [-1, 0], [-1, -1], [0, -1], [1, -1]];
        let w = 0, h = 0, dpr = 1, traces = [], pulses = [], visible = false, raf = 0, lastSpawn = 0;

        function makeTrace() {
            let x = Math.round(Math.random() * w / GRID) * GRID;
            let y = Math.round(Math.random() * h / GRID) * GRID;
            let dir = Math.floor(Math.random() * 4) * 2; // start orthogonal
            const pts = [[x, y]];
            const segs = 2 + Math.floor(Math.random() * 4);
            for (let s = 0; s < segs; s++) {
                const len = (2 + Math.floor(Math.random() * 6)) * GRID;
                const [dx, dy] = DIRS[dir];
                x += dx * len;
                y += dy * len;
                pts.push([x, y]);
                dir = (dir + (Math.random() < .5 ? 1 : 7)) % 8; // 45° bends, like real routing
            }
            const lengths = [0];
            for (let p = 1; p < pts.length; p++) {
                lengths.push(lengths[p - 1] + Math.hypot(pts[p][0] - pts[p - 1][0], pts[p][1] - pts[p - 1][1]));
            }
            return { pts, lengths, total: lengths[lengths.length - 1] };
        }

        function pointAt(trace, dist) {
            const { pts, lengths } = trace;
            for (let p = 1; p < pts.length; p++) {
                if (dist <= lengths[p]) {
                    const t = (dist - lengths[p - 1]) / (lengths[p] - lengths[p - 1] || 1);
                    return [pts[p - 1][0] + (pts[p][0] - pts[p - 1][0]) * t, pts[p - 1][1] + (pts[p][1] - pts[p - 1][1]) * t];
                }
            }
            return pts[pts.length - 1];
        }

        function build() {
            dpr = Math.min(window.devicePixelRatio || 1, 2);
            w = canvas.clientWidth;
            h = canvas.clientHeight;
            [canvas, board].forEach(c => { c.width = w * dpr; c.height = h * dpr; });
            ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
            bctx.setTransform(dpr, 0, 0, dpr, 0, 0);

            traces = Array.from({ length: Math.max(24, Math.round(w * h / 16000)) }, makeTrace);

            bctx.clearRect(0, 0, w, h);
            bctx.lineCap = 'round';
            bctx.lineJoin = 'round';
            traces.forEach(t => {
                bctx.strokeStyle = 'rgba(232, 163, 92, 0.22)';
                bctx.lineWidth = 2;
                bctx.beginPath();
                t.pts.forEach(([x, y], i) => (i ? bctx.lineTo(x, y) : bctx.moveTo(x, y)));
                bctx.stroke();
                [t.pts[0], t.pts[t.pts.length - 1]].forEach(([x, y]) => {
                    bctx.fillStyle = '#06281b';
                    bctx.strokeStyle = 'rgba(232, 163, 92, 0.5)';
                    bctx.lineWidth = 1.5;
                    bctx.beginPath();
                    bctx.arc(x, y, 3.5, 0, Math.PI * 2);
                    bctx.fill();
                    bctx.stroke();
                });
            });
            draw();
        }

        function spawn(trace) {
            pulses.push({ trace: trace || traces[Math.floor(Math.random() * traces.length)], d: 0, speed: 1.6 + Math.random() * 2.2 });
        }

        function draw() {
            ctx.clearRect(0, 0, w, h);
            ctx.drawImage(board, 0, 0, w, h);
            pulses.forEach(p => {
                const tail = 46;
                ctx.lineWidth = 2;
                for (let k = 0; k < 6; k++) {
                    const a = pointAt(p.trace, Math.max(0, p.d - (k + 1) * tail / 6));
                    const b = pointAt(p.trace, Math.max(0, p.d - k * tail / 6));
                    ctx.strokeStyle = `rgba(255, 200, 130, ${0.9 - k * 0.15})`;
                    ctx.beginPath();
                    ctx.moveTo(a[0], a[1]);
                    ctx.lineTo(b[0], b[1]);
                    ctx.stroke();
                }
                const [x, y] = pointAt(p.trace, p.d);
                ctx.fillStyle = '#ffe3b8';
                ctx.shadowColor = '#e8a35c';
                ctx.shadowBlur = 12;
                ctx.beginPath();
                ctx.arc(x, y, 2.4, 0, Math.PI * 2);
                ctx.fill();
                ctx.shadowBlur = 0;
            });
        }

        function tick(now) {
            raf = 0;
            if (!visible) return;
            if (now - lastSpawn > 260 && pulses.length < 26) { spawn(); lastSpawn = now; }
            pulses.forEach(p => { p.d += p.speed; });
            pulses = pulses.filter(p => p.d < p.trace.total + 50);
            draw();
            raf = requestAnimationFrame(tick);
        }

        // Pulses fire from the trace nearest the pointer, so the board reacts to you.
        canvas.parentElement.addEventListener('pointermove', e => {
            if (reduceMotion || !visible || pulses.length > 34) return;
            const r = canvas.getBoundingClientRect();
            const mx = e.clientX - r.left, my = e.clientY - r.top;
            let best = null, bestDist = 90;
            traces.forEach(t => {
                const [x, y] = t.pts[0];
                const dist = Math.hypot(x - mx, y - my);
                if (dist < bestDist) { best = t; bestDist = dist; }
            });
            if (best && !pulses.some(p => p.trace === best)) spawn(best);
        });

        let resizeTimer;
        window.addEventListener('resize', () => {
            clearTimeout(resizeTimer);
            resizeTimer = setTimeout(build, 200);
        });

        build();
        if (reduceMotion) return;

        new IntersectionObserver(([entry]) => {
            visible = entry.isIntersecting;
            if (visible && !raf) raf = requestAnimationFrame(tick);
        }).observe(canvas);
    }

    /* ---------- Navigation helper shared with the shell ---------- */
    function goTo(id) {
        const el = document.getElementById(id);
        if (el && el.classList.contains('layer') && document.body.classList.contains('page-home')) {
            el.scrollIntoView({ behavior: reduceMotion ? 'auto' : 'smooth', block: 'start' });
            history.replaceState(null, '', id === 'shell' ? location.pathname : `#${id}`);
        } else {
            location.href = id === 'shell' ? '/' : `/#${id}`;
        }
    }

    // The layer under the middle of the viewport, measured now (the observer can lag behind jumps).
    function visibleLayer() {
        const mid = window.innerHeight / 2;
        const hit = $$('.layer[data-layer]').find(l => {
            const r = l.getBoundingClientRect();
            return r.top <= mid && r.bottom >= mid;
        });
        return hit ? Number(hit.dataset.layer) : Portfolio.currentLayer;
    }

    window.Portfolio = {
        SECRETS, unlock, foundSecrets, toast, tuxSay, goTo, reduceMotion, storage: { local, session },
        currentLayer: 0, site: null, startedAt: Date.now(), visibleLayer,
    };

    document.addEventListener('DOMContentLoaded', () => {
        let site = { data: {}, layers: [] };
        try { site = JSON.parse($('#site-data').textContent); } catch (e) { /* page still works without it */ }
        Portfolio.site = site;

        renderSecretCount();
        initMisc();
        initReveal();
        initSpotlight();
        initDepth();
        initKonami();
        initTux();
        initPCB();

        runBoot(site, () => {
            root.classList.add('ready');
            typeHero();
            initLayers();
        });
    });
})();
