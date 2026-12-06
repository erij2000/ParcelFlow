@echo off
REM ==============================================================
REM  ParcelFlow -- Lancement automatique de TOUS les tests
REM  Compatible Windows CMD : tapez simplement "run-all-tests.bat"
REM ==============================================================

echo.
echo =============================================================
echo   ParcelFlow -- Execution automatique de TOUS les tests SOA
echo =============================================================
echo.

powershell -ExecutionPolicy Bypass -File "%~dp0run-all-tests.ps1"
exit /b %ERRORLEVEL%
