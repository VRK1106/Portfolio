/* core.js — page behaviour: boot, layer tracking, reveals, navigation, Tux, secrets.
   Loaded in <head> (not deferred) so the `js` / `booting` classes land before first paint.
   Visual effects live in fx.js. */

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

    const isHome = () => document.body.classList.contains('page-home');
    const typing = (el) => el && el.closest && el.closest('input, textarea, [contenteditable]');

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
        const events = ['keydown', 'pointerdown', 'wheel', 'touchstart'];

        function finish() {
            if (finished) return;
            finished = true;
            clearTimeout(timer);
            events.forEach(ev => window.removeEventListener(ev, finish));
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

        events.forEach(ev => window.addEventListener(ev, finish, { passive: true }));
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

    /* ---------- Layers ---------- */
    function initLayers() {
        const layers = $$('.layer[data-layer]');
        const links = $$('[data-layer-link]');
        const path = $('#sb-path');
        if (!layers.length) return;

        document.body.dataset.layer = layers[0].dataset.layer;

        const setActive = (section) => {
            const n = section.dataset.layer;
            const changed = document.body.dataset.layer !== n;
            document.body.dataset.layer = n;
            links.forEach(a => a.classList.toggle('active', a.dataset.layerLink === n));
            if (path && section.dataset.path) path.textContent = section.dataset.path;
            Portfolio.currentLayer = Number(n);
            if (changed) document.dispatchEvent(new CustomEvent('layerchange', { detail: Number(n) }));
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

    /* ---------- Smooth navigation ---------- */
    let scrollAnim = 0;

    // Eased scroll with a duration that grows with distance; any wheel/touch/key input takes over.
    function smoothScrollTo(y) {
        cancelAnimationFrame(scrollAnim);
        const start = window.scrollY;
        const dist = y - start;
        if (reduceMotion || Math.abs(dist) < 2) { window.scrollTo(0, y); return; }

        const duration = Math.min(1500, 550 + Math.abs(dist) * 0.22);
        const t0 = performance.now();
        const interrupt = ['wheel', 'touchstart', 'keydown'];
        const stop = () => {
            interrupt.forEach(ev => window.removeEventListener(ev, cancel));
            root.style.scrollBehavior = '';
        };
        const cancel = () => { cancelAnimationFrame(scrollAnim); stop(); };
        const ease = t => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);

        root.style.scrollBehavior = 'auto';
        // Attach on the next tick so the key press that started the scroll doesn't cancel it.
        setTimeout(() => interrupt.forEach(ev => window.addEventListener(ev, cancel, { passive: true })), 0);
        const step = (now) => {
            const t = Math.min(1, (now - t0) / duration);
            window.scrollTo(0, start + dist * ease(t));
            if (t < 1) scrollAnim = requestAnimationFrame(step);
            else stop();
        };
        scrollAnim = requestAnimationFrame(step);
    }

    function goTo(id) {
        const el = document.getElementById(id);
        if (el && el.classList.contains('layer') && isHome()) {
            smoothScrollTo(el.getBoundingClientRect().top + window.scrollY);
            history.replaceState(null, '', id === 'shell' ? location.pathname : `#${id}`);
        } else {
            location.href = id === 'shell' ? '/' : `/#${id}`;
        }
    }

    function initNavigation() {
        document.addEventListener('click', e => {
            const link = e.target.closest('a[href^="#"], a[href^="/#"]');
            if (!link || !isHome() || e.metaKey || e.ctrlKey || e.shiftKey) return;
            const id = link.getAttribute('href').split('#')[1];
            if (!id || !document.getElementById(id)) return;
            e.preventDefault();
            goTo(id);
        });

        // Whole project cards are clickable; the title link keeps keyboard access.
        document.addEventListener('click', e => {
            const card = e.target.closest('[data-href]');
            if (!card || e.target.closest('a, button') || window.getSelection().toString()) return;
            location.href = card.dataset.href;
        });

        // vim-style layer hopping: j = down a layer, k = up a layer.
        document.addEventListener('keydown', e => {
            if (!isHome() || typing(e.target) || e.metaKey || e.ctrlKey || e.altKey) return;
            if (e.key !== 'j' && e.key !== 'k') return;
            const layers = Portfolio.site.layers;
            const next = Portfolio.currentLayer + (e.key === 'j' ? 1 : -1);
            if (layers[next]) goTo(layers[next].id);
        });

        // Man pages: ← / → flip between projects.
        const pager = $$('.man-pager a');
        if (pager.length === 2) {
            document.addEventListener('keydown', e => {
                if (typing(e.target) || e.metaKey || e.ctrlKey || e.altKey) return;
                if (e.key === 'ArrowLeft') location.href = pager[0].href;
                if (e.key === 'ArrowRight') location.href = pager[1].href;
            });
        }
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
            if (navigator.clipboard) {
                navigator.clipboard.writeText(value).then(
                    () => toast(`copied <b>${value}</b> to clipboard`),
                    () => toast('copy failed — select it manually'));
            }
        });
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
        'These are running processes. Click a card to read its man page.',
        'Each service draws its stack as a pipeline. Watch the packet hop.',
        "Every module links to the projects that load it. They're clickable.",
        'Psst… the shell knows <code>neofetch</code>.',
        'Bottom of the stack! Plug into a port, or try <code>sudo hire-me</code> in the shell.',
    ];
    const POKE_HINTS = [
        'Press <code>j</code> / <code>k</code> to hop between layers, vim-style.',
        'Try <code>ls -a</code> in the shell. Some files are hidden.',
        'Ever tried <code>cat /dev/coffee</code>?',
        '<code>htop</code> shows everything that is running.',
        'The Konami code still works on this machine.',
        'Click the <code>secrets</code> counter up top for clues.',
    ];
    const shownHints = new Set();
    let bubbleTimer;
    let pokes = 0;

    function tuxSay(html, ms = 6500) {
        const bubble = $('#tux-bubble');
        if (!bubble || document.body.classList.contains('shell-open')) return;
        bubble.innerHTML = html;
        bubble.classList.remove('show');
        void bubble.offsetWidth;
        bubble.classList.add('show');
        clearTimeout(bubbleTimer);
        bubbleTimer = setTimeout(() => bubble.classList.remove('show'), ms);

        // On small screens the bubble covers content, so the first scroll dismisses it.
        if (window.innerWidth < 760) {
            const shownAt = window.scrollY;
            const dismiss = () => {
                if (Math.abs(window.scrollY - shownAt) < 60) return;
                bubble.classList.remove('show');
                window.removeEventListener('scroll', dismiss);
            };
            window.addEventListener('scroll', dismiss, { passive: true });
        }
    }

    function layerHint(n) {
        if (!isHome() || shownHints.has(n)) return;
        // Small screens get only the welcome and the last-layer nudge; bubbles would cover the content.
        if (window.innerWidth < 760 && n !== 0 && n !== 5) return;
        shownHints.add(n);
        // The first hint waits for the hero to settle.
        setTimeout(() => tuxSay(LAYER_HINTS[n]), n === 0 ? 2600 : 500);
    }

    function initTux() {
        const tux = $('#tux');
        const body = $('#tux-body');
        if (!tux || !body) return;

        body.addEventListener('click', () => {
            pokes++;
            tux.classList.remove('poked');
            void tux.offsetWidth;
            tux.classList.add('poked');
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
        SECRETS, unlock, foundSecrets, toast, tuxSay, goTo, smoothScrollTo, visibleLayer, reduceMotion,
        storage: { local, session }, currentLayer: 0, site: null, startedAt: Date.now(),
    };

    document.addEventListener('DOMContentLoaded', () => {
        let site = { data: {}, layers: [] };
        try { site = JSON.parse($('#site-data').textContent); } catch (e) { /* page still works without it */ }
        Portfolio.site = site;

        renderSecretCount();
        initMisc();
        initReveal();
        initNavigation();
        initKonami();
        initTux();

        runBoot(site, () => {
            root.classList.add('ready');
            document.dispatchEvent(new Event('portfolio:ready'));
            typeHero();
            initLayers();
        });
    });
})();
