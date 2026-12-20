// ------------------------------------------------------------
// 35 음량 5% 단위
//    - 휠 / 방향키: 5% 단위로 변경 (휠은 볼륨바 요소에만 연결한다)
//    - 변화 감지는 이벤트로 한다: 음량 이벤트, 볼륨바 드래그(포인터 이벤트), 휠/키 조작 직후.
//      주기 확인은 놓친 변화를 위한 안전망이다. (음량 이벤트를 못 쓰면 예전처럼 200ms 간격)
//    - 드래그 / 클릭: 가장 가까운 5% 단위로 보정
//    - 음량 변경 시 현재 퍼센트 표시
//    - 표시 디자인은 62-volume-percent.css 에서 관리
// ------------------------------------------------------------
window.__theme.run('35-volume-step', function (theme) {
  'use strict';

  const { whenSpicetify, SEL, every } = theme;

  const CONFIG = {
    stepPercent: 5,
    wheelNotchDelta: 50,
    pollMs: 200, // 음량 이벤트를 쓸 수 없을 때의 확인 주기, 볼륨바를 드래그하는 동안의 확인 주기
    safetyPollMs: 2000, // 음량 이벤트가 있을 때 놓친 변화(다른 기기, 미디어 키)와 볼륨바 재생성을 확인하는 안전망
    settleChecksMs: [60, 250], // 조작 직후 음량이 실제로 반영된 것을 확인하는 시각
    snapTolerance: 0.3,
    badgeDuration: 850,
    keyDirections: {
      ArrowUp: 1,
      ArrowRight: 1,
      PageUp: 1,
      ArrowDown: -1,
      ArrowLeft: -1,
      PageDown: -1,
    },
  };

  const STEP = CONFIG.stepPercent;

  const getPlayer = () =>
    window.Spicetify && window.Spicetify.Player;

  const clamp = (n) =>
    Math.max(0, Math.min(100, n));

  // ---- 음량 읽기 ----
  function readVolume() {
    const P = getPlayer();

    if (!P || typeof P.getVolume !== 'function') {
      return null;
    }

    try {
      const value = P.getVolume();

      return (
        typeof value === 'number' &&
        Number.isFinite(value) &&
        value >= 0 &&
        value <= 1
      ) ? value : null;
    } catch (_) {
      return null;
    }
  }

  function percent() {
    const value = readVolume();
    return value === null ? null : value * 100;
  }

  // ---- 음량 설정 ----
  function setPercent(value) {
    const P = getPlayer();

    if (
      !P ||
      typeof P.setVolume !== 'function' ||
      !Number.isFinite(value)
    ) {
      return false;
    }

    try {
      P.setVolume(clamp(value) / 100);
      return true;
    } catch (error) {
      console.warn(
        '[theme] 35-volume-step: 음량 변경 실패',
        error
      );
      return false;
    }
  }

  // ---- 5%씩 변경 ----
  function stepBy(direction) {
    const current = percent();

    if (current === null) return;

    const units = current / STEP;

    const next = direction > 0
      ? Math.floor(units + 1e-6) + 1
      : Math.ceil(units - 1e-6) - 1;

    setPercent(next * STEP);
    settleCheck(); // 음량이 반영된 뒤 퍼센트 표시를 갱신한다
  }

  // ============================================================
  // 음량 퍼센트 표시
  // ============================================================

  let lastObservedVolume = null;
  let percentBadge = null;
  let badgeHideTimer = null;
  let missingTrackWarned = false;

  // 실제 음량 슬라이더 찾기
  // (선택자는 00-helpers.js 의 SEL 에서 관리한다. 문서 순서상 가장 바깥 볼륨바가 먼저 잡힌다)
  function findVolumeTrack() {
    const volumeRoot = theme.query(SEL.volumeBar);

    if (!volumeRoot) return null;

    if (volumeRoot.matches(SEL.volumeTrack)) {
      return volumeRoot;
    }

    return volumeRoot.querySelector(SEL.volumeTrack) || volumeRoot;
  }

  // 표시 요소 생성
  function ensurePercentBadge() {
    const track = findVolumeTrack();

    if (!track) {
      if (!missingTrackWarned) {
        console.warn(
          '[theme] 35-volume-step: 음량 표시 영역을 찾지 못했습니다.',
          SEL.volumeBar
        );
        missingTrackWarned = true;
      }
      return null;
    }

    missingTrackWarned = false;

    track.classList.add('theme-volume-percent-anchor');

    if (
      percentBadge &&
      percentBadge.parentElement === track
    ) {
      return percentBadge;
    }

    if (percentBadge) {
      percentBadge.remove();
    }

    percentBadge = document.createElement('span');
    percentBadge.className = 'theme-volume-percent-indicator';

    track.appendChild(percentBadge);

    return percentBadge;
  }

  // 퍼센트 표시 및 자동 숨김
  function showPercentBadge(value) {
    const badge = ensurePercentBadge();

    if (!badge) return;

    const applied = clamp(
      Math.round(value / STEP) * STEP
    );

    badge.textContent = `${applied}%`;
    badge.classList.add('is-visible');

    if (badgeHideTimer !== null) {
      clearTimeout(badgeHideTimer);
    }

    badgeHideTimer = setTimeout(() => {
      badge.classList.remove('is-visible');
      badgeHideTimer = null;
    }, CONFIG.badgeDuration);
  }

  // ---- 음량 변경 감시 및 5% 보정 ----
  let snapping = false;

  function monitorVolume() {
    const current = percent();

    if (current === null) return;

    if (lastObservedVolume === null) {
      lastObservedVolume = current;
      return;
    }

    const target = clamp(
      Math.round(current / STEP) * STEP
    );

    // 5% 눈금에서 벗어났다면 보정
    if (
      !snapping &&
      Math.abs(current - target) > CONFIG.snapTolerance
    ) {
      const changed =
        Math.abs(current - lastObservedVolume) >
        CONFIG.snapTolerance;

      snapping = true;
      const success = setPercent(target);
      snapping = false;

      if (success && changed) {
        lastObservedVolume = target;
        showPercentBadge(target);
      }

      return;
    }

    // 실제 음량 변경 감지
    if (
      Math.abs(current - lastObservedVolume) >
      CONFIG.snapTolerance
    ) {
      lastObservedVolume = current;
      showPercentBadge(current);
    }
  }

  // ============================================================
  // 휠 조작
  // ============================================================

  const inVolumeBar = (element) =>
    element &&
    element.closest &&
    element.closest(SEL.volumeBar);

  let wheelAcc = 0;

  // 휠 리스너는 문서 전체가 아니라 볼륨바 요소에만 건다.
  // (passive:false 리스너가 문서에 있으면 앱 어디서든 휠 스크롤이 메인 스레드의 처리를 기다리게 된다)
  const barRoots = new Map(); // 볼륨바 요소 → 그 요소에 단 리스너를 한 번에 푸는 AbortController

  function onWheel(event) {
    if (percent() === null) return;

    event.preventDefault();
    event.stopPropagation();

    if (event.deltaY === 0) return;

    const direction = event.deltaY < 0 ? 1 : -1;

    if (
      wheelAcc !== 0 &&
      Math.sign(wheelAcc) !== direction
    ) {
      wheelAcc = 0;
    }

    wheelAcc += Math.abs(event.deltaY) * direction;

    if (
      Math.abs(wheelAcc) >=
      CONFIG.wheelNotchDelta
    ) {
      stepBy(direction);
      wheelAcc = 0;
    }
  }

  // ---- 볼륨바 조작을 이벤트로 알아채기 ----
  // 주기적으로 음량을 읽는 대신, 볼륨바를 누르고 끄는 동안과 놓은 직후, 휠/키로 바꾼 직후에만 확인한다.
  let dragTimer = 0;
  let settleTimers = [];

  // 드래그 중에는 pollMs 간격으로만 확인한다. (예전 주기 확인과 같은 박자로 5% 보정이 따라간다)
  function onDragMove() {
    if (dragTimer) return;
    dragTimer = setTimeout(() => {
      dragTimer = 0;
      monitorVolume();
    }, CONFIG.pollMs);
  }

  // 음량이 실제로 반영되기까지 잠깐 걸릴 수 있어, 조작 직후 짧은 간격으로 몇 번 확인한다
  function settleCheck() {
    settleTimers.forEach(clearTimeout);
    settleTimers = CONFIG.settleChecksMs.map((ms) => setTimeout(monitorVolume, ms));
  }

  let dragAbort = null; // 드래그 중에 문서에 단 리스너를 한 번에 푸는 컨트롤러

  function onDragEnd() {
    if (dragAbort) dragAbort.abort();
    dragAbort = null;
    clearTimeout(dragTimer);
    dragTimer = 0;
    settleCheck();
  }

  // 볼륨바를 누르면 드래그가 끝날 때까지만 문서 리스너를 단다
  function onPointerDown() {
    if (dragAbort) dragAbort.abort(); // 이전 드래그의 리스너가 남아 있지 않게
    dragAbort = new AbortController();
    const options = { capture: true, passive: true, signal: dragAbort.signal };
    document.addEventListener('pointermove', onDragMove, options);
    document.addEventListener('pointerup', onDragEnd, options);
    document.addEventListener('pointercancel', onDragEnd, options);
  }

  // 볼륨바가 다시 그려져 요소가 바뀌었으면 새 요소에 다시 연결한다. (이미 연결한 요소는 건너뜀)
  function bindVolumeBar() {
    for (const [el, controller] of barRoots) {
      if (!el.isConnected) {
        controller.abort(); // 이 요소에 단 리스너를 모두 푼다
        barRoots.delete(el);
      }
    }

    document.querySelectorAll(SEL.volumeBar).forEach((el) => {
      if (barRoots.has(el)) return;
      const controller = new AbortController();
      el.addEventListener('wheel', onWheel, { capture: true, passive: false, signal: controller.signal });
      el.addEventListener('pointerdown', onPointerDown, { capture: true, passive: true, signal: controller.signal });
      barRoots.set(el, controller);
    });
  }

  // ============================================================
  // 키보드 조작
  // ============================================================

  document.addEventListener(
    'keydown',
    (event) => {
      const direction =
        CONFIG.keyDirections[event.key];

      if (
        !direction ||
        event.altKey ||
        event.ctrlKey ||
        event.metaKey
      ) {
        return;
      }

      if (
        !inVolumeBar(event.target) ||
        percent() === null
      ) {
        return;
      }

      event.preventDefault();
      event.stopPropagation();

      stepBy(direction);
    },
    true
  );

  // ============================================================
  // Spotify 초기화 대기
  // ============================================================

  whenSpicetify((S) => {
    const P = S && S.Player;

    return !!P && typeof P.setVolume === 'function' && readVolume() !== null;
  }).then(() => {
    const S = window.Spicetify;

    if (!S || !S.Player) return;

    // 음량 변경 이벤트 연결
    let hasEvent = false;

    try {
      const events =
        S.Platform &&
        S.Platform.PlaybackAPI &&
        S.Platform.PlaybackAPI._events;

      if (
        events &&
        typeof events.addListener === 'function'
      ) {
        events.addListener('volume', monitorVolume);
        hasEvent = true;
      }
    } catch (error) {
      console.warn(
        '[theme] 35-volume-step: 이벤트 연결 실패',
        error
      );
    }

    lastObservedVolume = percent();

    // 변화는 이벤트로 알아챈다 (음량 이벤트, 볼륨바 드래그, 휠/키 조작 직후).
    // 주기 확인은 놓친 변화(다른 기기, 미디어 키)와 볼륨바 재생성을 확인하는 안전망이다.
    // 음량 이벤트를 쓸 수 없을 때만 예전처럼 촘촘하게(200ms) 확인한다.
    bindVolumeBar();
    every(hasEvent ? CONFIG.safetyPollMs : CONFIG.pollMs, () => {
      bindVolumeBar();
      monitorVolume();
    });

    console.info(
      '[theme] 35-volume-step 시작',
      '음량 이벤트:', hasEvent,
      '현재 음량(%):', lastObservedVolume
    );

    monitorVolume();
  });
});
