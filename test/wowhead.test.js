import test from 'node:test';
import assert from 'node:assert/strict';
import {readForeverNews} from '../src/wowhead-news.js';
test('Forever feed excludes unrelated news, duplicates and untrusted links',()=>{
  const item = '<item><title>One &amp; two</title><link>https://www.wowhead.com/news=123/example</link><category>Forever</category><pubDate>Tue, 22 Dec 2026 14:31:02 -0600</pubDate><media:content url="https://wow.zamimg.com/photo.jpg"/></item>';
  const posts = readForeverNews(item+item+item.replace('Forever','Live').replace('123','321')+item.replace('www.wowhead.com','fake.example'));
  assert.equal(posts.length,1);
  assert.equal(posts[0].title,'One & two');
  assert.equal(posts[0].image,'https://wow.zamimg.com/photo.jpg');
  assert.equal(readForeverNews(item.replace('wow.zamimg.com','fake.example'))[0].image,'');
});
