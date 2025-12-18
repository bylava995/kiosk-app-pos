@echo off
echo Installing better-sqlite3 from Visual Studio Developer Command Prompt...
echo.

REM Try to find and use VS Developer Command Prompt
set "VS_PATH=C:\Program Files\Microsoft Visual Studio\2022\Community\Common7\Tools\VsDevCmd.bat"
if not exist "%VS_PATH%" set "VS_PATH=C:\Program Files\Microsoft Visual Studio\18\Community\Common7\Tools\VsDevCmd.bat"
if exist "%VS_PATH%" (
    call "%VS_PATH%"
    echo Visual Studio environment loaded
) else (
    echo Warning: VS Developer Command Prompt not found at expected location
    echo Please open "Developer Command Prompt for VS 2022" manually and run:
    echo   cd /d "%~dp0"
    echo   npm install better-sqlite3
    echo   npx electron-rebuild -f -w better-sqlite3
    pause
    exit /b 1
)

cd /d "%~dp0"
echo.
echo Installing better-sqlite3...
npm install better-sqlite3

echo.
echo Rebuilding for Electron...
npx electron-rebuild -f -w better-sqlite3

echo.
echo Done! You can now test the database with: npm run dev
pause

