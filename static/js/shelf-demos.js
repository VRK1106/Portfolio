/* shelf-demos.js — one small demo per project: the rules, and the buttons that run them.
   Where a project's source is public the rule is a copy of it; the page says which demos only act
   out a design. Nothing typed or clicked leaves the browser.

   The 3D rooms never decide anything. They press these buttons (each has a data-do name), hear every
   result as a `demo:<project id>` event, and read Portfolio.demos[id].state() when they start late. */

(function () {
    function el(tag, className, text) {
        const node = document.createElement(tag);
        if (className) node.className = className;
        if (text) node.textContent = text;
        return node;
    }
    function button(label, onClick, action) {
        const b = el('button', 'btn', label);
        b.type = 'button';
        if (action) b.dataset.do = action;
        if (onClick) b.addEventListener('click', onClick);
        return b;
    }
    // The line that screen readers announce.
    function status(text) {
        const line = el('p', 'demo-result', text);
        line.setAttribute('role', 'status');
        line.setAttribute('aria-live', 'polite');
        return line;
    }

    const tell = (id, detail) => document.dispatchEvent(new CustomEvent(`demo:${id}`, { detail }));

    /* ---------- YardLogic: AIML_Assignment/app/agents/allocation.py at 86a3285 ---------- */
    const SIZES = { A: 'Small', B: 'Medium', C: 'Large' };
    const SLOTS = Object.keys(SIZES).flatMap(row => [1, 2, 3, 4].map(n => ({ id: row + n, size: SIZES[row] })));
    const FALLBACK = { Small: ['Medium', 'Large'], Medium: ['Large'], Large: [] };

    // The first free slot of the exact size, else the first free larger one, else none.
    function allocate(size, taken) {
        const free = SLOTS.filter(s => !taken.has(s.id));
        return free.find(s => s.size === size) || free.find(s => FALLBACK[size].includes(s.size)) || null;
    }

    function mountGate(root) {
        const taken = new Set();
        const cars = el('div', 'demo-keys');
        const grid = el('ul', 'gate-slots');
        grid.setAttribute('aria-label', 'Parking slots');
        const result = status('Send a car through the gate.');

        function draw(latest) {
            grid.replaceChildren(...SLOTS.map(s => {
                const full = taken.has(s.id);
                const cell = el('li', [full && 'taken', s.id === latest && 'latest'].filter(Boolean).join(' '), s.id);
                cell.appendChild(el('small', '', full ? 'taken' : s.size.toLowerCase()));
                return cell;
            }));
        }

        Object.values(SIZES).forEach(size => cars.appendChild(button(`${size} car`, () => {
            const slot = allocate(size, taken);
            if (slot) {
                taken.add(slot.id);
                result.textContent = slot.size === size
                    ? `${size} car: slot ${slot.id}.`
                    : `${size} car: no ${size.toLowerCase()} slot free, so it takes ${slot.size.toLowerCase()} slot ${slot.id}.`;
            } else {
                const why = FALLBACK[size].length ? 'nothing it fits is free' : 'large cars have no fallback';
                result.textContent = `Parking full for a ${size.toLowerCase()} car: ${why}. Try another size or empty the yard.`;
            }
            draw(slot && slot.id);
            tell('yardlogic', { action: 'car', size, slot: slot && slot.id });
        }, size.toLowerCase())));
        cars.appendChild(button('Empty the yard', () => {
            taken.clear();
            result.textContent = 'All 12 slots are free.';
            draw();
            tell('yardlogic', { action: 'reset' });
        }, 'reset'));

        draw();
        root.prepend(cars, grid, result);
        return { state: () => ({ taken: [...taken] }) };
    }

    /* ---------- ReconcileAI: the guardrail layer in src/guardrails.py at 8b1a63a ---------- */
    const GSTIN = /^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z]{1}[1-9A-Z]{1}Z[0-9A-Z]{1}$/;
    const SLABS = [0, 0.05, 0.12, 0.18, 0.28];

    // Python's round(): like toFixed, except that an exact tie goes to the even digit.
    function pyRound(x, digits) {
        const halves = x * 2 ** (digits + 1);
        if (!Number.isInteger(halves) || Math.abs(halves % 2) !== 1) return Number(x.toFixed(digits));
        const low = Math.floor(x * 10 ** digits);
        return (low % 2 === 0 ? low : low + 1) / 10 ** digits;
    }

    const invoiceKey = (inv) => `${inv.supplier_gstin.trim().toUpperCase()}#${inv.invoice_number.trim().toUpperCase()}`;

    // Every broken rule, in the order the guardrails report them. An empty list passes.
    function checkInvoice(inv, ledger) {
        const found = [];
        if (ledger.has(invoiceKey(inv))) found.push({ type: 'DUPLICATE_INVOICE', text: 'this supplier and invoice number were already processed' });
        const gstin = inv.supplier_gstin.trim().toUpperCase();
        const state = Number(gstin.slice(0, 2));
        let bad = null;
        if (gstin.length !== 15) bad = 'the GSTIN is not 15 characters';
        else if (!GSTIN.test(gstin)) bad = 'the GSTIN does not match the standard format';
        else if (!((state >= 1 && state <= 38) || state === 97 || state === 99)) bad = 'the GSTIN state code does not exist';
        if (bad) found.push({ type: 'INVALID_GSTIN', text: bad });
        const sum = pyRound(inv.subtotal + inv.tax_amount, 2);
        if (Math.abs(sum - pyRound(inv.total_amount, 2)) > 0.05) {
            found.push({ type: 'TAX_ARITHMETIC_MISMATCH', text: 'subtotal plus tax does not equal the total' });
        } else if (inv.subtotal > 0) {
            const rate = pyRound(inv.tax_amount / inv.subtotal, 4);
            if (!SLABS.some(slab => Math.abs(rate - slab) < 0.0075)) found.push({ type: 'TAX_ARITHMETIC_MISMATCH', text: 'the tax rate is not a GST slab' });
        }
        return found;
    }

    const GOOD = { supplier_gstin: '29ABCDE1234F1Z5', invoice_number: 'DEMO/042', subtotal: 10000, tax_amount: 1800, total_amount: 11800 };
    const SEEN = { ...GOOD, invoice_number: 'DEMO/041' };
    const INVOICES = [
        ['Good invoice', GOOD, 'good'],
        ['Wrong total', { ...GOOD, invoice_number: 'DEMO/043', total_amount: 12800 }, 'total'],
        ['Bad GSTIN', { ...GOOD, invoice_number: 'DEMO/044', supplier_gstin: '29ABCDE1234F1Y5' }, 'gstin'],
        ['Duplicate', SEEN, 'duplicate'],
    ];

    function mountScale(root) {
        const ledger = new Set([invoiceKey(SEEN)]);
        const keys = el('div', 'demo-keys');
        const slip = el('p', 'demo-slip', 'No invoice on the scale yet.');
        const result = status('Drop an invoice. One earlier invoice, DEMO/041, is already in the ledger.');
        INVOICES.forEach(([label, inv, key]) => keys.appendChild(button(label, () => {
            const found = checkInvoice(inv, ledger);
            slip.textContent = `${inv.invoice_number} · GSTIN ${inv.supplier_gstin} · ${inv.subtotal} + ${inv.tax_amount} tax = ${inv.total_amount}`;
            if (!found.length) ledger.add(invoiceKey(inv));
            result.textContent = found.length
                ? `Blocked and sent to a person: ${found.map(f => f.text).join('; ')}.`
                : 'Passes the guardrails and moves on to matching.';
            tell('reconcile-ai', { action: 'invoice', key, ok: !found.length, found: found.map(f => f.type), number: inv.invoice_number });
        }, key)));
        keys.appendChild(button('Reset the ledger', () => {
            ledger.clear();
            ledger.add(invoiceKey(SEEN));
            slip.textContent = 'No invoice on the scale yet.';
            result.textContent = 'Ledger reset. Only DEMO/041 is in it.';
            tell('reconcile-ai', { action: 'reset' });
        }, 'reset'));
        root.prepend(keys, slip, result);
        return { state: () => ({ ledger: ledger.size }) };
    }

    /* ---------- Placement QA: the reach of each role in src/scopes.py at b39ecc4 ----------
       Preset questions only. Which ones a student is refused is recorded here, not re-derived. */
    const ROLES = [
        { id: 'student', name: 'Student key', reach: 'Public documents and their own record only.' },
        { id: 'placement', name: 'Placement officer key', reach: 'Public and internal documents, and all records.' },
        { id: 'developer', name: 'Developer key', reach: 'The placement officer’s reach, plus administration.' },
    ];
    const QUESTIONS = [
        { text: 'What are the eligibility criteria for the Apex drive?', needs: 'public' },
        { text: 'What are my marks?', needs: 'own' },
        { text: 'Who has the highest marks?', needs: 'records' },
        { text: 'Rank the batch by marks', needs: 'records' },
        { text: 'What do the internal drive notes say?', needs: 'internal' },
    ];

    function ask(role, needs) {
        if (role === 'student' && needs === 'records') return { open: false, text: 'Refused. A student key cannot ask about other students, batch statistics or ranks.' };
        if (role === 'student' && needs === 'internal') return { open: false, text: 'Nothing found. A student key only searches public documents, so internal notes are never retrieved.' };
        const from = { public: 'public documents', own: role === 'student' ? 'their own record' : 'the records', records: 'all records', internal: 'internal documents' };
        return { open: true, text: `Allowed. The answer may draw on ${from[needs]}.` };
    }

    function mountChest(root) {
        let role = ROLES[0];
        const keys = el('div', 'demo-keys');
        keys.setAttribute('role', 'group');
        keys.setAttribute('aria-label', 'Role key');
        const reach = el('p', 'demo-slip', role.reach);
        const list = el('div', 'demo-keys');
        list.setAttribute('role', 'group');
        list.setAttribute('aria-label', 'Preset questions');
        const result = status('Pick a key, then a question.');
        ROLES.forEach(r => {
            const b = button(r.name, () => {
                role = r;
                Array.from(keys.children).forEach(k => k.setAttribute('aria-pressed', String(k === b)));
                reach.textContent = r.reach;
                result.textContent = `${r.name} picked. Now ask a question.`;
                tell('placement-qa', { action: 'role', role: r.id });
            }, `role-${r.id}`);
            b.setAttribute('aria-pressed', String(r === role));
            keys.appendChild(b);
        });
        QUESTIONS.forEach((q, i) => list.appendChild(button(q.text, () => {
            const answer = ask(role.id, q.needs);
            result.textContent = `${answer.open ? '🔓' : '🔒'} ${answer.text}`;
            tell('placement-qa', { action: 'ask', question: i, text: q.text, needs: q.needs, role: role.id, open: answer.open });
        }, `ask-${i}`)));
        root.prepend(keys, reach, list, result);
        return { state: () => ({ role: role.id }) };
    }

    /* ---------- ShellSense: a subset of src/shellsense/services at 5919a08 ----------
       math_parser.py: numbers, + - * / ( ) and "x% of y". Parsed by hand: nothing typed is ever run as code. */
    const MAX_TYPED = 40;
    const MAX_OPERATORS = 30;
    const HINT = 'Try 15% of 80, or (12 + 8) * 3.';

    function calculate(typed) {
        const text = typed.toLowerCase().trim().replace(/[?=.\s]+$/, '');
        const refuse = (why) => ({ ok: false, text: `${why} ${HINT}` });
        if (!text) return refuse('Nothing to work out.');
        if (text.length > MAX_TYPED) return refuse(`Keep it under ${MAX_TYPED} characters.`);
        // ShellSense reads "200 + 10%" as adding ten percent, which this subset leaves out.
        if (/\d\s*[+-]\s*\d+(\.\d+)?\s*%/.test(text)) return refuse('Adding or taking off a percentage is left out of this demo.');

        const tokens = [];
        const next = /\s*(?:(\d+(?:\.\d+)?)\s*%\s+of\s+(\d+(?:\.\d+)?)(?![\d.])|(\d+(?:\.\d*)?|\.\d+)|([-+*/()]))/y;
        const plain = (n) => !/^0+[1-9]\d*$/.test(n);
        while (next.lastIndex < text.length) {
            const m = next.exec(text);
            if (!m) return refuse('Refused: only numbers, + - * / ( ) and "x% of y" are allowed.');
            const [, part, whole, number, sign] = m;
            if (![part, whole, number].every(n => n === undefined || plain(n))) return refuse('Refused: drop the leading zero.');
            if (sign) tokens.push(sign);
            else tokens.push(number !== undefined ? Number(number) : (Number(part) / 100) * Number(whole));
        }
        if (tokens.filter(t => '+-*/'.includes(t)).length > MAX_OPERATORS) return refuse('Too many operators.');

        let at = 0;
        // Reported only once the whole sum has parsed: ShellSense rejects bad syntax before it divides.
        let dividedByZero = false;
        const fail = (reason) => { throw new Error(reason); };
        const bounded = (v) => (Math.abs(v) > Number.MAX_SAFE_INTEGER ? fail('That number is too big for this demo.') : v);
        function sum() {
            let v = product();
            while (tokens[at] === '+' || tokens[at] === '-') v = bounded(tokens[at++] === '+' ? v + product() : v - product());
            return v;
        }
        function product() {
            let v = signed();
            while (tokens[at] === '*' || tokens[at] === '/') {
                const times = tokens[at++] === '*';
                const right = signed();
                if (!times && right === 0) { dividedByZero = true; v = 0; }
                else v = bounded(times ? v * right : v / right);
            }
            return v;
        }
        function signed() {
            if (tokens[at] === '-') { at++; return -signed(); }
            if (tokens[at] === '+') { at++; return signed(); }
            const t = tokens[at++];
            if (typeof t === 'number') return bounded(t);
            if (t !== '(') fail('That sum is not complete.');
            const v = sum();
            if (tokens[at++] !== ')') fail('A bracket is not closed.');
            return v;
        }
        try {
            const v = sum();
            if (at < tokens.length) fail('That sum is not complete.');
            if (dividedByZero) fail('Math error: Division by zero.');
            return { ok: true, value: Number.isInteger(v) ? v : pyRound(v, 6) };
        } catch (err) {
            return refuse(err.message);
        }
    }

    // conversion_parser.py: a few of its units, and zones with a fixed offset from UTC in hours.
    const UNITS = [
        { m: 1, km: 1000, cm: 0.01, mile: 1609.344, foot: 0.3048, inch: 0.0254 },
        { g: 1, kg: 1000, lb: 453.59237 },
        { byte: 1, kb: 1024, mb: 1024 ** 2, gb: 1024 ** 3, tb: 1024 ** 4 },
    ];
    const SPELLED = { miles: 'mile', feet: 'foot', ft: 'foot', inches: 'inch', kilos: 'kg', lbs: 'lb', pounds: 'lb', bytes: 'byte', celsius: 'c', fahrenheit: 'f' };
    const PLURAL = { mile: 'miles', foot: 'feet', inch: 'inches', byte: 'bytes' };
    const ZONES = { utc: 0, gmt: 0, est: -5, edt: -4, pst: -8, pdt: -7, ist: 5.5, jst: 9 };

    function convert(text) {
        const m = /^(-?\d+(?:\.\d+)?) ?([a-z]+) (?:to|in) ([a-z]+)$/.exec(text);
        if (!m) return null;
        const n = Number(m[1]), [from, to] = [m[2], m[3]].map(u => SPELLED[u] || u);
        if (from === 'f' && to === 'c') return `${((n - 32) * 5 / 9).toFixed(2)} °C`;
        if (from === 'c' && to === 'f') return `${(n * 9 / 5 + 32).toFixed(2)} °F`;
        const table = UNITS.find(t => from in t && to in t);
        if (!table || n < 0) return null;
        const out = n * table[from] / table[to];
        const digits = out !== 0 && (out < 0.0001 || out >= 1e6) && !Number.isInteger(out) ? Number(out.toPrecision(6)) : Number(out.toFixed(4));
        return `${digits} ${out === 1 ? to : PLURAL[to] || to}`;
    }

    // "10:30 am est to ist". Null when it is not about a time, '' when the clock has no such time.
    function shiftTime(text) {
        const m = /^(\d{1,2})(?::(\d{2}))? ?(am|pm) ([a-z]{3}) (?:to|in) ([a-z]{3})$/.exec(text);
        if (!m || !(m[4] in ZONES) || !(m[5] in ZONES)) return null;
        const hour = Number(m[1]), minute = Number(m[2] || 0);
        if (hour < 1 || hour > 12 || minute > 59) return '';
        const day = 24 * 60, start = (hour % 12 + (m[3] === 'pm' ? 12 : 0)) * 60 + minute;
        const there = (start + (ZONES[m[5]] - ZONES[m[4]]) * 60 + 2 * day) % day, h = Math.floor(there / 60);
        const two = (v) => String(v).padStart(2, '0');
        return `${two(h % 12 || 12)}:${two(there % 60)} ${h < 12 ? 'AM' : 'PM'} ${m[5].toUpperCase()}`;
    }

    // timer_service.py: how long, and what for.
    const LENGTH = '(-?\\d+(?:\\.\\d+)?) ?(s|m|h|(?:sec|second|min|minute|hr|hour)s?)';
    const TIMERS = [
        [new RegExp(`^(?:set (?:a |an |the )?)?timer (?:for )?${LENGTH}(?: (?:to )?([a-z].*))?$`), 1, 2, 3],
        [new RegExp(`^set (?:a |an |the )?${LENGTH} timer$`), 1, 2],
        [new RegExp(`^(?:remind me to|(?:set (?:a |an |the )?)?timer to) (.+?) (?:in|after) ${LENGTH}$`), 2, 3, 1],
    ];
    function readTimer(text) {
        for (const [shape, amount, unit, job] of TIMERS) {
            const m = shape.exec(text);
            if (!m) continue;
            const n = Number(m[amount]), one = { s: 'second', m: 'minute', h: 'hour' }[m[unit][0]];
            const name = (job && m[job]) || 'timer';
            return { over: n * { second: 1, minute: 60, hour: 3600 }[one] > 86400, n, length: `${n} ${one}${n === 1 ? '' : 's'}`, name: name[0].toUpperCase() + name.slice(1) };
        }
        return null;
    }

    /* The trained classifier (TF-IDF and a small neural network) cannot run on this page. These are its
       own answers, recorded from shellsense_v3.pkl, with its confidence in whole percent. */
    const RECORDED = {
        'lock my computer': { sure: 96, note: 'LOCKS THE SCREEN', text: 'Locks the screen.' },
        'turn off the pc': { sure: 93, asks: true, note: 'SHUT DOWN? SAY YES.', text: 'Would shut the PC down, so it asks you first.' },
        'kill process 4120': { sure: 86, asks: true, note: 'END 4120? SAY YES.', text: 'Would end process 4120, so it asks you first.' },
        'restart my pc': { sure: 54, asks: true, note: 'RESTART? SAY YES.', text: 'Would restart the PC, so it asks you first.' },
        'order me a pizza': { sure: 68, no: true, note: 'NOT A TASK I KNOW', text: 'Recognised as something it has no command for, so nothing runs.' },
    };

    // What the bar is for: each kind of request, what it replaces, and three to try.
    const TASKS = [
        { key: 'files', label: 'Files', instead: 'Instead of digging through the Downloads folder.', tries: ['open last download', 'copy last download', 'copy my latest download'] },
        { key: 'zones', label: 'Time zones', instead: 'Instead of working out a meeting invite by hand.', tries: ['10:30 am est to ist', '6 pm ist to est', '9 am pst to ist'] },
        { key: 'timers', label: 'Timers', instead: 'Instead of picking up your phone and losing your focus.', tries: ['timer 25 min to stretch', 'remind me to call mom in 20 minutes', 'timer -5 min'] },
        { key: 'cleanup', label: 'Clean-up', instead: 'Instead of hunting through Settings when the PC is slow.', tries: ['my pc is laggy', 'clean temp files', 'disable spotify from startup'] },
        { key: 'windows', label: 'Windows', instead: 'Instead of clicking through menus. No fixed phrase here, so a trained model reads it.', tries: ['lock my computer', 'restart my pc', 'order me a pizza'] },
        { key: 'units', label: 'Units', instead: 'Instead of a web search in the middle of your work.', tries: ['10 miles to km', '72 f to c', '2 gb to mb'] },
        { key: 'maths', label: 'Maths', instead: 'Instead of opening a calculator.', tries: ['15% of 80', '(12 + 8) * 3', '1 / 0'] },
    ];
    const MAX_REQUEST = 60;

    /* Sorts a request in the app's own order: files, clean-up, timers, conversions, maths, then the model.
       `by` is who decided ('rule' or 'model'), `sure` the model's score, `asks` that it needs a yes first,
       `note` the few words that fit on a small screen. */
    function sortRequest(typed) {
        const text = typed.toLowerCase().trim().replace(/\s+/g, ' ').replace(/[?=.\s]+$/, '');
        const done = (kind, more) => ({ kind, by: 'rule', ok: true, asks: false, sure: null, value: null, ...more });
        const lost = (note, why) => done(null, { by: null, ok: false, note, text: why });
        if (!text) return lost('ASK FOR SOMETHING', 'Nothing typed yet. Pick a task above, or type one.');
        if (text.length > MAX_REQUEST) return lost('TOO LONG', `Keep it under ${MAX_REQUEST} characters.`);

        const file = /^(open|copy) (?:my |the )?(?:last|latest|most recent) download(?:ed)?(?: file)?$/.exec(text);
        if (file) {
            return file[1] === 'open'
                ? done('files', { note: 'OPENS THE FILE', text: 'Opens your newest download. A program is only previewed, never launched.' })
                : done('files', { note: 'COPIES THE FILE', text: 'Copies your newest download, ready to paste into a mail or a folder.' });
        }

        if (/^(?:clean|clear|delete|remove) (?:my |the )?temp(?: files)?$/.test(text) || /^(?:my |the )?(?:pc|computer|system) (?:is )?(?:slow|laggy|lags)$/.test(text)) {
            return done('cleanup', { asks: true, note: 'CLEAN UP? SAY YES.', text: 'Would clear the temporary files, so it asks you first.' });
        }
        const startup = /^(?:disable|remove) (.+) from startup$/.exec(text);
        if (startup) return done('cleanup', { asks: true, note: 'DISABLE? SAY YES.', text: `Would stop ${startup[1]} from opening with Windows, so it asks you first.` });

        const timer = readTimer(text);
        if (timer) {
            if (timer.n <= 0) return done('timers', { ok: false, note: 'LONGER THAN ZERO', text: 'Refused: a timer has to be longer than zero.' });
            const length = timer.over ? '24 hours' : timer.length;
            return done('timers', { value: length, note: `SET: ${length}`.slice(0, 22), text: `${timer.name}: set for ${length}. Windows alerts you when it is up.` });
        }

        const time = shiftTime(text);
        if (time === '') return done('zones', { ok: false, note: 'NO SUCH TIME', text: 'Refused: the clock has no such time.' });
        if (time) return done('zones', { value: time, note: time, text: time });
        const amount = convert(text);
        if (amount) return done('units', { value: amount, note: amount.slice(0, 22), text: amount });

        // Only digits and signs, or "x% of y": a sum, even a broken one.
        if (/^[\d\s+\-*/().%]+$/.test(text.replace(/% of /g, '% '))) {
            const out = calculate(text);
            const zero = /zero/.test(out.text);
            return out.ok ? done('maths', { value: out.value, note: `= ${out.value}`, text: `= ${out.value}` })
                : done('maths', { ok: false, zero, note: zero ? 'DIVIDE BY ZERO? NO.' : 'NOT RUNNING THAT', text: out.text });
        }

        if (Object.hasOwn(RECORDED, text)) {
            const { no, ...said } = RECORDED[text];
            return done('windows', { by: 'model', ok: !no, ...said });
        }
        return lost('NOT IN THIS DEMO', 'No phrase rule matches. The real app would ask its trained model now, which does not run on this page.');
    }

    function mountShell(root) {
        const form = el('form', 'demo-bar');
        const input = el('input');
        input.type = 'text';
        input.placeholder = 'my pc is laggy';
        input.autocomplete = 'off';
        input.spellcheck = false;
        input.maxLength = MAX_REQUEST;
        input.setAttribute('aria-label', 'Type a request');
        const run = button('Run');
        run.type = 'submit';
        form.append(input, run);

        const kinds = el('div', 'demo-keys demo-kinds');
        kinds.setAttribute('role', 'group');
        kinds.setAttribute('aria-label', 'Kinds of task');
        const instead = el('p', 'demo-instead');
        const sorted = el('p', 'demo-slip', 'Pick a kind of task to see how it is sorted.');
        const result = status('Nothing here touches your computer.');
        const groups = TASKS.map(task => {
            const group = el('div', 'demo-keys demo-tries');
            group.setAttribute('role', 'group');
            group.setAttribute('aria-label', `${task.label}: examples`);
            task.tries.forEach(text => group.appendChild(button(text, () => ask(text))));
            return group;
        });
        const turns = TASKS.map(() => 0);
        function open(key) {
            TASKS.forEach((task, i) => {
                const on = task.key === key;
                kinds.children[i].setAttribute('aria-pressed', String(on));
                groups[i].hidden = !on;
                if (on) instead.textContent = task.instead;
            });
        }
        function ask(text) {
            input.value = text;
            form.requestSubmit();
        }
        // Picking a kind runs its first example; picking it again runs the next.
        TASKS.forEach((task, i) => kinds.appendChild(button(task.label, () => {
            open(task.key);
            ask(task.tries[turns[i]++ % task.tries.length]);
        }, task.key)));
        open(TASKS[0].key);

        form.addEventListener('submit', e => {
            e.preventDefault();
            const out = sortRequest(input.value);
            const task = TASKS.find(t => t.key === out.kind);
            if (task) open(task.key);
            sorted.textContent = !task ? 'Not sorted.'
                : out.by === 'model' ? `${task.label}: read by the trained model, ${out.sure}% sure (recorded).`
                    : `${task.label}: matched by a phrase rule.`;
            result.textContent = out.text;
            tell('shellsense', { action: 'run', typed: input.value, ...out });
        });
        input.addEventListener('input', () => tell('shellsense', { action: 'type', typed: input.value }));
        root.prepend(kinds, instead, ...groups, form, sorted, result);
        return { state: () => ({ typed: input.value }) };
    }

    /* ---------- Campity: prioritize_tasks in app.py at 50f39d7, the first version ----------
       The reward is the score and a medical errand gets 1000 on top. Each preset is posted once:
       the original cannot order two equal scores. */
    const priority = (errand) => errand.reward + (errand.category === 'medical' ? 1000 : 0);
    const prioritize = (errands) => [...errands].sort((a, b) => priority(b) - priority(a));

    const WAITING = [
        { name: 'Print notes', category: 'printing', reward: 40 },
        { name: 'Parcel pickup', category: 'delivery', reward: 60 },
    ];
    const NEW_ERRANDS = [
        { name: 'Medicine pickup', category: 'medical', reward: 30, key: 'medical' },
        { name: 'Lab record binding', category: 'printing', reward: 120, key: 'binding' },
        { name: 'Canteen run', category: 'food', reward: 25, key: 'canteen' },
    ];

    function mountCrates(root) {
        let posted = [...WAITING];
        const keys = el('div', 'demo-keys');
        const queue = el('ol', 'errand-queue');
        queue.setAttribute('aria-label', 'Errand queue, most urgent first');
        const result = status('Post an errand and watch the queue reorder.');

        function draw(latest) {
            queue.replaceChildren(...prioritize(posted).map(e => el('li', e === latest ? 'latest' : '', `${e.name} · ${e.category} · reward ${e.reward}`)));
        }

        NEW_ERRANDS.forEach(errand => keys.appendChild(button(`Post ${errand.name.toLowerCase()}`, () => {
            const again = posted.includes(errand);
            if (!again) posted.push(errand);
            const place = prioritize(posted).indexOf(errand) + 1;
            const why = errand.category === 'medical' ? 'medical adds 1000 to its reward' : 'ranked by its reward';
            result.textContent = `${errand.name} ${again ? 'is already waiting, at' : 'joins at'} place ${place} of ${posted.length}: ${why}.`;
            draw(errand);
            tell('campity', { action: 'post', name: errand.name, again, place, queue: prioritize(posted) });
        }, `post-${errand.key}`)));
        keys.appendChild(button('Reset the queue', () => {
            posted = [...WAITING];
            result.textContent = 'Queue reset to two errands.';
            draw();
            tell('campity', { action: 'reset', queue: prioritize(posted) });
        }, 'reset'));

        draw();
        root.prepend(keys, queue, result);
        return { state: () => ({ queue: prioritize(posted) }) };
    }

    /* ---------- AI Learning Platform: the proctor in templates/exams.html at 8f1e1da ----------
       Every check looks at one webcam picture. No face, a second person or a phone is an infraction,
       and so is leaving the tab. The first gets a warning; the second closes the exam with 0. */
    const SIGHTS = {
        behave: { label: 'Sit still', ok: true, text: 'One face, no phone. Nothing to report.' },
        absent: { label: 'Leave the desk', text: 'You were detected as absent from the camera frame.' },
        second_person: { label: 'Bring a friend', text: 'A second person was detected in your webcam feed.' },
        phone: { label: 'Check a phone', text: 'A mobile phone was detected in your webcam feed.' },
        tab_switch: { label: 'Switch tabs', text: 'A tab switch was detected.' },
    };
    // Takes the infractions so far and what the proctor sees; an exam that is closed stays closed.
    function proctor(infractions, sight) {
        if (infractions >= 2) return { infractions, closed: true, violation: false };
        const violation = !SIGHTS[sight].ok;
        const total = infractions + (violation ? 1 : 0);
        return { infractions: total, closed: total >= 2, violation };
    }
    function mountExam(root) {
        let infractions = 0;
        const keys = el('div', 'demo-keys');
        const slip = el('p', 'demo-slip');
        const result = status('The exam is running. Behave, or don’t.');
        const draw = () => { slip.textContent = infractions >= 2 ? 'Exam closed · score 0' : `Infractions: ${infractions} of 2`; };
        Object.entries(SIGHTS).forEach(([sight, { label, text }]) => keys.appendChild(button(label, () => {
            const after = proctor(infractions, sight);
            const wasClosed = infractions >= 2;
            infractions = after.infractions;
            result.textContent = wasClosed ? 'This exam is already closed. Start a new one.'
                : !after.violation ? text
                    : after.closed ? `${text} Second infraction: the exam closes with a score of 0.`
                        : `${text} First infraction: a warning. The next one closes the exam.`;
            draw();
            tell('ai-learning-platform', { action: 'check', sight, violation: after.violation, infractions, closed: after.closed, wasClosed });
        }, sight)));
        keys.appendChild(button('New exam', () => {
            infractions = 0;
            result.textContent = 'New exam, clean record.';
            draw();
            tell('ai-learning-platform', { action: 'reset' });
        }, 'reset'));
        draw();
        root.prepend(keys, slip, result);
        return { state: () => ({ infractions, closed: infractions >= 2 }) };
    }

    /* ---------- Agent Pengu: acts out the design (router, intent guard, undo journal) ---------- */
    const REQUESTS = [
        { key: 'chat', label: 'What is RAM?', kind: 'chat', text: 'Chat: answered straight from the local model. No tool is even offered.' },
        { key: 'lookup', label: 'Find my resume', kind: 'lookup', text: 'Lookup: gets read-only tools, so it can look but not touch.' },
        { key: 'task', label: 'Merge these PDFs', kind: 'task', change: 'merged the PDFs', text: 'Task: the full agent loop runs. You asked for the merge, so the guard lets it through and the undo journal notes it.' },
        { key: 'eager', label: 'Merge PDFs, too eagerly', kind: 'task', change: 'merged the PDFs', blocked: 'delete the originals', text: 'Task: the merge runs, but the model also tried to delete the originals. Nobody asked for that, so the guard blocks it.' },
    ];
    function mountAgent(root) {
        let journal = [];
        const keys = el('div', 'demo-keys');
        const slip = el('p', 'demo-slip');
        const result = status('Give the agent something to do.');
        const draw = () => { slip.textContent = `Undo journal: ${journal.length ? journal.join(' · ') : 'empty'}`; };
        REQUESTS.forEach(r => keys.appendChild(button(r.label, () => {
            if (r.change) journal = [...journal, r.change].slice(-3);
            result.textContent = r.text;
            draw();
            tell('agent-pengu', { action: 'ask', key: r.key, kind: r.kind, text: r.label, blocked: r.blocked || null, journal: journal.length });
        }, `ask-${r.key}`)));
        keys.appendChild(button('Undo', () => {
            const undone = journal[journal.length - 1] || null;
            journal = journal.slice(0, -1);
            result.textContent = undone ? `Undone: ${undone}. The snapshot is back in place.` : 'Nothing to undo.';
            draw();
            tell('agent-pengu', { action: 'undo', undone, journal: journal.length });
        }, 'undo'));
        draw();
        root.prepend(keys, slip, result);
        return { state: () => ({ journal: journal.length }) };
    }

    /* ---------- GDC Attendance: acts out the two roles ---------- */
    const MEMBERS = ['Pip', 'Mo', 'Flip', 'Gus', 'Noot'];
    const CLUB_ROLES = [{ id: 'bearer', name: 'Office bearer' }, { id: 'president', name: 'President' }];
    const mayDo = (role, what) => what === 'mark' || role === 'president';
    function mountRoll(root) {
        let role = 'bearer';
        const here = new Set();
        const keys = el('div', 'demo-keys');
        keys.setAttribute('role', 'group');
        keys.setAttribute('aria-label', 'Your role');
        const list = el('div', 'demo-keys');
        list.setAttribute('role', 'group');
        list.setAttribute('aria-label', 'Members');
        const extra = el('div', 'demo-keys');
        const result = status('You are an office bearer. Take the roll.');
        CLUB_ROLES.forEach(r => {
            const b = button(r.name, () => {
                role = r.id;
                Array.from(keys.children).forEach(k => k.setAttribute('aria-pressed', String(k === b)));
                result.textContent = role === 'president' ? 'You are the president. Records and mail settings are yours too.' : 'You are an office bearer. You can take the roll.';
                tell('gdc-attendance', { action: 'role', role });
            }, `role-${r.id}`);
            b.setAttribute('aria-pressed', String(r.id === role));
            keys.appendChild(b);
        });
        MEMBERS.forEach((name, i) => {
            const b = button(name, () => {
                const present = !here.has(i);
                if (present) here.add(i); else here.delete(i);
                b.setAttribute('aria-pressed', String(present));
                result.textContent = `${name} is ${present ? 'present' : 'absent'}. ${here.size} of ${MEMBERS.length} here.`;
                tell('gdc-attendance', { action: 'mark', member: i, name, present, count: here.size });
            }, `mark-${i}`);
            b.setAttribute('aria-pressed', 'false');
            list.appendChild(b);
        });
        extra.appendChild(button('Change the mail settings', () => {
            const allowed = mayDo(role, 'mail');
            result.textContent = allowed ? 'Allowed. The president looks after the mail settings.' : 'Refused. An office bearer can take the roll, but not touch the mail settings.';
            tell('gdc-attendance', { action: 'mail', allowed, role });
        }, 'mail'));
        root.prepend(keys, list, extra, result);
        return { state: () => ({ role, here: [...here] }) };
    }

    /* ---------- MSME engine: the planned score, from the design. Nothing is built yet. ---------- */
    const WEIGHTS = [['Revenue health', 25], ['Cash flow', 25], ['Payment discipline', 20], ['Business network', 15], ['Activity and compliance', 15]];
    const healthScore = (values) => Math.round(values.reduce((sum, v, i) => sum + v * WEIGHTS[i][1], 0) / 100);
    // The part that costs the most points, which is what "how to improve" would name first.
    const weakest = (values) => values.reduce((worst, v, i) => ((100 - v) * WEIGHTS[i][1] > (100 - values[worst]) * WEIGHTS[worst][1] ? i : worst), 0);
    const SHOPS = [
        { key: 'steady', label: 'A steady fish shop', values: [78, 72, 85, 60, 70] },
        { key: 'broke', label: 'Busy but always broke', values: [90, 20, 45, 70, 60] },
        { key: 'new', label: 'Brand-new stall', values: [40, 55, 80, 25, 50] },
    ];
    function mountScore(root) {
        let values = [...SHOPS[0].values];
        const keys = el('div', 'demo-keys');
        const dials = el('div', 'demo-dials');
        const slip = el('p', 'demo-slip');
        const result = status('');
        const inputs = WEIGHTS.map(([name, weight], i) => {
            const label = el('label', '', `${name}, ${weight}%`);
            const input = el('input');
            Object.assign(input, { type: 'range', min: 0, max: 100, step: 5 });
            input.addEventListener('input', () => { values[i] = Number(input.value); draw(i); });
            label.appendChild(input);
            dials.appendChild(label);
            return input;
        });
        function draw(changed = -1) {
            const score = healthScore(values), low = weakest(values);
            inputs.forEach((input, i) => { input.value = values[i]; input.style.setProperty('--v', `${values[i]}%`); });
            slip.textContent = `Business Health Score: ${score} of 100`;
            result.textContent = values[low] >= 100 ? 'Nothing left to improve.' : `Costs the most points: ${WEIGHTS[low][0].toLowerCase()}. That is the first thing to fix.`;
            tell('msme-underwriting', { action: 'score', values: [...values], score, weakest: low, changed });
        }
        SHOPS.forEach(shop => keys.appendChild(button(shop.label, () => { values = [...shop.values]; draw(); }, `shop-${shop.key}`)));
        root.prepend(keys, dials, slip, result);
        draw();
        return {
            state: () => ({ values: [...values], score: healthScore(values), weakest: weakest(values) }),
            set(i, v) { values[i] = Math.max(0, Math.min(100, Math.round(v / 5) * 5)); draw(i); },
        };
    }

    const MOUNTS = {
        yardlogic: mountGate, 'reconcile-ai': mountScale, 'placement-qa': mountChest, shellsense: mountShell, campity: mountCrates,
        'ai-learning-platform': mountExam, 'agent-pengu': mountAgent, 'gdc-attendance': mountRoll, 'msme-underwriting': mountScore,
    };

    if (typeof module !== 'undefined') {
        module.exports = { SLOTS, allocate, checkInvoice, invoiceKey, INVOICES, SEEN, ROLES, QUESTIONS, ask, TASKS, sortRequest, calculate, prioritize, WAITING, NEW_ERRANDS, proctor, mayDo, healthScore, weakest, WEIGHTS, SHOPS };
    } else {
        window.Portfolio.demos = {};
        document.querySelectorAll('[data-demo]').forEach(node => {
            const id = node.dataset.demo;
            if (MOUNTS[id]) window.Portfolio.demos[id] = MOUNTS[id](node);
        });
    }
})();
