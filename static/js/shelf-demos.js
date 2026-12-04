/* shelf-demos.js — small demos on the project shelf, loaded when the work section is near.
   Each rule is a copy of the real project's; nothing typed or clicked leaves the browser. */

(function () {
    function el(tag, className, text) {
        const node = document.createElement(tag);
        if (className) node.className = className;
        if (text) node.textContent = text;
        return node;
    }
    function button(label, onClick) {
        const b = el('button', 'btn', label);
        b.type = 'button';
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
        })));
        cars.appendChild(button('Empty the yard', () => {
            taken.clear();
            result.textContent = 'All 12 slots are free.';
            draw();
        }));

        draw();
        root.prepend(cars, grid, result);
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
        ['Good invoice', GOOD],
        ['Wrong total', { ...GOOD, invoice_number: 'DEMO/043', total_amount: 12800 }],
        ['Bad GSTIN', { ...GOOD, invoice_number: 'DEMO/044', supplier_gstin: '29ABCDE1234F1Y5' }],
        ['Duplicate', SEEN],
    ];

    function mountScale(root) {
        const ledger = new Set([invoiceKey(SEEN)]);
        const keys = el('div', 'demo-keys');
        const slip = el('p', 'demo-slip', 'No invoice on the scale yet.');
        const result = status('Drop an invoice. One earlier invoice, DEMO/041, is already in the ledger.');
        INVOICES.forEach(([label, inv]) => keys.appendChild(button(label, () => {
            const found = checkInvoice(inv, ledger);
            slip.textContent = `${inv.invoice_number} · GSTIN ${inv.supplier_gstin} · ${inv.subtotal} + ${inv.tax_amount} tax = ${inv.total_amount}`;
            if (!found.length) ledger.add(invoiceKey(inv));
            result.textContent = found.length
                ? `Blocked and sent to a person: ${found.map(f => f.text).join('; ')}.`
                : 'Passes the guardrails and moves on to matching.';
        })));
        keys.appendChild(button('Reset the ledger', () => {
            ledger.clear();
            ledger.add(invoiceKey(SEEN));
            slip.textContent = 'No invoice on the scale yet.';
            result.textContent = 'Ledger reset. Only DEMO/041 is in it.';
        }));
        root.prepend(keys, slip, result);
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
            });
            b.setAttribute('aria-pressed', String(r === role));
            keys.appendChild(b);
        });
        QUESTIONS.forEach(q => list.appendChild(button(q.text, () => {
            const answer = ask(role.id, q.needs);
            result.textContent = `${answer.open ? '🔓' : '🔒'} ${answer.text}`;
        })));
        root.prepend(keys, reach, list, result);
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
        });
        root.prepend(form, result);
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
        { name: 'Medicine pickup', category: 'medical', reward: 30 },
        { name: 'Lab record binding', category: 'printing', reward: 120 },
        { name: 'Canteen run', category: 'food', reward: 25 },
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
        })));
        keys.appendChild(button('Reset the queue', () => {
            posted = [...WAITING];
            result.textContent = 'Queue reset to two errands.';
            draw();
        }));

        draw();
        root.prepend(keys, queue, result);
    }

    const MOUNTS = { yardlogic: mountGate, 'reconcile-ai': mountScale, 'placement-qa': mountChest, shellsense: mountShell, campity: mountCrates };

    if (typeof module !== 'undefined') {
        module.exports = { SLOTS, allocate, checkInvoice, invoiceKey, INVOICES, SEEN, ROLES, QUESTIONS, ask, calculate, prioritize, WAITING, NEW_ERRANDS };
    } else {
        document.querySelectorAll('[data-demo]').forEach(node => {
            if (MOUNTS[node.dataset.demo]) MOUNTS[node.dataset.demo](node);
        });
    }
})();
