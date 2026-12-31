export const sheetUtilities = String.raw`const iconLookups = new Map();
const iconQueue = [];
let iconRequests = 0;

function runIconQueue() {
  while (iconRequests < 4 && iconQueue.length) {
    const { id, resolve } = iconQueue.shift();
    iconRequests++;
    fetch('https://nether.wowhead.com/forever/tooltip/item/' + id, {
      referrerPolicy: 'no-referrer', signal: AbortSignal.timeout(15000),
    }).then(async response => {
      if (response.status === 404) return null;
      if (!response.ok) throw new Error('Item icon unavailable');
      const { icon } = await response.json();
      return typeof icon === 'string' && /^[a-z0-9_]+$/i.test(icon)
        ? 'https://wow.zamimg.com/images/wow/icons/medium/' + icon.toLowerCase() + '.jpg' : null;
    }).then(resolve, () => {
      iconLookups.delete(id);
      resolve(null);
    }).finally(() => {
      iconRequests--;
      runIconQueue();
    });
  }
}

function lookupItemIcon(id) {
  if (!iconLookups.has(id)) {
    const pending = new Promise(resolve => iconQueue.push({ id, resolve }));
    iconLookups.set(id, pending);
    runIconQueue();
  }
  return iconLookups.get(id);
}

const observedIcons = new WeakMap();
const iconObserver = typeof IntersectionObserver === 'function' ? new IntersectionObserver(entries => {
  for (const entry of entries) {
    if (!entry.isIntersecting) continue;
    iconObserver.unobserve(entry.target);
    const load = observedIcons.get(entry.target);
    observedIcons.delete(entry.target);
    if (entry.target.isConnected) load?.();
  }
}, { rootMargin: '80px' }) : null;

function setItemIcon(tile, itemId) {
  const id = Number(itemId);
  if (!Number.isSafeInteger(id) || id <= 0) return;
  function loadImage(source, onError) {
    if (!source) return;
    const image = document.createElement('img');
    image.alt = '';
    image.decoding = 'async';
    image.referrerPolicy = 'no-referrer';
    image.addEventListener('load', () => tile.replaceChildren(image), { once: true });
    if (onError) image.addEventListener('error', onError, { once: true });
    image.src = source;
  }
  function fallback() {
    lookupItemIcon(id).then(source => {
      if (tile.isConnected) loadImage(source);
    });
  }
  const load = () => {
    const primary = itemIcons.get(id);
    if (primary) loadImage(primary, fallback);
    else fallback();
  };
  if (iconObserver) {
    observedIcons.set(tile, load);
    iconObserver.observe(tile);
  } else load();
}

const qualityColors = { POOR:'var(--theme-secondary-color)', COMMON:'var(--theme-light-text-emphasis)', UNCOMMON:'var(--theme-success-text-emphasis)', RARE:'var(--item-rare,#7ba7df)', EPIC:'var(--theme-purple-text-emphasis)', LEGENDARY:'var(--theme-warning-text-emphasis)', ARTIFACT:'var(--theme-warning-text-emphasis)', HEIRLOOM:'var(--theme-info-text-emphasis)' };
function rarityColor(id, quality) {
  return qualityColors[String(itemQualities.get(Number(id)) ?? quality).toUpperCase()] || 'var(--ink)';
}

function raidStats(target, values) {
  target.replaceChildren();
  for (const [name, value] of values) {
    const box = raidElement('div');
    box.append(raidElement('small', name), raidElement('strong', value));
    target.append(box);
  }
}
`;
