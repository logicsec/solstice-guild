import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';
import app from '../src/index.js';

test('privacy policy and settings are public without a session or database', async () => {
  const response = await app.fetch(new Request('https://solsticeguild.net/privacy'), {});
  assert.equal(response.status, 200);
  const page = await response.text();
  assert.match(page, /<h1>Privacy Policy<\/h1>/);
  assert.match(page, /<footer>.*href="\/privacy".*data-cookie-settings.*<\/footer>/);
});

test('preferences and external tooltips require separate opt-ins and can be withdrawn', () => {
  const element = () => ({
    listeners: {}, addEventListener(event, callback) { this.listeners[event] = callback; },
    focus() {}
  });
  const prefs = element(), tips = element(), necessary = element(), save = element(), settings = element();
  const banner = {querySelectorAll: () => [prefs,tips], querySelector: selector => selector === '[data-save]' ? save : necessary};
  const scripts = [];
  const document = {...element(), cookie:'', head:{append:script=>scripts.push(script.src)},
    getElementById:()=>banner, querySelectorAll:()=>[settings], createElement:element,
    body:{classList:{contains:()=>true}}};
  const data = new Map([['character','Astra']]);
  const window = {...element(),localStorage:{getItem:key=>data.get(key),setItem:(key,value)=>data.set(key,value)}};
  let reloads = 0;
  runInNewContext(readFileSync(new URL('../public/assets/privacy.js',import.meta.url),'utf8'),
    {document, window, location:{reload(){reloads++;}}});
  document.listeners.DOMContentLoaded();
  const store = window.solsticeLocalPreferences;
  assert.equal(banner.hidden,false);
  assert.equal(store.getItem('character'),null);
  assert.throws(()=>store.setItem('character','Other'));
  necessary.listeners.click();
  assert.equal(banner.hidden,true);
  assert.equal(scripts.length,0);
  settings.listeners.click();
  assert.equal(banner.hidden,false);
  prefs.checked = true;
  save.listeners.click();
  assert.equal(store.getItem('character'),'Astra');
  assert.equal(scripts.length,0);
  settings.listeners.click();
  prefs.checked = false;
  tips.checked = true;
  save.listeners.click();
  assert.equal(store.getItem('character'),null);
  assert.equal(scripts.length,1);
  necessary.listeners.click();
  assert.equal(reloads,1);
});
