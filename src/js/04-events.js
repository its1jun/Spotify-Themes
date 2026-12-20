// ------------------------------------------------------------
// 04 이벤트와 반복 작업 도구
//   theme.createEmitter(label)    구독자 목록 + 예외 격리 알림 { add(fn), emit(...args) }. 아래 on… 도구들이 모두 이것으로 만들어졌다
//   theme.every(ms, fn)           반복 작업. 창이 숨겨지면 멈추고, 돌아오면 한 번 실행한 뒤 다시 시작한다.
//                                 ms 자리에 함수를 넣으면 매번 그 함수가 돌려주는 간격을 쓴다.
//   theme.onScroll(run, opts)     document 스크롤 리스너 하나를 모두가 공유. { mainViewOnly: true } 면 메인 뷰 안만
//   theme.isInMainView(el)        메인 뷰 안의 요소인가
//   theme.onRouteChange(fn)       페이지 이동 알림 (History.listen, 없으면 느린 폴링)
//   theme.onRouteSettled(fn)      이동 직후 화면이 그려지는 동안 몇 번 더 알림 (모든 구독자가 타이머를 같이 씀)
//   theme.onVisible(fn)           창이 다시 보일 때 (숨겨진 동안 놓친 것을 한 번 확인하는 용도)
//   theme.onButtonClick(fn)       버튼/링크를 눌렀을 때 (패널을 여는 조작 뒤 화면이 바뀌는 것을 알아채는 용도)
//   theme.onSongChange(fn)        곡이 바뀔 때 ('songchange'). Spicetify 연결은 하나만 만들어 모두에게 나눠 준다
//   theme.onPlayPause(fn)         재생/일시정지가 바뀔 때 ('onplaypause')
// ------------------------------------------------------------
window.__theme.run('04-events', function (theme) {
  'use strict';
  const { SEL, whenSpicetify } = theme;

  // ---- 반복 작업 ----
  // setInterval 은 창이 숨겨져도 계속 돈다. Spotify 는 최소화된 채 오래 켜 두는 경우가 많아서,
  // 숨겨진 동안은 타이머를 아예 멈추고(깨어나는 횟수 0) 돌아오면 한 번 실행해 그 사이의 변화를 따라잡는다.
  // (브라우저가 숨김 상태를 알리지 않으면 예전처럼 계속 돈다)
  theme.every = (function () {
    const tasks = [];

    function fire(task) {
      try {
        task.fn();
      } catch (e) {
        console.warn('[theme] 반복 작업 오류:', e);
      }
    }

    function arm(task) {
      if (task.timer || document.hidden) return;
      const ms = typeof task.interval === 'function' ? task.interval() : task.interval;
      task.timer = setTimeout(() => {
        task.timer = 0;
        fire(task);
        arm(task);
      }, ms);
    }

    document.addEventListener('visibilitychange', () => {
      if (document.hidden) {
        tasks.forEach((task) => {
          clearTimeout(task.timer);
          task.timer = 0;
        });
        return;
      }
      tasks.forEach((task) => {
        fire(task);
        arm(task);
      });
    });

    return (interval, fn) => {
      const task = { interval, fn, timer: 0 };
      tasks.push(task);
      arm(task);
    };
  })();

  // ---- 스크롤 리스너 공유 ----
  // scroll 이벤트는 버블링되지 않아 캡처로 받아야 한다. 모듈마다 따로 달지 않고 하나만 단다.
  theme.isInMainView = (el) => {
    const main = theme.query(SEL.mainView);
    return !!main && main.contains(el);
  };

  theme.onScroll = (function () {
    const subscribers = [];
    let attached = false;

    function attach() {
      if (attached) return;
      attached = true;
      document.addEventListener(
        'scroll',
        (event) => {
          const target = event.target;
          if (!target || target.nodeType !== 1) return;
          let inMain; // 메인 뷰 안인지는 이벤트 하나당 한 번만 계산한다
          for (const sub of subscribers) {
            if (sub.mainViewOnly) {
              if (inMain === undefined) inMain = theme.isInMainView(target);
              if (!inMain) continue;
            }
            sub.run();
          }
        },
        { capture: true, passive: true }
      );
    }

    return (run, options) => {
      subscribers.push({ run, mainViewOnly: !!(options && options.mainViewOnly) });
      attach();
    };
  })();

  // ---- 알림 도구 ----
  // createEmitter(label)             구독자 목록 + 예외 격리 알림. 한 구독자가 던져도 나머지는 계속 알림을 받는다.
  // createSubscription(label, attach) 구독 함수를 돌려준다. 첫 구독자가 생길 때 한 번만 attach(emit) 으로 이벤트 원본에 연결한다.
  function createEmitter(label) {
    const subscribers = new Set();
    return {
      add(fn) {
        subscribers.add(fn);
        return () => subscribers.delete(fn); // 구독 해제 함수
      },
      emit(...args) {
        subscribers.forEach((sub) => {
          try {
            sub(...args);
          } catch (e) {
            console.warn('[theme] ' + label + ' 오류:', e);
          }
        });
      },
    };
  }

  function createSubscription(label, attach) {
    const emitter = createEmitter(label);
    let started = false;
    return (fn) => {
      const unsubscribe = emitter.add(fn);
      if (!started) {
        started = true;
        attach(emitter.emit);
      }
      return unsubscribe; // 구독 해제 함수
    };
  }

  theme.createEmitter = createEmitter;

  // ---- 페이지 이동 알림 ----
  theme.onRouteChange = (function () {
    let lastPath = '';
    const currentPath = () => {
      const loc = Spicetify.Platform.History.location;
      return loc.pathname + (loc.search || '');
    };

    return createSubscription('이동 알림', (emit) => {
      const notifyIfChanged = () => {
        const path = currentPath();
        if (path === lastPath) return;
        lastPath = path;
        emit();
      };
      whenSpicetify((S) => S.Platform && S.Platform.History && S.Platform.History.location).then(() => {
        lastPath = currentPath();
        const history = Spicetify.Platform.History;
        if (typeof history.listen === 'function') history.listen(notifyIfChanged);
        else theme.every(500, notifyIfChanged); // listen이 없는 버전을 위한 대체 수단
      });
    });
  })();

  // 이동 직후에는 새 화면이 몇 단계에 걸쳐 그려지므로, 한 번 알리고 잠시 뒤에 몇 번 더 알린다.
  // 구독자가 몇 개든 타이머는 이동 한 번에 4개만 만들고, 연달아 이동하면 이전 이동의 남은 타이머는 취소한다.
  theme.onRouteSettled = (function () {
    const DELAYS_MS = [0, 150, 500, 1200];
    let timers = [];

    return createSubscription('이동 후 알림', (emit) => {
      theme.onRouteChange(() => {
        timers.forEach(clearTimeout);
        timers = DELAYS_MS.map((delay) => setTimeout(emit, delay));
      });
    });
  })();

  // ---- 창이 다시 보일 때 ----
  theme.onVisible = createSubscription('창 표시 알림', (emit) => {
    document.addEventListener('visibilitychange', () => {
      if (!document.hidden) emit();
    });
  });

  // ---- 버튼 클릭 ----
  // 클릭 리스너를 하나만 달고, 버튼/링크 안에서 일어난 클릭만 구독자에게 알린다. (클릭이 있을 때만 closest 한 번)
  const BUTTON_SELECTOR = 'button, a, [role="button"]';
  theme.onButtonClick = createSubscription('버튼 클릭 알림', (emit) => {
    document.addEventListener(
      'click',
      (event) => {
        const target = event.target;
        if (!target || !target.closest || !target.closest(BUTTON_SELECTOR)) return;
        emit(event);
      },
      { capture: true, passive: true }
    );
  });

  // ---- 플레이어 이벤트 ----
  // 모듈마다 whenSpicetify 로 기다렸다가 따로 연결하지 않도록, 이벤트마다 연결을 하나만 만들어 구독자에게 나눠 준다.
  // (PiP 창처럼 창이 닫힐 때 연결을 풀어야 하는 곳은 직접 연결한다)
  function playerEvent(name) {
    return createSubscription('플레이어 이벤트(' + name + ')', (emit) => {
      whenSpicetify((S) => S.Player && S.Player.addEventListener).then(() => {
        Spicetify.Player.addEventListener(name, emit);
      });
    });
  }

  theme.onSongChange = playerEvent('songchange');
  theme.onPlayPause = playerEvent('onplaypause');
});
