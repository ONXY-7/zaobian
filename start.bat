@echo off
chcp 65001 >nul
cd /d "%~dp0"
set "PORT=8787"
set "URL=http://127.0.0.1:%PORT%/"

netstat -ano | findstr /R /C:":%PORT% .*LISTENING" >nul
if %errorlevel%==0 (
  echo 灶边已经在运行，正在打开浏览器...
  start "" "%URL%"
  exit /b 0
)

set "PY="
where py >nul 2>nul && set "PY=py -3"
if not defined PY (where python >nul 2>nul && set "PY=python")
if not defined PY if exist "%LOCALAPPDATA%\Programs\Python\Python313\python.exe" set "PY=%LOCALAPPDATA%\Programs\Python\Python313\python.exe"
if not defined PY if exist "%USERPROFILE%\.dsh\dsh-runtimes\dsh-primary-runtime\dependencies\python\python.exe" set "PY=%USERPROFILE%\.dsh\dsh-runtimes\dsh-primary-runtime\dependencies\python\python.exe"
if not defined PY (
  echo 没有找到 Python。请先安装 Python 3，或者把这个文件夹部署到任意静态网站服务。
  pause
  exit /b 1
)

echo.
echo  灶边已启动：%URL%
echo  手机与电脑连接同一个 Wi-Fi 后，也可以用局域网地址访问（见下方 Network 地址）。
echo  保持这个窗口打开；关闭窗口即停止服务。按 Ctrl+C 可退出。
echo.
start "" "%URL%"
%PY% -m http.server %PORT% --bind 0.0.0.0
pause
