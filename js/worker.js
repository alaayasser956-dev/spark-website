import { decoder } from './decode.js';
const run = decoder((m, t) => postMessage(m, t));
onmessage = e => run(e.data);
postMessage({ ready: true });
