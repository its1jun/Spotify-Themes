// ------------------------------------------------------------
// 32 강조색
//    30-artwork-theme.js 가 아트워크 이미지를 불러오면(theme.artwork.onReady) 그 이미지의
//    대표색을 뽑아 --text-bright-accent 로 쓴다. CSS 쪽 @property 전환으로 부드럽게 이어진다.
//    속도는 20-variables.css 의 --accent-fade-duration 으로 조절한다.
//    (이미지를 못 불러왔거나 쓸 픽셀이 없으면 기본 강조색을 쓴다)
// ------------------------------------------------------------
window.__theme.run('32-accent', function (theme) {
  'use strict';

  const CONFIG = {
    accentVar: '--text-bright-accent',
    accentAnimAttr: 'data-accent-anim', // 첫 적용 뒤에 켜서 강조색 전환을 허용하는 속성
    defaultAccent: '#1ed760',

    // 대표색 추출
    sampleSize: 64, // 이 크기로 줄여서 샘플링
    brightnessMin: 40, // 너무 어둡거나 밝은 픽셀은 평균에서 제외
    brightnessMax: 220,
    lowSaturation: 0.3, // 이보다 채도가 낮으면 밝기를 키워서 칙칙함을 줄임
    lowSaturationBoost: 1.4,
  };

  let ctx = null; // 대표색 추출용 캔버스 (한 번 만들어 계속 쓴다)

  // 첫 적용은 바로, 그 뒤부터는 부드럽게 바뀌도록 한다.
  // (전환을 허용하는 속성을 다음 프레임에 켜므로 첫 값은 전환 없이 들어간다)
  function setAccent(color) {
    const root = document.documentElement;
    root.style.setProperty(CONFIG.accentVar, color);
    if (!root.hasAttribute(CONFIG.accentAnimAttr)) {
      requestAnimationFrame(() => root.setAttribute(CONFIG.accentAnimAttr, ''));
    }
  }

  function rgbToHex(r, g, b) {
    return '#' + [r, g, b].map((v) => v.toString(16).padStart(2, '0')).join('');
  }

  // 이미지의 (너무 어둡거나 밝지 않은) 픽셀 평균색. 쓸 픽셀이 없으면 null
  function averageColor(img) {
    const size = CONFIG.sampleSize;
    if (!ctx) {
      const canvas = document.createElement('canvas');
      canvas.width = size;
      canvas.height = size;
      ctx = canvas.getContext('2d', { willReadFrequently: true }); // 픽셀을 읽을 캔버스라는 힌트
    }
    ctx.clearRect(0, 0, size, size);
    ctx.drawImage(img, 0, 0, size, size);
    const data = ctx.getImageData(0, 0, size, size).data;

    let r = 0, g = 0, b = 0, count = 0;
    for (let i = 0; i < data.length; i += 4) {
      const alpha = data[i + 3];
      if (alpha < 128) continue;
      const brightness = (data[i] + data[i + 1] + data[i + 2]) / 3;
      if (brightness < CONFIG.brightnessMin || brightness > CONFIG.brightnessMax) continue;
      r += data[i];
      g += data[i + 1];
      b += data[i + 2];
      count++;
    }
    if (count === 0) return null;

    r = Math.round(r / count);
    g = Math.round(g / count);
    b = Math.round(b / count);

    const max = Math.max(r, g, b);
    const min = Math.min(r, g, b);
    const saturation = max === 0 ? 0 : (max - min) / max;
    if (saturation < CONFIG.lowSaturation) {
      const boost = (v) => Math.min(255, Math.round(v * CONFIG.lowSaturationBoost));
      r = boost(r);
      g = boost(g);
      b = boost(b);
    }
    return rgbToHex(r, g, b);
  }

  // 아트워크가 준비될 때마다 (img 는 불러오지 못했으면 null)
  theme.artwork.onReady((img) => {
    let color = null;
    if (img) {
      try {
        color = averageColor(img);
      } catch (e) {
        color = null;
      }
    }
    setAccent(color || CONFIG.defaultAccent);
  });
});
