// ------------------------------------------------------------
// 30 배경 이미지 (아트워크 불러오기 + 블러 배경 층)
//    재생 중인 곡의 아트워크를 한 번 불러와 (a) 블러 배경 이미지로 쓰고, (b) 준비됐다고 알린다.
//    강조색 추출은 이 알림을 받는 32-accent.js 가 맡는다. (theme.artwork.onReady)
//    이미지를 먼저 불러와 디코딩을 마친 뒤에 배경을 바꾸므로, 큰 이미지가 늦게 도착해 배경이 툭 튀어나오지 않는다.
//    블러 배경과 대표색에는 300px 이미지로 충분하므로 앨범 커버 주소는 640px 대신 300px 변형을 쓴다.
//    (300px 가 없으면 원래 주소로 한 번 더 시도한다)
//
//    곡이 바뀌면 새 이미지 층(.blur-bg-img)을 위에 얹고 투명도 0 → 1 로 서서히 나타나게 한다.
//    다 나타나면 그 아래 층을 지운다. 곡을 빠르게 넘기면 층이 잠깐 여러 장 쌓이지만 가장 위 층이
//    끝나는 순간 정리된다. (첫 이미지는 애니메이션 없이 바로 보인다)
//    속도는 20-variables.css 의 --blur-bg-fade-duration 으로 조절한다.
// ------------------------------------------------------------
window.__theme.run('30-artwork-theme', function (theme) {
  'use strict';
  const { waitFor, whenSpicetify } = theme;

  const CONFIG = {
    layerId: 'blur-bg-layer', // 이미지 층을 담는 래퍼
    layerClass: 'blur-bg-img', // 곡마다 하나씩 쌓이는 이미지 층
    layerVar: '--blur-img', // 이미지 층에 이미지 주소를 넣는 변수
    fadeDurationVar: '--blur-bg-fade-duration',
    fadeEasingVar: '--blur-bg-fade-easing',
    defaultFadeMs: 1000, // CSS 변수를 못 읽을 때의 기본값
    maxLayers: 3, // 곡을 아주 빠르게 넘길 때 쌓이는 층의 최대 개수 (층마다 큰 블러 레이어라 GPU 메모리를 쓴다)
    readyPollMs: 300,
    artworkRetryMs: 30000, // 시작 직후 곡 정보가 늦게 올 때 아트워크를 기다리는 최대 시간
  };

  let currentUrl = null; // 마지막으로 적용한 아트워크 URL (null = 아직 적용 전)
  const ready = theme.createEmitter('아트워크 알림'); // 아트워크가 준비되면 알려 줄 곳 (32-accent.js 등)

  // ---- 아트워크 URL ----

  // 메타데이터 후보를 순서대로 훑어 첫 번째 유효한 이미지 URL을 돌려준다
  function getArtworkUrl() {
    const data = Spicetify.Player.data;
    if (!data) return '';
    const item = data.item || data.track;
    if (!item) return '';

    const candidates = [
      item.metadata,
      item.album && item.album.images && item.album.images[0],
      item.images && item.images[0],
    ];

    for (const meta of candidates) {
      if (!meta) continue;
      const raw = meta.image_xlarge_url || meta.image_large_url || meta.image_url || meta.url || '';
      const url = theme.image.resolve(raw); // spotify:image: 주소 변환은 06-image.js
      if (url) return url;
    }
    return '';
  }
  theme.getArtworkUrl = getArtworkUrl; // PiP 등 다른 모듈과 공유

  // 아트워크가 준비됐을 때 알림을 받는다. fn(img): 이미지를 불러오지 못했으면 img 는 null
  theme.artwork = {
    onReady(fn) {
      ready.add(fn);
    },
  };

  // ---- 배경 ----

  function ensureLayer() {
    if (document.getElementById(CONFIG.layerId)) return;
    const layer = document.createElement('div');
    layer.id = CONFIG.layerId;
    document.body.appendChild(layer);
  }

  // "1000ms", "1s" 같은 CSS 시간 값을 ms 숫자로 바꾼다. 읽을 수 없으면 fallback
  function parseTimeMs(raw, fallback) {
    const m = /^\s*(-?[\d.]+)\s*(ms|s)\s*$/.exec(raw || '');
    if (!m) return fallback;
    const value = parseFloat(m[1]) * (m[2] === 's' ? 1000 : 1);
    return value >= 0 ? value : fallback;
  }

  function readFade() {
    const style = getComputedStyle(document.documentElement);
    return {
      duration: parseTimeMs(style.getPropertyValue(CONFIG.fadeDurationVar), CONFIG.defaultFadeMs),
      easing: style.getPropertyValue(CONFIG.fadeEasingVar).trim() || 'ease',
    };
  }

  // 이 층 아래에 있는 층을 모두 지운다 (이 층이 완전히 보이게 된 뒤에 부른다)
  function removeLayersBelow(layer) {
    while (layer.previousElementSibling) layer.previousElementSibling.remove();
  }

  function setBackground(url) {
    const wrapper = document.getElementById(CONFIG.layerId);
    if (!wrapper) return;

    if (!url) {
      wrapper.replaceChildren(); // 아트워크가 없으면 배경을 바로 비운다
      return;
    }

    const hadLayers = wrapper.childElementCount > 0;
    const layer = document.createElement('div');
    layer.className = CONFIG.layerClass;
    layer.style.setProperty(CONFIG.layerVar, 'url("' + url + '")');
    wrapper.appendChild(layer); // 나중에 붙인 층이 위에 온다

    // 첫 이미지, 시간이 0, 애니메이션 미지원이면 전환 없이 바로 보인다
    const { duration, easing } = readFade();
    let animation = null;
    if (hadLayers && duration > 0 && typeof layer.animate === 'function') {
      try {
        animation = layer.animate([{ opacity: 0 }, { opacity: 1 }], { duration, easing });
      } catch (e) {
        animation = null; // easing 값이 잘못된 경우 등
      }
    }
    if (!animation) {
      removeLayersBelow(layer);
      return;
    }
    animation.onfinish = () => removeLayersBelow(layer);

    // 곡을 아주 빠르게 넘겨 층이 너무 쌓이면 가장 아래부터 정리
    while (wrapper.childElementCount > CONFIG.maxLayers) wrapper.firstElementChild.remove();
  }

  // ---- 갱신 ----

  // 이미지를 불러온다. 실패(CORS, 네트워크 등)하면 null
  const pendingLoads = new Set(); // 아직 불러오는 중인 이미지 { img, resolve }

  function loadImage(url) {
    return new Promise((resolve) => {
      const img = new Image();
      const entry = { img, resolve };
      pendingLoads.add(entry);
      img.crossOrigin = 'anonymous'; // 픽셀을 읽으려면 필요
      img.onload = () => {
        pendingLoads.delete(entry);
        resolve(img);
      };
      img.onerror = () => {
        pendingLoads.delete(entry);
        resolve(null);
      };
      img.src = url;
    });
  }

  // 곡이 바뀌어 더는 필요 없는 이미지 요청을 취소한다 (기다리는 쪽은 null 을 받고 끝난다)
  function cancelPendingLoads() {
    pendingLoads.forEach((entry) => {
      entry.img.onload = null;
      entry.img.onerror = null;
      entry.img.src = '';
      entry.resolve(null);
    });
    pendingLoads.clear();
  }

  async function applyArtwork(url) {
    // 작은 이미지를 먼저 시도하고, 없으면 원래 주소로 한 번 더 시도한다
    const mediumUrl = theme.image.toMedium(url); // 앨범 커버 640px → 300px
    let usedUrl = mediumUrl;
    let img = await loadImage(mediumUrl);
    if (!img && mediumUrl !== url && url === currentUrl) {
      usedUrl = url;
      img = await loadImage(url);
    }
    if (url !== currentUrl) return; // 불러오는 사이 곡이 바뀌었으면 결과를 버린다
    if (img && typeof img.decode === 'function') {
      try {
        await img.decode();
      } catch (e) {
        // 디코딩 실패는 무시하고 그대로 진행
      }
      if (url !== currentUrl) return;
    }
    setBackground(usedUrl);

    ready.emit(img);
  }

  function update() {
    const url = getArtworkUrl();
    if (url === currentUrl) return;
    currentUrl = url;
    cancelPendingLoads();
    if (!url) {
      setBackground(''); // 아트워크가 없으면 배경만 지우고 강조색은 이전 값을 유지
      return;
    }
    applyArtwork(url);
  }

  whenSpicetify((S) => S.Player && S.Player.addEventListener && document.body, CONFIG.readyPollMs).then(() => {
    ensureLayer();
    update();
    theme.onSongChange(update);
    theme.onPlayPause(update);

    // 시작 직후에는 곡 정보가 늦게 올 수 있어, 아트워크가 잡힐 때까지 기다렸다가 한 번 더 갱신
    waitFor(getArtworkUrl, CONFIG.readyPollMs, CONFIG.artworkRetryMs).then(update);
  });
});
