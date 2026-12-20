// ------------------------------------------------------------
// 합친 user.css 의 구조 검사 (build.bat 이 Node.js 가 있을 때만 부른다)
//
//   node tools/check-css.js <합친 css 파일>
//
// 파일 하나에서 { 또는 ( 하나만 빠져도 그 뒤의 모든 규칙이 조용히 깨지므로,
// build.bat 이 넣는 "/* ==== 파일이름 ==== */" 표시를 경계로 삼아 파일마다 {} () 의 균형을 확인한다.
// (닫히지 않은 ( 는 스타일시트 끝까지 삼켜 버리므로 ( ) 도 확인한다)
// 주석과 문자열 안의 괄호는 무시한다. 오류가 있으면 "파일:줄" 로 알려 주고 종료 코드 1 로 끝난다.
// 출력은 Windows 콘솔 코드 페이지와 무관하도록 영문(ASCII)만 쓴다.
// ------------------------------------------------------------
'use strict';
const fs = require('fs');

const target = process.argv[2];
if (!target) {
  console.error('Usage: node check-css.js <merged.css>');
  process.exit(2);
}

const src = fs.readFileSync(target, 'utf8');
const MARKER = /^\/\* ==== (.+) ==== \*\/$/;
const errors = [];

let file = '(before first file)';
let line = 1;
let markerLine = 1; // 현재 파일의 표시 줄 (이 다음 줄이 파일의 1번째 줄)
let braces = 0;
let parens = 0;
let files = 0;

const where = () => file + ':' + (line - markerLine);
const countNewlines = (s) => (s.match(/\n/g) || []).length;

function closeFile() {
  if (braces > 0) errors.push(file + ': ' + braces + ' unclosed "{" at end of file');
  if (parens > 0) errors.push(file + ': ' + parens + ' unclosed "(" at end of file');
  braces = 0;
  parens = 0;
}

let i = 0;
const n = src.length;
while (i < n) {
  const c = src[i];

  if (c === '\n') {
    line++;
    i++;
    continue;
  }

  // 주석 (파일 경계 표시도 여기서 알아본다)
  if (c === '/' && src[i + 1] === '*') {
    const end = src.indexOf('*/', i + 2);
    if (end === -1) {
      errors.push(where() + ': unterminated comment');
      break;
    }
    const text = src.slice(i, end + 2);
    const m = MARKER.exec(text);
    if (m) {
      closeFile();
      file = m[1];
      markerLine = line;
      files++;
    }
    line += countNewlines(text);
    i = end + 2;
    continue;
  }

  // 문자열 (줄 바꿈 없이 닫혀야 한다)
  if (c === '"' || c === "'") {
    let j = i + 1;
    let closed = false;
    while (j < n) {
      const d = src[j];
      if (d === '\\') {
        if (src[j + 1] === '\n') line++;
        j += 2;
        continue;
      }
      if (d === c) {
        closed = true;
        break;
      }
      if (d === '\n') break;
      j++;
    }
    if (!closed) errors.push(where() + ': unterminated string');
    i = closed ? j + 1 : j; // 닫히지 않았으면 줄 바꿈부터 다시 읽는다
    continue;
  }

  if (c === '{') braces++;
  else if (c === '}') {
    if (braces === 0) {
      errors.push(where() + ': unexpected "}"');
    } else braces--;
  } else if (c === '(') parens++;
  else if (c === ')') {
    if (parens === 0) {
      errors.push(where() + ': unexpected ")"');
    } else parens--;
  }
  i++;
}
closeFile();

if (errors.length) {
  console.error('[ERROR] CSS structure check failed:');
  errors.slice(0, 10).forEach((e) => console.error('  ' + e));
  if (errors.length > 10) console.error('  ... and ' + (errors.length - 10) + ' more');
  process.exit(1);
}
console.log('[INFO] CSS structure OK (' + files + ' files)');
