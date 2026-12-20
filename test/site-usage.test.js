import test from 'node:test';
import assert from 'node:assert/strict';
import { nextTick, ref } from '../vendor/vue.esm-browser.prod.js';
import { useAnalytics } from '../site-usage.js';

const site = 'https://mr-gilberto.github.io/runningpistabenitojuarez/';
const id = 'GTM-TEST1234';

function browser(url = site) {
  const scripts = [];
  return {
    scripts, location: new URL(url),
    document: {
      createElement: tag => ({ tag }),
      head: { append: script => scripts.push(script) },
    },
  };
}

test('local development, other projects and missing or invalid IDs never load Google', () => {
  for (const [url, tag] of [
    ['http://127.0.0.1:4187/', id], ['https://mr-gilberto.github.io/other/', id],
    [site, ''], [site, '123456789'],
  ]) {
    const runtime = browser(url);
    const track = useAnalytics(runtime, () => 'all', tag);
    track('share');
    assert.equal(runtime.scripts.length, 0);
    assert.equal(runtime.dataLayer, undefined);
  }
});

test('GA4 handles the first view automatically and only queues tab changes without workout details', async () => {
  const runtime = browser(site + '?test=private#session=private');
  const view = ref('distance');
  const track = useAnalytics(runtime, () => view.value, id);
  assert.equal(runtime.scripts.length, 1);
  assert.equal(runtime.scripts[0].src, 'https://www.googletagmanager.com/gtm.js?id=' + id);
  assert.equal(runtime.scripts[0].async, true);
  assert.deepEqual(runtime.dataLayer.map(command => command[0]), ['set', 'js']);
  const settings = runtime.dataLayer[0][1];
  assert.equal(settings.page_title, 'Entrenamiento · Pista BJ');
  assert.equal(settings.page_location, site);
  for (const tab of ['all', 'km', 'paces', 'pace', 'pace']) {
    view.value = tab;
    await nextTick();
  }
  track('share');
  const events = runtime.dataLayer.filter(command => command[0] === 'event');
  assert.deepEqual(events.map(event => event[1]), ['page_view', 'page_view', 'page_view', 'share']);
  assert.deepEqual(events.slice(0, 3).map(event => event[2].page_title),
    ['Por kilómetro · Pista BJ', 'Ritmos · Pista BJ', 'Pace · Pista BJ']);
  assert.equal(events.at(-1)[2].method, 'clipboard');
  assert.doesNotMatch(JSON.stringify(runtime.dataLayer), /private/);
});

test('a blocked tag leaves the app usable and stops queuing events', () => {
  const runtime = browser(site + 'index.html');
  const track = useAnalytics(runtime, () => 'km', id);
  runtime.scripts[0].onerror();
  const count = runtime.dataLayer.length;
  track('view_map');
  assert.equal(runtime.dataLayer.length, count);
  const denied = browser();
  denied.document.head.append = () => { throw new Error('blocked'); };
  useAnalytics(denied, () => 'all', id)('view_splits');
});
