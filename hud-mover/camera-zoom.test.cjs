const {test} = require('node:test');
const assert = require('node:assert/strict');
const vm = require('node:vm');
const fs = require('node:fs');
test('camera selection persists, restores after travel, and yields to inspection', () => {
  let tick, actual = 1, inGame = true, saved = '0.5', calls = 0;
  const buttons = [{}, {}, {}], output = {}, host = {style: {}, addEventListener() {}, attachShadow: () => ({querySelectorAll: () => buttons, querySelector: () => output})};
  let renderedZoom, renderThis;
  const window = {Render(value) { renderedZoom = actual; renderThis = this; return value; }, Web_IsInGameReady: () => Number(inGame), GetGameplayCameraZoom: () => actual, SetGameplayCameraZoom: value => {actual = value; calls++;}};
  vm.runInNewContext(fs.readFileSync(__dirname + '/camera-zoom.js', 'utf8'), {
    window, document: {createElement: () => host, body: {append() {}, classList: {contains: () => false}}},
    localStorage: {getItem: () => saved, setItem: (key, value) => {saved = value;}}, setInterval: fn => {tick = fn;}
  });
  tick(); assert.equal(actual, .5);
  // Native getter may lag or native camera may adjust zoom. Do not continually
  // reset it while the player remains in the same gameplay session.
  actual = 1;
  for (let i = 0; i < 20; i++) tick();
  assert.equal(calls, 1); assert.equal(actual, 1);
  const context = {};
  assert.equal(window.Render.call(context, 42), 42);
  assert.equal(renderedZoom, .5); assert.equal(renderThis, context);
  const before = calls;
  window.Render(); assert.equal(calls, before);
  actual = 1; window.Render(); assert.equal(renderedZoom, .5);
  buttons[0].onclick(); assert.equal(actual, .35); assert.equal(saved, '0.35');
  window.akCameraInspect = true; actual = 2; tick(); assert.equal(actual, 2);
  window.Render(); assert.equal(renderedZoom, 2);
  window.akCameraInspect = false; inGame = false; tick(); assert.equal(host.hidden, true);
  inGame = true; tick(); assert.equal(actual, .35);
  buttons[2].onclick(); assert.equal(actual, 1);
  for (let i = 0; i < 20; i++) buttons[0].onclick();
  assert.equal(actual, .25); assert.equal(buttons[0].disabled, true);
  // New native camera/density controls can mount after this legacy addon.
  // Once present, even an already wrapped Render must leave their zoom alone.
  window.akApplyViewZoom=()=>{};window.akGraphicsDetail=2;
  actual=3.2;const modernCalls=calls;tick();window.Render();
  assert.equal(actual,3.2);assert.equal(calls,modernCalls);assert.equal(host.hidden,true);
});
