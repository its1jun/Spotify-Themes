// ------------------------------------------------------------
// 20 시작할 때 홈으로 이동 (앱 시작 시 한 번만)
//    replace를 써서 뒤로가기 기록에 이전 페이지가 남지 않게 한다.
// ------------------------------------------------------------
window.__theme.run('20-start-at-home', function (theme) {
  'use strict';
  const { waitFor } = theme;

  const CONFIG = { homePath: '/', pollMs: 100, timeoutMs: 15000 };

  function getHistory() {
    const history = window.Spicetify && Spicetify.Platform && Spicetify.Platform.History;
    return history && history.location && typeof history.replace === 'function' ? history : null;
  }

  waitFor(getHistory, CONFIG.pollMs, CONFIG.timeoutMs).then((history) => {
    if (history && history.location.pathname !== CONFIG.homePath) {
      history.replace(CONFIG.homePath);
    }
  });
});
