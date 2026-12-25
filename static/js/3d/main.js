/* main.js — puts a 3D scene in every [data-stage] box as it comes near the screen. The attribute names
   the module ("stack", or "room:campity" for a project's room). Where core.js
   (scene3d) says 'flat', the drawings and text that are already in the page stay. */

const P = window.Portfolio;

async function start(box) {
    const name = box.dataset.stage;
    if (P.scene3d.flat) return;
    try {
        const { mount } = await import('3d/stage');
        let stage;
        if (name.startsWith('room:')) {
            const id = name.slice(5);
            const [{ roomScene }, room] = await Promise.all([import('3d/room'), import(`3d/rooms/${id}`)]);
            const steps = JSON.parse(box.dataset.steps || '[]');
            stage = mount(box, roomScene(room.default, steps), { id });
            wireXray(box, stage);
        } else {
            const scene = await import(`3d/${name}`);
            stage = mount(box, scene.default, { id: name });
        }
        if (P.scene3d.flat) { stage.fail(); return; } // it went flat while this was loading
        P.stages[name] = stage;
        if (name === 'specimen') document.querySelector('.guide-wear').hidden = false;
    } catch (err) {
        console.error(err);
        box.classList.add('is-flat');
    }
}

// The X-ray slider beside a room, if it has one.
function wireXray(box, stage) {
    const slider = document.querySelector(`.xray[data-for="${box.id}"]`);
    if (!slider || stage.life.xray === undefined) return;
    slider.hidden = false;
    slider.dataset.wired = '';
    const input = slider.querySelector('input');
    const set = () => { stage.life.xray = input.value / 100; input.style.setProperty('--v', `${input.value}%`); };
    input.addEventListener('input', set);
    set();
}

P.stages = {};
const boxes = [...document.querySelectorAll('[data-stage]')];
// Live scenes hand their boxes back; the rest never start.
function flatten() {
    if (!P.scene3d.flat) return;
    Object.values(P.stages).forEach(s => s.fail());
    boxes.forEach(b => b.classList.add('is-flat'));
    document.querySelectorAll('.xray[data-wired]').forEach(x => { x.hidden = true; delete x.dataset.wired; });
    document.querySelector('.guide-wear')?.setAttribute('hidden', '');
}
flatten();
document.addEventListener('portfolio:scene', flatten);
if (!P.scene3d.flat) {
    const io = new IntersectionObserver(entries => entries.forEach(e => {
        if (!e.isIntersecting) return;
        io.unobserve(e.target);
        start(e.target);
    }), { rootMargin: '700px 0px' });
    boxes.forEach(b => io.observe(b));
}
