// ------------------------------------------------------------
// 40 커스텀 창 컨트롤
//    기본 창 버튼을 숨기고 #custom-wc(최소화/최대화/닫기)를 대신 보여 준다.
// ------------------------------------------------------------
window.__theme.run('40-window-controls', function (theme) {
  'use strict';
  const { waitFor } = theme;

  const CONFIG = {
    wrapId: 'custom-wc',
    activeClass: 'custom-wc-active',
    pollMs: 300,
    timeoutMs: 30000,
    titlebarHeight: 1,
    reapplyDelayMs: 300, // resize/focus 뒤 기본 창 버튼을 다시 숨기기까지의 지연
  };
  const STATE = { NORMAL: 1, MAXIMIZED: 2, MINIMIZED: 3 };

  const ICONS = {
    minimize: '<svg viewBox="0 0 10 10" width="10" height="10" aria-hidden="true"><path d="M0 5.5h10" stroke="currentColor" fill="none"/></svg>',
    maximize: '<svg viewBox="0 0 10 10" width="10" height="10" aria-hidden="true"><rect x="0.5" y="0.5" width="9" height="9" stroke="currentColor" fill="none"/></svg>',
    restore: '<svg viewBox="0 0 10 10" width="10" height="10" aria-hidden="true"><path d="M2.5 2.5v-2h7v7h-2M0.5 2.5h7v7h-7z" stroke="currentColor" fill="none"/></svg>',
    close: '<svg viewBox="0 0 10 10" width="10" height="10" aria-hidden="true"><path d="M0 0l10 10M10 0L0 10" stroke="currentColor" fill="none"/></svg>',
  };

  let client = null; // 창 상태 클라이언트 (최소화/최대화/닫기)
  let nativeApi = null;
  let titlebar = null;
  let maxButton = null;
  let maxShown = false; // 최대화 버튼이 지금 '복원' 아이콘을 보여 주는가

  function findClient() {
    const api = Spicetify.Platform.FocusMainWindowAPI;
    if (!api) return null;
    if (api._windowStateClient && typeof api._windowStateClient.setWindowState === 'function') {
      return api._windowStateClient;
    }
    for (const key of Object.keys(api)) {
      const v = api[key];
      if (v && typeof v.setWindowState === 'function') return v;
    }
    return null;
  }

  async function refreshMaxIcon() {
    if (!maxButton || typeof client.getWindowState !== 'function') return;
    try {
      const isMax = (await client.getWindowState({})).state === STATE.MAXIMIZED;
      if (isMax === maxShown) return; // 아이콘이 이미 맞으면 DOM 을 다시 쓰지 않는다
      maxShown = isMax;
      maxButton.innerHTML = isMax ? ICONS.restore : ICONS.maximize;
      maxButton.title = isMax ? 'Restore' : 'Maximize';
    } catch (e) {
      // 상태를 못 읽으면 아이콘은 그대로 둔다
    }
  }

  async function runAction(kind) {
    try {
      if (kind === 'minimize') {
        await client.setWindowState({ state: STATE.MINIMIZED });
      } else if (kind === 'close') {
        if (typeof client.closeWindow === 'function') await client.closeWindow({});
        else window.close();
      } else {
        const current = (await client.getWindowState({})).state;
        await client.setWindowState({ state: current === STATE.MAXIMIZED ? STATE.NORMAL : STATE.MAXIMIZED });
        refreshMaxIcon();
      }
    } catch (e) {
      if (kind === 'close') window.close();
    }
  }

  function makeButton(kind, label, icon) {
    const button = document.createElement('button');
    button.type = 'button';
    button.dataset.wc = kind;
    button.title = label;
    button.setAttribute('aria-label', label);
    button.innerHTML = icon;
    button.addEventListener('click', (ev) => {
      ev.stopPropagation();
      runAction(kind);
    });
    return button;
  }

  function buildButtons() {
    if (document.getElementById(CONFIG.wrapId)) return;
    const wrap = document.createElement('div');
    wrap.id = CONFIG.wrapId;
    maxButton = makeButton('maximize', 'Maximize', ICONS.maximize);
    maxShown = false;
    wrap.appendChild(makeButton('minimize', 'Minimize', ICONS.minimize));
    wrap.appendChild(maxButton);
    wrap.appendChild(makeButton('close', 'Close', ICONS.close));
    document.body.appendChild(wrap);
    refreshMaxIcon();
  }

  function removeButtons() {
    const wrap = document.getElementById(CONFIG.wrapId);
    if (wrap) wrap.remove();
    document.documentElement.classList.remove(CONFIG.activeClass);
  }

  async function activate() {
    nativeApi = Spicetify.Platform.NativeAPI;
    client = findClient();
    if (!nativeApi || typeof nativeApi.setWindowButtonsVisibility !== 'function') throw new Error('native api missing');
    if (!client || typeof client.setWindowState !== 'function') throw new Error('window state client missing');
    titlebar = Spicetify.Platform.ControlMessageAPI;
    if (!titlebar || typeof titlebar.setTitlebarHeight !== 'function') throw new Error('titlebar service missing');

    buildButtons();
    try {
      await nativeApi.setWindowButtonsVisibility(false);
      // 스포티파이가 타이틀바 높이를 되돌리지 못하게 고정
      const original = titlebar.setTitlebarHeight.bind(titlebar);
      await original(CONFIG.titlebarHeight);
      titlebar.setTitlebarHeight = () => original(CONFIG.titlebarHeight);
    } catch (e) {
      // 실패하면 기본 창 버튼을 되살리고 커스텀 버튼은 제거
      try { await nativeApi.setWindowButtonsVisibility(true); } catch (e2) { /* 무시 */ }
      removeButtons();
      throw e;
    }
    document.documentElement.classList.add(CONFIG.activeClass);

    // 창 크기가 바뀌거나 포커스를 받으면 기본 창 버튼이 다시 나타날 수 있어 매번 다시 숨긴다
    let timer = null;
    const reapply = () => {
      clearTimeout(timer);
      timer = setTimeout(() => {
        nativeApi.setWindowButtonsVisibility(false).catch(() => {});
        refreshMaxIcon();
      }, CONFIG.reapplyDelayMs);
    };
    window.addEventListener('resize', reapply);
    window.addEventListener('focus', reapply);
  }

  const isNativeReady = () => window.Spicetify && Spicetify.Platform && Spicetify.Platform.NativeAPI && document.body;

  waitFor(isNativeReady, CONFIG.pollMs, CONFIG.timeoutMs).then((ready) => {
    if (!ready) return;
    activate().catch((e) => console.warn('[theme] 커스텀 창 컨트롤을 켜지 못했습니다:', e));
  });
});
