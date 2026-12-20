// ------------------------------------------------------------
// 00 핵심 도구 (모든 모듈이 공유한다)
//   이 파일은 전체가 하나의 IIFE 안에 있고, 전역에는 window.__theme 하나만 만든다.
//   다른 모듈은 theme 객체로 아래 도구를 받아 쓴다. (window.__theme.run 참고)
//
//   theme.waitFor / whenSpicetify / rafOnce   기본 도구
//   theme.SEL                          깨지기 쉬운 선택자 모음 (스포티파이 업데이트 때 여기만 고친다)
//   theme.run(name, fn)                모듈 실행기: fn(theme) 을 try/catch 로 실행해 실패를 격리
//
//   나머지 공용 도구는 파일을 나눠 두었고 같은 theme 객체에 붙는다. 목록은 각 파일 머리말에 있다. (여기에 다시 적지 않는다)
//     02-dom.js (DOM), 04-events.js (이벤트·반복 작업·알림), 06-image.js (이미지 주소)
// ------------------------------------------------------------

(function () {
  'use strict';

  const theme = (window.__theme = window.__theme || {});

  /**
   * test()가 참 같은 값을 돌려줄 때까지 intervalMs마다 확인한다. (첫 확인은 즉시)
   * 성공하면 그 값으로, timeoutMs가 지나면 null로 resolve된다. 생략하면 무한 대기.
   */
  function waitFor(test, intervalMs, timeoutMs = Infinity) {
    return new Promise((resolve) => {
      const started = Date.now();
      const check = () => {
        let result = null;
        try {
          result = test();
        } catch (e) {
          // 아직 준비되지 않음 (Spicetify 객체가 없는 등) → 다음 확인으로
        }
        if (result) return resolve(result);
        if (Date.now() - started > timeoutMs) return resolve(null);
        setTimeout(check, intervalMs);
      };
      check();
    });
  }

  // Spicetify 준비를 기다리는 기본 제한 시간. 스포티파이 업데이트로 API 가 바뀌어 영영 준비되지 않아도
  // 100~300ms 간격의 확인이 끝없이 이어지지 않게 한다.
  const SPICETIFY_WAIT_MS = 120000;

  /**
   * window.Spicetify가 생기고 check(Spicetify)가 참을 돌려줄 때까지 기다린다. (check 생략 가능)
   * 제한 시간 안에 준비되지 않으면 콘솔에 한 번 경고하고 확인을 멈춘다. 이때 반환한 Promise 는 끝내 resolve 되지 않으므로
   * 뒤따르는 .then(...) 코드는 준비되지 않은 상태에서 실행되지 않는다.
   */
  function whenSpicetify(check, intervalMs = 100, timeoutMs = SPICETIFY_WAIT_MS) {
    return waitFor(() => window.Spicetify && (!check || check(window.Spicetify)), intervalMs, timeoutMs).then((result) => {
      if (result) return result;
      const what = check ? String(check).replace(/\s+/g, ' ').slice(0, 100) : 'window.Spicetify';
      console.warn('[theme] Spicetify 가 ' + Math.round(timeoutMs / 1000) + '초 안에 준비되지 않아 기다리기를 멈췄습니다. 조건: ' + what +
        ' (스포티파이 업데이트로 API 가 바뀌었는지 확인하세요)');
      return new Promise(() => {});
    });
  }

  /** fn을 한 프레임에 최대 한 번만 실행하도록 모아 주는 함수를 돌려준다. */
  function rafOnce(fn) {
    let queued = false;
    return () => {
      if (queued) return;
      queued = true;
      requestAnimationFrame(() => {
        queued = false;
        fn();
      });
    };
  }

  // 스포티파이 화면 구조에 의존하는 선택자는 전부 여기에 둔다.
  const SEL = Object.freeze({
    mainView: '.Root__main-view',
    navBar: '.Root__nav-bar',
    scrollNode: '.main-view-container__scroll-node',
    scrollViewport: '[data-overlayscrollbars-viewport]',
    trackListHeader: '.main-trackList-trackListHeader',
    // 주의: e-10860-text 는 스포티파이가 만드는 해시형 클래스라 업데이트 때 바뀔 수 있음
    topbarTitle: '.main-topBar-container .e-10860-text.encore-text-title-small',
    // aria-label은 UI 언어에 따라 달라질 수 있어, 언어와 무관한 클래스를 대체 후보로 둔다
    nowPlayingPanel: 'aside[aria-label="Now playing view"], .main-nowPlayingView-mainWrapper',
    pipToggle: 'button[data-testid="pip-toggle-button"]',
    volumeBar: '.main-nowPlayingBar-volumeBar, .volume-bar, [data-testid="volume-bar"]',
    volumeTrack: '.progress-bar', // 볼륨바 안의 실제 슬라이더
    lyricsScanRoot: 'main div',
    lyricsButton: '[data-testid="lyrics-button"]', // 하단 재생 바의 가사 버튼
    loadingContent: [
      '.main-trackList-trackList',
      '.main-card-card',
      '.main-entityHeader-container',
      '.main-home-homeHeader',
      '.main-gridContainer-gridContainer',
    ].join(', '),
  });

  // ---- 다른 모듈에 내보내기 ----
  theme.waitFor = waitFor;
  theme.whenSpicetify = whenSpicetify;
  theme.rafOnce = rafOnce;
  theme.SEL = SEL;

  // 모듈 실행기: 한 모듈이 던지는 오류가 다른 모듈을 막지 않도록 격리한다.
  theme.run = function run(name, fn) {
    try {
      fn(theme);
    } catch (e) {
      console.warn('[theme] 모듈 실행 실패:', name, e);
    }
  };
})();
