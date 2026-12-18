global.window = globalThis; window.addEventListener = () => {};
global.I18N = { t: k => k, pick: o => o.en, lang: 'en' };
global.document = { getElementById: () => null, body: { classList: { contains: () => false } } };
global.requestAnimationFrame = () => {};
require('../public/js/robot.js');
const src = require('fs').readFileSync(require('path').join(__dirname, '../public/js/robot.js'), 'utf8');
// pull example code by evaluating EX via translate on known snippets
const exs = [...src.matchAll(/code:\n`([\s\S]*?)` \}/g)].map(m => m[1]);
console.log('examples', exs.length);
for (const c of exs) {
  const js = ROBOT.translate(c);
  try { new Function('__api', 'with(__api){\n' + js + '\n;return {setup: typeof setup==="function"?setup:null, loop: typeof loop==="function"?loop:null};}'); console.log('OK compile'); }
  catch (e) { console.log('FAIL', e.message); console.log(js); }
}
console.log(ROBOT.translate(`unsigned long last = 0;
int arr[3] = {1,2,3};
float buf[10];
int add(int a, float b);
int add(int a, float b) { return (int)(a + b); }
void loop() { for (int i = 0; i < 3; i++) { while (digitalRead(2) == LOW) {} } for(;;){break;} }`));
