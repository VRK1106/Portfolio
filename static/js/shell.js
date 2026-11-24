/* shell.js — the interactive shell. The page's content is mounted as a virtual filesystem,
   so `cd /usr/projects` scrolls to the Work section and `cat campity.md` prints the project. */

(function () {
    const P = window.Portfolio;
    const $ = (sel) => document.querySelector(sel);
    const esc = (s) => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
    const cmdLink = (cmd, label) => `<button type="button" class="cmd" data-run="${esc(cmd)}">${esc(label || cmd)}</button>`;
    const slug = (s) => s.toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '');
    const pad = (s, n) => String(s).padEnd(n);

    let D, HOME, fs, cwd, out, input, panel, form, ps1, lastFocus;
    const history = [];
    let histPos = 0;
    let opened = false;

    /* ---------- Virtual filesystem ---------- */
    const dir = (layer, children = {}) => ({ type: 'dir', layer, children });
    const file = (content, extra = {}) => ({ type: 'file', content, ...extra });

    function buildFS() {
        const projects = {}, services = {}, modules = {};
        const pid = (i) => 1000 + i * 24;

        D.projects.forEach((p, i) => {
            projects[`${p.id}.md`] = file(() => [
                `<span class="c-cyan"># ${esc(p.name)}</span>  <span class="muted">PID ${pid(i)} · ${esc(p.status)}</span>`,
                `<span class="muted">${esc(p.type)}</span>`,
                '',
                `<b>Mission:</b> ${esc(p.mission)}`,
                esc(p.description),
                '',
                `<b>Stack:</b> ${p.tech_stack.map(esc).join(' · ')}`,
                '',
                `→ ${cmdLink(`man ${p.id}`)} for the full manual, or ${cmdLink(`cat /srv/${p.id}.service`)}`,
            ].join('\n'), { project: p.id });

            services[`${p.id}.service`] = file(() => [
                `<span class="c-green">●</span> ${esc(p.id)}.service — ${esc(p.name)}`,
                `     Loaded: loaded (/srv/${esc(p.id)}.service; enabled)`,
                `     Active: <span class="c-green">active (running)</span>`,
                `       Arch: ${esc(p.details.architecture)}`,
                `   Pipeline: ${p.tech_stack.map(esc).join(' <span class="c-amber">→</span> ')}`,
                '',
                ...p.details.features.map(f => `<span class="c-green">[  OK  ]</span> ${esc(f)}`),
                `<span class="c-amber">[ WARN ]</span> ${esc(p.details.challenges)}`,
            ].join('\n'), { project: p.id });
        });

        Object.entries(D.skills).forEach(([category, skills]) => {
            const children = {};
            skills.forEach(s => {
                children[`${slug(s.name)}.ko`] = file(() =>
                    `module:  ${esc(s.name)}\nsize:    ${s.level}\nused by: ${usedBy(s.name).join(', ') || 'builtin'}`);
            });
            modules[slug(category)] = dir('stack', children);
        });

        const profile = D.profile;
        return dir(null, {
            home: dir('home', {
                [D.handle]: dir('home', {
                    'README.md': file(() => [
                        `<span class="c-green">Welcome to ${esc(D.name)}'s portfolio.</span>`,
                        '',
                        'Every section of the page is a directory here:',
                        ...P.site.layers.map(l => `  ${cmdLink(`cd ${l.path}`, pad(l.path, 16))} ${l.name.toLowerCase()}`),
                        '',
                        `Start with ${cmdLink('ls /usr/projects')} or ${cmdLink('neofetch')}.`,
                    ].join('\n')),
                    'about_me.txt': file(() => profile.statements.map(([k, v]) => `<span class="c-green">&gt; ${esc(k)}:</span> ${esc(v)}`).join('\n\n')),
                    'contact.txt': file(() => `email:    ${esc(D.contact.email)}\nlinkedin: ${esc(D.contact.linkedin_label)}${D.contact.github ? `\ngithub:   ${esc(D.contact.github_label)}` : ''}\n\n${cmdLink('mail')} · ${cmdLink('linkedin')}${D.contact.github ? ` · ${cmdLink('github')}` : ''}`),
                    '.secret': file(() => {
                        P.unlock('dotfile');
                        return '<span class="c-violet">You read the hidden file.</span>\nMost visitors never type ls -a. You are not most visitors.\nThe kernel says: “curiosity is a feature, not a bug.”';
                    }, { hidden: true }),
                }),
            }),
            usr: dir('work', { projects: dir('work', projects) }),
            srv: dir('work', services),
            kernel: dir('stack', { modules: dir('stack', modules) }),
            bios: dir('about', {
                'profile.txt': file(() => [
                    `<span class="c-violet">${esc(profile.title)}</span>`,
                    ...profile.specs.map(([k, v]) => `${pad(k, 9)}: ${esc(v)}`),
                    `${pad('Uptime', 9)}: ${esc(profile.uptime)}`,
                    `${pad('Status', 9)}: ${esc(profile.status)}`,
                ].join('\n')),
            }),
            dev: dir('contact', {
                email: file(() => `${esc(D.contact.email)}  → ${cmdLink('mail')}`),
                linkedin: file(() => `${esc(D.contact.linkedin_label)}  → ${cmdLink('linkedin')}`),
                coffee: file(() => {
                    P.unlock('coffee');
                    return '<span class="c-copper">      ( (\n       ) )\n    ........\n    |      |]\n    \\      /\n     `----\'</span>\n/dev/coffee: brewed. Productivity +40%.';
                }),
                null: file(() => ''),
            }),
        });
    }

    function usedBy(skillName) {
        const name = skillName.toLowerCase();
        return D.projects.filter(p => p.tech_stack.some(t => t.toLowerCase().includes(name))).map(p => p.id);
    }

    /* ---------- Paths ---------- */
    function resolve(path) {
        if (!path || path === '~') return HOME.slice();
        let parts = path.startsWith('/') ? [] : cwd.slice();
        if (path.startsWith('~/')) { parts = HOME.slice(); path = path.slice(2); }
        path.split('/').forEach(seg => {
            if (!seg || seg === '.') return;
            if (seg === '..') parts.pop();
            else parts.push(seg);
        });
        return parts;
    }

    function nodeAt(parts) {
        let node = fs;
        for (const seg of parts) {
            if (!node || node.type !== 'dir' || !node.children[seg]) return null;
            node = node.children[seg];
        }
        return node;
    }

    function pathString(parts) {
        const abs = '/' + parts.join('/');
        const home = '/' + HOME.join('/');
        return abs === home ? '~' : abs.startsWith(home + '/') ? '~' + abs.slice(home.length) : abs;
    }

    // Find a file by bare name anywhere, so `cat campity.md` works from any directory.
    function findFile(name, node = fs, parts = []) {
        for (const [key, child] of Object.entries(node.children)) {
            if (child.type === 'file' && key === name) return { node: child, parts: [...parts, key] };
            if (child.type === 'dir') {
                const hit = findFile(name, child, [...parts, key]);
                if (hit) return hit;
            }
        }
        return null;
    }

    function layerFor(parts) {
        for (let i = parts.length; i >= 0; i--) {
            const node = nodeAt(parts.slice(0, i));
            if (node && node.layer) return node.layer;
        }
        return null;
    }

    /* ---------- Output ---------- */
    function print(html = '', cls = '') {
        const line = document.createElement('div');
        if (cls) line.className = cls;
        line.innerHTML = html;
        out.appendChild(line);
        out.scrollTop = out.scrollHeight;
    }

    const err = (msg) => print(esc(msg), 'err');

    function setPrompt() {
        ps1.textContent = `${D.handle}@portfolio:${pathString(cwd)}$`;
    }

    function navigate(layerId, message) {
        if (message) print(`<span class="muted">${message}</span>`);
        setTimeout(() => { close(); P.goTo(layerId); }, 450);
    }

    const projectById = (id) => D.projects.find(p => p.id === id || p.name.toLowerCase() === String(id).toLowerCase());

    /* ---------- Commands ---------- */
    const COMMANDS = {
        help: {
            desc: 'list commands', group: 'basics',
            run() {
                const groups = {};
                Object.entries(COMMANDS).forEach(([name, c]) => {
                    if (c.hidden) return;
                    (groups[c.group] = groups[c.group] || []).push(`  ${cmdLink(name, pad(name, 10))} ${esc(c.desc)}`);
                });
                Object.entries(groups).forEach(([g, lines]) => print(`<span class="hl">${g}</span>\n${lines.join('\n')}`));
                print(`<span class="muted">Not everything is listed. Some commands only exist for the curious.</span>`);
            },
        },
        ls: {
            desc: 'list a directory (-a shows hidden)', group: 'navigate',
            run(args) {
                const all = args.includes('-a') || args.includes('-la') || args.includes('-al');
                const target = args.find(a => !a.startsWith('-'));
                const parts = resolve(target || '.');
                const node = nodeAt(parts);
                if (!node) return err(`ls: cannot access '${target}': No such file or directory`);
                if (node.type === 'file') return print(esc(target));
                const names = Object.keys(node.children).filter(n => all || !node.children[n].hidden);
                const shown = names.map(n => {
                    const child = node.children[n];
                    const full = pathString([...parts, n]);
                    return child.type === 'dir'
                        ? `<button type="button" class="cmd c-cyan" data-run="cd ${esc(full)}">${esc(n)}/</button>`
                        : `<button type="button" class="cmd" data-run="cat ${esc(full)}">${esc(n)}</button>`;
                });
                print((all ? '<span class="c-cyan">./</span>  <span class="c-cyan">../</span>  ' : '') + shown.join('  '));
            },
        },
        cd: {
            desc: 'change directory, and scroll the page there', group: 'navigate',
            run(args) {
                const target = args[0] || '~';
                const parts = resolve(target);
                const node = nodeAt(parts);
                if (!node) return err(`cd: ${target}: No such file or directory`);
                if (node.type !== 'dir') return err(`cd: ${target}: Not a directory`);
                cwd = parts;
                setPrompt();
                const layer = layerFor(parts);
                const meta = P.site.layers.find(l => l.id === layer);
                if (meta) navigate(meta.id, `→ jumping to ${meta.name.toLowerCase()}`);
            },
        },
        pwd: { desc: 'print working directory', group: 'navigate', run() { print('/' + cwd.join('/')); } },
        tree: {
            desc: 'show the whole filesystem', group: 'navigate',
            run() {
                const lines = ['/'];
                (function walk(node, prefix) {
                    const entries = Object.entries(node.children).filter(([, c]) => !c.hidden);
                    entries.forEach(([name, child], i) => {
                        const last = i === entries.length - 1;
                        lines.push(`${prefix}${last ? '└── ' : '├── '}${child.type === 'dir' ? `<span class="c-cyan">${esc(name)}/</span>` : esc(name)}`);
                        if (child.type === 'dir') walk(child, prefix + (last ? '    ' : '│   '));
                    });
                })(fs, '');
                print(lines.join('\n'));
            },
        },
        cat: {
            desc: 'print a file', group: 'read',
            run(args) {
                if (!args.length) return err('cat: missing file operand');
                args.forEach(name => {
                    let node = nodeAt(resolve(name));
                    if (!node) { const hit = findFile(name.split('/').pop()); node = hit && hit.node; }
                    if (!node) return err(`cat: ${name}: No such file or directory`);
                    if (node.type === 'dir') return err(`cat: ${name}: Is a directory`);
                    print(node.content());
                });
            },
        },
        man: {
            desc: 'open a project manual page', group: 'read',
            run(args) {
                const p = projectById((args[0] || '').replace(/\.(md|service)$/, ''));
                if (!p) return print(`What manual page do you want? Try: ${D.projects.map(x => cmdLink(`man ${x.id}`, x.id)).join(' ')}`);
                print(`<span class="muted">→ opening man ${esc(p.id)}…</span>`);
                setTimeout(() => { location.href = `/project/${p.id}/`; }, 350);
            },
        },
        open: {
            desc: 'open a project, section, or link', group: 'read',
            run(args) {
                const what = (args[0] || '').toLowerCase();
                if (projectById(what)) return COMMANDS.man.run([what]);
                const layer = P.site.layers.find(l => l.id === what || l.name.toLowerCase() === what);
                if (layer) return navigate(layer.id, `→ opening ${layer.name.toLowerCase()}`);
                if (what === 'linkedin') return COMMANDS.linkedin.run();
                if (what === 'github') return COMMANDS.github.run();
                if (what === 'email' || what === 'mail') return COMMANDS.mail.run();
                err(`open: ${what || '(nothing)'}: try a project id, a section name, linkedin or email`);
            },
        },
        whoami: {
            desc: 'who runs this machine', group: 'read',
            run() { print(`<span class="hl">${esc(D.name)}</span>\n${esc(D.tagline)}\n<span class="muted">${esc(D.motto)}</span>`); },
        },
        neofetch: {
            desc: 'system information', group: 'system',
            run() {
                const art = ['       _', '      (^v^)', '      //> \\\\', '      (\\_=_/)', '       ^^ ^^', '', '', '', '', '', ''];
                const modules = Object.values(D.skills).reduce((n, l) => n + l.length, 0);
                const info = [
                    `<span class="hl">${esc(D.handle)}</span>@<span class="hl">portfolio</span>`,
                    '-------------------',
                    ...D.profile.specs.map(([k, v]) => `<span class="hl">${esc(k)}</span>: ${esc(v)}`),
                    `<span class="hl">Uptime</span>: ${esc(D.profile.uptime)}`,
                    `<span class="hl">Processes</span>: ${D.projects.length} running`,
                    `<span class="hl">Modules</span>: ${modules} loaded`,
                ];
                // Narrow terminals can't fit the art beside the info, so it goes on top instead.
                const narrow = out.clientWidth < 520;
                const rows = Math.max(art.length, info.length);
                const lines = [];
                if (narrow) {
                    lines.push(`<span class="c-green">${art.slice(0, 5).map(esc).join('\n')}</span>`, ...info);
                } else {
                    for (let i = 0; i < rows; i++) lines.push(`<span class="c-green">${esc(pad(art[i] || '', 18))}</span>${info[i] || ''}`);
                }
                print(lines.join('\n'));
                print('<span style="color:#ff5f56">███</span><span style="color:#ffbd2e">███</span><span style="color:#27c93f">███</span><span class="c-cyan">███</span><span class="c-violet">███</span><span class="c-copper">███</span>');
                P.unlock('neofetch');
            },
        },
        htop: {
            desc: 'running processes (projects)', group: 'system',
            run() {
                print(`<span class="muted">Tasks: ${D.projects.length} total, ${D.projects.length} running</span>`);
                print(`<span class="hl">${pad('PID', 6)}${pad('USER', 12)}${pad('S', 3)}${pad('COMMAND', 28)}TYPE</span>`);
                D.projects.forEach((p, i) => {
                    print(`${pad(1000 + i * 24, 6)}${pad(D.handle, 12)}<span class="c-green">R</span>  ${cmdLink(`man ${p.id}`, pad(p.name, 26))}  <span class="muted">${esc(p.type)}</span>`);
                });
            },
        },
        lsmod: {
            desc: 'loaded kernel modules (skills)', group: 'system',
            run() {
                print(`<span class="hl">${pad('Module', 16)}${pad('Size', 6)}Used by</span>`);
                Object.values(D.skills).flat().sort((a, b) => b.level - a.level).forEach(s => {
                    const users = usedBy(s.name);
                    print(`${esc(pad(s.name, 16))}${pad(s.level, 6)}${users.length ? users.map(u => cmdLink(`man ${u}`, u)).join(',') : '<span class="muted">builtin</span>'}`);
                });
            },
        },
        uname: {
            desc: 'kernel version', group: 'system',
            run(args) { print(args.includes('-a') ? `PortfolioOS ${D.handle} 2.0.0-stack #1 SMP x86_64 GNU/Linux` : 'PortfolioOS'); },
        },
        uptime: {
            desc: 'how long you have been here', group: 'system',
            run() {
                const s = Math.round((Date.now() - P.startedAt) / 1000);
                print(`you: ${Math.floor(s / 60)}m ${s % 60}s on this page · ${esc(D.handle)}: up ${esc(D.profile.uptime)}`);
            },
        },
        date: { desc: 'current date', group: 'system', run() { print(new Date().toString()); } },
        history: { desc: 'command history', group: 'system', run() { print(history.map((h, i) => `${pad(i + 1, 4)} ${esc(h)}`).join('\n')); } },
        echo: { desc: 'print text', group: 'system', run(args) { print(esc(args.join(' '))); } },
        clear: { desc: 'clear the screen', group: 'system', run() { out.innerHTML = ''; } },
        secrets: {
            desc: 'secrets you have found', group: 'system',
            run() {
                const found = P.foundSecrets();
                const all = Object.entries(P.SECRETS);
                print(`<span class="hl">${found.length}/${all.length} secrets found</span>`);
                all.forEach(([id, s]) => print(found.includes(id)
                    ? `<span class="c-green">[x]</span> ${esc(s.label)}`
                    : `<span class="muted">[ ] ??? — ${esc(s.hint)}</span>`));
            },
        },
        mail: {
            desc: 'email me', group: 'contact',
            run() {
                print(`opening mail client for <span class="hl">${esc(D.contact.email)}</span>…`);
                print(`<span class="muted">no mail app? use</span> ${P.webMailLinks(D.contact.email)}`);
                P.openMail(D.contact.email);
            },
        },
        linkedin: {
            desc: 'connect on LinkedIn', group: 'contact',
            run() {
                print(`opening <a href="${esc(D.contact.linkedin)}" target="_blank" rel="noopener">${esc(D.contact.linkedin_label)}</a>…`);
                window.open(D.contact.linkedin, '_blank', 'noopener');
            },
        },
        github: {
            desc: 'browse my code on GitHub', group: 'contact',
            run() {
                if (!D.contact.github) return print('<span class="muted">github: no profile linked yet</span>');
                print(`opening <a href="${esc(D.contact.github)}" target="_blank" rel="noopener">${esc(D.contact.github_label)}</a>…`);
                window.open(D.contact.github, '_blank', 'noopener');
            },
        },
        contact: { desc: 'jump to the contact section', group: 'contact', run() { navigate('contact', '→ plugging into /dev'); } },
        exit: { desc: 'close the shell', group: 'basics', run() { close(); } },
        tuxsay: {
            desc: 'Tux says something (like cowsay)', group: 'tux',
            run(args) {
                const text = args.join(' ') || 'Hello from the bottom of the stack!';
                const lines = [];
                for (let i = 0; i < text.length; i += 36) lines.push(text.slice(i, i + 36));
                const width = Math.max(...lines.map(l => l.length));
                const bubble = [
                    ` ${'_'.repeat(width + 2)}`,
                    ...lines.map((l, i) => {
                        const [a, b] = lines.length === 1 ? ['<', '>'] : i === 0 ? ['/', '\\'] : i === lines.length - 1 ? ['\\', '/'] : ['|', '|'];
                        return `${a} ${esc(pad(l, width))} ${b}`;
                    }),
                    ` ${'-'.repeat(width + 2)}`,
                ];
                const art = ['   \\', '    \\    .--.', '       |o_o |', '       |:_/ |', '      //   \\ \\', '     (|     | )', "    /'\\_   _/`\\", '    \\___)=(___/'];
                print(`${bubble.join('\n')}\n<span class="c-amber">${art.map(esc).join('\n')}</span>`);
                P.tuxSay(esc(text), 4000);
            },
        },
        feed: {
            desc: 'throw Tux a fish', group: 'tux',
            run() {
                print('<span class="c-cyan">><(((º></span>  a fish swims toward Tux…');
                setTimeout(() => { close(); if (P.tux) P.tux.feed(); }, 500);
            },
        },

        // ----- hidden -----
        sudo: {
            hidden: true,
            run(args) {
                const line = args.join(' ');
                P.unlock('sudo');
                if (line === 'make me a sandwich') {
                    P.unlock('sandwich');
                    return print('Okay. 🥪\n<span class="muted">(xkcd #149 approves)</span>');
                }
                if (line.startsWith('rm')) return COMMANDS.rm.run(args.slice(1));
                if (/hire/.test(line)) {
                    print('[sudo] password for visitor: ********');
                    print(`<span class="c-green">Access granted.</span> Request escalated straight to ${esc(D.name)}.`);
                    return print(`→ ${cmdLink('mail', 'send the offer')} · ${cmdLink('linkedin', 'connect first')}`);
                }
                print('visitor is not in the sudoers file. This incident will be reported.');
                print(`<span class="muted">…unless you meant ${cmdLink('sudo hire-me')}</span>`);
            },
        },
        make: {
            hidden: true,
            run(args) { print(args.join(' ') === 'me a sandwich' ? 'What? Make it yourself.' : `make: *** No rule to make target '${esc(args.join(' '))}'.  Stop.`); },
        },
        rm: {
            hidden: true,
            run(args) {
                const line = args.join(' ');
                if (!/-\w*r\w*f|-\w*f\w*r/.test(line) || !/(^|\s)\/(\*)?(\s|$)/.test(line)) {
                    return err('rm: permission denied: this is a portfolio, not a playground');
                }
                P.unlock('panic');
                print('<span class="err">Kernel panic - not syncing: Attempted to kill the portfolio!</span>');
                document.body.classList.add('panicking');
                setTimeout(() => {
                    document.body.classList.remove('panicking');
                    print('<span class="c-green">[ OK ]</span> Rebooting… everything was backed up. Nice try.');
                    cwd = HOME.slice();
                    setPrompt();
                    setTimeout(() => navigate('home'), 700);
                }, 1600);
            },
        },
        ping: {
            hidden: true,
            run() { print(`PING ${esc(D.handle)} (127.0.0.1): 56 data bytes\n64 bytes from ${esc(D.handle)}: icmp_seq=0 ttl=64 time=0.42 ms\n<span class="muted">He's responsive. Try ${cmdLink('mail')}.</span>`); },
        },
        git: {
            hidden: true,
            run(args) {
                if (args[0] === 'log') {
                    return print(D.projects.slice().reverse().map((p, i) => `<span class="c-amber">commit ${(0xa1b2c3 + i * 0x1f3d).toString(16)}</span>\n    feat: ship ${esc(p.name)}`).join('\n\n'));
                }
                print(`On branch main\nYour career is up to date with 'origin/main'.\n<span class="muted">nothing to commit, working tree clean. Try ${cmdLink('git log')}</span>`);
            },
        },
        vim: { hidden: true, run() { print('You are now stuck in vim forever.\n<span class="muted">…kidding. :q! works here too.</span>'); } },
        tux: {
            desc: 'call Tux (he does a flip)', group: 'tux',
            run() {
                close();
                setTimeout(() => {
                    if (P.tux) P.tux.flip();
                    P.tuxSay('You called? Drag me around, or feed me. I know things.');
                }, 300);
            },
        },
        ':q': { hidden: true, run() { close(); } },
    };

    const ALIASES = {
        '?': 'help', dir: 'ls', ll: 'ls -la', top: 'htop', ps: 'htop', quit: 'exit', close: 'exit',
        about: 'cat ~/about_me.txt', projects: 'cd /usr/projects', skills: 'cd /kernel/modules',
        home: 'cd ~', email: 'mail', hire: 'sudo hire-me', coffee: 'cat /dev/coffee',
        nano: 'vim', emacs: 'vim', 'vi': 'vim', 'q': 'exit', 'fetch_profile': 'cd /bios',
        // Commands from the old version of the site keep working.
        './run_projects.sh': 'cd /usr/projects', './run_projects_card_view.sh': 'cd /usr/projects',
        './init_dashboard.sh': 'cd ~', './open_comm_channel.sh': 'cd /dev',
        'ls -la /skills/': 'cd /kernel/modules',
    };

    function levenshtein(a, b) {
        const m = Array.from({ length: a.length + 1 }, (_, i) => [i]);
        for (let j = 1; j <= b.length; j++) m[0][j] = j;
        for (let i = 1; i <= a.length; i++) {
            for (let j = 1; j <= b.length; j++) {
                m[i][j] = Math.min(m[i - 1][j] + 1, m[i][j - 1] + 1, m[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
            }
        }
        return m[a.length][b.length];
    }

    function execute(raw, { echo = true } = {}) {
        const line = raw.trim();
        if (echo) print(`<span class="ps1">${esc(ps1.textContent)}</span>${esc(line)}`, 'echo');
        if (!line) return;
        history.push(line);
        histPos = history.length;
        P.storage.session.set('shell-history', JSON.stringify(history.slice(-50)));

        const [first, ...rest] = line.split(/\s+/);
        let expanded = line;
        if (ALIASES[line]) expanded = ALIASES[line];
        else if (ALIASES[first]) expanded = [ALIASES[first], ...rest].join(' ');
        const [name, ...args] = expanded.split(/\s+/);
        const cmd = COMMANDS[name];
        if (cmd) return cmd.run(args);

        const known = [...Object.keys(COMMANDS).filter(c => !COMMANDS[c].hidden), ...Object.keys(ALIASES)];
        const guess = known.map(k => [k, levenshtein(name, k)]).sort((a, b) => a[1] - b[1])[0];
        err(`command not found: ${name}`);
        if (guess && guess[1] <= 2) print(`did you mean ${cmdLink(guess[0] + (args.length ? ' ' + args.join(' ') : ''), guess[0])}?`);
        else print(`<span class="muted">type ${cmdLink('help')} to see what this shell can do</span>`);
    }

    /* ---------- Tab completion ---------- */
    function complete() {
        const value = input.value;
        const tokens = value.split(/\s+/);
        let candidates, prefix;

        if (tokens.length <= 1) {
            prefix = tokens[0] || '';
            candidates = Object.keys(COMMANDS).filter(c => !COMMANDS[c].hidden && c.startsWith(prefix));
        } else {
            prefix = tokens[tokens.length - 1];
            if (['man', 'open'].includes(tokens[0])) {
                candidates = D.projects.map(p => p.id).filter(id => id.startsWith(prefix));
            } else {
                const slash = prefix.lastIndexOf('/');
                const base = slash >= 0 ? prefix.slice(0, slash + 1) : '';
                const partial = prefix.slice(slash + 1);
                const node = nodeAt(resolve(base || '.'));
                candidates = node && node.type === 'dir'
                    ? Object.entries(node.children)
                        .filter(([n, c]) => n.startsWith(partial) && (!c.hidden || partial.startsWith('.')))
                        .map(([n, c]) => base + n + (c.type === 'dir' ? '/' : ''))
                    : [];
            }
        }

        if (!candidates.length) return;
        if (candidates.length === 1) {
            tokens[tokens.length - 1] = candidates[0];
            input.value = tokens.join(' ') + (candidates[0].endsWith('/') ? '' : ' ');
            return;
        }
        let common = candidates[0];
        candidates.forEach(c => { while (!c.startsWith(common)) common = common.slice(0, -1); });
        if (common.length > prefix.length) {
            tokens[tokens.length - 1] = common;
            input.value = tokens.join(' ');
        } else {
            print(`<span class="ps1">${esc(ps1.textContent)}</span>${esc(value)}`, 'echo');
            print(candidates.map(esc).join('  '), 'muted');
        }
    }

    /* ---------- Open / close ---------- */
    function open(command) {
        if (!panel.classList.contains('open')) {
            lastFocus = document.activeElement;
            panel.classList.remove('closing');
            panel.hidden = false;
            requestAnimationFrame(() => panel.classList.add('open'));
            document.body.classList.add('shell-open');
            document.querySelectorAll('[data-open-shell]').forEach(b => b.setAttribute('aria-expanded', 'true'));
            const bubble = $('#tux-bubble');
            if (bubble) bubble.classList.remove('show');

            // Start in the directory of the layer the visitor is looking at.
            const current = document.body.classList.contains('page-home') ? P.visibleLayer() : null;
            const layer = P.site.layers.find(l => l.n === current);
            if (!opened) {
                opened = true;
                if (layer) { cwd = resolve(layer.path); setPrompt(); }
                print(`<span class="hl">PortfolioOS 2.0</span> (tty1) — ${esc(D.handle)}@portfolio`);
                print(`Every section of the page is a directory here. Type ${cmdLink('help')}, or start with ${cmdLink('cat ~/README.md', 'cat README.md')}.`);
            }
        }
        setTimeout(() => input.focus({ preventScroll: true }), 30);
        if (command) execute(command);
    }

    function close() {
        if (!panel.classList.contains('open')) return;
        panel.classList.remove('open');
        panel.classList.add('closing');
        document.body.classList.remove('shell-open');
        document.querySelectorAll('[data-open-shell]').forEach(b => b.setAttribute('aria-expanded', 'false'));
        setTimeout(() => {
            panel.classList.remove('closing');
            if (!panel.classList.contains('open')) panel.hidden = true;
        }, 300);
        if (lastFocus && lastFocus.focus && document.contains(lastFocus)) lastFocus.focus({ preventScroll: true });
    }

    const isOpen = () => panel.classList.contains('open');

    /* ---------- Wiring ---------- */
    function init() {
        D = P.site && P.site.data;
        panel = $('#term');
        if (!D || !D.projects || !panel) return;
        out = $('#shell-out');
        input = $('#shell-input');
        form = $('#shell-form');
        ps1 = $('#shell-ps1');

        HOME = ['home', D.handle];
        fs = buildFS();
        cwd = HOME.slice();
        setPrompt();

        try { history.push(...JSON.parse(P.storage.session.get('shell-history') || '[]')); } catch (e) { /* ignore */ }
        histPos = history.length;

        form.addEventListener('submit', e => {
            e.preventDefault();
            const value = input.value;
            input.value = '';
            execute(value);
        });

        input.addEventListener('keydown', e => {
            if (e.key === 'Tab') { e.preventDefault(); complete(); }
            else if (e.key === 'ArrowUp') {
                e.preventDefault();
                if (histPos > 0) input.value = history[--histPos];
            } else if (e.key === 'ArrowDown') {
                e.preventDefault();
                histPos = Math.min(history.length, histPos + 1);
                input.value = history[histPos] || '';
            } else if (e.key === 'l' && e.ctrlKey) {
                e.preventDefault();
                out.innerHTML = '';
            } else if (e.key === 'c' && e.ctrlKey && !window.getSelection().toString()) {
                print(`<span class="ps1">${esc(ps1.textContent)}</span>${esc(input.value)}^C`, 'echo');
                input.value = '';
            }
        });

        document.addEventListener('keydown', e => {
            const typing = e.target.closest('input, textarea, [contenteditable]');
            if ((e.key === 'k' || e.key === 'K') && (e.ctrlKey || e.metaKey)) {
                e.preventDefault();
                isOpen() ? close() : open();
            } else if (e.key === '`' && !typing) {
                e.preventDefault();
                open();
            } else if (e.key === '`' && e.target === input) {
                e.preventDefault();
                close();
            } else if (e.key === 'Escape' && isOpen()) {
                close();
            }
        });

        document.addEventListener('click', e => {
            const opener = e.target.closest('[data-open-shell]');
            if (opener) { e.preventDefault(); isOpen() && opener.classList.contains('sb-shell') ? close() : open(); return; }
            const runner = e.target.closest('[data-run]');
            if (runner) { e.preventDefault(); open(runner.dataset.run); return; }
            if (e.target.closest('[data-close-shell]')) { close(); return; }
            // Clicking the empty part of the terminal focuses the prompt.
            if (e.target === out && !window.getSelection().toString()) input.focus();
        });
    }

    // Deferred scripts run before DOMContentLoaded; core.js parses the site data in that event, so wait for it.
    document.addEventListener('DOMContentLoaded', init);
})();
