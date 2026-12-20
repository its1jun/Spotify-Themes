// ------------------------------------------------------------
// 60 탑바 제목 투명도 → 마스크 세기
//    탑바 제목이 스크롤에 따라 나타나는 정도(opacity)를 --custom-mask-strength 로 복사한다.
//    (CSS 쪽에서 마스크 농도와 액션 바 투명도가 이 값을 따라간다)
//
//    마스크는 제목과 다른 요소에 있고, CSS 로는 다른 요소의 투명도를 읽을 수 없어 값을 복사해야 한다.
//    복사가 제목보다 늦거나 한 번 놓치면 "제목은 사라졌는데 마스크는 남는" 어긋남이 생기므로, 아래 신호를 모두 쓴다.
//      1. 제목 요소의 style/class 변경을 직접 지켜본다 (MutationObserver, 요소 하나). 스포티파이가 제목 투명도를 바꾸는
//         순간 같은 프레임 안에서 바로 복사한다. 주기 확인 없이 제목과 같은 시점에 움직이게 하는 핵심이다.
//      2. 스크롤, 페이지 이동, 창이 다시 보일 때 확인을 시작한다.
//      3. 확인을 시작하면 프레임마다 읽다가, 값이 더 바뀌지 않은 채 settleFrames 프레임이 지나면 멈춘다.
//         (스포티파이가 투명도를 한두 프레임 늦게 바꾸거나 부모의 클래스로 바꾸는 경우)
//         제목에 CSS 전환/애니메이션이 돌고 있으면 끝날 때까지 계속 읽는다. (최대 maxMs)
//    값은 루트가 아니라 메인 뷰에 써서 스타일 재계산 범위를 좁힌다. (theme.vars)
// ------------------------------------------------------------
window.__theme.run('60-mask-sync', function (theme) {
  'use strict';
  const { SEL } = theme;

  const CONFIG = {
    strengthVar: '--custom-mask-strength',
    settleFrames: 8, // 값이 바뀌지 않은 뒤에도 이만큼의 프레임은 더 읽는다 (60fps 에서 약 130ms)
    maxMs: 3000, // 한 번 시작한 확인의 최대 길이. 끝나지 않는 애니메이션이 있어도 영원히 돌지 않게 한다
  };

  let lastValue = -1;
  let observedTitle = null;

  // 제목의 style/class 가 바뀌면 바로 읽고, 전환이 이어질 수 있으니 확인도 시작한다
  const titleObserver = new MutationObserver(() => {
    sample();
    kick();
  });

  // 제목 투명도를 읽어 값이 바뀌었으면 마스크 세기로 쓴다. 바뀌었으면 true
  function sample() {
    theme.vars.refresh(); // 메인 뷰가 새로 만들어졌으면 기억해 둔 값을 다시 써 준다
    const title = theme.query(SEL.topbarTitle);

    if (title !== observedTitle) {
      // 제목 요소가 바뀌었으면 새 요소를 지켜본다
      titleObserver.disconnect();
      observedTitle = title;
      if (title) titleObserver.observe(title, { attributes: true, attributeFilter: ['style', 'class'] });
    }
    if (!title) return false;

    const value = Math.round(parseFloat(getComputedStyle(title).opacity) * 100) / 100;
    if (Number.isNaN(value) || value === lastValue) return false;
    lastValue = value;
    theme.vars.set(CONFIG.strengthVar, value);
    return true;
  }

  // 제목에 CSS 전환/애니메이션이 진행 중인가 (이 동안은 속성 변경 없이도 값이 계속 바뀐다)
  function isAnimating(title) {
    if (typeof title.getAnimations !== 'function') return false;
    return title.getAnimations().some((a) => a.playState === 'running' || a.playState === 'pending');
  }

  let running = false;
  let stableFrames = 0;
  let startedAt = 0;

  function frame() {
    stableFrames = sample() ? 0 : stableFrames + 1;
    const keepGoing = stableFrames < CONFIG.settleFrames || (observedTitle && isAnimating(observedTitle));
    if (keepGoing && performance.now() - startedAt < CONFIG.maxMs) requestAnimationFrame(frame);
    else running = false;
  }

  // 확인을 시작한다 (이미 돌고 있으면 "값이 바뀌지 않은 프레임 수"만 다시 센다)
  function kick() {
    stableFrames = 0;
    if (running) return;
    startedAt = performance.now();
    running = true;
    requestAnimationFrame(frame);
  }

  theme.onScroll(kick, { mainViewOnly: true });
  theme.onRouteSettled(kick);
  theme.onVisible(kick);
  kick();
});
