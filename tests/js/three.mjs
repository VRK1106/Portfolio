/* Lets Node load the 3D scenes: the import map the pages use, and a page with nothing in it to draw on. */
import { registerHooks } from 'node:module';

const js = new URL('../../static/js/', import.meta.url);
registerHooks({
    resolve(name, context, next) {
        if (name === 'three') return next(new URL('vendor/three.min.js', js).href, context);
        if (name.startsWith('3d/')) return next(new URL(`${name}.js`, js).href, context);
        return next(name, context);
    },
});

const pen = new Proxy({}, { get: (_, key) => (key === 'measureText' ? () => ({ width: 10 }) : () => {}), set: () => true });
const element = () => ({
    getContext: () => pen, appendChild() {}, remove() {}, offsetWidth: 100, offsetHeight: 20,
    classList: { add() {}, remove() {} }, style: { setProperty() {} },
});
globalThis.document = Object.assign(new EventTarget(), { createElement: element, querySelector: () => null });
globalThis.window = { Portfolio: { fx: { burst() {} } } };
export const overlay = element();
