/* core.js — page behaviour: theme, boot screen, smooth scrolling, section tracking, the depth
   gauge, navigation, reveals, secrets, toasts and Tux's speech bubble. Loaded in <head> (not
   deferred) so the theme and the `js` / `booting` classes land before first paint. Motion lives in
   fx.js, canvases in scenes.js, and Tux himself in tux.js. */

(function () {
    const root = document.documentElement;
    root.classList.add('js');

    const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const finePointer = window.matchMedia('(pointer: fine)').matches;
    const $ = (sel, ctx = document) => ctx.querySelector(sel);
    const $$ = (sel, ctx = document) => Array.from(ctx.querySelectorAll(sel));
    const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));

    // Storage can throw (private mode, blocked cookies), so every access is guarded.
    const storage = (area) => ({
        get(key) { try { return window[area].getItem(key); } catch (e) { return null; } },
        set(key, value) { try { window[area].setItem(key, value); } catch (e) { /* ignore */ } },
    });
    const local = storage('localStorage');
    const session = storage('sessionStorage');

    /* ---------- How much 3D this device gets ----------
       'full'; 'light': no shadows, fewer pixels; 'flat': the drawings and lists that are already in the page, and
       no 3D code downloaded. The visitor's own choice wins. Otherwise a weak device starts lower, and 3d/stage.js
       calls lower() when the frames really are slow. That is kept for this visit only: a busy moment is not a verdict. */
    const scene3d = (() => {
        // What draws the 3D here: '' if nothing can, 'cpu' if the processor would have to, else 'gpu'.
        const drawnBy = () => {
            try {
                const gl = document.createElement('canvas').getContext('webgl2');
                if (!gl) return '';
                const names = gl.getExtension('WEBGL_debug_renderer_info'), free = gl.getExtension('WEBGL_lose_context');
                const name = String(gl.getParameter(names ? names.UNMASKED_RENDERER_WEBGL : gl.RENDERER));
                if (free) free.loseContext();
                return /swiftshader|llvmpipe|softpipe|software|basic render/i.test(name) ? 'cpu' : 'gpu';
            } catch (e) { return ''; }
        };
        const saver = !!(navigator.connection && navigator.connection.saveData);
        const weak = (navigator.deviceMemory || 8) <= 2 || (navigator.hardwareConcurrency || 8) <= 2;
        let now = null, gl = null;
        function first() {
            const wish = local.get('scene'), before = session.get('scene');
            // With 3D asked for by name, it never goes lower than light.
            if (wish === '3d') return before || weak ? 'light' : 'full';
            if (wish === 'flat' || saver || gl === 'cpu') return 'flat';
            return before || (weak ? 'light' : 'full');
        }
        const set = (level) => { now = level; root.dataset.scene = level; };
        const api = {
            get able() { if (gl === null) gl = reduceMotion ? '' : drawnBy(); return !!gl; },
            get level() { if (!now) set(api.able ? first() : 'flat'); return now; },
            get flat() { return api.level === 'flat'; },
            lower() {
                const next = api.level === 'full' ? 'light' : 'flat';
                if (next === now || (next === 'flat' && local.get('scene') === '3d')) return;
                session.set('scene', next);
                set(next);
                document.dispatchEvent(new Event('portfolio:scene'));
                if (next === 'flat') toast('Switched to the <b>simple view</b>: the 3D was too slow on this device. The <b>3D</b> button at the top brings it back.', 8000);
            },
            choose(wish) {
                local.set('scene', wish);
                session.set('scene', '');
                if (wish === '3d') { location.reload(); return; }
                set('flat');
                document.dispatchEvent(new Event('portfolio:scene'));
            },
        };
        return api;
    })();

    function initScene3d() {
        const btn = $('#scene-toggle');
        if (!btn || !scene3d.able) return;
        const show = () => btn.setAttribute('aria-pressed', String(!scene3d.flat));
        btn.hidden = false;
        show();
        document.addEventListener('portfolio:scene', show);
        btn.addEventListener('click', () => scene3d.choose(scene3d.flat ? '3d' : 'flat'));
    }

    /* ---------- Theme: saved choice, else the OS preference ---------- */
    const savedTheme = local.get('theme');
    const systemLight = window.matchMedia('(prefers-color-scheme: light)').matches;
    root.dataset.theme = savedTheme || (systemLight ? 'light' : 'dark');

    // Section ids from the previous design, so old deep links still land somewhere sensible.
    const HASH_ALIASES = { shell: 'home', userspace: 'work', services: 'work', kernel: 'stack', bios: 'about', hardware: 'contact' };
    const initialHash = location.hash.slice(1);
    if (HASH_ALIASES[initialHash]) history.replaceState(null, '', `#${HASH_ALIASES[initialHash]}`);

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
        fish: { label: 'well fed', hint: 'Fish swim past now and then. Tux is always hungry.' },
        flyer: { label: 'frequent flyer', hint: "Penguins can't fly. Unless someone throws them." },
        shelf: { label: 'every room', hint: 'Every project has a room inside the iceberg. Visit all of them.' },
        band: { label: 'the whole set', hint: 'The DJ on the iceberg knows three songs. Hear them all.' },
        diver: { label: 'no pushing', hint: 'Somebody on the diving board needs encouragement.' },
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
    function toast(html, ms = 3800) {
        const box = $('#toasts');
        if (!box) return;
        const el = document.createElement('div');
        el.className = 'toast';
        el.innerHTML = html;
        el.style.animationDuration = `${ms - 200}ms`;
        box.appendChild(el);
        setTimeout(() => el.remove(), ms);
    }

    /* ---------- Mail ---------- */
    // A mailto link does nothing when no mail app is set up (common with web mail on Windows),
    // so if the page still has focus shortly after the handoff, offer web mail instead.
    function webMailLinks(email, subject = '') {
        const to = encodeURIComponent(email), su = encodeURIComponent(subject);
        const link = (href, label) => `<a href="${href}" target="_blank" rel="noopener">${label}</a>`;
        return `${link(`https://mail.google.com/mail/?view=cm&fs=1&to=${to}&su=${su}`, 'Gmail')} · ${link(`https://outlook.live.com/mail/0/deeplink/compose?to=${to}&subject=${su}`, 'Outlook')}`;
    }

    function watchMailHandoff(email, subject = '') {
        let left = false;
        const away = () => { left = true; };
        window.addEventListener('blur', away);
        document.addEventListener('visibilitychange', away);
        setTimeout(() => {
            window.removeEventListener('blur', away);
            document.removeEventListener('visibilitychange', away);
            if (!left) toast(`No mail app opened? Write to <b>${email}</b> in ${webMailLinks(email, subject)}`, 9000);
        }, 1500);
    }

    // Call inside the click itself: browsers drop a mailto launched later from a timer.
    function openMail(email, subject = '') {
        location.href = `mailto:${email}${subject ? `?subject=${encodeURIComponent(subject)}` : ''}`;
        watchMailHandoff(email, subject);
    }

    /* ---------- Boot screen (first visit only, about 3s, skippable, offers the sound) ---------- */
    function runBoot(site, done) {
        const boot = $('#boot');
        const log = $('#boot-log');
        const count = $('#boot-count');
        const bar = $('#boot-bar');
        const bootTux = $('#boot-tux');
        if (!firstVisit || !boot || !log) { done(); return; }

        const d = site.data;
        const modules = Object.values(d.skills || {}).reduce((n, list) => n + list.length, 0);
        const lines = [
            'Waking up Tux',
            'Chipping the ice off the surface',
            `Freezing ${(d.projects || []).length} projects for display`,
            `Pressure-testing ${modules} skills`,
            'Flooding the abyss',
        ];

        const duration = 1300;
        const t0 = performance.now();
        let finished = false;
        let shown = 0;
        let raf;
        const events = ['keydown', 'pointerdown', 'wheel', 'touchstart'];
        const skip = (e) => { if (!e.target.closest || !e.target.closest('#boot-sound')) finish(); };

        function finish() {
            if (finished) return;
            finished = true;
            cancelAnimationFrame(raf);
            events.forEach(ev => window.removeEventListener(ev, skip));
            session.set('booted', '1');
            if (count) count.textContent = '100';
            boot.classList.add('done');
            // Start the hero entrance while the curtain lifts.
            setTimeout(done, 250);
            setTimeout(() => root.classList.remove('booting'), 1000);
        }

        function tick(now) {
            const t = clamp((now - t0) / duration, 0, 1);
            const eased = 1 - Math.pow(1 - t, 3);
            if (count) count.textContent = String(Math.round(eased * 100)).padStart(3, '0');
            if (bar) bar.style.transform = `scaleX(${eased})`;
            if (bootTux) bootTux.style.left = `${eased * 100}%`;
            while (shown < lines.length && t >= shown / lines.length) {
                const row = document.createElement('div');
                row.innerHTML = `<b>[ OK ]</b> <span>${lines[shown++]}</span>`;
                log.appendChild(row);
            }
            if (t < 1) raf = requestAnimationFrame(tick);
            else setTimeout(finish, isHome() ? 1900 : 180); // on the landing page, long enough to choose the sound
        }

        const loud = $('#boot-sound');
        if (loud) loud.addEventListener('click', () => { window.Portfolio.sound.set(true); finish(); });
        events.forEach(ev => window.addEventListener(ev, skip, { passive: true }));
        raf = requestAnimationFrame(tick);
    }

    /* ---------- Smooth scrolling ----------
       Wheel input eases toward a target instead of jumping. The page still scrolls natively,
       so sticky sections, anchors, find-in-page and keyboard scrolling all keep working. */
    const scroller = { target: 0, current: 0, running: false, enabled: false };

    function scrollMax() {
        return Math.max(0, root.scrollHeight - window.innerHeight);
    }

    function scrollStep() {
        const diff = scroller.target - scroller.current;
        if (Math.abs(diff) < 0.5) {
            scroller.current = scroller.target;
            window.scrollTo(0, scroller.current);
            scroller.running = false;
            return;
        }
        scroller.current += diff * 0.1;
        window.scrollTo(0, scroller.current);
        requestAnimationFrame(scrollStep);
    }

    function startScroll() {
        if (scroller.running) return;
        scroller.running = true;
        scroller.current = window.scrollY;
        requestAnimationFrame(scrollStep);
    }

    // Wheel events over something that scrolls on its own (the shell, a code block) belong to it.
    function ownScroller(el, dy) {
        for (; el && el !== document.body && el !== root; el = el.parentElement) {
            const style = getComputedStyle(el);
            if (!/(auto|scroll)/.test(style.overflowY) || el.scrollHeight <= el.clientHeight) continue;
            if (dy < 0 ? el.scrollTop > 0 : el.scrollTop + el.clientHeight < el.scrollHeight - 1) return true;
        }
        return false;
    }

    function initSmoothScroll() {
        if (reduceMotion || !finePointer) return;
        scroller.enabled = true;
        root.classList.add('smooth-scroll');
        scroller.target = scroller.current = window.scrollY;

        window.addEventListener('wheel', e => {
            if (e.ctrlKey || e.defaultPrevented || document.body.classList.contains('menu-open')) return;
            let dy = e.deltaY;
            if (e.deltaMode === 1) dy *= 32;
            else if (e.deltaMode === 2) dy *= window.innerHeight;
            if (Math.abs(e.deltaX) > Math.abs(dy) || ownScroller(e.target, dy)) return;
            e.preventDefault();
            if (!scroller.running) scroller.target = window.scrollY;
            scroller.target = clamp(scroller.target + dy, 0, scrollMax());
            startScroll();
        }, { passive: false });

        // Keyboard, scrollbar drags and anchor jumps move the page directly; follow them.
        window.addEventListener('scroll', () => {
            if (!scroller.running) scroller.target = scroller.current = window.scrollY;
        }, { passive: true });
    }

    function smoothScrollTo(y) {
        y = clamp(y, 0, scrollMax());
        if (reduceMotion) { window.scrollTo(0, y); return; }
        if (scroller.enabled) {
            scroller.target = y;
            startScroll();
            return;
        }
        window.scrollTo({ top: y, behavior: 'smooth' });
    }

    /* ---------- Sections ---------- */
    let currentLayer = 0;

    const sectionTop = (el) => el.getBoundingClientRect().top + window.scrollY;

    function goTo(id) {
        id = HASH_ALIASES[id] || id;
        const el = document.getElementById(id);
        if (el && isHome()) {
            closeMenu();
            smoothScrollTo(id === 'home' ? 0 : sectionTop(el));
            history.replaceState(null, '', id === 'home' ? location.pathname : `#${id}`);
        } else {
            location.href = id === 'home' ? '/' : `/#${id}`;
        }
    }

    function initSections() {
        const layers = $$('.layer[data-layer]');
        const links = $$('[data-layer-link]');
        const path = $('#sb-path');
        const pod = $('#pod-zone');
        if (!layers.length) return;

        const setActive = (section) => {
            const n = section.dataset.layer;
            const changed = document.body.dataset.layer !== n;
            document.body.dataset.layer = n;
            links.forEach(a => a.classList.toggle('active', a.dataset.layerLink === n));
            if (path && section.dataset.path) path.textContent = section.dataset.path;
            const meta = (Portfolio.site.layers || [])[Number(n)];
            if (pod && meta && isHome()) pod.textContent = meta.zone;
            currentLayer = Number(n);
            Portfolio.currentLayer = currentLayer;
            if (changed) document.dispatchEvent(new CustomEvent('layerchange', { detail: currentLayer }));
            layerHint(currentLayer);
        };

        setActive(layers[0]);
        if ('IntersectionObserver' in window && layers.length > 1) {
            const io = new IntersectionObserver(entries => {
                entries.forEach(entry => { if (entry.isIntersecting) setActive(entry.target); });
            }, { rootMargin: '-45% 0px -54% 0px' });
            layers.forEach(l => io.observe(l));
        }
    }

    function initReveal() {
        const items = $$('.reveal, [data-split]');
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

    /* ---------- Depth gauge: metres below the surface, from where the middle of the screen is ---------- */
    function initDepth() {
        const readout = $('#depth-readout');
        const podDepth = $('#pod-depth');
        const rail = $('.rail-line');
        let tops = [];
        let lastY = window.scrollY;
        let ticking = false;

        const measure = () => {
            tops = $$('.layer[data-layer]').map(l => l.getBoundingClientRect().top + window.scrollY);
        };

        const update = () => {
            ticking = false;
            root.classList.toggle('scrolled', window.scrollY > window.innerHeight * 0.6);
            root.classList.toggle('moved', window.scrollY > 40);
            const layers = Portfolio.site.layers || [];
            if (!isHome() || tops.length !== layers.length || !layers.length) return;
            // The probe point eases from the top of the screen to its middle over the first screenful,
            // so the gauge reads 0 m at the surface.
            const y = window.scrollY + window.innerHeight * 0.5 * Math.min(1, window.scrollY / window.innerHeight);
            let i = 0;
            while (i < tops.length - 1 && y >= tops[i + 1]) i++;
            const next = Math.min(i + 1, tops.length - 1);
            const t = next === i ? 0 : clamp((y - tops[i]) / ((tops[next] - tops[i]) || 1), 0, 1);
            const metres = Math.round(layers[i].depth + (layers[next].depth - layers[i].depth) * t);
            const label = metres ? `−${metres.toLocaleString('en-US')}` : '0';
            if (readout) readout.textContent = label;
            if (podDepth) podDepth.textContent = label;
            if (rail) {
                rail.style.setProperty('--rp', `${(((i + t) / Math.max(1, layers.length - 1)) * 100).toFixed(2)}%`);
                // The little Tux leans into the direction you're swimming.
                rail.style.setProperty('--rr', `${clamp((window.scrollY - lastY) * 1.5, -40, 40).toFixed(1)}deg`);
            }
            lastY = window.scrollY;
        };

        const refresh = () => { measure(); update(); };
        refresh();
        window.addEventListener('resize', refresh);
        window.addEventListener('load', refresh);
        if (document.fonts) document.fonts.ready.then(refresh);
        // fx.js announces layout changes (the pinned work section changes the page height).
        document.addEventListener('portfolio:layout', refresh);
        window.addEventListener('scroll', () => {
            if (!ticking) { ticking = true; requestAnimationFrame(update); }
        }, { passive: true });
    }

    /* ---------- Mobile menu ---------- */
    function openMenu() {
        const menu = $('#menu');
        if (!menu) return;
        menu.hidden = false;
        requestAnimationFrame(() => document.body.classList.add('menu-open'));
        $('#menu-toggle').setAttribute('aria-expanded', 'true');
    }

    function closeMenu() {
        if (!document.body.classList.contains('menu-open')) return;
        document.body.classList.remove('menu-open');
        const toggle = $('#menu-toggle');
        toggle.setAttribute('aria-expanded', 'false');
        setTimeout(() => { if (!document.body.classList.contains('menu-open')) $('#menu').hidden = true; }, 800);
    }

    function initMenu() {
        const toggle = $('#menu-toggle');
        if (!toggle) return;
        toggle.addEventListener('click', () => (document.body.classList.contains('menu-open') ? closeMenu() : openMenu()));
        document.addEventListener('keydown', e => { if (e.key === 'Escape') closeMenu(); });
        window.addEventListener('resize', () => { if (window.innerWidth > 900) closeMenu(); });
    }

    /* ---------- Theme switch: the new theme spreads out from the button ---------- */
    function initTheme() {
        const btn = $('#theme-toggle');
        if (!btn) return;
        btn.addEventListener('click', e => {
            const next = root.dataset.theme === 'dark' ? 'light' : 'dark';
            const apply = () => { root.dataset.theme = next; local.set('theme', next); };
            if (!document.startViewTransition || reduceMotion) { apply(); return; }

            const r = btn.getBoundingClientRect();
            const x = e.clientX || r.left + r.width / 2;
            const y = e.clientY || r.top + r.height / 2;
            const radius = Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y));
            root.classList.add('theme-switching');
            const vt = document.startViewTransition(apply);
            vt.ready.then(() => {
                root.animate(
                    { clipPath: [`circle(0 at ${x}px ${y}px)`, `circle(${radius}px at ${x}px ${y}px)`] },
                    { duration: 750, easing: 'cubic-bezier(.7, 0, .2, 1)', pseudoElement: '::view-transition-new(root)' },
                );
            }).catch(() => { /* transition skipped */ });
            vt.finished.finally(() => root.classList.remove('theme-switching'));
        });
    }

    /* ---------- Navigation ---------- */
    function initNavigation() {
        document.addEventListener('click', e => {
            const link = e.target.closest('a[href*="#"]');
            if (!link || e.metaKey || e.ctrlKey || e.shiftKey || e.button > 0) return;
            const url = new URL(link.href, location.href);
            if (url.pathname !== location.pathname || !isHome()) {
                closeMenu();
                return;
            }
            const id = url.hash.slice(1);
            if (!id || !document.getElementById(HASH_ALIASES[id] || id)) return;
            e.preventDefault();
            goTo(id);
        });

        // Whole cards and htop rows are clickable; the title link keeps keyboard access.
        document.addEventListener('click', e => {
            const card = e.target.closest('[data-href]');
            if (!card || e.target.closest('a, button') || window.getSelection().toString()) return;
            location.href = card.dataset.href;
        });

        // vim-style section hopping: j = next section, k = previous.
        document.addEventListener('keydown', e => {
            if (!isHome() || typing(e.target) || e.metaKey || e.ctrlKey || e.altKey) return;
            if (e.key !== 'j' && e.key !== 'k') return;
            const layers = Portfolio.site.layers;
            const next = visibleLayer() + (e.key === 'j' ? 1 : -1);
            if (layers[next]) goTo(layers[next].id);
        });

        // Specimen files: ← / → flip between projects.
        const prev = $('.case-prev');
        const next = $('.next-big');
        if (prev && next) {
            document.addEventListener('keydown', e => {
                if (typing(e.target) || e.metaKey || e.ctrlKey || e.altKey) return;
                if (e.key === 'ArrowLeft') location.href = prev.href;
                if (e.key === 'ArrowRight') location.href = next.href;
            });
        }
    }

    /* ---------- Small page wiring ---------- */
    function initMisc() {
        const year = $('#year');
        if (year) year.textContent = new Date().getFullYear();

        // Plain mailto links get the same web-mail fallback.
        document.addEventListener('click', e => {
            const a = e.target.closest('a[href^="mailto:"]');
            if (!a || e.defaultPrevented) return;
            const url = new URL(a.href);
            watchMailHandoff(decodeURIComponent(url.pathname), url.searchParams.get('subject') || '');
        });

        document.addEventListener('click', e => {
            const btn = e.target.closest('[data-copy]');
            if (!btn) return;
            const value = btn.dataset.copy;
            if (navigator.clipboard) {
                navigator.clipboard.writeText(value).then(
                    () => toast(`copied <b>${value}</b> to the clipboard`),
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
                document.dispatchEvent(new Event('portfolio:konami'));
            }
        });
    }

    /* ---------- Tux ---------- */
    const LAYER_HINTS = [
        "Hi, I'm Tux! That lot on the ice run this website. I'm the one with the plan. Scroll down.",
        'Nine projects, nine rooms, one small staff. Press the buttons and watch them cope.',
        'Those towers are his skills. Please do not touch the waiters. Or do.',
        "Midnight zone. You can dress up the specimen, and swing my human's badge.",
        'The bottom of the stack, and the post office. We fire the mail. From a cannon.',
    ];
    // Without the 3D scenes there is no small staff to talk about.
    const PLAIN_HINTS = [
        "Hi, I'm Tux! I keep this website afloat. Scroll down and follow me into the deep.",
        'Nine projects. The buttons work, so press them.',
        'Every skill here names the projects that used it. No decoration, only evidence.',
        "Midnight zone. That is my human's field guide entry.",
        'The bottom of the stack. If you made it this far, say hello.',
    ];
    const POKE_HINTS = [
        'Drag me and let go. I dare you.',
        'Fish swim past sometimes. Click one and I\'ll catch it.',
        'Press <code>j</code> / <code>k</code> to hop between zones.',
        'Press <code>`</code> for a real shell. Try <code>tuxsay</code>.',
        'Ever tried <code>cat /dev/coffee</code> in the shell?',
        'The Konami code still works down here.',
        'The fish counter up top counts secrets. Click it for clues.',
    ];
    const shownHints = new Set();
    let bubbleTimer, dismissBubble;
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

        // The bubble covers content, so scrolling on dismisses it: at once on a small screen, after there
        // was time to read it on a large one.
        window.removeEventListener('scroll', dismissBubble);
        const small = window.innerWidth < 760, from = window.scrollY, since = performance.now();
        dismissBubble = () => {
            if (Math.abs(window.scrollY - from) < (small ? 60 : 200) || (!small && performance.now() - since < 2500)) return;
            bubble.classList.remove('show');
            window.removeEventListener('scroll', dismissBubble);
        };
        window.addEventListener('scroll', dismissBubble, { passive: true });
    }

    // Wide enough for Tux's bubble beside the content. The same width as in style.css (.tux-bubble).
    const hasMargin = () => window.matchMedia('(min-width: 1480px)').matches;

    function layerHint(n) {
        if (!isHome() || shownHints.has(n) || !LAYER_HINTS[n]) return;
        // Down the page a bubble needs a margin of its own; without one it would cover the content. In the iceberg
        // it has room below the rooms.
        if (n !== 0 && !hasMargin() && !(n === 1 && root.classList.contains('berg-on'))) return;
        shownHints.add(n);
        // The first hint waits for the hero to settle.
        setTimeout(() => tuxSay(($('[data-stage].is-flat') ? PLAIN_HINTS : LAYER_HINTS)[n]), n === 0 ? 3200 : 600);
    }

    // Tux's next hint, used when he's poked (tux.js); the fifth poke unlocks a secret.
    function pokeTux() {
        pokes++;
        if (pokes === 5) {
            unlock('tux');
            tuxSay("OK OK, you found me. Here's a real tip: the shell has tab completion.");
            return;
        }
        tuxSay(POKE_HINTS[(pokes - 1) % POKE_HINTS.length]);
    }

    function initTux() {
        if (!$('#tux')) return;

        if (document.body.classList.contains('page-case')) {
            if (hasMargin()) setTimeout(() => tuxSay(`${$('[data-stage].is-flat') ? 'The buttons work.' : 'This room is staffed. Barely.'} Press <kbd>←</kbd> <kbd>→</kbd> for the next ${$('[data-stage].is-flat') ? 'project' : 'one'}.`), 1800);
        } else if (document.body.classList.contains('page-panic')) {
            setTimeout(() => tuxSay("I think we drifted off the map. Let's swim back to the surface."), 1200);
        }
    }

    // The section under the middle of the viewport, measured now (the observer can lag behind jumps).
    function visibleLayer() {
        const mid = window.innerHeight / 2;
        const hit = $$('.layer[data-layer]').find(l => {
            const r = l.getBoundingClientRect();
            return r.top <= mid && r.bottom >= mid;
        });
        return hit ? Number(hit.dataset.layer) : currentLayer;
    }

    window.Portfolio = {
        SECRETS, unlock, foundSecrets, toast, openMail, webMailLinks, tuxSay, pokeTux, goTo, smoothScrollTo, visibleLayer, reduceMotion, finePointer, scene3d,
        storage: { local, session }, currentLayer: 0, site: null, startedAt: Date.now(),
    };

    document.addEventListener('DOMContentLoaded', () => {
        let site = { data: {}, layers: [] };
        try { site = JSON.parse($('#site-data').textContent); } catch (e) { /* page still works without it */ }
        Portfolio.site = site;

        renderSecretCount();
        initMisc();
        initTheme();
        initScene3d();
        initMenu();
        initNavigation();
        initDepth();
        initSmoothScroll();
        initKonami();
        initTux();

        runBoot(site, () => {
            root.classList.add('ready');
            document.dispatchEvent(new Event('portfolio:ready'));
            initReveal();
            initSections();
            // A deep link is resolved after layout settles (the pinned work section changes heights).
            const hash = location.hash.slice(1);
            if (hash && isHome() && document.getElementById(hash)) {
                setTimeout(() => window.scrollTo(0, sectionTop(document.getElementById(hash))), 60);
            }
        });
    });
})();
