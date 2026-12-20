// ------------------------------------------------------------
// 80 우측 '지금 재생 중' 패널의 이미지 주소 보정
//    <img src="spotify:image:..."> 는 브라우저가 못 불러오므로 실제 주소(https://i.scdn.co/image/...)로 바꿔 준다.
//
//    이미지가 생기는 순간을 이벤트로 알아챈다. 주기적으로 훑지 않는다.
//      - 이미지 로드 실패(error 이벤트): 못 불러온 spotify:image: 이미지가 생기는 즉시 고친다
//      - 곡 변경, 페이지 이동: 패널을 한 번 훑는다
//      - 버튼 클릭 뒤: 패널을 여는 조작 뒤 화면이 바뀌길 잠깐 기다렸다가 한 번 훑는다
//      - 아주 느린 안전망: 위 이벤트로 알 수 없는 경우를 위해 가끔만 확인한다 (0 이면 끔)
//
//    예전에는 이 모듈이 전역 투명 규칙이 지워 버린 인라인 배경 이미지(아티스트 사진)도 !important 로 되살렸다.
//    지금은 10-global-transparent.css 가 인라인 url( 이 있는 요소를 아예 예외로 두고,
//    94-nowplaying-artist.css 가 크기와 위치를 맞추므로 그 부분은 필요 없어서 뺐다.
//    (만약 아티스트 사진이 안 보이면 이 파일의 이전 버전을 되살려 보세요)
// ------------------------------------------------------------
window.__theme.run('80-restore-nowplaying-images', function (theme) {
  'use strict';
  const { SEL, every } = theme;

  const CONFIG = {
    clickSettleMs: 300, // 버튼 클릭 뒤 화면이 바뀌길 기다리는 시간
    safetyPollMs: 30000, // 아주 느린 안전망 (0 이면 끔)
  };
  const URI_PREFIX = 'spotify:image:';

  function restoreImage(img) {
    const url = theme.image.resolve(img.src); // 06-image.js
    if (!url) return;
    img.src = url;
    img.style.setProperty('opacity', '1', 'important');
    img.style.setProperty('display', 'block', 'important');
  }

  function restoreImages() {
    const panel = document.querySelector(SEL.nowPlayingPanel);
    if (!panel) return;
    panel.querySelectorAll('img[src^="' + URI_PREFIX + '"]').forEach(restoreImage);
  }

  // 1. 이미지를 못 불러왔을 때. error 이벤트는 버블링되지 않아 캡처로 받는다. (실패가 있을 때만 실행된다)
  document.addEventListener(
    'error',
    (event) => {
      const img = event.target;
      if (!img || img.tagName !== 'IMG' || String(img.getAttribute('src')).indexOf(URI_PREFIX) !== 0) return;
      if (img.closest(SEL.nowPlayingPanel)) restoreImage(img);
    },
    true
  );

  // 2. 곡이 바뀔 때, 페이지를 옮길 때
  theme.onSongChange(restoreImages);
  theme.onRouteSettled(restoreImages);

  // 3. 버튼을 누른 뒤 (패널을 여는 조작). 연달아 누르면 마지막 클릭 기준으로 한 번만 확인한다.
  let clickTimer = 0;
  theme.onButtonClick(() => {
    clearTimeout(clickTimer);
    clickTimer = setTimeout(restoreImages, CONFIG.clickSettleMs);
  });

  // 4. 아주 느린 안전망 (창이 숨겨진 동안은 멈춘다)
  if (CONFIG.safetyPollMs > 0) every(CONFIG.safetyPollMs, restoreImages);

  // 5. 초기 실행
  restoreImages();
});
