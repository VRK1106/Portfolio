/* scenes.js — the canvases: the ocean behind the whole page (sky and ice at the top, getting
   darker as you dive), the frost on each project's block of ice, a small live simulation for each
   project (drawn from what the project does), and the circuit-board seabed behind the contact
   section. Each one only animates while it is on screen. */

(function () {
    const P = window.Portfolio;
    const FX = P.fx;
    if (!FX) return;
    const { onFrame, whileVisible, pointer, lerp, clamp, cssVar } = FX;
    const reduce = P.reduceMotion;
    const $ = (sel, ctx = document) => ctx.querySelector(sel);
    const $$ = (sel, ctx = document) => Array.from(ctx.querySelectorAll(sel));
    const debounce = (fn, ms) => { let t; return () => { clearTimeout(t); t = setTimeout(fn, ms); }; };
    const TAU = Math.PI * 2;

    // Terminal palette: the project canvases sit on a dark plate in both themes.
    const C = {
        bg: '#090b10', grid: 'rgba(255,255,255,0.04)', dim: 'rgba(230,237,243,0.35)', text: '#e6edf3',
        green: '#3dffa8', cyan: '#6cc8ff', amber: '#ffb547', violet: '#c792ff', red: '#ff5f6d', blue: '#7aa2ff',
    };

    // Small seeded random, so each project's scene is the same on every visit.
    function rng(seed) {
        let s = (seed * 9301 + 49297) % 233280 || 1;
        return () => { s = (s * 9301 + 49297) % 233280; return s / 233280; };
    }

    // Size a canvas to its box at device resolution; returns the CSS size.
    function fit(canvas, ctx) {
        const dpr = Math.min(window.devicePixelRatio || 1, 2);
        const w = canvas.clientWidth, h = canvas.clientHeight;
        canvas.width = Math.max(1, Math.round(w * dpr));
        canvas.height = Math.max(1, Math.round(h * dpr));
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        return { w, h };
    }

    function roundRect(ctx, x, y, w, h, r) {
        ctx.beginPath();
        ctx.moveTo(x + r, y);
        ctx.arcTo(x + w, y, x + w, y + h, r);
        ctx.arcTo(x + w, y + h, x, y + h, r);
        ctx.arcTo(x, y + h, x, y, r);
        ctx.arcTo(x, y, x + w, y, r);
        ctx.closePath();
    }

    function grid(ctx, w, h, step = 24) {
        ctx.strokeStyle = C.grid;
        ctx.lineWidth = 1;
        ctx.beginPath();
        for (let x = step; x < w; x += step) { ctx.moveTo(x + .5, 0); ctx.lineTo(x + .5, h); }
        for (let y = step; y < h; y += step) { ctx.moveTo(0, y + .5); ctx.lineTo(w, y + .5); }
        ctx.stroke();
    }

    function label(ctx, text, x, y, color = C.dim, size = 10, align = 'left') {
        ctx.font = `500 ${size}px "JetBrains Mono", monospace`;
        ctx.fillStyle = color;
        ctx.textAlign = align;
        ctx.textBaseline = 'middle';
        ctx.fillText(text, x, y);
    }

    /* ---------- The ocean: one fixed canvas behind everything ----------
       Above the water line (the hero's ice floe) is the polar sky: stars and aurora at night, a pale
       sun by day, falling snow. Below it the water darkens with depth, with light rays near the
       surface, rising bubbles, marine snow, and glowing specks in the deep that brighten near you. */
    const hex = (h) => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
    const PALETTES = {
        dark: {
            sky: ['#02060f', '#0a1f3d'],
            water: [[0, '#0e4c70'], [0.12, '#0a3658'], [0.4, '#061f3a'], [0.72, '#030f1f'], [1, '#01040a']],
            line: 'rgba(200,245,255,.55)', ray: '200,240,255', bubble: 'rgba(190,240,255,.35)', snow: '220,240,255',
        },
        light: {
            sky: ['#8fcdf2', '#e3f4fd'],
            water: [[0, '#bfe7f7'], [0.25, '#addced'], [0.6, '#98cfe6'], [1, '#86c0dc']],
            line: 'rgba(255,255,255,.9)', ray: '255,255,255', bubble: 'rgba(255,255,255,.6)', snow: '255,255,255',
        },
    };
    Object.values(PALETTES).forEach(pal => { pal.water = pal.water.map(([t, c]) => [t, hex(c)]); });

    function initOcean() {
        const canvas = $('#ocean');
        if (!canvas) return;
        const ctx = canvas.getContext('2d');
        const floe = $('#floe');
        const doc = document.documentElement;
        let w = 0, h = 0, pal = PALETTES.dark, dark = true;
        let surfacePage = -Infinity, docH = 1;
        let bubbles = [], snow = [], specks = [], flakes = [], stars = [];
        let lastScroll = scrollY;

        const readTheme = () => {
            dark = doc.dataset.theme !== 'light';
            pal = dark ? PALETTES.dark : PALETTES.light;
        };

        const measure = () => {
            docH = Math.max(1, doc.scrollHeight);
            if (floe) {
                const r = floe.getBoundingClientRect();
                surfacePage = r.top + scrollY + r.height * 0.625; // the floe's drawn water line
            }
        };

        function build() {
            w = innerWidth; h = innerHeight;
            canvas.width = w; canvas.height = h; // soft gradients don't need device resolution
            const rand = rng(11);
            bubbles = Array.from({ length: 46 }, () => ({ x: rand() * w, y: rand() * h, r: 0.8 + rand() * 2.6, v: 0.3 + rand() * 0.9, ph: rand() * 6 }));
            snow = Array.from({ length: 70 }, () => ({ x: rand() * w, y: rand() * h, r: 0.5 + rand() * 1.2, v: 0.08 + rand() * 0.25, ph: rand() * 6 }));
            specks = Array.from({ length: 26 }, () => ({ x: rand() * w, y: rand() * h, r: 1 + rand() * 1.8, ph: rand() * 6, hue: rand() }));
            flakes = Array.from({ length: 80 }, () => ({ x: rand() * w, y: rand() * h, r: 0.8 + rand() * 1.8, v: 0.4 + rand() * 0.9, ph: rand() * 6 }));
            stars = Array.from({ length: 110 }, () => ({ x: rand() * w, y: rand() * h * 0.9, r: rand() * 1.3 + 0.2, ph: rand() * 6 }));
            measure();
        }

        // 0 at the surface, 1 at the bottom of the page. Pages without a surface are all mid-water.
        const depthAt = (pageY) => (surfacePage === -Infinity
            ? clamp(0.12 + (pageY / docH) * 0.3, 0, 1)
            : clamp((pageY - surfacePage) / Math.max(1, docH - surfacePage), 0, 1));

        const colorAt = (t) => {
            const ramp = pal.water;
            let i = 0;
            while (i < ramp.length - 2 && t > ramp[i + 1][0]) i++;
            const [t0, a] = ramp[i], [t1, b] = ramp[i + 1];
            const k = clamp((t - t0) / ((t1 - t0) || 1), 0, 1);
            return `rgb(${a.map((v, j) => Math.round(v + (b[j] - v) * k)).join(',')})`;
        };

        function draw(now) {
            const sy = surfacePage - scrollY;
            FX.surfaceY = surfacePage === -Infinity ? -Infinity : sy;
            const dScroll = scrollY - lastScroll;
            lastScroll = scrollY;
            const t = now || 0;

            // Sky
            if (sy > 0) {
                const skyH = Math.min(sy + 20, h);
                const g = ctx.createLinearGradient(0, 0, 0, Math.max(sy, 1));
                g.addColorStop(0, pal.sky[0]);
                g.addColorStop(1, pal.sky[1]);
                ctx.fillStyle = g;
                ctx.fillRect(0, 0, w, skyH);
                if (dark) {
                    stars.forEach(s => {
                        if (s.y > sy - 10) return;
                        ctx.globalAlpha = 0.35 + Math.sin(t / 900 + s.ph) * 0.3;
                        ctx.fillStyle = '#ffffff';
                        ctx.fillRect(s.x, s.y, s.r, s.r);
                    });
                    // Aurora: three slow ribbons.
                    ctx.globalCompositeOperation = 'lighter';
                    [['109,255,176', 0.16, 0], ['159,240,255', 0.1, 2], ['182,156,255', 0.08, 4]].forEach(([c, a, off], k) => {
                        const base = Math.min(sy, h) * (0.22 + k * 0.08);
                        ctx.beginPath();
                        for (let x = 0; x <= w + 20; x += 20) {
                            const y = base + Math.sin(x * 0.004 + t / 4000 + off) * 40 + Math.sin(x * 0.011 - t / 2600) * 14;
                            x ? ctx.lineTo(x, y) : ctx.moveTo(x, y);
                        }
                        for (let x = w + 20; x >= 0; x -= 20) {
                            const y = base + 120 + Math.sin(x * 0.005 + t / 3500 + off) * 50;
                            ctx.lineTo(x, y);
                        }
                        ctx.closePath();
                        const ag = ctx.createLinearGradient(0, base - 40, 0, base + 160);
                        ag.addColorStop(0, `rgba(${c},0)`);
                        ag.addColorStop(0.35, `rgba(${c},${a})`);
                        ag.addColorStop(1, `rgba(${c},0)`);
                        ctx.fillStyle = ag;
                        ctx.fill();
                    });
                    ctx.globalCompositeOperation = 'source-over';
                } else {
                    const sun = ctx.createRadialGradient(w * 0.78, Math.min(sy, h) * 0.25, 0, w * 0.78, Math.min(sy, h) * 0.25, 260);
                    sun.addColorStop(0, 'rgba(255,255,240,.95)');
                    sun.addColorStop(0.15, 'rgba(255,250,220,.5)');
                    sun.addColorStop(1, 'rgba(255,250,220,0)');
                    ctx.fillStyle = sun;
                    ctx.fillRect(0, 0, w, skyH);
                }
                // Snow, above the water only.
                ctx.fillStyle = `rgb(${pal.snow})`;
                flakes.forEach(f => {
                    if (!reduce) {
                        f.y += f.v - dScroll * 0.2;
                        f.x += Math.sin(t / 1200 + f.ph) * 0.35;
                        if (f.y > sy) { f.y = -5; f.x = Math.random() * w; }
                        if (f.y < -10) f.y = sy - 2;
                    }
                    if (f.y > sy) return;
                    ctx.globalAlpha = 0.75;
                    ctx.beginPath(); ctx.arc(f.x, f.y, f.r, 0, TAU); ctx.fill();
                });
                ctx.globalAlpha = 1;
            }

            // Water
            if (sy < h) {
                const top = Math.max(sy, 0);
                const dTop = depthAt(scrollY + top);
                const g = ctx.createLinearGradient(0, top, 0, h);
                g.addColorStop(0, colorAt(dTop));
                g.addColorStop(1, colorAt(depthAt(scrollY + h)));
                ctx.fillStyle = g;
                ctx.beginPath();
                if (sy > -12) {
                    // A moving wave line where the water meets the sky.
                    ctx.moveTo(0, h);
                    for (let x = 0; x <= w + 12; x += 12) {
                        ctx.lineTo(x, sy + Math.sin(x * 0.012 + t / 700) * 4 + Math.sin(x * 0.027 - t / 520) * 2);
                    }
                    ctx.lineTo(w, h);
                    ctx.closePath();
                    ctx.fill();
                    ctx.strokeStyle = pal.line;
                    ctx.lineWidth = 1.5;
                    ctx.beginPath();
                    for (let x = 0; x <= w + 12; x += 12) {
                        const y = sy + Math.sin(x * 0.012 + t / 700) * 4 + Math.sin(x * 0.027 - t / 520) * 2;
                        x ? ctx.lineTo(x, y) : ctx.moveTo(x, y);
                    }
                    ctx.stroke();
                } else {
                    ctx.fillRect(0, 0, w, h);
                }

                // Light rays fade out as you go deeper.
                const rays = clamp(1 - dTop / 0.22, 0, 1);
                if (rays > 0.01) {
                    ctx.globalCompositeOperation = dark ? 'lighter' : 'source-over';
                    for (let k = 0; k < 6; k++) {
                        const x0 = w * (0.1 + k * 0.17) + Math.sin(t / 3000 + k) * 40;
                        const spread = 60 + k * 14;
                        const rg = ctx.createLinearGradient(0, top, 0, top + h * 0.8);
                        rg.addColorStop(0, `rgba(${pal.ray},${0.07 * rays})`);
                        rg.addColorStop(1, `rgba(${pal.ray},0)`);
                        ctx.fillStyle = rg;
                        ctx.beginPath();
                        ctx.moveTo(x0 - 18, top);
                        ctx.lineTo(x0 + 18, top);
                        ctx.lineTo(x0 + spread + 120, top + h * 0.8);
                        ctx.lineTo(x0 + 60, top + h * 0.8);
                        ctx.closePath();
                        ctx.fill();
                    }
                    ctx.globalCompositeOperation = 'source-over';
                }

                // Rising bubbles (they drift past as you scroll).
                ctx.strokeStyle = pal.bubble;
                ctx.lineWidth = 1;
                bubbles.forEach(b => {
                    if (!reduce) {
                        b.y -= b.v + dScroll * 0.5;
                        b.x += Math.sin(t / 700 + b.ph) * 0.3;
                        if (b.y < top - 10) { b.y = h + 10; b.x = Math.random() * w; }
                        if (b.y > h + 20) { b.y = top; }
                    }
                    if (b.y < top) return;
                    ctx.beginPath(); ctx.arc(b.x, b.y, b.r, 0, TAU); ctx.stroke();
                });

                // Marine snow: more of it the deeper you are.
                const deep = depthAt(scrollY + h * 0.5);
                ctx.fillStyle = `rgb(${pal.snow})`;
                snow.forEach(s => {
                    if (!reduce) {
                        s.y += s.v - dScroll * 0.35;
                        s.x += Math.sin(t / 2000 + s.ph) * 0.15;
                        if (s.y > h + 5) { s.y = top - 5; s.x = Math.random() * w; }
                        if (s.y < top - 10) s.y = h;
                    }
                    if (s.y < top) return;
                    ctx.globalAlpha = 0.12 + deep * 0.35;
                    ctx.fillRect(s.x, s.y, s.r, s.r);
                });

                // Bioluminescent specks in the deep (night only); they light up near the pointer.
                if (dark && deep > 0.3) {
                    const k = clamp((deep - 0.3) / 0.4, 0, 1);
                    ctx.globalCompositeOperation = 'lighter';
                    specks.forEach(sp => {
                        if (!reduce) {
                            sp.y -= dScroll * 0.25;
                            if (sp.y < -20) sp.y = h + 20; else if (sp.y > h + 20) sp.y = -20;
                        }
                        const near = Math.max(0, 1 - Math.hypot(pointer.sx - sp.x, pointer.sy - sp.y) / 220);
                        const a = k * (0.25 + Math.sin(t / 800 + sp.ph) * 0.15 + near * 0.6);
                        const c = sp.hue < 0.5 ? '109,255,176' : '159,240,255';
                        const gl = ctx.createRadialGradient(sp.x, sp.y, 0, sp.x, sp.y, sp.r * 7);
                        gl.addColorStop(0, `rgba(${c},${a})`);
                        gl.addColorStop(1, `rgba(${c},0)`);
                        ctx.fillStyle = gl;
                        ctx.globalAlpha = 1;
                        ctx.fillRect(sp.x - sp.r * 7, sp.y - sp.r * 7, sp.r * 14, sp.r * 14);
                    });
                    ctx.globalCompositeOperation = 'source-over';
                }
                ctx.globalAlpha = 1;
            }
        }

        readTheme();
        build();
        window.addEventListener('resize', debounce(build, 150));
        window.addEventListener('load', measure);
        document.addEventListener('portfolio:layout', measure);
        if (document.fonts) document.fonts.ready.then(measure);
        new MutationObserver(() => { readTheme(); draw(performance.now()); })
            .observe(doc, { attributes: true, attributeFilter: ['data-theme'] });

        if (reduce) {
            draw(0);
            window.addEventListener('scroll', () => requestAnimationFrame(() => draw(0)), { passive: true });
            return;
        }
        onFrame(draw);
    }

    /* ---------- Frost on the blocks of ice: wipe it with the pointer, it slowly freezes back ---------- */
    function initFrost() {
        const coarse = !P.finePointer;
        $$('.ice-block').forEach(block => {
            const canvas = $('.frost', block);
            if (!canvas) return;
            const ctx = canvas.getContext('2d');
            const tex = document.createElement('canvas');
            const mask = document.createElement('canvas');
            const tctx = tex.getContext('2d');
            const mctx = mask.getContext('2d');
            let w = 0, h = 0, active = 0, off = null;

            function paintTexture(rand) {
                const g = tctx.createRadialGradient(w / 2, h / 2, Math.min(w, h) * 0.15, w / 2, h / 2, Math.max(w, h) * 0.7);
                g.addColorStop(0, 'rgba(225,245,255,0.10)');
                g.addColorStop(0.6, 'rgba(230,248,255,0.28)');
                g.addColorStop(1, 'rgba(240,252,255,0.62)');
                tctx.fillStyle = g;
                tctx.fillRect(0, 0, w, h);
                // Frost crystals: short branching strokes, denser toward the edges.
                tctx.lineCap = 'round';
                for (let i = 0; i < 160; i++) {
                    let x = rand() * w, y = rand() * h;
                    const edge = Math.max(Math.abs(x / w - 0.5), Math.abs(y / h - 0.5)) * 2;
                    if (rand() > edge + 0.2) continue;
                    let a = rand() * TAU;
                    tctx.strokeStyle = `rgba(255,255,255,${0.18 + rand() * 0.3})`;
                    tctx.lineWidth = 0.6 + rand() * 0.9;
                    for (let k = 0; k < 4; k++) {
                        const len = 6 + rand() * 18;
                        const nx = x + Math.cos(a) * len, ny = y + Math.sin(a) * len;
                        tctx.beginPath(); tctx.moveTo(x, y); tctx.lineTo(nx, ny); tctx.stroke();
                        // a little side branch
                        const ba = a + (rand() < 0.5 ? 1 : -1) * 0.9;
                        tctx.beginPath(); tctx.moveTo(nx, ny); tctx.lineTo(nx + Math.cos(ba) * len * 0.5, ny + Math.sin(ba) * len * 0.5); tctx.stroke();
                        x = nx; y = ny; a += (rand() - 0.5) * 1.2;
                    }
                }
                tctx.fillStyle = 'rgba(255,255,255,0.3)';
                for (let i = 0; i < 400; i++) tctx.fillRect(rand() * w, rand() * h, 1, 1);
            }

            function render() {
                ctx.clearRect(0, 0, w, h);
                ctx.globalCompositeOperation = 'source-over';
                ctx.drawImage(tex, 0, 0);
                ctx.globalCompositeOperation = 'destination-out';
                ctx.drawImage(mask, 0, 0);
                ctx.globalCompositeOperation = 'source-over';
            }

            function build() {
                w = canvas.clientWidth; h = canvas.clientHeight;
                if (!w || !h) return;
                [canvas, tex, mask].forEach(c => { c.width = w; c.height = h; });
                paintTexture(rng(w + h));
                render();
            }

            function wipe(x, y, r = 46) {
                const g = mctx.createRadialGradient(x, y, 0, x, y, r);
                g.addColorStop(0, 'rgba(0,0,0,1)');
                g.addColorStop(0.6, 'rgba(0,0,0,.8)');
                g.addColorStop(1, 'rgba(0,0,0,0)');
                mctx.globalCompositeOperation = 'source-over';
                mctx.fillStyle = g;
                mctx.fillRect(x - r, y - r, r * 2, r * 2);
                active = 260;
                if (!off) off = onFrame(step);
            }

            function step() {
                if (!reduce) {
                    // Freeze back, a little each frame.
                    mctx.globalCompositeOperation = 'destination-out';
                    mctx.fillStyle = 'rgba(0,0,0,0.012)';
                    mctx.fillRect(0, 0, w, h);
                }
                render();
                if (--active <= 0) { off(); off = null; }
            }

            build();
            window.addEventListener('resize', debounce(build, 200));

            block.addEventListener('pointermove', e => {
                const r = canvas.getBoundingClientRect();
                // The block can be rotated a little; local coordinates from the bounding box are close enough.
                wipe((e.clientX - r.left) * (w / r.width), (e.clientY - r.top) * (h / r.height));
            });

            // Touch screens can't hover: the first time a block comes into view, sweep it clear.
            if (coarse && !reduce && 'IntersectionObserver' in window) {
                const io = new IntersectionObserver(([entry]) => {
                    if (!entry.isIntersecting) return;
                    io.disconnect();
                    const t0 = performance.now();
                    const sweep = onFrame(now => {
                        const t = Math.min(1, (now - t0) / 1400);
                        wipe(t * w, h / 2 + Math.sin(t * 9) * h * 0.3, 60);
                        if (t >= 1) sweep();
                    });
                }, { threshold: 0.6 });
                io.observe(block);
            }
        });
    }

    /* ---------- Project scenes ---------- */

    // Campity: students' requests hop through services to the central auth hub.
    function sceneNetwork(ctx, w, h, rand) {
        const cx = w / 2, cy = h / 2;
        const ring = Math.min(w, h) * 0.32;
        const names = ['events', 'market', 'auth', 'feed', 'search', 'notify'];
        const services = names.map((n, i) => {
            const a = (i / names.length) * TAU - Math.PI / 2;
            return { n, x: cx + Math.cos(a) * ring * 1.25, y: cy + Math.sin(a) * ring, glow: 0 };
        });
        const clients = Array.from({ length: 26 }, () => {
            const a = rand() * TAU, d = Math.min(w, h) * (0.55 + rand() * 0.35);
            return { x: cx + Math.cos(a) * d * 1.3, y: cy + Math.sin(a) * d * 0.75 };
        });
        let packets = [], t = 0, served = 0, hub = 0;

        return (boost) => {
            t++;
            if (rand() < 0.12 * boost) {
                const c = clients[Math.floor(rand() * clients.length)];
                const s = services[Math.floor(rand() * services.length)];
                packets.push({ from: c, to: s, p: 0, speed: 0.012 + rand() * 0.012, stage: 0 });
            }
            ctx.fillStyle = C.bg; ctx.fillRect(0, 0, w, h);
            grid(ctx, w, h);

            ctx.lineWidth = 1;
            services.forEach(s => {
                ctx.strokeStyle = 'rgba(108,200,255,0.18)';
                ctx.beginPath(); ctx.moveTo(s.x, s.y); ctx.lineTo(cx, cy); ctx.stroke();
            });
            clients.forEach(c => {
                ctx.fillStyle = C.dim;
                ctx.beginPath(); ctx.arc(c.x, c.y, 1.6, 0, TAU); ctx.fill();
            });

            packets = packets.filter(pk => {
                pk.p += pk.speed * boost;
                if (pk.p >= 1) {
                    if (pk.stage === 0) { pk.to.glow = 1; pk.from = pk.to; pk.to = { x: cx, y: cy }; pk.p = 0; pk.stage = 1; pk.speed *= 1.4; return true; }
                    hub = 1; served++;
                    return false;
                }
                const x = lerp(pk.from.x, pk.to.x, pk.p), y = lerp(pk.from.y, pk.to.y, pk.p);
                ctx.fillStyle = pk.stage ? C.green : C.cyan;
                ctx.shadowColor = ctx.fillStyle; ctx.shadowBlur = 8;
                ctx.beginPath(); ctx.arc(x, y, 2.2, 0, TAU); ctx.fill();
                ctx.shadowBlur = 0;
                return true;
            });

            services.forEach(s => {
                s.glow *= 0.94;
                roundRect(ctx, s.x - 30, s.y - 11, 60, 22, 6);
                ctx.fillStyle = `rgba(108,200,255,${0.08 + s.glow * 0.25})`; ctx.fill();
                ctx.strokeStyle = `rgba(108,200,255,${0.35 + s.glow * 0.6})`; ctx.stroke();
                label(ctx, s.n, s.x, s.y, C.text, 9.5, 'center');
            });

            hub *= 0.92;
            const pulse = 22 + Math.sin(t * 0.05) * 2 + hub * 6;
            ctx.strokeStyle = `rgba(61,255,168,${0.25 + hub * 0.5})`;
            ctx.beginPath(); ctx.arc(cx, cy, pulse + 10, 0, TAU); ctx.stroke();
            ctx.fillStyle = 'rgba(61,255,168,0.12)';
            ctx.beginPath(); ctx.arc(cx, cy, pulse, 0, TAU); ctx.fill();
            ctx.strokeStyle = C.green; ctx.stroke();
            label(ctx, 'core', cx, cy, C.green, 10, 'center');
            label(ctx, `requests served ${served}`, 14, h - 14, C.dim, 10);
        };
    }

    // OptiSlot: cars arrive at the gate and are packed into the best free slot; a camera scans the lot.
    function sceneParking(ctx, w, h, rand) {
        const cols = Math.max(6, Math.floor((w - 40) / 34));
        const rows = 3;
        const slotW = (w - 40) / cols, slotH = Math.min(46, (h - 70) / (rows + 0.6));
        const top = (h - (slotH * rows + 18)) / 2 + 6;
        const slots = [];
        for (let r = 0; r < rows; r++) {
            for (let c = 0; c < cols; c++) {
                slots.push({ x: 20 + c * slotW, y: top + r * slotH + (r > 0 ? 18 : 0), car: null, size: rand() < 0.3 ? 2 : 1 });
            }
        }
        const colors = [C.cyan, C.green, C.amber, C.violet, C.blue];
        let t = 0, scan = 0;

        return (boost) => {
            t++;
            scan = (scan + 1.6 * boost) % (w + 80);
            // Arrivals take the first free slot (gate-first packing); departures free random slots.
            if (rand() < 0.05 * boost) {
                const free = slots.find(s => !s.car);
                if (free) free.car = { color: colors[Math.floor(rand() * colors.length)], a: 0, plate: Math.floor(rand() * 9000 + 1000) };
            }
            if (rand() < 0.035 * boost) {
                const taken = slots.filter(s => s.car && s.car.a >= 1);
                if (taken.length > slots.length * 0.4) taken[Math.floor(rand() * taken.length)].car.leaving = true;
            }

            ctx.fillStyle = C.bg; ctx.fillRect(0, 0, w, h);
            grid(ctx, w, h, 30);

            let used = 0;
            slots.forEach(s => {
                ctx.strokeStyle = 'rgba(230,237,243,0.16)';
                ctx.lineWidth = 1;
                ctx.beginPath();
                ctx.moveTo(s.x, s.y); ctx.lineTo(s.x, s.y + slotH - 6);
                ctx.moveTo(s.x + slotW, s.y); ctx.lineTo(s.x + slotW, s.y + slotH - 6);
                ctx.stroke();
                const car = s.car;
                if (!car) return;
                used++;
                car.a = car.leaving ? car.a - 0.05 * boost : Math.min(1, car.a + 0.05 * boost);
                if (car.leaving && car.a <= 0) { s.car = null; return; }
                const inset = 5, ch = (slotH - 12) * car.a;
                roundRect(ctx, s.x + inset, s.y + 2, slotW - inset * 2, Math.max(2, ch), 4);
                ctx.globalAlpha = 0.25 + car.a * 0.55;
                ctx.fillStyle = car.color; ctx.fill();
                ctx.globalAlpha = 1;
                // The scanner reads plates as it passes.
                if (Math.abs(scan - 40 - (s.x + slotW / 2)) < 18 && car.a >= 1) {
                    ctx.strokeStyle = C.green; ctx.lineWidth = 1.5;
                    ctx.strokeRect(s.x + 2, s.y, slotW - 4, slotH - 8);
                    label(ctx, String(car.plate), s.x + slotW / 2, s.y - 6, C.green, 8, 'center');
                }
            });

            const grad = ctx.createLinearGradient(scan - 120, 0, scan - 40, 0);
            grad.addColorStop(0, 'rgba(61,255,168,0)');
            grad.addColorStop(1, 'rgba(61,255,168,0.18)');
            ctx.fillStyle = grad;
            ctx.fillRect(scan - 120, 0, 80, h);
            ctx.strokeStyle = 'rgba(61,255,168,0.7)';
            ctx.beginPath(); ctx.moveTo(scan - 40, 0); ctx.lineTo(scan - 40, h); ctx.stroke();

            const pct = Math.round((used / slots.length) * 100);
            label(ctx, `occupancy ${pct}%`, 14, h - 14, C.dim, 10);
            label(ctx, `free ${slots.length - used}`, w - 14, h - 14, C.green, 10, 'right');
            label(ctx, 'GATE ▸', 14, 16, C.amber, 9);
        };
    }

    // Agent Pengu: requests reach the router, which sends each one to chat, lookup or task.
    // Tasks then meet the intent guard: asked-for actions run, the rest are blocked.
    function sceneAgent(ctx, w, h, rand) {
        const asks = [
            ['find my resume', 1], ['merge the pdfs', 2], ['what is RAM?', 0], ['cpu usage?', 1],
            ['git commit', 2], ['join meeting', 2], ['can you edit docx?', 0], ['undo', 2], ['battery?', 1],
        ];
        const lanes = [
            { name: 'chat', color: C.cyan },
            { name: 'lookup', color: C.violet },
            { name: 'task', color: C.amber },
        ];
        let msgs = [], log = [], t = 0, done = 0;

        return (boost) => {
            t++;
            if (t % Math.max(20, Math.round(70 / boost)) === 0) {
                const [text, lane] = asks[Math.floor(rand() * asks.length)];
                msgs.push({ text, lane, p: 0, ok: lane !== 2 || rand() > 0.2 });
            }
            ctx.fillStyle = C.bg; ctx.fillRect(0, 0, w, h);
            grid(ctx, w, h, 26);

            const rx = w * 0.34, ry = h / 2, gx = w * 0.62, outX = w * 0.84;
            const laneY = i => h * (0.24 + i * 0.26);

            // Wires: router to each lane; the task lane passes through the guard.
            ctx.lineWidth = 1.2;
            lanes.forEach((l, i) => {
                ctx.strokeStyle = 'rgba(230,237,243,0.12)';
                ctx.beginPath(); ctx.moveTo(rx, ry);
                ctx.bezierCurveTo(rx + 60, ry, rx + 40, laneY(i), gx - 40, laneY(i));
                ctx.lineTo(outX, laneY(i)); ctx.stroke();
                label(ctx, l.name, outX + 8, laneY(i), l.color, 9.5);
            });
            ctx.strokeStyle = 'rgba(230,237,243,0.12)';
            ctx.beginPath(); ctx.moveTo(20, ry); ctx.lineTo(rx, ry); ctx.stroke();

            msgs = msgs.filter(m => {
                m.p += 0.006 * boost;
                const y0 = laneY(m.lane);
                let x, y, color = lanes[m.lane].color;
                if (m.p < 0.4) { x = lerp(20, rx, m.p / 0.4); y = ry; color = C.text; }
                else {
                    const k = (m.p - 0.4) / 0.6;
                    x = lerp(rx, outX, k);
                    y = lerp(ry, y0, Math.min(1, k * 2.2));
                    if (m.lane === 2 && !m.ok && x > gx) { x = gx; color = C.red; }
                }
                if (m.p >= 1 || (m.lane === 2 && !m.ok && m.p > 0.85)) {
                    log.push({ text: m.text, ok: m.ok, lane: m.lane });
                    if (log.length > 4) log.shift();
                    if (m.ok) done++;
                    return false;
                }
                ctx.fillStyle = color;
                ctx.beginPath(); ctx.arc(x, y, 3.5, 0, TAU); ctx.fill();
                if (m.p < 0.4) label(ctx, m.text, x, y - 10, C.dim, 9, 'center');
                return true;
            });

            // Router and guard nodes.
            roundRect(ctx, rx - 30, ry - 14, 60, 28, 7);
            ctx.fillStyle = 'rgba(108,200,255,0.12)'; ctx.fill();
            ctx.strokeStyle = C.cyan; ctx.stroke();
            label(ctx, 'router', rx, ry, C.text, 10, 'center');
            const gy = laneY(2);
            roundRect(ctx, gx - 24, gy - 12, 48, 24, 6);
            ctx.fillStyle = 'rgba(255,181,71,0.12)'; ctx.fill();
            ctx.strokeStyle = C.amber; ctx.stroke();
            label(ctx, 'guard', gx, gy, C.text, 9.5, 'center');

            // Result log along the top.
            log.forEach((e, i) => {
                label(ctx, `${e.ok ? '✓' : '✕'} ${e.text}`, 14, 16 + i * 13, e.ok ? C.green : C.red, 9);
            });
            label(ctx, `local · ollama · ${done} done`, 14, h - 14, C.dim, 10);
        };
    }

    // ShellSense: a command bar types a request, the intent shows, and the answer drops in below.
    function scenePalette(ctx, w, h, rand) {
        const cmds = [
            ['10 miles to km', 'convert', '16.09 km'], ['15% of 80', 'calc', '12'],
            ['10:30 am est to ist', 'time', '9:00 pm IST'], ['open last download', 'files', 'report.pdf'],
            ['timer 5 mins', 'timer', 'set · 05:00'], ['clean temp files', 'system', 'blocked: needs admin'],
            ['100 usd to eur', 'currency', '€ 92.40'], ['show startup apps', 'system', '7 apps'],
        ];
        let cur = 0, t = 0, history = [];
        const next = () => { cur = Math.floor(rand() * cmds.length); t = 0; };
        next();

        return (boost) => {
            t += boost;
            const [text, intent, out] = cmds[cur];
            const typed = Math.min(text.length, Math.floor(t / 4));
            if (t > text.length * 4 + 90) { history.unshift(cmds[cur]); history = history.slice(0, 3); next(); }

            ctx.fillStyle = C.bg; ctx.fillRect(0, 0, w, h);
            grid(ctx, w, h, 26);

            const bx = w * 0.1, bw = w * 0.8, by = h * 0.2;
            roundRect(ctx, bx, by, bw, 34, 10);
            ctx.fillStyle = 'rgba(230,237,243,0.06)'; ctx.fill();
            ctx.strokeStyle = 'rgba(108,200,255,0.5)'; ctx.stroke();
            label(ctx, '⌕', bx + 12, by + 17, C.cyan, 13);
            const shown = text.slice(0, typed);
            label(ctx, shown, bx + 32, by + 17, C.text, 11);
            if (Math.floor(t / 20) % 2 === 0) {
                ctx.font = '500 11px "JetBrains Mono", monospace';
                ctx.fillStyle = C.cyan; ctx.fillRect(bx + 33 + ctx.measureText(shown).width, by + 10, 1.5, 14);
            }

            if (typed === text.length) {
                const blocked = out.startsWith('blocked');
                label(ctx, `intent · ${intent}`, bx + bw - 12, by + 17, C.violet, 9, 'right');
                roundRect(ctx, bx, by + 42, bw, 28, 8);
                ctx.fillStyle = blocked ? 'rgba(255,95,109,0.12)' : 'rgba(61,255,168,0.1)'; ctx.fill();
                label(ctx, `↵ ${out}`, bx + 12, by + 56, blocked ? C.red : C.green, 10.5);
            }
            history.forEach(([q, , o], i) => {
                const y = h * 0.62 + i * 16;
                const col = `rgba(230,237,243,${(0.4 - i * 0.1).toFixed(2)})`;
                label(ctx, q, bx + 4, y, col, 9);
                label(ctx, o, bx + bw - 4, y, col, 9, 'right');
            });
        };
    }

    // Placement QA: document chunks settle into a vector space, and a query lights up its
    // nearest neighbours before the local model answers.
    function sceneRag(ctx, w, h, rand) {
        const vx = w * 0.6, vy = h * 0.5, vr = Math.min(w * 0.28, h * 0.36);
        const pts = Array.from({ length: 46 }, () => {
            const a = rand() * TAU, r = Math.sqrt(rand()) * vr;
            return { x: vx + Math.cos(a) * r, y: vy + Math.sin(a) * r, lit: 0 };
        });
        const roles = ['student', 'officer', 'developer'];
        let q = null, t = 0, wait = 0, chunks = [];

        return (boost) => {
            t += boost;
            if (!q && (wait -= boost) <= 0) {
                const a = rand() * TAU, r = rand() * vr * 0.8;
                q = { x: vx + Math.cos(a) * r, y: vy + Math.sin(a) * r, p: 0, role: roles[Math.floor(rand() * 3)] };
            }
            if (rand() < 0.05 * boost) chunks.push({ x: w * 0.1 + 17, y: h * 0.4, p: 0, to: pts[Math.floor(rand() * pts.length)] });

            ctx.fillStyle = C.bg; ctx.fillRect(0, 0, w, h);
            grid(ctx, w, h, 26);

            // Documents on the left.
            for (let i = 0; i < 3; i++) {
                roundRect(ctx, w * 0.08 + i * 5, h * 0.32 + i * 5, 34, 44, 4);
                ctx.fillStyle = '#1a2230'; ctx.fill();
                ctx.strokeStyle = 'rgba(230,237,243,0.25)'; ctx.stroke();
            }
            label(ctx, 'docs', w * 0.08, h * 0.32 + 66, C.dim, 9);

            chunks = chunks.filter(c => {
                c.p += 0.02 * boost;
                if (c.p >= 1) { c.to.lit = Math.max(c.to.lit, 0.4); return false; }
                ctx.fillStyle = C.amber;
                ctx.fillRect(lerp(c.x, c.to.x, c.p) - 2, lerp(c.y, c.to.y, c.p) - 2, 4, 4);
                return true;
            });

            ctx.strokeStyle = 'rgba(199,146,255,0.18)';
            ctx.beginPath(); ctx.arc(vx, vy, vr + 8, 0, TAU); ctx.stroke();

            if (q) {
                q.p += 0.012 * boost;
                const near = pts.map(p => [p, Math.hypot(p.x - q.x, p.y - q.y)]).sort((a, b) => a[1] - b[1]).slice(0, 4);
                ctx.strokeStyle = `rgba(108,200,255,${(Math.min(1, q.p * 2) * 0.7).toFixed(2)})`;
                near.forEach(([p]) => { p.lit = 1; ctx.beginPath(); ctx.moveTo(q.x, q.y); ctx.lineTo(p.x, p.y); ctx.stroke(); });
                ctx.fillStyle = C.cyan;
                ctx.beginPath(); ctx.arc(q.x, q.y, 5, 0, TAU); ctx.fill();
                label(ctx, `role: ${q.role} ✓`, 14, 18, C.green, 9.5);
                label(ctx, q.p > 0.5 ? 'ollama → answer from top-4 chunks' : 'searching vectors…', 14, h - 14, C.text, 9.5);
                if (q.p >= 1) { q = null; wait = 40; }
            } else label(ctx, 'offline · no data leaves', 14, h - 14, C.dim, 9.5);

            pts.forEach(p => {
                p.lit *= 0.985;
                ctx.fillStyle = p.lit > 0.05 ? `rgba(108,200,255,${(0.3 + p.lit * 0.7).toFixed(2)})` : 'rgba(199,146,255,0.35)';
                ctx.beginPath(); ctx.arc(p.x, p.y, 2 + p.lit * 1.5, 0, TAU); ctx.fill();
            });
        };
    }

    // AI Learning Platform: a voice wave becomes text, the model answers, and the answer is
    // read back aloud.
    function sceneVoice(ctx, w, h, rand) {
        const turns = [
            ['make a quiz on chapter 3', '10 questions ready'], ['how did trainee 12 score?', '82%, up 6'],
            ['summarise the HR policy pdf', '3 key points'], ['plan a 6 day sprint', 'day 5 gateway exam set'],
        ];
        const cycle = 260;
        let cur = 0, t = 0;

        return (boost) => {
            const before = Math.floor(t / cycle);
            t += boost;
            if (Math.floor(t / cycle) !== before) cur = Math.floor(rand() * turns.length);
            const k = (t % cycle) / cycle;
            const [ask, reply] = turns[cur];

            ctx.fillStyle = C.bg; ctx.fillRect(0, 0, w, h);
            grid(ctx, w, h, 26);

            // Waveform: loud while the user talks, then while the answer is read back.
            const speaking = k < 0.35 || (k > 0.6 && k < 0.9);
            const wy = h * 0.32, bars = 36, bw = (w * 0.8) / bars;
            ctx.fillStyle = k < 0.35 ? C.cyan : C.violet;
            for (let i = 0; i < bars; i++) {
                const amp = speaking ? 0.25 + 0.75 * Math.abs(Math.sin(t * 0.13 + i * 0.7) * Math.sin(i * 1.3 + t * 0.05)) : 0.06;
                const bh = amp * h * 0.22;
                ctx.fillRect(w * 0.1 + i * bw, wy - bh / 2, bw - 2, bh);
            }
            const state = k < 0.35 ? ['● listening', C.cyan] : k < 0.6 ? ['… thinking', C.amber] : ['▶ speaking', C.violet];
            label(ctx, state[0], 14, 16, state[1], 9.5);

            const said = Math.floor(Math.min(1, k / 0.35) * ask.length);
            label(ctx, `you  ${ask.slice(0, said)}`, w * 0.1, h * 0.6, C.text, 10);
            if (k > 0.55) label(ctx, `ai   ${reply.slice(0, Math.floor(Math.min(1, (k - 0.55) / 0.2) * reply.length))}`, w * 0.1, h * 0.72, C.green, 10);
            label(ctx, 'speech → llm → speech', 14, h - 14, C.dim, 9.5);
        };
    }

    const SCENES = {
        network: sceneNetwork, parking: sceneParking, agent: sceneAgent,
        palette: scenePalette, rag: sceneRag, voice: sceneVoice,
    };

    function initProjectScenes() {
        $$('canvas[data-visual]').forEach(canvas => {
            const make = SCENES[canvas.dataset.visual] || sceneNetwork;
            const ctx = canvas.getContext('2d');
            const host = canvas.closest('.specimen, .case-visual') || canvas.parentElement;
            let draw = null, boost = 1, target = 1;

            const build = () => {
                const { w, h } = fit(canvas, ctx);
                if (!w || !h) return;
                draw = make(ctx, w, h, rng(Number(canvas.dataset.seed || 0) + 3));
                // Warm up so the scene is mid-flow, not empty, the first time it's seen.
                for (let i = 0; i < 160; i++) draw(1.5);
            };
            build();
            window.addEventListener('resize', debounce(build, 200));
            if (reduce || !draw) return;

            host.addEventListener('pointerenter', () => { target = 2.4; });
            host.addEventListener('pointerleave', () => { target = 1; });
            whileVisible(canvas, () => {
                if (!draw) return;
                boost = lerp(boost, target, 0.08);
                draw(boost);
            }, '50px');
        });
    }

    /* ---------- Contact: a circuit board where pulses fire from the traces near the pointer ---------- */
    function initPCB() {
        const canvas = $('#pcb');
        if (!canvas || !canvas.getContext) return;
        const ctx = canvas.getContext('2d');
        const board = document.createElement('canvas');
        const bctx = board.getContext('2d');
        const GRID = 26;
        const DIRS = [[1, 0], [1, 1], [0, 1], [-1, 1], [-1, 0], [-1, -1], [0, -1], [1, -1]];
        let w = 0, h = 0, dpr = 1, traces = [], pulses = [], visible = false, lastSpawn = 0, colors = {};

        // The seabed is a circuit board: the bottom of the stack is the hardware.
        const readColors = () => {
            const light = document.documentElement.dataset.theme === 'light';
            colors = {
                trace: light ? 'rgba(10,95,130,0.22)' : 'rgba(159,240,255,0.12)',
                pad: light ? 'rgba(10,95,130,0.45)' : 'rgba(159,240,255,0.32)',
                padFill: light ? '#86c0dc' : '#02060d',
                pulse: light ? '6,60,90' : '159,240,255',
                head: light ? '#ffffff' : '#e8fbff',
            };
        };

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

        function paintBoard() {
            bctx.clearRect(0, 0, w, h);
            bctx.lineCap = 'round';
            bctx.lineJoin = 'round';
            traces.forEach(t => {
                bctx.strokeStyle = colors.trace;
                bctx.lineWidth = 2;
                bctx.beginPath();
                t.pts.forEach(([x, y], i) => (i ? bctx.lineTo(x, y) : bctx.moveTo(x, y)));
                bctx.stroke();
                [t.pts[0], t.pts[t.pts.length - 1]].forEach(([x, y]) => {
                    bctx.fillStyle = colors.padFill;
                    bctx.strokeStyle = colors.pad;
                    bctx.lineWidth = 1.5;
                    bctx.beginPath();
                    bctx.arc(x, y, 3.5, 0, TAU);
                    bctx.fill();
                    bctx.stroke();
                });
            });
        }

        function build() {
            dpr = Math.min(window.devicePixelRatio || 1, 2);
            w = canvas.clientWidth;
            h = canvas.clientHeight;
            [canvas, board].forEach(c => { c.width = w * dpr; c.height = h * dpr; });
            ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
            bctx.setTransform(dpr, 0, 0, dpr, 0, 0);
            traces = Array.from({ length: Math.max(24, Math.round(w * h / 16000)) }, makeTrace);
            paintBoard();
            draw();
        }

        const spawn = (trace) => pulses.push({
            trace: trace || traces[Math.floor(Math.random() * traces.length)], d: 0, speed: 1.6 + Math.random() * 2.2,
        });

        function draw() {
            if (!w || !h) return;
            ctx.clearRect(0, 0, w, h);
            ctx.drawImage(board, 0, 0, w, h);
            pulses.forEach(p => {
                ctx.lineWidth = 2;
                for (let k = 0; k < 6; k++) {
                    const a = pointAt(p.trace, Math.max(0, p.d - (k + 1) * 46 / 6));
                    const b = pointAt(p.trace, Math.max(0, p.d - k * 46 / 6));
                    ctx.strokeStyle = `rgba(${colors.pulse}, ${0.9 - k * 0.15})`;
                    ctx.beginPath();
                    ctx.moveTo(a[0], a[1]);
                    ctx.lineTo(b[0], b[1]);
                    ctx.stroke();
                }
                const [x, y] = pointAt(p.trace, p.d);
                ctx.fillStyle = colors.head;
                ctx.shadowColor = `rgb(${colors.pulse})`;
                ctx.shadowBlur = 12;
                ctx.beginPath();
                ctx.arc(x, y, 2.4, 0, TAU);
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
        // A click sends a pulse down every trace nearby.
        canvas.parentElement.addEventListener('pointerdown', e => {
            if (reduce || e.target.closest('a, button')) return;
            const r = canvas.getBoundingClientRect();
            const mx = e.clientX - r.left, my = e.clientY - r.top;
            traces.filter(t => Math.hypot(t.pts[0][0] - mx, t.pts[0][1] - my) < 220).slice(0, 12).forEach(t => spawn(t));
        });

        readColors();
        new ResizeObserver(debounce(build, 200)).observe(canvas);
        new MutationObserver(() => { readColors(); paintBoard(); draw(); })
            .observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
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

    document.addEventListener('DOMContentLoaded', () => {
        initOcean();
        initFrost();
        initProjectScenes();
        initPCB();
        // Canvas text uses the web fonts; redraw static frames once they arrive.
        if (document.fonts) document.fonts.ready.then(() => window.dispatchEvent(new Event('resize')));
    });
})();
