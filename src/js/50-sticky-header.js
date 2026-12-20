// ------------------------------------------------------------
// 50 고정 헤더 복사본
//    트랙리스트 헤더가 상단에 붙는(sticky) 동안 그 복사본(#custom-header-clone)을 띄우고,
//    마스크가 가릴 높이(--custom-mask-cut)를 CSS에 알려 준다.
//    (헤더 밑으로 지나가는 곡 목록이 비치지 않게 하기 위함)
//
//    - 스크롤은 공용 리스너(theme.onScroll)로 받고, 메인 뷰 안의 스크롤만 처리한다.
//    - 스크롤·리사이즈 때는 이미 찾아 둔 헤더의 위치만 맞춘다. 헤더를 다시 찾는 전체 검색은
//      페이지 이동 직후, 창이 다시 보일 때, 헤더가 떨어져 나갔을 때만 한다. (주기 확인은 하지 않는다:
//      복사본은 스크롤해서 헤더가 붙을 때만 필요하고, 그때는 스크롤 이벤트가 오므로 늦게 생긴 헤더도 그때 찾는다)
//    - 원본 헤더 안의 변화는 "복사본이 낡았다"고만 표시하고, 실제로 붙어서 보여야 할 때 한 번 다시 만든다.
//    - 값이 이전과 같으면 스타일을 다시 쓰지 않는다.
//    - 마스크 높이는 루트가 아니라 메인 뷰에 쓴다. (theme.vars)
// ------------------------------------------------------------
window.__theme.run('50-sticky-header', function (theme) {
  'use strict';
  const { rafOnce, SEL } = theme;

  const CONFIG = {
    cloneId: 'custom-header-clone',
    onClass: 'is-on',
    maskVar: '--custom-mask-cut',
  };

  let header = null; // 원본 헤더
  let clone = null; // 복사본
  let mutationObserver = null;
  let resizeObserver = null;
  let stickyTop = null; // 헤더의 sticky top 값 (null이면 다음에 한 번 읽음)
  let shown = false; // 복사본에 is-on 클래스가 붙어 있는가
  let maskSet = false; // 마스크 높이 변수를 써 둔 상태인가
  let cloneDirty = false; // 원본 헤더가 바뀌어 복사본이 낡았는가 (보여야 할 때 다시 만든다)
  let needFull = false; // 다음 프레임에 헤더를 다시 찾아야 하는가
  const last = {}; // 마지막으로 쓴 값 (같으면 쓰기를 건너뜀)

  function resetLast() {
    last.left = last.top = last.width = last.height = last.cut = NaN;
  }
  resetLast();

  function hide() {
    if (shown) {
      shown = false;
      if (clone) clone.classList.remove(CONFIG.onClass);
    }
    if (maskSet) {
      maskSet = false;
      last.cut = NaN;
      theme.vars.remove(CONFIG.maskVar);
    }
  }

  // 헤더가 스크롤 영역 상단에 실제로 붙어 있는가 (h는 헤더의 getBoundingClientRect 결과)
  function isStuck(h) {
    const viewport = header.closest(SEL.scrollViewport) || theme.query(SEL.scrollNode);
    if (!viewport) return false;
    if (stickyTop === null) stickyTop = parseFloat(getComputedStyle(header).top) || 0;
    return Math.abs(h.top - (viewport.getBoundingClientRect().top + stickyTop)) <= 1;
  }

  function rebuildClone() {
    const main = theme.query(SEL.mainView);
    const grid = header && header.parentElement;
    if (!main || !grid) return;

    if (!clone) {
      clone = document.createElement('div');
      clone.id = CONFIG.cloneId;
      clone.setAttribute('aria-hidden', 'true');
      clone.inert = true;
    }
    clone.className = grid.className; // 클래스를 덮어쓰므로 is-on 도 사라진다
    clone.setAttribute('style', grid.getAttribute('style') || '');
    shown = false;
    cloneDirty = false;
    resetLast();

    const copy = header.cloneNode(true);
    copy.style.setProperty('position', 'static', 'important');
    copy.style.setProperty('top', 'auto', 'important');
    clone.replaceChildren(copy);

    if (clone.parentElement !== main) main.appendChild(clone);
  }

  function setPx(prop, value) {
    if (last[prop] === value) return;
    last[prop] = value;
    clone.style[prop] = value + 'px';
  }

  // 복사본을 원본 헤더 위치에 맞추고 마스크 높이를 갱신. 붙어 있지 않으면 숨김
  function place() {
    const main = theme.query(SEL.mainView);
    const scrollNode = theme.query(SEL.scrollNode);
    if (!header || !clone || !clone.isConnected || !main || !scrollNode) {
      hide();
      return;
    }
    const h = header.getBoundingClientRect();
    if (!isStuck(h)) {
      hide();
      return;
    }
    // 복사본은 실제로 보일 때만 다시 만든다. (붙어 있지 않은 동안의 헤더 변화는 표시만 해 둔다)
    if (cloneDirty) rebuildClone();
    const m = main.getBoundingClientRect();
    setPx('left', h.left - m.left);
    setPx('top', h.top - m.top);
    setPx('width', h.width);
    setPx('height', h.height);

    const cut = h.bottom - scrollNode.getBoundingClientRect().top;
    if (cut !== last.cut || !maskSet) {
      last.cut = cut;
      maskSet = true;
      theme.vars.set(CONFIG.maskVar, cut + 'px');
    }
    if (!shown) {
      shown = true;
      clone.classList.add(CONFIG.onClass);
    }
  }

  // 한 프레임에 한 번만 갱신하도록 모은다. 기본은 위치만 맞추고, needFull 이 켜져 있으면 헤더를 다시 찾는다.
  const flush = rafOnce(() => {
    const full = needFull;
    needFull = false;
    if (full) sync();
    else syncLight();
  });
  const scheduleLight = flush; // 스크롤, 리사이즈: 위치만
  function scheduleFull() {
    // 페이지 이동, 창이 다시 보일 때: 헤더를 다시 찾음
    needFull = true;
    flush();
  }

  // 원본 헤더가 바뀌었다: 복사본을 낡은 것으로 표시하고 위치를 다시 맞춘다
  function markDirty() {
    stickyTop = null;
    cloneDirty = true;
    if (shown) scheduleLight(); // 복사본이 안 보이는 동안은 다음 스크롤/이동 때 처리한다
  }

  // 새 원본 헤더에 관찰자를 다시 연결
  function bind(found) {
    if (mutationObserver) mutationObserver.disconnect();
    if (resizeObserver) resizeObserver.disconnect();
    header = found;
    stickyTop = null;
    if (!header) {
      hide();
      return;
    }
    rebuildClone();

    mutationObserver = new MutationObserver(markDirty);
    mutationObserver.observe(header, { subtree: true, childList: true, attributes: true, characterData: true });
    if (header.parentElement) {
      mutationObserver.observe(header.parentElement, { attributes: true, attributeFilter: ['style', 'class'] });
    }

    resizeObserver = new ResizeObserver(scheduleLight);
    resizeObserver.observe(header);
  }

  // 원본 헤더를 찾는다. 복사본 안에도 같은 클래스의 헤더 사본이 들어 있으므로 그것은 건너뛴다.
  // (건너뛰지 않으면 원본이 사라졌을 때 복사본이 자기 사본을 새 헤더로 착각해 계속 켜져 있을 수 있다)
  function findHeader() {
    // 보통 첫 일치가 원본이다. (복사본은 메인 뷰의 맨 끝에 붙어 있다)
    const first = document.querySelector(SEL.trackListHeader);
    if (!first || !(clone && clone.contains(first))) return first;

    // 첫 일치가 복사본 안의 사본이면 원본이 없거나 뒤에 있는 경우다. 전부 훑어 확인한다.
    for (const el of document.querySelectorAll(SEL.trackListHeader)) {
      if (!clone.contains(el)) return el;
    }
    return null;
  }

  function sync() {
    const found = findHeader(); // 페이지가 바뀌면 달라질 수 있어 캐시하지 않음
    if (found !== header) bind(found);
    else if (header && (!clone || !clone.isConnected)) rebuildClone();
    place();
  }

  // 스크롤·리사이즈용: 헤더와 복사본이 그대로 붙어 있으면 위치만 맞추고, 아니면 전체 동기화로 넘긴다
  function syncLight() {
    if (header && header.isConnected && clone && clone.isConnected) place();
    else sync();
  }

  theme.onScroll(scheduleLight, { mainViewOnly: true });
  window.addEventListener('resize', scheduleLight);
  theme.onRouteSettled(scheduleFull);
  theme.onVisible(scheduleFull);
  scheduleFull();
});
