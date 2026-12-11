const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { test } = require('node:test');
const vm = require('node:vm');

const script = readFileSync('public/static/app.js', 'utf8');
const drugs = JSON.parse(readFileSync('public/data/drugs.json', 'utf8'));

async function openPage(records, query = '', fetchError = false) {
  const active = new Set();
  const slot = { classList: { add: () => active.add('8-1'), remove: () => active.delete('8-1') } };
  const input = { value: '' };
  const status = {};
  let submit;
  const form = { addEventListener: (_, handler) => { submit = handler; } };
  const context = vm.createContext({
    document: {
      querySelector: selector => ({ '#query-form': form, '.code-input': input, '#status-box': status,
        '[data-location="8-1"]': slot })[selector],
      querySelectorAll: () => [slot],
    },
    CSS: { escape: value => value },
    URL, URLSearchParams,
    window: { location: { search: query, href: 'https://example.test/' + query }, history: { replaceState() {} } },
    fetch: async () => {
      if (fetchError) throw new Error('offline');
      return { ok: true, json: async () => records };
    },
  });
  vm.runInContext(script, context);
  // Wait for the actual initialization's fetch/json promise chain.
  await new Promise(resolve => setImmediate(resolve));
  return { status, active, search(code) { input.value = code; submit({ preventDefault() {} }); } };
}

test('actual dataset: ANT09S submitted query highlights 8-1', async () => {
  const page = await openPage(drugs);
  page.search('ANT09S');
  assert.match(page.status.textContent, /Anti-Phen.*儲位： 8-1/);
  assert.deepEqual([...page.active], ['8-1']);
});

test('direct query URL loads ANT09S and highlights 8-1', async () => {
  const page = await openPage(drugs, '?code=ANT09S');
  assert.match(page.status.textContent, /儲位： 8-1/);
  assert.deepEqual([...page.active], ['8-1']);
});

test('unmapped and blank locations remain searchable and clear old highlight', async () => {
  const page = await openPage(drugs);
  page.search('ANT09S');
  page.search('10301O');
  assert.match(page.status.textContent, /土茯苓.*儲位： 無儲位/);
  assert.equal(page.active.size, 0);
  page.search('3HP01O');
  assert.match(page.status.textContent, /儲位： 未設定儲位/);
});

test('lowercase input and unknown code behave correctly', async () => {
  const page = await openPage(drugs);
  page.search(' ant09s ');
  assert.deepEqual([...page.active], ['8-1']);
  page.search('UNKNOWN999');
  assert.equal(page.status.textContent, '查無此藥品代碼。');
  assert.equal(page.active.size, 0);
});

test('failed loading preserves error when search is submitted', async () => {
  const page = await openPage([], '', true);
  page.search('ANT09S');
  assert.match(page.status.textContent, /資料檔讀取失敗/);
});

test('malformed records retain validation error', async () => {
  const page = await openPage([null]);
  page.search('ANT09S');
  assert.equal(page.status.textContent, '資料異常，請檢查藥品基本資料檔。');
});
