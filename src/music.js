// User-provided public playlists. Playback stays inside NetEase's official player.
export const playlists = Object.freeze([
  { id: '2891095417', name: '么 · 歌单一（默认）' },
  { id: '2855857858', name: '么 · 歌单二' },
  { id: '2642679430', name: '么 · 歌单三' },
  { id: '5076728029', name: '哒' },
]);

export function mountMusic({ beforeLoad, onOpen, onPlayChange } = {}) {
  const get = id => document.getElementById(id);
  const dialog = get('music-dialog'), toggle = get('music-toggle');
  const select = get('music-playlist'), load = get('music-load');
  const player = get('music-player'), status = get('music-status');
  let timeout;
  for (const list of playlists) select.add(new Option(list.name, list.id));
  const updateLink = () => {
    get('music-external').href = `https://music.163.com/#/playlist?id=${select.value}`;
  };
  const stop = (message = '播放已停止，点击加载可以重新听。') => {
    clearTimeout(timeout);
    player.replaceChildren();
    load.textContent = '加载播放器';
    toggle.classList.remove('has-music');
    status.textContent = message;
    onPlayChange?.(false);
  };
  updateLink();
  select.addEventListener('change', () => {
    stop('已切换歌单，点击加载播放器开始听。');
    updateLink();
  });
  load.addEventListener('click', () => {
    if (player.childElementCount) { stop(); return; }
    beforeLoad?.();
    const frame = document.createElement('iframe');
    frame.title = `网易云音乐播放器：${playlists.find(list => list.id === select.value).name}`;
    frame.src = `https://music.163.com/outchain/player?type=0&id=${select.value}&auto=0&height=430`;
    frame.allow = 'autoplay';
    frame.referrerPolicy = 'strict-origin-when-cross-origin';
    load.textContent = '停止播放';
    toggle.classList.add('has-music');
    status.textContent = '正在连接网易云音乐…';
    onPlayChange?.(true);
    timeout = setTimeout(() => {
      status.textContent = '如果播放器无法加载，请在网易云打开歌单。';
    }, 12000);
    frame.addEventListener('load', () => {
      clearTimeout(timeout);
      status.textContent = '点击播放器中的播放键开始听；收起窗口后仍可继续播放。';
    });
    player.replaceChildren(frame);
  });
  function hide() {
    dialog.close();
    toggle.setAttribute('aria-expanded', 'false');
    toggle.focus({ preventScroll: true });
  }
  toggle.addEventListener('click', () => {
    if (dialog.open) { hide(); return; }
    onOpen?.();
    dialog.show();
    toggle.setAttribute('aria-expanded', 'true');
  });
  get('music-close').addEventListener('click', hide);
  document.addEventListener('keydown', event => {
    if (event.key === 'Escape' && dialog.open) {
      event.preventDefault();
      event.stopImmediatePropagation();
      hide();
    }
  }, true);
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && player.childElementCount) stop('离开页面时已停止播放，点击加载可以继续听。');
  });
  return { stop };
}
