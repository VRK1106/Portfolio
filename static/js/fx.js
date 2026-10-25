/* fx.js — motion and atmosphere: one animation loop drives the descent wire, the layer-aware
   background scene, the PCB board, the cursor, card tilt, magnetic buttons and text effects.
   Everything here is decoration; the page works without it. */

(function () {
    const P = window.Portfolio;
    const root = document.documentElement;
    const reduce = P.reduceMotion;
    const finePointer = window.matchMedia('(pointer: fine)').matches;
    const $ = (sel, ctx = document) => ctx.querySelector(sel);
    const $$ = (sel, ctx = document) => Array.from(ctx.querySelectorAll(sel));
    const lerp = (a, b, t) => a + (b - a) * t;
    const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
    const esc = (s) => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
    const debounce = (fn, ms) => { let t; return () => { clearTimeout(t); t = setTimeout(fn, ms); }; };

    const COLORS = ['#39ff88', '#58c4ff', '#ffb547', '#c792ff', '#8fa4ff', '#e8a35c'];

    /* ---------- One animation loop for everything ---------- */
    const tasks = new Set();
    let raf = 0;

    function loop(now) {
        raf = 0;
        tasks.forEach(fn => fn(now));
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

    const pointer = { x: innerWidth / 2, y: innerHeight / 2, sx: innerWidth / 2, sy: innerHeight / 2, moved: false };
    window.addEventListener('pointermove', e => {
        pointer.x = e.clientX;
        pointer.y = e.clientY;
        pointer.moved = true;
    }, { passive: true });

    // Scroll position, plus a smoothed copy that animations follow so motion never stutters.
    const scroll = { y: scrollY, smooth: scrollY, max: 1 };
    const measure = () => { scroll.max = Math.max(1, root.scrollHeight - innerHeight); };
    measure();
    window.addEventListener('resize', debounce(measure, 120));
    window.addEventListener('load', measure);

    onFrame(() => {
        scroll.y = scrollY;
        scroll.smooth = reduce ? scroll.y : lerp(scroll.smooth, scroll.y, 0.14);
        pointer.sx = lerp(pointer.sx, pointer.x, 0.12);
        pointer.sy = lerp(pointer.sy, pointer.y, 0.12);
    });

    /* ---------- Descent wire: the layer navigation fills as you scroll ---------- */
    function initWire() {
        const nav = $('.gauge');
        const depth = $('#sb-depth');
        const items = nav ? $$('li', nav) : [];
        const sections = items.map(li => document.getElementById(li.querySelector('a').getAttribute('href').slice(1)));
        let stops = items.map((_, i) => i / Math.max(1, items.length - 1));

        // Each node sits where its layer actually starts, so the current reaches it exactly on arrival.
        const place = () => {
            measure();
            stops = sections.map(s => (s ? clamp(s.offsetTop / scroll.max, 0, 1) : 0));
            items.forEach((li, i) => li.style.setProperty('--pos', stops[i].toFixed(4)));
        };
        if (nav) {
            place();
            window.addEventListener('resize', debounce(place, 150));
            window.addEventListener('load', place);
        }

        let lastDepth = -1;
        onFrame(() => {
            const p = clamp(scroll.smooth / scroll.max, 0, 1);
            if (nav) {
                nav.style.setProperty('--p', p.toFixed(4));
                items.forEach((li, i) => {
                    const passed = p >= stops[i] - 0.003;
                    if (li.classList.contains('passed') !== passed) li.classList.toggle('passed', passed);
                });
            }
            const d = Math.round(p * 100);
            if (depth && d !== lastDepth) { depth.textContent = d; lastDepth = d; }
        });
    }

    /* ---------- Layer-aware background scene ---------- */
    function initScene() {
        const canvas = $('#scene');
        if (!canvas || !canvas.getContext) return;
        const ctx = canvas.getContext('2d');
        const small = innerWidth < 760;
        let w = 0, h = 0, dpr = 1;
        const weights = [0, 0, 0, 0, 0, 0];
        const sections = $$('.layer[data-layer]');

        const site = () => (P.site && P.site.data && P.site.data.projects ? P.site.data : null);

        // Layer 0: real commands and tech names drift upward at three depths.
        let words = [];
        function makeWords() {
            const d = site();
            const pool = ['ls -la', 'cd /srv', 'docker ps', 'kubectl get pods', 'git push', 'make build', 'ssh edge-01', 'htop', 'tail -f app.log', 'pip install', 'curl -I', 'systemctl status', 'grep -r TODO', 'chmod +x', 'uname -a'];
            if (d) {
                d.projects.forEach(p => pool.push(p.name, ...p.tech_stack));
                Object.values(d.skills).flat().forEach(s => pool.push(s.name));
            }
            words = Array.from({ length: small ? 22 : 44 }, () => ({
                text: pool[Math.floor(Math.random() * pool.length)],
                x: Math.random() * w,
                y: Math.random() * h,
                z: 0.25 + Math.random() * 0.75,
                hue: Math.random() < 0.75 ? COLORS[0] : COLORS[1],
            }));
        }
        function drawWords(t, a) {
            ctx.textBaseline = 'middle';
            words.forEach(word => {
                if (!reduce) word.y -= 0.12 + word.z * 0.3;
                const y = ((word.y - scroll.smooth * 0.25 * word.z) % (h + 60) + h + 60) % (h + 60) - 30;
                const x = word.x + (pointer.sx - w / 2) * 0.02 * word.z;
                ctx.font = `${Math.round(10 + word.z * 9)}px "Fira Code", monospace`;
                ctx.globalAlpha = a * word.z * word.z * 0.2;
                ctx.fillStyle = word.hue;
                ctx.fillText(word.text, x, y);
            });
            ctx.globalAlpha = 1;
        }

        // Layer 1: process load as slow oscilloscope traces.
        function drawWaves(t, a) {
            const lines = small ? 4 : 6;
            ctx.lineWidth = 1.2;
            for (let i = 0; i < lines; i++) {
                const base = h * (0.2 + (0.6 * i) / (lines - 1));
                const amp = 14 + i * 5;
                ctx.strokeStyle = COLORS[1];
                ctx.globalAlpha = a * (0.1 + (i % 3) * 0.05);
                ctx.beginPath();
                for (let x = 0; x <= w; x += 12) {
                    const k = x * 0.006;
                    const y = base
                        + Math.sin(k * (1 + i * 0.3) + t * 0.0006 * (1 + i * 0.2) + i) * amp
                        + Math.sin(k * 3.1 - t * 0.0011 + i * 2) * amp * 0.35;
                    x ? ctx.lineTo(x, y) : ctx.moveTo(x, y);
                }
                ctx.stroke();
            }
            ctx.globalAlpha = 1;
        }

        // Layer 2: a service mesh; packets hop between nearby nodes, and the mesh leans toward you.
        let nodes = [], packets = [];
        function makeNodes() {
            nodes = Array.from({ length: small ? 18 : 34 }, () => ({
                x: Math.random() * w, y: Math.random() * h,
                vx: (Math.random() - 0.5) * 0.25, vy: (Math.random() - 0.5) * 0.25,
            }));
            packets = [];
        }
        function drawMesh(t, a) {
            const reach = small ? 140 : 180;
            nodes.forEach(n => {
                if (!reduce) {
                    n.x += n.vx; n.y += n.vy;
                    if (n.x < 0 || n.x > w) n.vx *= -1;
                    if (n.y < 0 || n.y > h) n.vy *= -1;
                    const dx = pointer.sx - n.x, dy = pointer.sy - n.y, dist = Math.hypot(dx, dy);
                    if (dist < 200) { n.x += dx * 0.002; n.y += dy * 0.002; }
                }
            });
            ctx.strokeStyle = COLORS[2];
            for (let i = 0; i < nodes.length; i++) {
                for (let j = i + 1; j < nodes.length; j++) {
                    const d = Math.hypot(nodes[i].x - nodes[j].x, nodes[i].y - nodes[j].y);
                    if (d < reach) {
                        ctx.globalAlpha = a * (1 - d / reach) * 0.28;
                        ctx.beginPath();
                        ctx.moveTo(nodes[i].x, nodes[i].y);
                        ctx.lineTo(nodes[j].x, nodes[j].y);
                        ctx.stroke();
                        if (!reduce && Math.random() < 0.0009) packets.push({ a: nodes[i], b: nodes[j], t: 0 });
                    }
                }
            }
            ctx.fillStyle = COLORS[2];
            nodes.forEach(n => {
                ctx.globalAlpha = a * 0.5;
                ctx.beginPath();
                ctx.arc(n.x, n.y, 2, 0, Math.PI * 2);
                ctx.fill();
            });
            packets = packets.filter(pk => (pk.t += 0.018) < 1);
            ctx.fillStyle = '#ffe1a8';
            packets.forEach(pk => {
                ctx.globalAlpha = a * 0.9;
                ctx.beginPath();
                ctx.arc(lerp(pk.a.x, pk.b.x, pk.t), lerp(pk.a.y, pk.b.y, pk.t), 2.4, 0, Math.PI * 2);
                ctx.fill();
            });
            ctx.globalAlpha = 1;
        }

        // Layer 3: a memory hex dump made of the actual project data.
        let dump = [];
        function makeDump() {
            const d = site();
            const text = d ? d.projects.map(p => `${p.name} ${p.mission} ${p.tech_stack.join(' ')}`).join(' ') : 'PortfolioOS kernel memory';
            const bytes = Array.from(new TextEncoder().encode(text));
            dump = [];
            for (let i = 0; i < bytes.length; i += 16) {
                const row = bytes.slice(i, i + 16);
                const hex = row.map(b => b.toString(16).padStart(2, '0')).join(' ').padEnd(47);
                const ascii = row.map(b => (b >= 32 && b < 127 ? String.fromCharCode(b) : '.')).join('');
                dump.push(`0x7ffd${(0x3a00 + i).toString(16)}  ${hex}  |${ascii}|`);
            }
        }
        function drawDump(t, a) {
            const lh = 19;
            ctx.font = '12px "Fira Code", monospace';
            ctx.textBaseline = 'top';
            const blocks = w > 1300 ? [w * 0.04, w * 0.56] : [w * 0.05];
            const hot = Math.floor(t / 1200) % Math.max(1, dump.length);
            blocks.forEach((bx, b) => {
                const offset = (reduce ? 0 : t * 0.012) + scroll.smooth * 0.18 + b * 7 * lh;
                const first = Math.floor(offset / lh);
                for (let r = -1; r < h / lh + 1; r++) {
                    const idx = ((first + r) % dump.length + dump.length) % dump.length;
                    const y = r * lh - (offset % lh);
                    ctx.globalAlpha = a * (idx === hot ? 0.24 : 0.075);
                    ctx.fillStyle = idx === hot ? '#e7d4ff' : COLORS[3];
                    ctx.fillText(dump[idx], bx, y);
                }
            });
            ctx.globalAlpha = 1;
        }

        // Layer 4: a blueprint grid under a slow scanning beam, with POST codes blinking at junctions.
        let posts = [];
        function makePosts() {
            posts = Array.from({ length: 14 }, () => ({
                x: Math.floor(Math.random() * (w / 40)) * 40, y: Math.floor(Math.random() * (h / 40)) * 40,
                code: '0x' + Math.floor(Math.random() * 255).toString(16).toUpperCase().padStart(2, '0'),
                phase: Math.random() * Math.PI * 2,
            }));
        }
        function drawBlueprint(t, a) {
            const off = (scroll.smooth * 0.1) % 40;
            ctx.lineWidth = 1;
            for (let x = 0; x <= w; x += 40) {
                ctx.strokeStyle = COLORS[4];
                ctx.globalAlpha = a * (x % 200 === 0 ? 0.12 : 0.05);
                ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, h); ctx.stroke();
            }
            for (let y = -off; y <= h; y += 40) {
                ctx.globalAlpha = a * 0.05;
                ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(w, y); ctx.stroke();
            }
            const beam = ((reduce ? 0.4 : (t % 7000) / 7000)) * (h + 200) - 100;
            const grad = ctx.createLinearGradient(0, beam - 120, 0, beam + 30);
            grad.addColorStop(0, 'rgba(143,164,255,0)');
            grad.addColorStop(0.8, 'rgba(143,164,255,0.1)');
            grad.addColorStop(0.86, 'rgba(190,205,255,0.22)');
            grad.addColorStop(1, 'rgba(143,164,255,0)');
            ctx.globalAlpha = a;
            ctx.fillStyle = grad;
            ctx.fillRect(0, beam - 120, w, 150);
            ctx.font = '11px "Fira Code", monospace';
            ctx.fillStyle = COLORS[4];
            posts.forEach(pt => {
                ctx.globalAlpha = a * (0.15 + 0.25 * (0.5 + 0.5 * Math.sin(t * 0.0015 + pt.phase)));
                ctx.fillText(pt.code, pt.x + 4, pt.y - off + 4);
            });
            ctx.globalAlpha = 1;
        }

        const painters = [drawWords, drawWaves, drawMesh, drawDump, drawBlueprint, null];

        function build() {
            dpr = Math.min(devicePixelRatio || 1, 1.5);
            w = innerWidth;
            h = innerHeight;
            canvas.width = w * dpr;
            canvas.height = h * dpr;
            ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
            makeWords(); makeNodes(); makeDump(); makePosts();
        }
        build();
        window.addEventListener('resize', debounce(build, 200));
        document.addEventListener('portfolio:ready', makeWords);
        document.addEventListener('DOMContentLoaded', () => { makeWords(); makeDump(); });

        // Each layer's scene fades in with how much of the screen that layer fills.
        onFrame(t => {
            sections.forEach(s => {
                const n = Number(s.dataset.layer);
                const r = s.getBoundingClientRect();
                const cover = clamp((Math.min(r.bottom, h) - Math.max(r.top, 0)) / h, 0, 1);
                weights[n] = lerp(weights[n], cover, reduce ? 1 : 0.08);
            });
            ctx.clearRect(0, 0, w, h);
            weights.forEach((wt, n) => { if (wt > 0.01 && painters[n]) painters[n](t, wt); });
        });
    }

    /* ---------- PCB board (Layer 5) ---------- */
    function initPCB() {
        const canvas = $('#pcb');
        if (!canvas || !canvas.getContext) return;
        const ctx = canvas.getContext('2d');
        const board = document.createElement('canvas');
        const bctx = board.getContext('2d');
        const GRID = 26;
        const DIRS = [[1, 0], [1, 1], [0, 1], [-1, 1], [-1, 0], [-1, -1], [0, -1], [1, -1]];
        let w = 0, h = 0, dpr = 1, traces = [], pulses = [], visible = false, lastSpawn = 0;

        function makeTrace() {
            let x = Math.round(Math.random() * w / GRID) * GRID;
            let y = Math.round(Math.random() * h / GRID) * GRID;
            let dir = Math.floor(Math.random() * 4) * 2;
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

        const spawn = (trace) => pulses.push({
            trace: trace || traces[Math.floor(Math.random() * traces.length)], d: 0, speed: 1.6 + Math.random() * 2.2,
        });

        function draw() {
            ctx.clearRect(0, 0, w, h);
            ctx.drawImage(board, 0, 0, w, h);
            pulses.forEach(p => {
                ctx.lineWidth = 2;
                for (let k = 0; k < 6; k++) {
                    const a = pointAt(p.trace, Math.max(0, p.d - (k + 1) * 46 / 6));
                    const b = pointAt(p.trace, Math.max(0, p.d - k * 46 / 6));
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

        // Pulses fire from the trace nearest the pointer, so the board reacts to you.
        canvas.parentElement.addEventListener('pointermove', e => {
            if (reduce || !visible || pulses.length > 34) return;
            const r = canvas.getBoundingClientRect();
            const mx = e.clientX - r.left, my = e.clientY - r.top;
            let best = null, bestDist = 90;
            traces.forEach(t => {
                const dist = Math.hypot(t.pts[0][0] - mx, t.pts[0][1] - my);
                if (dist < bestDist) { best = t; bestDist = dist; }
            });
            if (best && !pulses.some(p => p.trace === best)) spawn(best);
        });

        window.addEventListener('resize', debounce(build, 200));
        build();
        if (reduce) return;

        new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; }).observe(canvas);
        onFrame(now => {
            if (!visible) return;
            if (now - lastSpawn > 260 && pulses.length < 26) { spawn(); lastSpawn = now; }
            pulses.forEach(p => { p.d += p.speed; });
            pulses = pulses.filter(p => p.d < p.trace.total + 50);
            draw();
        });
    }

    /* ---------- Cursor ---------- */
    function initCursor() {
        if (!finePointer || reduce) return;
        const el = document.createElement('div');
        el.className = 'cursor hidden';
        el.setAttribute('aria-hidden', 'true');
        el.innerHTML = '<div class="cursor-ring"><span class="cursor-label"></span></div><div class="cursor-dot"></div>';
        document.body.appendChild(el);
        const ring = $('.cursor-ring', el), dot = $('.cursor-dot', el), label = $('.cursor-label', el);
        root.classList.add('has-cursor');
        let rx = pointer.x, ry = pointer.y;

        document.addEventListener('pointerover', e => {
            const t = e.target;
            const inShell = t.closest('.term');
            const tagged = t.closest('[data-cursor]');
            const hot = t.closest('a, button, [data-href], input, label, .slab, .pipe-node, .lsmod tbody tr');
            el.classList.toggle('in-shell', !!inShell);
            el.classList.toggle('hover', !!hot && !inShell);
            el.classList.toggle('label', !!tagged && !inShell && !t.closest('a, button'));
            label.textContent = tagged ? tagged.dataset.cursor : '';
        });
        document.addEventListener('pointerdown', () => el.classList.add('down'));
        document.addEventListener('pointerup', () => el.classList.remove('down'));
        document.addEventListener('pointerleave', () => el.classList.add('hidden'));
        window.addEventListener('pointermove', () => el.classList.remove('hidden'), { passive: true });

        onFrame(() => {
            rx = lerp(rx, pointer.x, 0.2);
            ry = lerp(ry, pointer.y, 0.2);
            dot.style.transform = `translate3d(${pointer.x}px, ${pointer.y}px, 0)`;
            ring.style.transform = `translate3d(${rx}px, ${ry}px, 0)`;
        });
    }

    /* ---------- Cards tilt toward the pointer, with a spotlight ---------- */
    function initTilt() {
        const cards = $$('.proc, .unit, .mod-group, .statement, .port, .pager-card');
        cards.forEach(card => {
            card.addEventListener('pointermove', e => {
                const r = card.getBoundingClientRect();
                card.style.setProperty('--mx', `${e.clientX - r.left}px`);
                card.style.setProperty('--my', `${e.clientY - r.top}px`);
            });
        });
        if (!finePointer || reduce) return;

        const state = new Map();
        cards.forEach(card => {
            const s = { x: 0, y: 0, tx: 0, ty: 0, lift: 0, tl: 0 };
            state.set(card, s);
            card.addEventListener('pointermove', e => {
                const r = card.getBoundingClientRect();
                s.tx = ((e.clientY - r.top) / r.height - 0.5) * -6;
                s.ty = ((e.clientX - r.left) / r.width - 0.5) * 8;
                s.tl = 1;
            });
            card.addEventListener('pointerleave', () => { s.tx = 0; s.ty = 0; s.tl = 0; });
        });

        onFrame(() => {
            state.forEach((s, card) => {
                if (Math.abs(s.x - s.tx) + Math.abs(s.y - s.ty) + Math.abs(s.lift - s.tl) < 0.01) return;
                s.x = lerp(s.x, s.tx, 0.12);
                s.y = lerp(s.y, s.ty, 0.12);
                s.lift = lerp(s.lift, s.tl, 0.12);
                card.style.transform = `perspective(1100px) rotateX(${s.x.toFixed(2)}deg) rotateY(${s.y.toFixed(2)}deg) translateZ(${(s.lift * 10).toFixed(1)}px)`;
            });
        });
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
            btn.appendChild(ripple);
            setTimeout(() => ripple.remove(), 650);
        });

        if (!finePointer || reduce) return;
        $$('.btn, .sb-shell, .sb-secrets, .next-layer').forEach(el => {
            const strength = el.classList.contains('next-layer') ? 0.06 : 0.28;
            el.addEventListener('pointermove', e => {
                const r = el.getBoundingClientRect();
                const dx = (e.clientX - (r.left + r.width / 2)) * strength;
                const dy = (e.clientY - (r.top + r.height / 2)) * strength;
                el.style.translate = `${clamp(dx, -10, 10).toFixed(1)}px ${clamp(dy, -8, 8).toFixed(1)}px`;
            });
            el.addEventListener('pointerleave', () => { el.style.translate = ''; });
        });
    }

    /* ---------- Text: decode headings, split the hero name ---------- */
    const GLYPHS = '!<>-_\\/[]{}=+*^?#01$%&';

    function scramble(el, duration = 900) {
        if (reduce || el.dataset.scrambled) return;
        el.dataset.scrambled = '1';
        const final = el.textContent;
        el.setAttribute('aria-label', final);
        const chars = [...final].map((c, i) => ({ c, end: 0.25 + (i / final.length) * 0.6 + Math.random() * 0.15 }));
        const t0 = performance.now();
        const off = onFrame(now => {
            const p = (now - t0) / duration;
            if (p >= 1) { el.textContent = final; off(); return; }
            el.innerHTML = chars.map(({ c, end }) => (c === ' ' || p >= end
                ? esc(c)
                : `<span class="glyph">${esc(GLYPHS[Math.floor(Math.random() * GLYPHS.length)])}</span>`)).join('');
        });
    }

    function initText() {
        const heads = $$('.layer-head h2');
        if ('IntersectionObserver' in window) {
            const io = new IntersectionObserver(entries => entries.forEach(entry => {
                if (entry.isIntersecting) { scramble(entry.target); io.unobserve(entry.target); }
            }), { threshold: 0.6 });
            heads.forEach(h => io.observe(h));
        }

        const name = $('.hero-name');
        if (name) {
            const text = name.textContent.trim();
            name.setAttribute('aria-label', text);
            const last = text.length - 1;
            name.innerHTML = [...text].map((c, i) => (c === ' '
                ? '<span class="sp" aria-hidden="true"> </span>'
                : `<span class="ch" aria-hidden="true" style="--ci:${i};--t:${(i / last).toFixed(3)}">${esc(c)}</span>`)).join('');
            name.classList.add('split');
        }

        // The status-bar path decodes whenever you change layer.
        const path = $('#sb-path');
        document.addEventListener('layerchange', () => {
            if (!path) return;
            delete path.dataset.scrambled;
            scramble(path, 500);
        });
    }

    function countUp() {
        $$('.hero-facts b').forEach((b, i) => {
            const target = Number(b.textContent);
            if (reduce || !target) return;
            const t0 = performance.now() + 900 + i * 120;
            b.textContent = '0';
            const off = onFrame(now => {
                const p = clamp((now - t0) / 900, 0, 1);
                b.textContent = Math.round(target * (1 - Math.pow(1 - p, 3)));
                if (p >= 1) off();
            });
        });
    }

    /* ---------- Hero stack: follows the pointer, spreads apart as you scroll ---------- */
    function initStack() {
        const slabs = $('.slabs');
        const hero = $('#shell');
        if (!slabs || !hero || reduce) return;
        let tx = 0, tz = 0, spread = 0;
        onFrame(() => {
            const r = hero.getBoundingClientRect();
            if (r.bottom < 0) return;
            const targetSpread = clamp(-r.top / (r.height * 0.7), 0, 1);
            tx = lerp(tx, ((pointer.sy / innerHeight) - 0.5) * -10, 0.08);
            tz = lerp(tz, ((pointer.sx / innerWidth) - 0.5) * 14 + targetSpread * 18, 0.08);
            spread = lerp(spread, targetSpread, 0.1);
            slabs.style.setProperty('--tx', tx.toFixed(2));
            slabs.style.setProperty('--tz', tz.toFixed(2));
            slabs.style.setProperty('--spread', spread.toFixed(3));
            hero.style.setProperty('--gx', `${pointer.sx}px`);
            hero.style.setProperty('--gy', `${pointer.sy - r.top}px`);
        });
    }

    /* ---------- Layer change: a refresh line sweeps the screen ---------- */
    function initSweep() {
        const sweep = $('#sweep');
        if (!sweep || reduce) return;
        document.addEventListener('layerchange', () => {
            sweep.classList.remove('run');
            void sweep.offsetWidth;
            sweep.classList.add('run');
        });
    }

    /* ---------- BIOS rows: a selection cursor walks the menu until you take over ---------- */
    function initBios() {
        const rows = $$('.bios-specs div');
        const screen = $('.bios-screen');
        if (!rows.length || !screen || reduce) return;
        let i = 0, hovering = false;
        screen.addEventListener('pointerenter', () => { hovering = true; rows.forEach(r => r.classList.remove('sel')); });
        screen.addEventListener('pointerleave', () => { hovering = false; });
        setInterval(() => {
            if (hovering || screen.getBoundingClientRect().bottom < 0) return;
            rows.forEach(r => r.classList.remove('sel'));
            rows[i++ % rows.length].classList.add('sel');
        }, 1400);
    }

    /* ---------- Tux: eyes follow the pointer ---------- */
    function initTuxEyes() {
        const pupils = $('#tux-pupils');
        const tux = $('#tux-body');
        if (!pupils || !tux || reduce) return;
        let ex = 0, ey = 0;
        onFrame(() => {
            const r = tux.getBoundingClientRect();
            const dx = pointer.x - (r.left + r.width / 2);
            const dy = pointer.y - (r.top + r.height * 0.3);
            const d = Math.hypot(dx, dy) || 1;
            const k = Math.min(1, d / 260);
            ex = lerp(ex, (dx / d) * 3 * k, 0.15);
            ey = lerp(ey, (dy / d) * 3.2 * k, 0.15);
            pupils.setAttribute('transform', `translate(${ex.toFixed(2)} ${ey.toFixed(2)})`);
        });
    }

    initWire();
    initScene();
    initPCB();
    initCursor();
    initTilt();
    initButtons();
    initText();
    initStack();
    initSweep();
    initBios();
    initTuxEyes();

    if (root.classList.contains('ready')) countUp();
    else document.addEventListener('portfolio:ready', countUp, { once: true });
})();
