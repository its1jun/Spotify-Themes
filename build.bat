@echo off
setlocal EnableExtensions

rem Usage:
rem   build.bat           merge sources, configure Spicetify, then "spicetify apply" (restarts Spotify)
rem   build.bat refresh   merge sources, then "spicetify refresh" instead of apply.
rem                       Meant for quick iterations after the theme was applied at least once.
rem   set NO_PAUSE=1  skips the final "pause" (for running from scripts).

rem Theme folder name under %APPDATA%\spicetify\Themes
set "THEME_NAME=MyBlurTheme"
set "ROOT=%~dp0"
set "SRC_CSS=%ROOT%src\css"
set "SRC_JS=%ROOT%src\js"
set "THEME_DIR=%APPDATA%\spicetify\Themes\%THEME_NAME%"
set "CSS_TMP=%THEME_DIR%\user.css.tmp"
set "JS_TMP=%THEME_DIR%\theme.tmp.js"
set "TOTAL=5"
if /i "%~1"=="refresh" set "TOTAL=4"

if not exist "%SRC_CSS%\*.css" (
  echo [ERROR] CSS files not found: %SRC_CSS%
  goto :error
)
if not exist "%SRC_JS%\*.js" (
  echo [ERROR] JS files not found: %SRC_JS%
  goto :error
)
where spicetify >nul 2>&1 || (
  echo [ERROR] Spicetify CLI was not found in PATH.
  goto :error
)

rem Files are merged in file name order, so every name must start with two digits and a dash
rem (for example 20-variables.css). A name like 100-x.css would be sorted before 20-x.css.
rem One findstr run per folder. It prints only the names that do NOT match and succeeds when there is at least one.
dir /b /a-d "%SRC_CSS%\*.css" | findstr /v /b /r "[0-9][0-9]-" >nul && (
  echo [ERROR] CSS file names must start with two digits and a dash:
  dir /b /a-d "%SRC_CSS%\*.css" | findstr /v /b /r "[0-9][0-9]-"
  goto :error
)
dir /b /a-d "%SRC_JS%\*.js" | findstr /v /b /r "[0-9][0-9]-" >nul && (
  echo [ERROR] JS file names must start with two digits and a dash:
  dir /b /a-d "%SRC_JS%\*.js" | findstr /v /b /r "[0-9][0-9]-"
  goto :error
)

if not exist "%THEME_DIR%" mkdir "%THEME_DIR%" || goto :error

echo [1/%TOTAL%] Merging CSS in filename order...
> "%CSS_TMP%" (
  for /f "delims=" %%F in ('dir /b /a-d /on "%SRC_CSS%\*.css"') do (
    echo /* ==== %%F ==== */
    type "%SRC_CSS%\%%F"
    echo.
  )
)
if errorlevel 1 goto :error

echo [2/%TOTAL%] Merging JavaScript in filename order...
> "%JS_TMP%" (
  for /f "delims=" %%F in ('dir /b /a-d /on "%SRC_JS%\*.js"') do (
    echo /* ==== %%F ==== */
    type "%SRC_JS%\%%F"
    echo.
  )
)
if errorlevel 1 goto :error

rem Checks run only when Node.js is installed. A broken theme.js or user.css never replaces the working one.
rem   - JavaScript syntax (node --check)
rem   - CSS structure: balanced braces and parentheses per source file (tools\check-css.js)
where node >nul 2>&1
if errorlevel 1 (
  echo [3/%TOTAL%] [INFO] Node.js not found; skipping the JavaScript syntax and CSS structure checks.
) else (
  echo [3/%TOTAL%] Checking JavaScript syntax...
  node --check "%JS_TMP%" || goto :error
  if exist "%ROOT%tools\check-css.js" (
    echo [3/%TOTAL%] Checking CSS structure...
    node "%ROOT%tools\check-css.js" "%CSS_TMP%" || goto :error
  ) else (
    echo [INFO] tools\check-css.js not found; skipping the CSS structure check.
  )
)

move /Y "%CSS_TMP%" "%THEME_DIR%\user.css" >nul || goto :error
move /Y "%JS_TMP%" "%THEME_DIR%\theme.js" >nul || goto :error

if exist "%ROOT%color.ini" (
  copy /Y "%ROOT%color.ini" "%THEME_DIR%\color.ini" >nul || goto :error
) else (
  echo [INFO] color.ini not found; skipping optional copy.
)

if /i "%~1"=="refresh" (
  echo [4/%TOTAL%] Refreshing the applied theme...
  spicetify refresh || goto :error
  goto :done
)

echo [4/%TOTAL%] Configuring Spicetify...
spicetify config current_theme "%THEME_NAME%" inject_css 1 inject_theme_js 1 || goto :error

echo [5/%TOTAL%] Applying theme...
spicetify apply || goto :error

:done
echo.
echo [OK] Theme built: %THEME_NAME%
echo CSS: %THEME_DIR%\user.css
echo JS:  %THEME_DIR%\theme.js
if not defined NO_PAUSE pause
exit /b 0

:error
echo.
echo [ERROR] Build or apply failed. Check the message above.
if exist "%CSS_TMP%" del /Q "%CSS_TMP%"
if exist "%JS_TMP%" del /Q "%JS_TMP%"
if not defined NO_PAUSE pause
exit /b 1
