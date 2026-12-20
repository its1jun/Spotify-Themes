// ============================================================
// theme.js — Spotify(Spicetify) 투명 테마 스크립트
//
// ※ 자동 생성 파일입니다. 직접 고치지 말고 src/js/*.js 를 수정한 뒤
//   build.bat 으로 다시 만드세요. build.bat 은 파일을 "이름순"으로 그대로 이어 붙일 뿐이라
//   (감싸기 없음, 문법 검사는 Node.js 가 있을 때만) 아래 규칙으로 각 파일이 스스로를 보호합니다.
//
// 구조 규칙
//   - 00-helpers.js 가 window.__theme 하나만 전역에 만든다. (그 밖의 전역 이름은 만들지 않는다)
//     공용 도구는 같은 theme 객체에 붙고, 목록은 각 도구 파일(00, 02, 04, 06)의 머리말에 있다.
//     변화는 주기 확인보다 이벤트로 알아채고(04-events.js), 반복 작업이 꼭 필요하면 setInterval 대신
//     theme.every 를 쓴다. (이벤트로 알 수 없는 경우의 느린 안전망 용도. 창이 숨겨진 동안 멈춘다)
//   - 모듈끼리는 theme 에 붙은 것으로만 주고받는다. (예: theme.artwork.onReady, theme.lyricsScroll)
//     한쪽 모듈이 실패해도 상대는 있는지 확인하고 쓰므로 계속 동작한다.
//   - 나머지 파일은 모두 아래 모양이다. 이름이 겹치지 않고, strict 모드이고,
//     한 모듈이 실패해도 콘솔에 경고만 남기고 나머지는 계속 실행된다.
//         window.__theme.run('이름', function (theme) {
//           'use strict';
//           const { SEL, rafOnce } = theme;   // 필요한 공용 도구만 꺼내 쓴다
//           ...
//         });
//   - 파일 번호는 반드시 두 자리로 쓴다. (이름순 정렬이라 100 이 20 보다 앞에 오기 때문)
//
// user.css와 이름으로 연결되는 항목 (한쪽만 바꾸면 깨짐)
//   #custom-loading-screen, .custom-loading-logo, .fade-out, --custom-loading-image
//   #blur-bg-layer, .blur-bg-img, --blur-img, --text-bright-accent, data-accent-anim
//   #custom-wc, html.custom-wc-active
//   #custom-header-clone, .is-on, --custom-mask-cut
//   --custom-mask-strength
//   data-lyric-state (past / current / upcoming)
//   custom-pip-*, pip-btn* (PiP 창 스타일은 85-pip-css.js 안에 있음)
//
// 구성 (파일 이름과 같은 순서)
//   00 이 설명 / 핵심 도구 (window.__theme)
//   02 DOM 도구
//   04 이벤트·반복 작업·알림 도구
//   06 이미지 주소 도구
//   10 로딩 화면
//   20 시작할 때 홈으로 이동
//   30 배경 이미지 (아트워크 불러오기 + 블러 배경 층 + 크로스페이드)
//   32 강조색 (아트워크 대표색 추출)
//   35 음량 5% 단위 (휠·방향키·드래그)
//   40 커스텀 창 컨트롤
//   50 고정 헤더 복사본
//   60 탑바 제목 투명도 → 마스크 세기
//   70 가사 줄 상태 표시
//   72 가사 현재 줄 위치 맞춤
//   80 우측 패널 이미지 주소 보정
//   85 PiP 창 전용 스타일 (문자열)
//   90 미니 플레이어(PiP) 버튼
// ============================================================
