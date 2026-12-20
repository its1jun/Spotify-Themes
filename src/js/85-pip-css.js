// ------------------------------------------------------------
// 85 PiP 창 전용 스타일
//    PiP 는 별도의 창이라 user.css 가 적용되지 않는다. 90-pip-button.js 가 이 문자열을 그 창에 넣는다.
//    (CSS 를 고칠 땐 아래 백틱 안쪽만 고치면 된다. 백틱, ${, 역슬래시는 쓰지 말 것)
// ------------------------------------------------------------
window.__theme.pipCss = `
/* ============================================================
   PiP 창 전용 스타일 (빌드 때 theme.js 의 PIP_CSS 로 내장됨. user.css 에는 들어가지 않음)
   ============================================================ */
#custom-pip-panel {
  position: absolute !important;
  inset: 0 !important;
  display: flex !important;
  flex-direction: column !important;
  overflow: hidden !important;
  background: #222 !important;
  border-radius: 8px !important;
  cursor: grab !important;
}
#custom-pip-panel:active {
  cursor: grabbing !important;
}
.custom-pip-bg {
  position: absolute !important; inset: 0 !important;
  background-size: cover !important;
  background-position: center !important;
}
.custom-pip-overlay {
  position: absolute !important; inset: 0 !important;
  background: linear-gradient(to top, rgba(0,0,0,0.9) 0%, rgba(0,0,0,0.2) 60%, transparent 100%) !important;
}
.custom-pip-ui {
  position: absolute !important; bottom: 8px !important; left: 12px !important;
  width: calc(100% - 90px) !important;
  color: white !important; display: flex !important; flex-direction: column !important; gap: 2px !important;
  pointer-events: none !important;
}
.custom-pip-title {
  font-size: 13px !important; font-weight: bold !important;
  white-space: nowrap !important; overflow: hidden !important; text-overflow: ellipsis !important;
  line-height: 1.2 !important;
}
.custom-pip-artist {
  font-size: 10px !important; opacity: 0.7 !important;
  white-space: nowrap !important; overflow: hidden !important; text-overflow: ellipsis !important;
  line-height: 1.2 !important;
}

/* [수정 1] 버튼 공통 스타일 (반투명 하얀색) */
.pip-btn {
  background: rgba(255, 255, 255, 0.1) !important; /* 반투명 하얀색 */
  color: #ffffff !important; /* 아이콘 흰색 */
  border: none !important;
  width: 20px !important; height: 20px !important; border-radius: 50% !important;
  display: flex !important; align-items: center !important; justify-content: center !important;
  cursor: pointer !important; padding: 0 !important; box-sizing: border-box !important;
}
.pip-btn svg {
  width: 12px !important; height: 12px !important; fill: currentColor !important;
}
.pip-btn:hover {
  background: rgba(255, 255, 255, 0.2) !important;
}

/* [수정 2] 컨트롤 및 닫기 버튼 컨테이너 (호버 영역 30px 확장) */
.custom-pip-controls {
  position: absolute !important; bottom: 6px !important; right: 6px !important;
  display: flex !important; gap: 4px !important; z-index: 10 !important;
  opacity: 0 !important; transition: opacity 0.2s !important;

  /* 버튼 위치는 그대로 두고, 마우스 감지 영역만 사방 30px 확장 */
  padding: 30px !important;
  margin: -30px !important;
  box-sizing: content-box !important;
}
.custom-pip-close {
  position: absolute !important; top: 6px !important; right: 6px !important;
  z-index: 10 !important; opacity: 0 !important; transition: opacity 0.2s !important;
}

/* 투명한 가상 요소를 만들어서 호버 영역만 30px씩 넓힘 (동그라미 크기는 그대로 유지) */
.custom-pip-close::before {
  content: '' !important;
  position: absolute !important;
  top: -30px !important;
  left: -30px !important;
  right: -30px !important;
  bottom: -30px !important;
}

/* [수정 2] 버튼 주변 30px 영역에 마우스가 들어오면 나타남 */
.custom-pip-controls:hover,
.custom-pip-close:hover {
  opacity: 1 !important;
}
`;
