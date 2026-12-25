/* Fishes out every certificate, twice over, in the real scene with nothing drawn. A name that does not
   exist only fails when its branch runs, and the boot, the seal and the crab each have their own. */
import assert from 'node:assert/strict';
import './three.mjs';

const caught = [];
document.addEventListener('fishing:catch', (e) => caught.push(e.detail.title));

const { default: scene } = await import('3d/fishing');
const certs = Array.from({ length: 7 }, (_, i) => ({ issuer: `Issuer ${i}`, title: `Certificate ${i}` }));
const quiet = () => {};
const limb = () => ({ rotation: { x: 0, y: 0, z: 0 } });
let water = null;
const life = scene.build({
    box: { dataset: { certs: JSON.stringify(certs) } },
    add: quiet, sound: quiet, burst: quiet, say: quiet,
    clickable(object, use) { if (use.cursor === 'cast') water = use.onClick; },
    penguin: () => ({ arms: [limb(), limb()], body: limb(), stop: quiet, act: quiet, mood: quiet, talk: quiet, turnTo: quiet }),
});

let now = 0;
const run = (seconds) => { for (let i = 0; i < seconds * 60; i++) { now += 1000 / 60; life.update(1 / 60, now); } };
for (let round = 0; round < 2; round++) {
    for (let i = 0; i < certs.length; i++) {
        water({ x: 1 });
        run(12); // long enough for something else to bite first
        assert.deepEqual(caught.splice(0), [certs[i].title], `round ${round + 1}, touch ${i + 1}`);
    }
}
