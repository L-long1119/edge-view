import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

const html = readFileSync(new URL('../admin/index.html', import.meta.url), 'utf8');
const start = html.indexOf('let doRoutingSaving = false;');
const end = html.indexOf('async function saveConfigToServer(', start);
function setup(fetch, parameters) {
  const elements = { doDomains: { value: '', disabled: false }, saveDORoutingBtn: {}, cancelDORoutingBtn: {} };
  elements.doSettingsFields = { hidden: true };
  for (const id of ['doIdleTimeoutSec', 'doPaceMbps', 'doPaceAfterMb']) {
    elements[id] = { value: '', disabled: false, valid: true, checkValidity() { return this.valid; }, get valueAsNumber() { return this.value === '' ? NaN : Number(this.value); } };
  }
  const currentConfig = { DO_DOMAINS: ['old.example'] }, originalConfig = { DO_DOMAINS: ['old.example'] };
  if (parameters) { currentConfig.DO_SETTINGS = { ...parameters }; originalConfig.DO_SETTINGS = { ...parameters }; }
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

test('runtime fields are shown only for backends that expose editable settings', () => {
  const view = setup();
  view.renderDORouting({ DO_DOMAINS: [] });
  assert.equal(view.elements.doSettingsFields.hidden, true);
  view.renderDORouting({ DO_DOMAINS: [], DO_SETTINGS: { idleTimeoutSec: 0, paceMbps: 2.5, paceAfterMb: 0 } });
  assert.equal(view.elements.doSettingsFields.hidden, false);
  assert.equal(view.elements.doIdleTimeoutSec.value, 0);
  assert.equal(view.elements.doPaceMbps.value, 2.5);
  assert.equal(view.elements.doPaceAfterMb.value, 0);
});

test('runtime settings save with domains and cancel restores all saved values', async () => {
  let sent;
  const parameters = { idleTimeoutSec: 120, paceMbps: 4, paceAfterMb: 1024 };
  const view = setup(async (_, options) => {
    sent = JSON.parse(options.body);
    return { ok: true, json: async () => ({ domains: ['new.example'], settings: sent.settings }) };
  }, parameters);
  view.renderDORouting(view.currentConfig);
  view.elements.doDomains.value = 'new.example';
  view.elements.doIdleTimeoutSec.value = '0';
  view.elements.doPaceMbps.value = '1.5';
  view.elements.doPaceAfterMb.value = '10';
  await view.saveDORouting();
  assert.deepEqual(sent, { domains: 'new.example', settings: { idleTimeoutSec: 0, paceMbps: 1.5, paceAfterMb: 10 } });
  view.elements.doIdleTimeoutSec.value = '99';
  view.cancelDORouting();
  assert.equal(view.elements.doIdleTimeoutSec.value, 0);
  assert.equal(view.elements.doPaceMbps.value, 1.5);
});

test('invalid numeric fields do not call the API and keep the edit available', async () => {
  let calls = 0;
  const view = setup(async () => { calls++; }, { idleTimeoutSec: 120, paceMbps: 4, paceAfterMb: 1024 });
  view.renderDORouting(view.currentConfig);
  view.elements.doIdleTimeoutSec.valid = false;
  await view.saveDORouting();
  assert.equal(calls, 0);
  assert.equal(view.elements.doDomains.disabled, false);
  assert.equal(view.elements.doIdleTimeoutSec.disabled, false);
  assert.equal(view.modifiedSections.has('doRouting'), true);
});
