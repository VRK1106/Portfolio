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

    /* ---------- ShellSense: a subset of src/shellsense/services/math_parser.py at 5919a08 ----------
       Numbers, + - * / ( ) and "x% of y". Parsed by hand: nothing typed is ever run as code. */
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

    function mountShell(root) {
        const form = el('form', 'demo-bar');
        const input = el('input');
        input.type = 'text';
        input.placeholder = '15% of 80';
        input.autocomplete = 'off';
        input.spellcheck = false;
        input.setAttribute('aria-label', 'Type a sum');
        const run = button('Run');
        run.type = 'submit';
        form.append(input, run);
        const result = status(HINT);
        form.addEventListener('submit', e => {
            e.preventDefault();
            const out = calculate(input.value);
            result.textContent = out.ok ? `= ${out.value}` : out.text;
            tell('shellsense', { action: 'run', text: input.value, ok: out.ok, value: out.ok ? out.value : null });
        });
        input.addEventListener('input', () => tell('shellsense', { action: 'type', text: input.value }));
        // Ready-made sums, one of them hostile.
        const tries = el('div', 'demo-keys');
        ['15% of 80', '(12 + 8) * 3', '1 / 0', 'import os'].forEach((sum, i) => tries.appendChild(button(sum, () => {
            input.value = sum;
            form.requestSubmit();
        }, `sum-${i}`)));
        root.prepend(form, tries, result);
        return { state: () => ({ text: input.value }) };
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
        module.exports = { SLOTS, allocate, checkInvoice, invoiceKey, INVOICES, SEEN, ROLES, QUESTIONS, ask, calculate, prioritize, WAITING, NEW_ERRANDS, proctor, mayDo, healthScore, weakest, WEIGHTS, SHOPS };
    } else {
        window.Portfolio.demos = {};
        document.querySelectorAll('[data-demo]').forEach(node => {
            const id = node.dataset.demo;
            if (MOUNTS[id]) window.Portfolio.demos[id] = MOUNTS[id](node);
        });
    }
})();
