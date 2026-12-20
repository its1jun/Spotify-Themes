// ------------------------------------------------------------
// 02 DOM 도구
//   theme.query(sel)                   캐시되는 querySelector (끊어진 요소는 다시 찾음)
//   theme.vars.set / remove / refresh  CSS 변수를 메인 뷰에 쓴다
//                                      (루트에 쓰면 상속 때문에 문서 전체가 재계산 대상이 됨)
// ------------------------------------------------------------
window.__theme.run('02-dom', function (theme) {
  'use strict';
  const { SEL } = theme;

  // ---- 캐시되는 querySelector ----
  theme.query = (function () {
    const cache = new Map();
    return (selector) => {
      const hit = cache.get(selector);
      if (hit && hit.isConnected) return hit;
      const found = document.querySelector(selector);
      if (found) cache.set(selector, found);
      else cache.delete(selector);
      return found;
    };
  })();

  // ---- CSS 변수를 메인 뷰에 쓰기 ----
  // 커스텀 속성은 상속되므로 루트에 쓰면 값이 바뀔 때마다 문서 전체가 스타일 재계산 대상이 된다.
  // 이 변수들은 메인 뷰 안에서만 쓰이므로 메인 뷰에 쓴다. (메인 뷰가 아직 없으면 루트에 임시로 쓰고 옮긴다)
  theme.vars = (function () {
    const values = new Map();
    let target = null;

    function resolve() {
      if (target && target.isConnected && target !== document.documentElement) return target;
      const next = theme.query(SEL.mainView) || document.documentElement;
      if (next === target) return target;
      const previous = target;
      target = next;
      if (previous && previous.isConnected) values.forEach((_, name) => previous.style.removeProperty(name));
      values.forEach((value, name) => target.style.setProperty(name, value));
      return target;
    }

    return {
      set(name, value) {
        values.set(name, String(value));
        resolve().style.setProperty(name, String(value));
      },
      remove(name) {
        values.delete(name);
        resolve().style.removeProperty(name);
      },
      /** 메인 뷰가 새로 만들어졌다면 기억해 둔 값을 다시 써 준다. */
      refresh() {
        resolve();
      },
    };
  })();
});
