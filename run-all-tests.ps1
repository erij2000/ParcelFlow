# ==============================================================
#  ParcelFlow -- Script d'execution automatique de TOUS les tests
#  Usage : .\run-all-tests.ps1  (ou double-clic sur run-all-tests.bat)
# ==============================================================

$ROOT = $PSScriptRoot

Write-Host ""
Write-Host "=============================================================" -ForegroundColor Cyan
Write-Host "   ParcelFlow -- Execution de TOUS les tests (4 modules)" -ForegroundColor Cyan
Write-Host "=============================================================" -ForegroundColor Cyan
Write-Host ""

Write-Host "[1/2] Installation du Parent POM..." -ForegroundColor Yellow
mvn -f "$ROOT\pom.xml" install -N -q
if ($LASTEXITCODE -ne 0) {
    Write-Host "ECHEC : Installation du Parent POM" -ForegroundColor Red
    exit 1
}
Write-Host "      OK : Parent POM pret" -ForegroundColor Green
Write-Host ""

Write-Host "[2/2] Lancement de tous les tests Maven multi-modules..." -ForegroundColor Yellow
Write-Host "      - api-gateway      (build & contexte)" -ForegroundColor Gray
Write-Host "      - order-service    (OrderServiceTest + OrderControllerIntegrationTest)" -ForegroundColor Gray
Write-Host "      - carrier-service  (CarrierEndpointTest - SOAP)" -ForegroundColor Gray
Write-Host "      - tracking-service (TrackingGrpcServiceTest - gRPC)" -ForegroundColor Gray
Write-Host ""

mvn -f "$ROOT\pom.xml" test "-Dspring.profiles.active=test"

Write-Host ""
Write-Host "=============================================================" -ForegroundColor Cyan
if ($LASTEXITCODE -eq 0) {
    Write-Host "   SUCCES : TOUS LES TESTS DE TOUS LES SERVICES ONT REUSSI !" -ForegroundColor Green
    Write-Host "=============================================================" -ForegroundColor Cyan
    exit 0
} else {
    Write-Host "   ECHEC : Au moins un test a echoue. Verifiez les logs ci-dessus." -ForegroundColor Red
    Write-Host "=============================================================" -ForegroundColor Cyan
    exit 1
}
