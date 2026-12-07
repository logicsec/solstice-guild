(() => {
  const cookieName = '__Host-solstice-choices';
  function choices() {
    const value = document.cookie.split('; ').find(entry => entry.startsWith(cookieName + '='))?.split('=')[1];
    return /^[01]{2}$/.test(value || '') ? value : null;
  }
  function storage(name) {
    return {
      getItem(key) { return choices()?.[0] === '1' ? window[name].getItem(key) : null; },
      setItem(key, value) {
        if (choices()?.[0] !== '1') throw new Error('Browser preferences are disabled');
        window[name].setItem(key, value);
      },
      removeItem(key) { if (choices()?.[0] === '1') window[name].removeItem(key); }
    };
  }
  window.solsticeLocalPreferences = storage('localStorage');
  window.solsticeTabPreferences = storage('sessionStorage');

  document.addEventListener('DOMContentLoaded', () => {
    const banner = document.getElementById('cookie-settings');
    if (!banner) return;
    const [preferences, tooltips] = banner.querySelectorAll('input');
    let loaded = false;
    let opener;
    function sync() {
      const value = choices();
      preferences.checked = value?.[0] === '1';
      tooltips.checked = value?.[1] === '1';
      if (tooltips.checked && !loaded && document.body.classList.contains('guild-app')) {
        loaded = true;
        const script = document.createElement('script');
        script.src = 'https://wow.zamimg.com/js/tooltips.js';
        document.head.append(script);
      } else if (loaded && !tooltips.checked) location.reload();
    }
    sync();
    banner.hidden = Boolean(choices());
    for (const button of document.querySelectorAll('[data-cookie-settings]')) {
      button.hidden = false;
      button.addEventListener('click', () => {
        opener = button;
        sync();
        banner.hidden = false;
        preferences.focus();
      });
    }
    function save(value) {
      document.cookie = cookieName + '=' + value + '; Path=/; Secure; SameSite=Lax; Max-Age=15552000';
      sync();
      banner.hidden = true;
      opener?.focus();
    }
    banner.querySelector('[data-necessary]').addEventListener('click', () => save('00'));
    banner.querySelector('[data-save]').addEventListener('click', () => save(Number(preferences.checked) + String(Number(tooltips.checked))));
    window.addEventListener('pageshow', sync);
    document.addEventListener('visibilitychange', () => { if (!document.hidden) sync(); });
  });
})();
