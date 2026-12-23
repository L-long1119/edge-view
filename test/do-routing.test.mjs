import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

const html = readFileSync(new URL('../admin/index.html', import.meta.url), 'utf8');
const start = html.indexOf('let doRoutingSaving = false;');
const end = html.indexOf('async function saveConfigToServer(', start);
function setup(fetch) {
  const elements = { doDomains: { value: '', disabled: false }, saveDORoutingBtn: {}, cancelDORoutingBtn: {} };
  const currentConfig = { DO_DOMAINS: ['old.example'] }, originalConfig = { DO_DOMAINS: ['old.example'] };
  const modifiedSections = new Set(['doRouting']), toasts = [];
  const api = vm.runInNewContext(html.slice(start, end) + '\n({renderDORouting,saveDORouting,cancelDORouting,updateDORoutingButtons})', {
    document: { getElementById: id => elements[id] }, currentConfig, originalConfig,
    modifiedSections, showToast: (...args) => toasts.push(args), fetch,
  });
  return { ...api, elements, currentConfig, originalConfig, modifiedSections, toasts };
}

test('DO routing displays the saved domain list in the page', () => {
  assert.ok(html.includes('id="doRoutingModule"'));
  const view = setup();
  view.renderDORouting({ DO_DOMAINS: ['github.com', '*.example.com'] });
  assert.equal(view.elements.doDomains.value, 'github.com\n*.example.com');
});

test('saving uses the dedicated API and records the normalized list as the cancel baseline', async () => {
  let request;
  const view = setup(async (url, options) => {
    request = { url, options };
    return { ok: true, json: async () => ({ domains: ['new.example', '*.example.com'] }) };
  });
  view.elements.doDomains.value = 'NEW.EXAMPLE\n*.example.com';
  await view.saveDORouting();
  assert.equal(request.url, '/admin/do-routing.json');
  assert.equal(request.options.method, 'PUT');
  assert.deepEqual(JSON.parse(request.options.body), { domains: 'NEW.EXAMPLE\n*.example.com' });
  assert.equal(view.elements.doDomains.value, 'new.example\n*.example.com');
  assert.deepEqual([...view.originalConfig.DO_DOMAINS], ['new.example', '*.example.com']);
  assert.equal(view.modifiedSections.has('doRouting'), false);
  view.elements.doDomains.value = 'unsaved.example';
  view.modifiedSections.add('doRouting');
  view.cancelDORouting();
  assert.equal(view.elements.doDomains.value, 'new.example\n*.example.com');
});

test('an empty input can be saved to explicitly disable routing', async () => {
  const view = setup(async (_, options) => {
    assert.deepEqual(JSON.parse(options.body), { domains: '' });
    return { ok: true, json: async () => ({ domains: [] }) };
  });
  await view.saveDORouting();
  assert.equal(view.elements.doDomains.value, '');
  assert.equal(view.currentConfig.DO_DOMAINS.length, 0);
  assert.equal(view.originalConfig.DO_DOMAINS.length, 0);
});

test('a rejected save keeps the edit and the previously saved configuration', async () => {
  const view = setup(async () => ({ ok: false, json: async () => ({ error: '域名无效' }) }));
  view.elements.doDomains.value = 'https://bad.example';
  await view.saveDORouting();
  assert.equal(view.elements.doDomains.value, 'https://bad.example');
  assert.deepEqual(view.originalConfig.DO_DOMAINS, ['old.example']);
  assert.equal(view.modifiedSections.has('doRouting'), true);
  assert.equal(view.elements.doDomains.disabled, false);
  assert.match(view.toasts[0][0], /域名无效/);
});
