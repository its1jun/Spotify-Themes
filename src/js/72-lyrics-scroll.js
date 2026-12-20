// ------------------------------------------------------------
// 72 가사 현재 줄 위치 맞춤
//    현재 줄이 바뀌면 그 줄이 스크롤 영역의 정해진 높이에 오도록 scrollTop을 직접 움직인다.
//    (처음엔 빠르게, 갈수록 천천히). 사용자가 직접 스크롤하면 잠시 멈춘다.
//    70-lyrics-state.js 가 현재 줄을 알아낼 때마다 theme.lyricsScroll.alignTo(...) 로 부른다.
// ------------------------------------------------------------
window.__theme.run('72-lyrics-scroll', function (theme) {
  'use strict';

  const CONFIG = {
    enabled: true, // false면 위치 맞춤을 끔
    durationMs: 600, // 현재 줄로 이동하는 시간 (클수록 느림)
    position: 0.5, // 현재 줄 중심이 스크롤 영역 높이의 이 비율 위치에 오게 함 (0 = 맨 위, 0.5 = 가운데)
    userScrollPauseMs: 3000, // 사용자가 직접 스크롤한 뒤 자동 이동을 멈추는 시간
  };

  let scroller = null; // 가사 목록을 담은 스크롤 영역
  let listenerAbort = null; // 스크롤 영역에 단 리스너를 한 번에 푸는 컨트롤러
  let frame = 0; // 진행 중인 이동 애니메이션 번호 (0 = 없음)
  let pausedUntil = 0; // 이 시각(ms)까지는 자동 이동을 하지 않음
  let instantNext = false; // 곡이 바뀐 뒤 첫 위치 맞춤은 애니메이션 없이 바로 이동

  // 진행 중인 이동 애니메이션을 멈춘다
  function cancel() {
    if (frame) cancelAnimationFrame(frame);
    frame = 0;
  }

  // 사용자가 휠/터치로 직접 스크롤하면 자동 이동을 잠시 멈춘다
  function onUserScroll() {
    pausedUntil = performance.now() + CONFIG.userScrollPauseMs;
    cancel();
  }

  // 가사 목록에서 위로 올라가며 실제로 스크롤되는 요소를 찾는다 (없으면 null)
  function findScroller(list) {
    for (let el = list; el && el !== document.body; el = el.parentElement) {
      const overflowY = getComputedStyle(el).overflowY;
      if ((overflowY === 'auto' || overflowY === 'scroll') && el.scrollHeight > el.clientHeight) return el;
    }
    return null;
  }

  // 스크롤 영역에 사용자 스크롤 감지를 붙이고 기본 부드러운 스크롤은 꺼 둔다 (직접 움직이는 것과 겹치지 않게)
  function bind(el) {
    unbind();
    scroller = el;
    if (!scroller) return;
    scroller.style.setProperty('scroll-behavior', 'auto', 'important');
    listenerAbort = new AbortController();
    const options = { passive: true, signal: listenerAbort.signal };
    scroller.addEventListener('wheel', onUserScroll, options);
    scroller.addEventListener('touchmove', onUserScroll, options);
  }

  function unbind() {
    if (scroller) scroller.style.removeProperty('scroll-behavior'); // bind 에서 넣은 값을 되돌림
    cancel();
    if (listenerAbort) listenerAbort.abort();
    listenerAbort = null;
    scroller = null;
  }

  // 다른 곡으로 바뀌었을 때: 진행 중인 이동을 멈추고, 사용자 스크롤 정지를 풀고, 맨 위(첫 가사)로 되돌린다.
  // 새 곡의 첫 위치 맞춤은 애니메이션 없이 바로 이동한다.
  function resetForNewSong() {
    cancel();
    pausedUntil = 0;
    instantNext = true;
    if (scroller && scroller.isConnected) scroller.scrollTop = 0;
  }

  // 현재 줄이 스크롤 영역의 정해진 높이에 오도록 이동한다 (instant가 참이면 애니메이션 없이 바로)
  function alignTo(list, line, instant) {
    if (!CONFIG.enabled || performance.now() < pausedUntil) return;
    if (instantNext) {
      instant = true;
      instantNext = false;
    }
    if (!scroller || !scroller.isConnected) bind(findScroller(list));
    if (!scroller) return;
    cancel();

    const box = scroller.getBoundingClientRect();
    const rect = line.getBoundingClientRect();
    const from = scroller.scrollTop;
    const max = scroller.scrollHeight - scroller.clientHeight;
    const wanted = from + (rect.top + rect.height / 2) - (box.top + box.height * CONFIG.position);
    const to = Math.max(0, Math.min(max, wanted));
    if (Math.abs(to - from) < 1) return;
    if (instant) {
      scroller.scrollTop = to;
      return;
    }

    const start = performance.now();
    const step = (now) => {
      const t = Math.max(0, Math.min(1, (now - start) / CONFIG.durationMs));
      scroller.scrollTop = from + (to - from) * (1 - Math.pow(1 - t, 3)); // ease-out: 처음엔 빠르게, 갈수록 천천히
      frame = t < 1 ? requestAnimationFrame(step) : 0;
    };
    frame = requestAnimationFrame(step);
  }

  theme.lyricsScroll = {
    alignTo, // alignTo(가사 목록, 현재 줄, 애니메이션 없이 바로 이동할지)
    release: unbind, // 가사 목록을 잃었을 때 스크롤 감지를 풀어 준다
    resetForNewSong, // 다른 곡으로 바뀔 때 맨 위로 되돌리고 다음 이동은 즉시 하게 한다
  };
});
