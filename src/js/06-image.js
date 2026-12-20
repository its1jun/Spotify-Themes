// ------------------------------------------------------------
// 06 이미지 주소 도구
//   theme.image.resolve(raw)     'spotify:image:<id>' 는 https://i.scdn.co/image/<id> 로 바꾸고,
//                                http(s) 주소는 그대로 돌려준다. 쓸 수 없는 값이면 ''
//   theme.image.toMedium(url)    앨범 커버 640px 주소를 300px 주소로 바꾼다. (앨범 커버 형식이 아니면 그대로)
//   (30 배경 이미지, 80 우측 패널 이미지가 함께 쓴다. 주소 규칙은 여기에만 둔다)
// ------------------------------------------------------------
window.__theme.run('06-image', function (theme) {
  'use strict';

  const BASE_URL = 'https://i.scdn.co/image/';
  const URI_PREFIX = 'spotify:image:';
  // 앨범 커버 주소의 크기 식별자: b273 = 640px, 1e02 = 300px
  const ALBUM_LARGE_PREFIX = BASE_URL + 'ab67616d0000b273';
  const ALBUM_MEDIUM_PREFIX = BASE_URL + 'ab67616d00001e02';

  function resolve(raw) {
    if (!raw) return '';
    if (raw.indexOf(URI_PREFIX) === 0) return BASE_URL + raw.slice(URI_PREFIX.length);
    return /^https?:\/\//.test(raw) ? raw : '';
  }

  function toMedium(url) {
    return url.indexOf(ALBUM_LARGE_PREFIX) === 0
      ? ALBUM_MEDIUM_PREFIX + url.slice(ALBUM_LARGE_PREFIX.length)
      : url;
  }

  theme.image = { resolve, toMedium };
});
