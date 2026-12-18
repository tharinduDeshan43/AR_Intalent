@echo off
setlocal
cd /d "%~dp0"
if exist "Booth\Start Christmas Booth.cmd" (
 call "Booth\Start Christmas Booth.cmd"
) else (
 echo Open D:\Christmas-AR-Evergreen or extract the complete project ZIP.
 pause
)
