# Spotify 투명 테마 (소스)

`build.bat` 이 `src/css/*.css` 와 `src/js/*.js` 를 **파일 이름순으로 그대로 이어 붙여**
`%APPDATA%\spicetify\Themes\MyBlurTheme` 에 `user.css`, `theme.js` 로 만들고 `spicetify apply` 까지 합니다.

```
build.bat            합치기 → 설정 → spicetify apply (Spotify 재시작)
build.bat refresh    합치기 → spicetify refresh (apply 없이 다시 불러오기. 한 번 적용한 뒤 빠르게 고칠 때)
```

- 파일 이름이 `두자리숫자-` 로 시작하지 않으면 빌드가 멈춥니다.
- Node.js 가 설치돼 있으면 합친 `theme.js` 의 문법과 `user.css` 의 구조(`{}` `()` 짝)를 먼저 검사하고, 오류가 있으면 기존 파일을 바꾸지 않고 멈춥니다. (없으면 건너뜀)
  CSS 검사는 `tools/check-css.js` 가 하며, 오류가 있는 파일과 줄을 알려 줍니다.
- `NO_PAUSE=1` 환경 변수를 설정하면 빌드 끝의 `pause` 를 건너뜁니다. (스크립트에서 돌릴 때)
- `refresh` 가 `theme.js` 변경까지 다시 불러오는지는 확인하지 못했습니다. 반영이 안 되면 `build.bat` 을 쓰세요.

## 구조

```
build.bat
tools/
  check-css.js   빌드 때 user.css 의 {} () 짝을 검사 (Node.js 가 있을 때만)
src/
  css/    00-banner.css … 99-loading-image.css   (→ user.css)
  js/     00-banner.js, 00-helpers.js … 90-pip-button.js   (→ theme.js)
```

## 규칙 (build.bat 이 이어 붙이기만 하기 때문에 중요)

- **파일 번호는 반드시 두 자리**(10, 52, 99)로 씁니다. 이름순 정렬이라 `100-` 은 `20-` 보다 앞에 옵니다.
  CSS 는 순서가 우선순위에 영향을 주므로 번호를 바꿀 땐 주의하세요. 끼워 넣을 땐 빈 번호를 씁니다. (예: `55-foo.css`)
- JS 는 `00-helpers.js` 가 전역에 `window.__theme` 하나만 만듭니다. 공용 도구는 `00`(핵심) / `02`(DOM) / `04`(이벤트) / `06`(이미지 주소) 에 나뉘어 있고,
  변화는 주기 확인보다 이벤트(`onScroll`, `onRouteSettled`, `onSongChange`, `onButtonClick`, `onVisible` 등)로 알아채고,
  반복 작업이 꼭 필요하면 `setInterval` 대신 `theme.every` 를 씁니다. (창이 숨겨진 동안 멈춤. 이벤트로 알 수 없는 경우의 느린 안전망 용도) 나머지 파일은 아래 모양을 지킵니다.
  이름이 겹치지 않고, strict 모드이며, 한 모듈이 실패해도 콘솔에 `[theme] 모듈 실행 실패: <이름>` 만 남고
  나머지는 계속 실행됩니다.
  ```js
  window.__theme.run('이름', function (theme) {
    'use strict';
    const { SEL, rafOnce } = theme;   // 필요한 공용 도구만 꺼내 쓴다
    ...
  });
  ```
- Node.js 가 없으면 문법·CSS 구조 검사를 건너뜁니다. 그 상태에서 JS 파일 하나에 문법 오류가 있으면 `theme.js` 전체가 실행되지 않고,
  CSS 에서 `{` 나 `(` 하나가 빠지면 그 뒤의 규칙이 조용히 깨지니,
  적용 후 화면이 이상하면 개발자 도구 콘솔의 `SyntaxError` 부터 확인하세요.
- 스포티파이 화면 구조에 의존하는 선택자는 `00-helpers.js` 의 `SEL` 에 모아 두었습니다. 업데이트 때 깨지면 여기부터 고치세요.
- PiP 창은 별도 창이라 `user.css` 가 적용되지 않습니다. 그 스타일은 `85-pip-css.js` 의 문자열 안에 있습니다.
  (백틱, `${`, 역슬래시는 쓰지 마세요.)
- 테마 폴더의 `user.css`, `theme.js` 는 생성물입니다. 직접 고치면 다음 빌드에서 사라집니다.

## 예외 색 조절 (CSS)

전역 투명으로 지워진 요소를 되살리는 색은 모두 `src/css/20-variables.css` 의 변수입니다.
`--custom-modal-bg`, `--custom-overlay-bg`, `--custom-input-bg`, `--custom-hover-bg`, `--custom-selected-bg`,
`--custom-card-bg`, `--custom-placeholder-bg`, `--custom-border-color`, `--custom-divider-color`, `--custom-panel-alpha`.
되살리는 대상 클래스는 `52-modals.css`, `54-popovers-inputs.css`, `56-states-badges.css` 에 있고,
배경 이미지를 지우지 않을 요소는 `10-global-transparent.css` 의 `:not(...)` 목록에 있습니다.
적용이 안 되는 항목은 개발자 도구로 실제 클래스를 확인해서 해당 목록의 이름만 바꾸면 됩니다.
