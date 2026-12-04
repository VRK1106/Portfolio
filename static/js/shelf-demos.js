/* shelf-demos.js — small demos on the project shelf, loaded when the work section is near.
   Each rule is a copy of the real project's; nothing typed or clicked leaves the browser. */

(function () {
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
        const el = (tag, className, text) => {
            const node = document.createElement(tag);
            if (className) node.className = className;
            if (text) node.textContent = text;
            return node;
        };
        const taken = new Set();
        const cars = el('div', 'gate-cars');
        const grid = el('ul', 'gate-slots');
        grid.setAttribute('aria-label', 'Parking slots');
        const result = el('p', 'gate-result', 'Send a car through the gate.');
        result.setAttribute('role', 'status');
        result.setAttribute('aria-live', 'polite');

        function draw(latest) {
            grid.replaceChildren(...SLOTS.map(s => {
                const full = taken.has(s.id);
                const cell = el('li', [full && 'taken', s.id === latest && 'latest'].filter(Boolean).join(' '), s.id);
                cell.appendChild(el('small', '', full ? 'taken' : s.size.toLowerCase()));
                return cell;
            }));
        }

        function button(label, onClick) {
            const b = el('button', 'btn', label);
            b.type = 'button';
            b.addEventListener('click', onClick);
            cars.appendChild(b);
        }

        Object.values(SIZES).forEach(size => button(`${size} car`, () => {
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
        }));
        button('Empty the yard', () => {
            taken.clear();
            result.textContent = 'All 12 slots are free.';
            draw();
        });

        draw();
        root.prepend(cars, grid, result);
    }

    if (typeof module !== 'undefined') {
        module.exports = { SLOTS, allocate };
    } else {
        document.querySelectorAll('[data-demo="yardlogic"]').forEach(mountGate);
    }
})();
