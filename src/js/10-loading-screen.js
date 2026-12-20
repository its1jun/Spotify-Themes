// ------------------------------------------------------------
// 10 로딩 화면
//    앱이 뜨는 동안 로고 화면으로 덮고, 메인 UI가 준비되면 페이드아웃한다.
// ------------------------------------------------------------
window.__theme.run('10-loading-screen', function (theme) {
  'use strict';
  const { waitFor, SEL } = theme;

  const CONFIG = {
    screenId: 'custom-loading-screen',
    logoClass: 'custom-loading-logo',
    fadeClass: 'fade-out',
    imageVar: '--custom-loading-image',
    uiReadyPollMs: 100,
    hideDelayMs: 500, // UI가 준비된 뒤 이 시간만큼 더 보여 주고 숨김
    timeoutMs: 10000, // UI가 끝내 준비되지 않아도 이 시간이 지나면 숨김
    removeFallbackMs: 1000, // 페이드가 끝났어야 할 시간(0.5s)보다 넉넉히 길게
  };

  function hide() {
    const screen = document.getElementById(CONFIG.screenId);
    if (!screen || screen.classList.contains(CONFIG.fadeClass)) return;

    // 시작 상태(opacity 1)를 먼저 확정해야 CSS 전환이 건너뛰어지지 않는다
    void screen.offsetWidth;
    screen.classList.add(CONFIG.fadeClass);

    // 로딩 화면 자신의 opacity 전환이 끝났을 때만 제거한다. (자식·다른 속성의 transitionend 로 일찍 지워지는 것 방지)
    const remove = () => screen.remove(); // 이미 지워졌으면 아무 일도 하지 않는다
    screen.addEventListener('transitionend', (event) => {
      if (event.target === screen && event.propertyName === 'opacity') remove();
    });
    setTimeout(remove, CONFIG.removeFallbackMs); // transitionend가 안 오는 경우(창 최소화 등)의 안전망
  }

  // 다른 곳(콘솔, 다른 스크립트)에서도 직접 숨길 수 있게 공개
  theme.hideLoadingScreen = hide;
  window.hideLoadingScreen = hide; // 예전 이름도 유지

  function isUiReady() {
    // 앞 조건이 거짓이면 뒤의 검색(과 레이아웃 계산)은 하지 않는다
    const mainView = document.querySelector(SEL.mainView);
    if (!mainView || !document.querySelector(SEL.navBar)) return false;
    if (mainView.clientHeight <= 100) return false;
    return !!document.querySelector(SEL.loadingContent);
  }

  // 로딩 화면 요소에 정의된 CSS 변수의 url("...")에서 주소만 꺼낸다
  // (변수는 #custom-loading-screen 에만 있어서, 긴 base64 값이 다른 모든 요소로 상속되지 않는다)
  function readLogoUrl(screen) {
    const raw = getComputedStyle(screen).getPropertyValue(CONFIG.imageVar).trim();
    return raw.replace(/^url\(["']?/, '').replace(/["']?\)$/, '');
  }

  function create() {
    if (document.getElementById(CONFIG.screenId)) return;

    const screen = document.createElement('div');
    screen.id = CONFIG.screenId;

    document.body.appendChild(screen); // 변수를 읽으려면 먼저 문서에 붙어 있어야 한다

    const logo = document.createElement('img');
    logo.className = CONFIG.logoClass;
    logo.src = readLogoUrl(screen);
    screen.appendChild(logo);

    waitFor(isUiReady, CONFIG.uiReadyPollMs, CONFIG.timeoutMs).then((ready) => {
      if (ready) setTimeout(hide, CONFIG.hideDelayMs);
      else hide();
    });
  }

  function whenBodyReady(callback) {
    if (document.body) return callback();
    const observer = new MutationObserver(() => {
      if (!document.body) return;
      observer.disconnect();
      callback();
    });
    observer.observe(document.documentElement, { childList: true, subtree: true });
  }

  whenBodyReady(create);
});
