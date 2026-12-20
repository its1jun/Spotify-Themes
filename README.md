# Spicetify Theme
### 설치 방법
1. Uptodown 등에서 원하는 버전(예: 1.2.81.107) 설치
2. SpotX 설치
   ```
   iex "& { $(iwr -useb 'https://raw.githubusercontent.com/SpotX-Official/SpotX/refs/heads/main/run.ps1') } -new_theme"
   ```
4. Spotify 한 번 실행 후 로그인(60초 이상 기다렸다가 종료)
5. Spicetify 설치(PowerShell)
   ```
   iwr -useb https://raw.githubusercontent.com/spicetify/cli/main/install.ps1 | iex
   ```
6. 테마 삽입 위치
   ```
   %appdata%\spicetify\Themes\
   ```
8. 테마 적용(PowerShell)
   ```
   spicetify config current_theme 현재_테마_이름
   spicetify config inject_theme_js 1
   ```
   ```
   spicetify apply
   ```
---

### Spicetify Themes 위치:
```
%AppData%\spicetify\Themes
```
### css-map.json 위치:
```
%LocalAppData%\spicetify
```

# Spotify 다운그레이드 후 재설치

**1. Spotify 완전 제거**

- 설정 → 앱 → Spotify 제거
- `%appdata%\Spotify`, `%localappdata%\Spotify` 폴더 남아있으면 삭제

**2. 이전 버전 Spotify 설치**

- Uptodown 등에서 원하는 버전(예: 1.2.81.107) 설치
- **설치 직후 Spotify 실행하지 말 것** (자동 업데이트 방지)

**3. 업데이트 차단**

- `%localappdata%\Spotify\Update` 폴더 권한 거부 설정
- 또는 `spicetify spotify-updates block`

**4. SpotX 재패치**

```powershell
iex "& { $(iwr -useb 'https://raw.githubusercontent.com/SpotX-Official/SpotX/refs/heads/main/run.ps1') } -new_theme"
```

**5. Spotify 한 번 실행 후 로그인**

- 60초 이상 기다렸다가 종료

**6. Spicetify 재설정**

```powershell
spicetify backup apply
```

**7. 테마 적용**

```powershell
spicetify config current_theme MyBlurTheme
spicetify config inject_theme_js 1
spicetify apply
```

**8. Spotify 완전 종료 후 재시작 → 확인**

이 순서가 중요한 이유: SpotX가 Spotify 파일을 패치한 후 Spicetify가 백업해야 SpotX의 패치가 백업에 포함됩니다. 순서가 반대면 Spicetify가 SpotX 패치를 덮어씁니다.

# Spicetify 적용 명령어
Powershell
```powershell
spicetify apply
```
