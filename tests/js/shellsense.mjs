/* The ShellSense demo against the real app. Every expected answer and score below was printed by
   ShellSense at commit 5919a08: its phrase parsers in preview mode, then its trained model. */
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';

const { TASKS, sortRequest } = createRequire(import.meta.url)('../../static/js/shelf-demos.js');

// text: [kind, who decided, runs, asks first, answer or score]
const REAL = {
    '15% of 80': ['maths', 'rule', true, false, 12],
    '(12 + 8) * 3': ['maths', 'rule', true, false, 60],
    '1 / 0': ['maths', 'rule', false, false],
    '10 miles to km': ['units', 'rule', true, false, '16.0934 km'],
    '5 kg to lb': ['units', 'rule', true, false, '11.0231 lb'],
    '72 f to c': ['units', 'rule', true, false, '22.22 °C'],
    '2 gb to mb': ['units', 'rule', true, false, '2048 mb'],
    '10:30 am est to ist': ['zones', 'rule', true, false, '09:00 PM IST'],
    '6 pm ist to est': ['zones', 'rule', true, false, '07:30 AM EST'],
    '9 am pst to ist': ['zones', 'rule', true, false, '10:30 PM IST'],
    'open last download': ['files', 'rule', true, false],
    'copy last download': ['files', 'rule', true, false],
    'copy my latest download': ['files', 'rule', true, false],
    'timer 25 min to stretch': ['timers', 'rule', true, false, '25 minutes'],
    'timer 5 mins to check oven': ['timers', 'rule', true, false, '5 minutes'],
    'set a 10 minute timer': ['timers', 'rule', true, false, '10 minutes'],
    'remind me to call mom in 20 minutes': ['timers', 'rule', true, false, '20 minutes'],
    'timer -5 min': ['timers', 'rule', false, false],
    'clean temp files': ['cleanup', 'rule', true, true],
    'my pc is laggy': ['cleanup', 'rule', true, true],
    'disable spotify from startup': ['cleanup', 'rule', true, true],
    'lock my computer': ['windows', 'model', true, false, 96],
    'turn off the pc': ['windows', 'model', true, true, 93],
    'restart my pc': ['windows', 'model', true, true, 54],
    'kill process 4120': ['windows', 'model', true, true, 86],
    'order me a pizza': ['windows', 'model', false, false, 68],
};

for (const [text, [kind, by, ok, asks, answer]] of Object.entries(REAL)) {
    const got = sortRequest(text);
    assert.deepEqual([got.kind, got.by, got.ok, got.asks], [kind, by, ok, asks], text);
    if (answer !== undefined) assert.equal(by === 'model' ? got.sure : got.value, answer, text);
    assert.ok(got.text && got.note.length <= 22, `${text}: the note must fit the bar in the 3D room`);
}

// Every ready-made example is one of the checked phrases, and sits under the kind it is sorted into.
for (const task of TASKS) {
    assert.ok(task.instead && task.tries.length === 3, task.key);
    for (const text of task.tries) {
        assert.ok(text in REAL, `${text} was never checked against the real app`);
        assert.equal(REAL[text][0], task.key, text);
    }
}

// Free text the demo has no recorded answer for must say so, never guess a task or a score.
for (const text of ['play some music', 'import os', '__import__("os")', '10 miles to kg']) {
    const got = sortRequest(text);
    assert.deepEqual([got.kind, got.by, got.ok, got.sure], [null, null, false, null], text);
}
assert.equal(sortRequest('25:00 pm est to ist').ok, false);
assert.equal(sortRequest('   ').ok, false);
assert.equal(sortRequest('9'.repeat(200)).ok, false);
