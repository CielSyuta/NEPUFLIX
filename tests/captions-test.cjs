const assert = require('node:assert/strict');
const fs = require('node:fs');
const {JSDOM} = require('jsdom');
const dom = new JSDOM('<video></video><video></video>', {runScripts: 'outside-only'});
const w = dom.window;
const [video, other] = w.document.querySelectorAll('video');
const messages = [], renders = [], changes = [], timers = new Map();
let token = 0;
w.TextDecoder = TextDecoder;
w.setTimeout = (callback, delay) => {timers.set(++token, {callback, delay}); return token;};
w.clearTimeout = token => timers.delete(token);
w.eval(fs.readFileSync('nepu-lounge/captions.js', 'utf8'));
const api = w.__nlCaptions;
const attach = target => api.attach(target, {
  render: line => renders.push(line),
  status: message => messages.push(message),
  change: () => changes.push(api.getState())
});
const file = (name, text) => ({name, text: async () => text});
const event = (type, target = video) => target.dispatchEvent(new w.Event(type));
const seek = (at, target = video) => {
  target.currentTime = at;
  event('seeked', target);
  return renders.at(-1);
};
const srt = [
  '\uFEFF1', '00:00:01,500 --> 00:00:05,000', '<i>Hi</i> &amp; &#x1F30E;', 'Second line',
  '2', '00:00:02,000 --> 00:00:03,000', '{\\an8}Overlapping',
  '', '3', '00:00:04,000 --> 00:00:02,000', 'Invalid',
  '', '4', '00:00:00,000 --> 00:00:00,300', 'First'
].join('\r\n');
const vtt = [
  'WEBVTT', '', 'NOTE A comment', '00:00.000 --> 00:01.100', 'Comment', '',
  'STYLE', '::cue { color: red; }', '', 'cue-id', '00:00.000 --> 00:01.125 align:start',
  '<v Alice><c.green>Alice</c> &lt;3 <00:00.400>🌻', '',
  '00:01.125 --> 00:05.000', '<img src=x onerror="alert(1)">Sample<br>text'
].join('\n');
(async () => {
  attach(video);
  assert.equal(await api.importFile(file('demo.srt', srt)), true);
  assert.deepEqual({...api.getState()}, {count: 3, enabled: true, name: 'demo.srt', offset: 0});
  assert.equal(renders.at(-1), 'First');
  assert.equal(seek(.3), '');
  assert.equal(seek(1.5), 'Hi & 🌎\nSecond line');
  assert.equal(seek(2.9), 'Hi & 🌎\nSecond line\nOverlapping');
  assert.equal(seek(3), 'Hi & 🌎\nSecond line');
  assert.equal(seek(5), '');
  assert.equal(seek(2), 'Hi & 🌎\nSecond line\nOverlapping');
  api.shift(1);
  assert.equal(renders.at(-1), '');
  api.shift(-1.5);
  assert.equal(api.getState().offset, -.5);
  assert.equal(renders.at(-1), 'Hi & 🌎\nSecond line\nOverlapping');
  api.setEnabled(false);
  assert.equal(seek(1.8), '');
  api.setEnabled(true);
  assert.equal(renders.at(-1), 'Hi & 🌎\nSecond line\nOverlapping');
  assert.equal(changes.length, 5);
  assert.equal(await api.importFile(file('bad.srt', 'WEBVTT\nNo cues')), false);
  assert.match(messages.at(-1), /No timed subtitles/);
  assert.equal(await api.importFile({name:'unreadable', text:async () => {throw Error();}}), false);
  assert.equal(api.getState().name, 'demo.srt');
  const local = new w.File([vtt], 'track.vtt', {type: 'text/vtt'});
  assert.equal(await api.importFile(local), true);
  assert.equal(api.getState().offset, 0);
  assert.equal(api.getState().count, 2);
  assert.equal(seek(0), 'Alice <3 🌻');
  assert.equal(seek(1.125), 'Sample\ntext');
  event('ended');
  assert.equal(renders.at(-1), '');
  const bytes = Buffer.from('\uFEFF' + vtt, 'utf16le');
  const utf16 = {name: 'other.vtt', arrayBuffer: async () => bytes};
  assert.equal(await api.importFile(utf16), true);
  assert.equal(seek(1), 'Alice <3 🌻');
  Object.defineProperty(video, 'paused', {value: false});
  video.playbackRate = 2;
  event('playing');
  assert.equal(timers.size, 1);
  const timer = [...timers.values()][0];
  assert.equal(timer.delay, 63);
  video.currentTime = 1.126;
  timer.callback();
  assert.equal(renders.at(-1), 'Sample\ntext');
  assert.equal(timers.size, 1);
  let resolve;
  const pending = api.importFile({name:'old.srt', text: () => new Promise(r => {resolve = r;})});
  attach(other);
  resolve(srt);
  assert.equal(await pending, false);
  assert.equal(timers.size, 0);
  assert.equal(api.getState().count, 0);
  assert.equal(await api.importFile(file('new.vtt', vtt)), true);
  assert.equal(seek(2, other), 'Sample\ntext');
  event('ended', video);
  assert.equal(renders.at(-1), 'Sample\ntext');
  api.detach();
  assert.equal(renders.at(-1), '');
  assert.equal(changes.at(-1).count, 0);
  assert.equal(api.getState().name, '');
  assert.equal(api.getState().enabled, false);
  console.log('Passed local SRT/VTT parsing, Unicode, timing, reseek, overlap, speed, offset, invalid files and video switching.');
})().catch(err => {console.error(err);process.exitCode = 1;}).finally(() => w.close());
