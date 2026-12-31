const grid = document.querySelector('#dispatch-grid');
const more = document.querySelector('#dispatch-more');
const guild = [...grid.querySelectorAll('article')];
const status = grid.querySelector('.empty');
let stories = guild;
const filters = [...document.querySelectorAll('.dispatch nav a')];
let source = 'all';
let loading = true;
if (grid.dataset.source === 'all') {
  for (const link of filters) link.onclick = event => {
    event.preventDefault();
    source = link.dataset.filter || 'all';
    filters.forEach(a=>a.setAttribute('aria-current',String(a===link)));
    more.setAttribute('aria-expanded','false');
    render();
    document.getElementById('chronicle').scrollIntoView();
  };
}
const stamp = card => Date.parse(card.querySelector('time').dateTime);

function render() {
  const expanded = more.getAttribute('aria-expanded') === 'true';
  const visible = stories.filter(card => source === 'all' || card.classList.contains('wowhead') === (source === 'wowhead'));
  more.hidden = visible.length <= 4;
  more.textContent = expanded ? 'Show less ↑' : 'View all news →';
  grid.replaceChildren(...(expanded ? visible : visible.slice(0,4)));
  if (!visible.length) {
    if (source === 'wowhead') grid.textContent = loading ? 'Loading Wowhead…' : 'Wowhead news is temporarily unavailable.';
    else if (status) grid.append(status);
  }
  for (const card of stories) {
    const time = card.querySelector('time');
    const hours = Math.floor((Date.now()-stamp(card))/3600000);
    time.title = new Date(stamp(card)).toLocaleString();
    if (hours >= 0 && hours < 168) time.textContent = hours < 1 ? 'Just now' : hours < 24 ? hours+'h ago' : Math.floor(hours/24)+'d ago';
    else time.textContent = new Date(stamp(card)).toLocaleDateString('en-US',{month:'short',day:'numeric'});
  }
}
more.onclick = () => {
  more.setAttribute('aria-expanded',String(more.getAttribute('aria-expanded') !== 'true'));
  render();
};
render();

function external(post) {
  const card = document.querySelector('#wowhead-story').content.firstElementChild.cloneNode(true);
  card.querySelector('a').href = post.link;
  card.querySelector('time').dateTime = new Date(post.date).toISOString();
  card.querySelector('h3').textContent = post.title;
  const img = card.querySelector('img');
  if (post.image) {
    img.onerror = () => img.remove();
    img.src = post.image;
  } else img.remove();
  return card;
}

if (grid.dataset.source === 'all') {
  fetch('/api/wowhead-news').then(r => r.ok ? r.json() : []).then(posts => {
    const news = posts.map(external);
    // Keep space for both sources in the first row, then order the archive by date.
    const newest = (a,b) => stamp(b)-stamp(a);
    const lead = [...guild.slice(0,2),...news.slice(0,2)].sort(newest);
    stories = lead.concat([...guild.slice(2),...news.slice(2)].sort(newest));
  }).catch(() => { /* Guild posts remain available offline. */ })
    .finally(()=>{ loading=false; render(); });
}
