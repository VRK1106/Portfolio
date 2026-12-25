/* sound.js — every sound on the site, made on the spot with Web Audio: no files to download.
   Nothing plays until the visitor turns sound on (the boot screen, the ♪ button, the DJ on the
   iceberg, or the M key); the choice is remembered. Effects: Portfolio.sound.play('squawk').
   The band plays three short tunes in a loop and gets muffled as you go deeper. */

(function () {
    const P = window.Portfolio;
    const { local } = P.storage;
    const AC = window.AudioContext || window.webkitAudioContext;
    let ac = null, master, sfx, band, muffle, noise;
    let on = false, wanted = local.get('sound') === 'on';

    /* ---------- Plumbing ---------- */
    function build() {
        ac = new AC();
        const squash = ac.createDynamicsCompressor();
        squash.threshold.value = -14;
        master = ac.createGain();
        master.gain.value = 0;
        sfx = ac.createGain();
        sfx.gain.value = 0.55;
        band = ac.createGain();
        band.gain.value = 0.3;
        muffle = ac.createBiquadFilter();
        muffle.type = 'lowpass';
        muffle.frequency.value = 9000;
        // A little echo gives the ice cave its size.
        const echo = ac.createDelay(1), feedback = ac.createGain(), wet = ac.createGain();
        echo.delayTime.value = 0.27; feedback.gain.value = 0.28; wet.gain.value = 0.16;
        band.connect(muffle).connect(master);
        sfx.connect(master);
        muffle.connect(echo); sfx.connect(echo);
        echo.connect(feedback).connect(echo);
        echo.connect(wet).connect(master);
        master.connect(squash).connect(ac.destination);

        noise = ac.createBuffer(1, ac.sampleRate, ac.sampleRate);
        const data = noise.getChannelData(0);
        for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    }

    // One note: { f, to, t, len, type, vol, attack, out, vib }. Frequencies in Hz, times in seconds.
    function tone({ f, to, at = 0, len = 0.2, type = 'sine', vol = 0.3, attack = 0.005, out = sfx, vib = 0, when }) {
        const t = when ?? ac.currentTime + at;
        const o = ac.createOscillator(), g = ac.createGain();
        o.type = type;
        o.frequency.setValueAtTime(Math.max(20, f), t);
        if (to) o.frequency.exponentialRampToValueAtTime(Math.max(20, to), t + len);
        if (vib) {
            const l = ac.createOscillator(), d = ac.createGain();
            l.frequency.value = vib; d.gain.value = f * 0.06;
            l.connect(d).connect(o.frequency);
            l.start(t); l.stop(t + len + 0.05);
        }
        g.gain.setValueAtTime(0.0001, t);
        g.gain.exponentialRampToValueAtTime(vol, t + attack);
        g.gain.exponentialRampToValueAtTime(0.0001, t + len);
        o.connect(g).connect(out);
        o.start(t); o.stop(t + len + 0.05);
    }
    // A burst of filtered noise: { f, to, q, len, vol, kind }.
    function hiss({ f = 2000, to, q = 1, at = 0, len = 0.15, vol = 0.3, kind = 'bandpass', attack = 0.004, out = sfx, when }) {
        const t = when ?? ac.currentTime + at;
        const s = ac.createBufferSource(), b = ac.createBiquadFilter(), g = ac.createGain();
        s.buffer = noise; s.loop = true;
        b.type = kind; b.Q.value = q;
        b.frequency.setValueAtTime(f, t);
        if (to) b.frequency.exponentialRampToValueAtTime(to, t + len);
        g.gain.setValueAtTime(0.0001, t);
        g.gain.exponentialRampToValueAtTime(vol, t + attack);
        g.gain.exponentialRampToValueAtTime(0.0001, t + len);
        s.connect(b).connect(g).connect(out);
        s.start(t, Math.random() * 0.5); s.stop(t + len + 0.05);
    }

    /* ---------- Effects: p is pitch (1 = normal), v is volume (1 = normal) ---------- */
    const SFX = {
        click: (p, v) => { tone({ f: 620 * p, to: 380 * p, len: 0.06, type: 'triangle', vol: 0.25 * v }); },
        tick: (p, v) => { tone({ f: 1500 * p, len: 0.03, type: 'square', vol: 0.05 * v }); },
        pop: (p, v) => { tone({ f: 300 * p, to: 900 * p, len: 0.09, vol: 0.35 * v }); },
        // A penguin: two reedy syllables that crack upward.
        squawk: (p, v) => {
            const q = p * (0.9 + Math.random() * 0.25);
            tone({ f: 340 * q, to: 520 * q, len: 0.09, type: 'sawtooth', vol: 0.13 * v, vib: 38 });
            tone({ f: 560 * q, to: 300 * q, at: 0.1, len: 0.15, type: 'sawtooth', vol: 0.15 * v, vib: 31 });
            hiss({ f: 1700 * q, at: 0.1, len: 0.12, q: 4, vol: 0.12 * v });
        },
        honk: (p, v) => { [0, 0.02].forEach(d => tone({ f: (190 + d * 300) * p, to: 165 * p, len: 0.42, type: 'sawtooth', vol: 0.18 * v, attack: 0.03, vib: 7 })); },
        hop: (p, v) => { tone({ f: 260 * p, to: 620 * p, len: 0.14, type: 'triangle', vol: 0.25 * v }); },
        boing: (p, v) => { tone({ f: 170 * p, to: 420 * p, len: 0.38, type: 'triangle', vol: 0.32 * v, vib: 17 }); },
        bonk: (p, v) => { tone({ f: 420 * p, to: 110 * p, len: 0.16, type: 'triangle', vol: 0.5 * v }); hiss({ f: 900, len: 0.05, vol: 0.25 * v }); },
        thud: (p, v) => { tone({ f: 130 * p, to: 42, len: 0.24, vol: 0.6 * v }); hiss({ f: 260, len: 0.1, vol: 0.3 * v, kind: 'lowpass' }); },
        clack: (p, v) => { tone({ f: 900 * p, to: 500 * p, len: 0.05, type: 'square', vol: 0.09 * v }); hiss({ f: 2600, len: 0.04, vol: 0.2 * v }); },
        whoosh: (p, v) => { hiss({ f: 380 * p, to: 2200 * p, len: 0.36, q: 0.9, vol: 0.3 * v, attack: 0.12 }); },
        slide: (p, v) => { hiss({ f: 3200 * p, to: 900 * p, len: 0.6, q: 1.6, vol: 0.18 * v, attack: 0.05 }); },
        throw: (p, v) => { hiss({ f: 700 * p, to: 2600 * p, len: 0.2, q: 1.3, vol: 0.26 * v, attack: 0.05 }); },
        splat: (p, v) => { hiss({ f: 1500 * p, to: 300, len: 0.2, q: 0.7, vol: 0.5 * v }); tone({ f: 210 * p, to: 80, len: 0.12, vol: 0.35 * v }); },
        splash: (p, v) => { hiss({ f: 900 * p, to: 3600, len: 0.6, q: 0.5, vol: 0.4 * v, attack: 0.02 }); [0.1, 0.19, 0.3].forEach((d, i) => tone({ f: (420 + i * 210) * p, to: (820 + i * 260) * p, at: d, len: 0.1, vol: 0.16 * v })); },
        bubble: (p, v) => { [0, 0.07, 0.15].forEach((d, i) => tone({ f: (320 + i * 130) * p, to: (680 + i * 220) * p, at: d, len: 0.08, vol: 0.18 * v })); },
        ding: (p, v) => { tone({ f: 1046 * p, len: 0.7, vol: 0.24 * v }); tone({ f: 2093 * p, len: 0.4, vol: 0.08 * v }); },
        coin: (p, v) => { tone({ f: 988 * p, len: 0.08, type: 'square', vol: 0.1 * v }); tone({ f: 1319 * p, at: 0.08, len: 0.36, type: 'square', vol: 0.1 * v }); },
        yes: (p, v) => { [523, 659, 784].forEach((f, i) => tone({ f: f * p, at: i * 0.08, len: 0.22, type: 'triangle', vol: 0.26 * v })); },
        no: (p, v) => { [233, 185].forEach((f, i) => tone({ f: f * p, at: i * 0.17, len: 0.2, type: 'sawtooth', vol: 0.15 * v })); },
        alarm: (p, v) => { [0, 0.24, 0.48].forEach(d => { tone({ f: 880 * p, at: d, len: 0.11, type: 'square', vol: 0.11 * v }); tone({ f: 660 * p, at: d + 0.12, len: 0.11, type: 'square', vol: 0.11 * v }); }); },
        tada: (p, v) => { [[523, 0], [523, 0.12], [523, 0.2], [698, 0.3], [880, 0.3], [1046, 0.3]].forEach(([f, d]) => tone({ f: f * p, at: d, len: d < 0.3 ? 0.1 : 0.8, type: 'sawtooth', vol: 0.1 * v, attack: 0.012 })); hiss({ f: 7000, at: 0.3, len: 0.7, q: 0.4, vol: 0.12 * v, kind: 'highpass' }); },
        womp: (p, v) => { [311, 293, 277, 233].forEach((f, i) => tone({ f: f * p, to: f * p * 0.96, at: i * 0.24, len: i === 3 ? 0.7 : 0.22, type: 'sawtooth', vol: 0.13 * v, attack: 0.02, vib: i === 3 ? 6 : 0 })); },
        car: (p, v) => { tone({ f: 68 * p, to: 120 * p, len: 0.6, type: 'sawtooth', vol: 0.16 * v, attack: 0.06, vib: 24 }); hiss({ f: 220, len: 0.5, vol: 0.14 * v, kind: 'lowpass', attack: 0.08 }); },
        beep: (p, v) => { [0, 0.16].forEach(d => tone({ f: 440 * p, at: d, len: 0.11, type: 'square', vol: 0.09 * v })); },
        gate: (p, v) => { tone({ f: 210 * p, to: 330 * p, len: 0.42, type: 'triangle', vol: 0.18 * v, vib: 26 }); },
        paper: (p, v) => { hiss({ f: 4200 * p, to: 2300, len: 0.13, q: 0.8, vol: 0.22 * v }); hiss({ f: 5200 * p, at: 0.09, len: 0.08, q: 0.8, vol: 0.16 * v }); },
        stamp: (p, v) => { tone({ f: 170 * p, to: 60, len: 0.13, vol: 0.6 * v }); hiss({ f: 1400, len: 0.05, vol: 0.32 * v }); },
        key: (p, v) => { hiss({ f: (2300 + Math.random() * 900) * p, len: 0.035, q: 2, vol: 0.32 * v }); tone({ f: 240 * p, len: 0.03, vol: 0.13 * v }); },
        lock: (p, v) => { [0, 0.09].forEach(d => { tone({ f: (380 - d * 1500) * p, to: 140, at: d, len: 0.07, type: 'square', vol: 0.12 * v }); hiss({ f: 1700, at: d, len: 0.04, vol: 0.22 * v }); }); },
        unlock: (p, v) => { [0, 0.09, 0.18].forEach((d, i) => tone({ f: (300 + i * 170) * p, at: d, len: 0.07, type: 'square', vol: 0.09 * v })); tone({ f: 90, to: 60, at: 0.28, len: 0.4, vol: 0.3 * v }); },
        cannon: (p, v) => { tone({ f: 150 * p, to: 30, len: 0.55, vol: 0.9 * v }); hiss({ f: 700, to: 90, len: 0.5, vol: 0.6 * v, kind: 'lowpass' }); },
        chomp: (p, v) => { [0, 0.11].forEach(d => { hiss({ f: 1100 * p, at: d, len: 0.05, vol: 0.38 * v }); tone({ f: 200 * p, to: 110, at: d, len: 0.06, vol: 0.3 * v }); }); },
        snore: (p, v) => { hiss({ f: 170 * p, to: 330 * p, len: 0.9, q: 5, vol: 0.55 * v, attack: 0.4 }); hiss({ f: 700 * p, at: 1, len: 0.6, q: 7, vol: 0.12 * v, attack: 0.2 }); },
        reel: (p, v) => { for (let i = 0; i < 9; i++) hiss({ f: 3000 * p, at: i * 0.05, len: 0.02, q: 3, vol: 0.2 * v }); },
        cheer: (p, v) => { for (let i = 0; i < 7; i++) { const d = Math.random() * 0.5, q = p * (0.8 + Math.random() * 0.7); tone({ f: 420 * q, to: 640 * q, at: d, len: 0.14, type: 'sawtooth', vol: 0.05 * v, vib: 30 }); tone({ f: 640 * q, to: 420 * q, at: d + 0.14, len: 0.18, type: 'sawtooth', vol: 0.05 * v, vib: 30 }); } },
        crash: (p, v) => { for (let i = 0; i < 9; i++) { const d = i * 0.07 + Math.random() * 0.05; tone({ f: (150 + Math.random() * 260) * p, to: 70, at: d, len: 0.11, type: 'triangle', vol: 0.28 * v }); hiss({ f: 900 + Math.random() * 1800, at: d, len: 0.06, vol: 0.2 * v }); } },
    };

    /* ---------- The band: chords as semitones above the root, one bar each ---------- */
    const hz = (n) => 440 * Math.pow(2, (n - 69) / 12);
    const TUNES = [
        { name: 'Waddle Bossa', bpm: 118, root: 60, swing: 0.1, chords: [[0, 4, 7, 11], [9, 12, 16, 19], [2, 5, 9, 12], [7, 11, 14, 17]], lead: 'marimba', kit: 'shaker', melody: [7, null, 9, 7, null, 4, null, 2, 4, null, 7, null, 11, null, 9, null] },
        { name: 'Lo-fi Krill to Debug To', bpm: 76, root: 57, swing: 0.16, chords: [[0, 3, 7, 10], [5, 8, 12, 15], [10, 14, 17, 21], [3, 7, 10, 14]], lead: 'keys', kit: 'lofi', melody: [12, null, null, 10, null, null, 7, null, null, 10, null, null, 12, null, 15, null] },
        { name: 'The Belly-Slide Shanty', bpm: 132, root: 62, swing: 0, chords: [[0, 7, 12, 16], [0, 7, 12, 16], [5, 9, 12, 17], [7, 11, 14, 19]], lead: 'squeeze', kit: 'stomp', melody: [0, null, 4, 7, 9, 7, 4, null, 7, null, 9, 12, 7, null, 4, null] },
    ];
    let tune = Math.abs(Number(local.get('tune')) || 0) % TUNES.length, step = 0, nextAt = 0, timer = null;

    const VOICES = {
        marimba: (f, when) => { tone({ f, len: 0.42, type: 'sine', vol: 0.34, out: band, when }); tone({ f: f * 4, len: 0.08, type: 'sine', vol: 0.1, out: band, when }); },
        keys: (f, when) => { tone({ f, len: 1, type: 'triangle', vol: 0.22, attack: 0.012, out: band, when }); tone({ f: f * 2, len: 0.4, vol: 0.05, out: band, when }); },
        squeeze: (f, when) => { tone({ f, len: 0.24, type: 'square', vol: 0.08, attack: 0.02, out: band, when }); tone({ f: f * 1.006, len: 0.24, type: 'sawtooth', vol: 0.06, attack: 0.02, out: band, when }); },
    };
    const kick = (when, vol = 0.6) => tone({ f: 120, to: 42, len: 0.16, vol, out: band, when });
    const KITS = {
        shaker: (s, when) => { hiss({ f: 7000, len: 0.045, vol: s % 4 === 2 ? 0.16 : 0.08, kind: 'highpass', out: band, when }); if (s % 8 === 0 || s % 8 === 6) kick(when, 0.45); if ([3, 6, 10, 13].includes(s)) tone({ f: 1700, len: 0.04, vol: 0.1, out: band, when }); },
        lofi: (s, when) => { if (s === 0 || s === 7 || s === 10) kick(when, 0.6); if (s === 4 || s === 12) hiss({ f: 1700, len: 0.16, q: 0.6, vol: 0.26, out: band, when }); if (s % 2 === 0) hiss({ f: 8000, len: 0.03, vol: 0.07, kind: 'highpass', out: band, when }); if (s === 0) hiss({ f: 5000, len: 2.8, vol: 0.012, kind: 'highpass', out: band, when }); },
        stomp: (s, when) => { if (s % 4 === 0) { kick(when, 0.6); } if (s % 8 === 4) hiss({ f: 1200, len: 0.09, q: 0.8, vol: 0.32, out: band, when }); },
    };

    function playStep(s, bar, when) {
        const t = TUNES[tune], beat = 60 / t.bpm / 4;
        const chord = t.chords[bar % t.chords.length];
        const time = when + (s % 2 ? beat * t.swing : 0);
        KITS[t.kit](s, time);
        // Bass on the first and third beats, chords off the beat, then a tune that skips some bars.
        if (s === 0 || s === 8) tone({ f: hz(t.root - 24 + chord[s ? 2 : 0]), len: beat * 5, type: 'triangle', vol: 0.42, attack: 0.012, out: band, when: time });
        if (s === 4 || s === 11) chord.forEach((n, i) => tone({ f: hz(t.root + n - (n > 14 ? 12 : 0)), len: beat * 4, type: 'triangle', vol: 0.07, attack: 0.015, out: band, when: time + i * 0.008 }));
        const phrase = bar % 8;
        if (phrase !== 3 && phrase !== 7) {
            const n = t.melody[(s + phrase * 3) % 16];
            if (n !== null && (s + bar) % 5 !== 4) {
                // Keep the tune inside the chord on strong beats.
                const note = s % 4 === 0 ? chord[(s / 4 + phrase) % chord.length] : n;
                VOICES[t.lead](hz(t.root + 12 + (note % 17)), time);
            }
        }
    }
    function schedule() {
        const beat = 60 / TUNES[tune].bpm / 4;
        if (nextAt < ac.currentTime) nextAt = ac.currentTime + 0.05;
        while (nextAt < ac.currentTime + 0.22) {
            playStep(step % 16, Math.floor(step / 16), nextAt);
            step++;
            nextAt += beat;
        }
    }
    const startBand = () => { if (!timer) { step = 0; nextAt = ac.currentTime + 0.1; timer = setInterval(schedule, 60); } };
    const stopBand = () => { clearInterval(timer); timer = null; };

    /* ---------- On and off ---------- */
    function announce() {
        document.documentElement.classList.toggle('sound-on', on);
        document.dispatchEvent(new CustomEvent('portfolio:sound', { detail: { on, tune: TUNES[tune].name } }));
    }
    // Browsers only start audio inside a click or key press.
    function set(next) {
        if (!AC) return;
        wanted = next;
        local.set('sound', next ? 'on' : 'off');
        if (next && !ac) build();
        if (next) ac.resume();
        on = next;
        if (ac) {
            master.gain.cancelScheduledValues(ac.currentTime);
            master.gain.setTargetAtTime(on ? 0.85 : 0, ac.currentTime, 0.06);
            if (on) startBand();
            else { stopBand(); setTimeout(() => { if (!on) ac.suspend(); }, 400); }
        }
        announce();
    }
    const recent = new Map();
    P.sound = {
        get on() { return on; },
        get tune() { return TUNES[tune].name; },
        set, toggle: () => set(!on),
        next() { tune = (tune + 1) % TUNES.length; local.set('tune', String(tune)); step = 0; announce(); return TUNES[tune].name; },
        play(name, { pitch = 1, vol = 1 } = {}) {
            if (!on || !ac || ac.state !== 'running' || document.hidden || !SFX[name]) return;
            // The same sound many times in one frame would only be loud.
            const t = performance.now();
            if (t - (recent.get(name) || 0) < 45) return;
            recent.set(name, t);
            SFX[name](pitch, vol);
        },
        // 0 at the surface, 1 at the seabed.
        depth(d) { if (ac) muffle.frequency.setTargetAtTime(9000 * Math.pow(0.12, d), ac.currentTime, 0.4); },
        names: Object.keys(SFX),
        // For checks: the context and how loud the output is right now.
        probe() {
            if (!ac) return null;
            const an = ac.createAnalyser();
            master.connect(an);
            return new Promise(done => setTimeout(() => {
                const d = new Float32Array(an.fftSize);
                an.getFloatTimeDomainData(d);
                master.disconnect(an);
                done({ state: ac.state, peak: Math.max(...d.map(Math.abs)) });
            }, 250));
        },
    };

    document.addEventListener('visibilitychange', () => { if (ac && on) (document.hidden ? ac.suspend() : ac.resume()); });

    document.addEventListener('DOMContentLoaded', () => {
        const btn = document.getElementById('sound-toggle');
        const label = () => {
            if (!btn) return;
            btn.setAttribute('aria-pressed', String(on));
            btn.title = on ? `Now playing: ${TUNES[tune].name}. Click to mute (M)` : 'Turn on music and sound (M)';
        };
        if (!AC) { if (btn) btn.hidden = true; return; }
        document.addEventListener('portfolio:sound', label);
        label();
        if (btn) btn.addEventListener('click', () => {
            set(!on);
            P.tuxSay(on ? `♪ ${TUNES[tune].name}. We practised for minutes.` : 'Quiet mode. The band is offended.', 3000);
        });
        document.addEventListener('keydown', e => {
            if ((e.key === 'm' || e.key === 'M') && !e.metaKey && !e.ctrlKey && !e.altKey && !e.target.closest('input, textarea, [contenteditable]')) set(!on);
        });
        // Someone who had sound on last time gets it back with their first click or key press.
        if (wanted) {
            const wake = (e) => {
                if (e.target.closest && e.target.closest('#sound-toggle, .boot')) return;
                document.removeEventListener('pointerup', wake);
                document.removeEventListener('keyup', wake);
                if (wanted && !on) set(true);
            };
            document.addEventListener('pointerup', wake);
            document.addEventListener('keyup', wake);
        }
        // Small sounds for the page itself.
        document.addEventListener('pointerdown', e => {
            const b = e.target.closest('a, button');
            if (b && !b.closest('.tux-body, .fish')) P.sound.play('click');
        });
        document.addEventListener('pointerover', e => {
            const b = e.target.closest('.btn, .ice-chip, .rail a');
            if (b && !b.contains(e.relatedTarget)) P.sound.play('tick', { pitch: 0.8 + Math.random() * 0.4 });
        });
    });
})();
