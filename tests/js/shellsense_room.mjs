/* Plays every kind of answer in the ShellSense room, from the page's event to the room at rest again. */
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { overlay } from './three.mjs';

const { TASKS, sortRequest } = createRequire(import.meta.url)('../../static/js/shelf-demos.js');
const { Group, PerspectiveCamera } = await import('three');
const { createHost } = await import('3d/host');
const { default: room } = await import('3d/rooms/shellsense');

const host = createHost({ camera: new PerspectiveCamera(), overlay, rect: () => ({ left: 0, top: 0, width: 800, height: 600 }) });
const ctx = host.scope(new Group(), room.size, 'shellsense');
const heard = [];
ctx.sound = (name) => heard.push(name);
const life = room.build(ctx);

let now = performance.now();
async function run(seconds) {
    for (let i = 0; i < seconds * 30; i++) {
        now += 1000 / 30;
        host.frame(1 / 30, now);
        life.update(1 / 30, now);
        host.labels(1 / 30);
        await new Promise(setImmediate); // the steps of a sequence are promises
    }
}

const ENDS = { ok: 'cannon', asks: 'alarm', zero: 'splash', no: 'bonk', empty: 'no' };
for (const typed of [...TASKS.flatMap(t => t.tries), 'play some music', '']) {
    const out = sortRequest(typed);
    heard.length = 0;
    document.dispatchEvent(new CustomEvent('demo:shellsense', { detail: { action: 'type', typed: typed.slice(0, 2) } }));
    document.dispatchEvent(new CustomEvent('demo:shellsense', { detail: { action: 'run', typed, ...out } }));
    await run(9);
    const end = !typed ? 'empty' : out.asks ? 'asks' : out.ok ? 'ok' : out.zero ? 'zero' : 'no';
    assert.ok(heard.includes(ENDS[end]), `${typed || '(nothing)'} should end with ${ENDS[end]}, heard ${heard}`);
    assert.equal(heard.includes('cannon'), end === 'ok', `${typed}: only something that runs is fired`);
    // Only what no rule fits makes the classifier think.
    if (typed) assert.equal(heard.includes('ding'), out.by === 'rule', `${typed}: the matching parser rings`);
}
process.exit(0);
