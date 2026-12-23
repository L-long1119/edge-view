import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

const html = readFileSync(new URL('../admin/index.html', import.meta.url), 'utf8');
const start = html.indexOf('function renderSubscriptionLinks(');
const end = html.indexOf('function renderUI()', start);
const ids = ['LinkURL', 'subLink', 'base64Link', 'clashLink', 'singboxLink'];

test('all subscription fields are present once and use existing copy and QR actions', () => {
  for (const id of ids) {
    assert.equal(html.split(`id="${id}"`).length - 1, 1);
    assert.ok(html.includes(`copySubscription('${id}')`));
    assert.ok(html.includes(`showQRCode('${id}')`));
  }
});

test('subscription formats use the Worker origin and preserve the config token', () => {
  const fields = Object.fromEntries(ids.map(id => [id, { value: '' }]));
  const render = vm.runInNewContext(html.slice(start, end) + '\nrenderSubscriptionLinks', {
    URL, window: { location: { origin: 'https://worker.example' } },
    document: { getElementById: id => fields[id] },
  });
  const token = 'fixture+token&value=?';
  render({ LINK: 'vless://fixture-node', 优选订阅生成: { TOKEN: token } });
  assert.equal(fields.LinkURL.value, 'vless://fixture-node');
  for (const [id, flag] of [['subLink', null], ['base64Link', 'b64'], ['clashLink', 'clash'], ['singboxLink', 'sb']]) {
    const url = new URL(fields[id].value);
    assert.equal(url.origin, 'https://worker.example');
    assert.equal(url.pathname, '/sub');
    assert.equal(url.searchParams.get('token'), token);
    if (flag) assert.equal(url.searchParams.has(flag), true);
    else assert.equal([...url.searchParams].length, 1);
  }
});

test('the frontend no longer loads the unsupported multi-subscription module', () => {
  assert.doesNotMatch(html, /sub-links\.js|sub-links\.json|__subLinksCreate|subLinkCreateBtn/);
  assert.ok(html.includes('renderSubscriptionLinks(currentConfig);'));
});

test('inline admin and login scripts have valid JavaScript syntax', () => {
  for (const path of ['admin/index.html', 'login/index.html']) {
    const content = readFileSync(new URL('../' + path, import.meta.url), 'utf8');
    for (const [index, script] of [...content.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/gi)].entries()) {
      if (/\bsrc\s*=|\btype\s*=\s*["']application\//i.test(script[1])) continue;
      new vm.Script(script[2], { filename: path + ':script-' + index });
    }
  }
});
