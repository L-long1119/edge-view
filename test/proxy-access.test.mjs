import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import { readFileSync } from 'node:fs';

const html = readFileSync(new URL('../admin/index.html', import.meta.url), 'utf8');
const start = html.indexOf('let proxyAccessEnabled = null;');
const end = html.indexOf('// 初始化', start);
function setup(fetch) {
  const classes = new Set(), attributes = new Map(), toasts = [];
  const button = { disabled: true, textContent: '', title: '',
    classList: { toggle(name, value) { if (value) classes.add(name); else classes.delete(name); } },
    setAttribute: (name, value) => attributes.set(name, value),
  };
  const api = vm.runInNewContext(html.slice(start, end) + '\n({loadProxyAccess,toggleProxyAccess})', {
    document: { getElementById: () => button }, fetch, showToast: (...args) => toasts.push(args),
  });
  return { ...api, button, classes, attributes, toasts };
}
const response = enabled => ({ ok: true, json: async () => ({ enabled }) });

test('the initially disabled access button is placed before advanced configuration', () => {
  assert.ok(html.indexOf('id="proxyAccessBtn"') < html.indexOf('id="modeToggleBtn"'));
  assert.match(html, /id="proxyAccessBtn"[\s\S]*?disabled>开启访问<\/button>/);
});

test('loading the stored state and toggling use the authenticated dedicated API', async () => {
  const calls = [];
  let enabled = false;
  const fixture = setup(async (url, options) => {
    calls.push({ url, options });
    if (options.method === 'PUT') enabled = JSON.parse(options.body).enabled;
    return response(enabled);
  });
  await fixture.loadProxyAccess();
  assert.equal(fixture.button.textContent, '开启访问');
  assert.equal(fixture.button.disabled, false);
  await fixture.toggleProxyAccess();
  assert.equal(enabled, true);
  assert.equal(fixture.button.textContent, '关闭访问');
  assert.equal(fixture.attributes.get('aria-pressed'), 'true');
  assert.equal(calls[1].url, '/admin/proxy-access.json');
  assert.equal(calls[1].options.credentials, 'same-origin');
  assert.equal(calls[1].options.cache, 'no-store');
  await fixture.toggleProxyAccess();
  assert.equal(enabled, false);
  assert.equal(fixture.button.textContent, '开启访问');
});

test('an unreadable state keeps the button disabled', async () => {
  const fixture = setup(async () => ({ ok: false, json: async () => ({ error: 'unavailable' }) }));
  await fixture.loadProxyAccess();
  assert.equal(fixture.button.disabled, true);
  assert.equal(fixture.toasts.length, 1);
});

test('a failed write does not display an unconfirmed activation', async () => {
  let calls = 0;
  const fixture = setup(async () => {
    if (++calls === 1) return response(false);
    throw new Error('fixture network failure');
  });
  await fixture.loadProxyAccess();
  await fixture.toggleProxyAccess();
  assert.equal(fixture.button.disabled, true);
  assert.equal(fixture.attributes.get('aria-pressed'), 'false');
  assert.equal(fixture.classes.has('btn-danger'), false);
});

test('repeated clicks cannot submit another update while a save is pending', async () => {
  let resolve, writes = 0;
  const fixture = setup(async (_, options) => {
    if (options.method !== 'PUT') return response(false);
    writes++;
    return new Promise(done => { resolve = done; });
  });
  await fixture.loadProxyAccess();
  const saving = fixture.toggleProxyAccess();
  assert.equal(fixture.button.disabled, true);
  await fixture.toggleProxyAccess();
  assert.equal(writes, 1);
  resolve(response(true));
  await saving;
  assert.equal(fixture.button.textContent, '关闭访问');
});
