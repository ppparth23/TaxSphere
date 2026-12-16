$ErrorActionPreference = "Stop"

$hasShared = -not [string]::IsNullOrWhiteSpace($env:TAXSPHERE_DEMO_PASSWORD)
$hasPerPersona = (
    (-not [string]::IsNullOrWhiteSpace($env:TAXSPHERE_DEMO_INDIVIDUAL_PASSWORD)) -or
    (-not [string]::IsNullOrWhiteSpace($env:TAXSPHERE_DEMO_GIG_PASSWORD)) -or
    (-not [string]::IsNullOrWhiteSpace($env:TAXSPHERE_DEMO_CORP_PASSWORD))
)

if (-not ($hasShared -or $hasPerPersona)) {
    throw "Set TAXSPHERE_DEMO_PASSWORD (or per-persona TAXSPHERE_DEMO_*_PASSWORD, min 8 chars) before running recovery."
}
if ([string]::IsNullOrWhiteSpace($env:DB_USERNAME) -or [string]::IsNullOrWhiteSpace($env:DB_PASSWORD)) {
    throw "DB_USERNAME and DB_PASSWORD must be exported in your environment."
}
if ([string]::IsNullOrWhiteSpace($env:JWT_SECRET)) {
    throw "JWT_SECRET must be exported in your environment."
}

$backendDir = Split-Path -Parent (Split-Path -Parent $MyInvocation.MyCommand.Path)
$env:TAXSPHERE_DEMO_RECOVERY_CONFIRM = "true"
try {
    Push-Location $backendDir
    mvn -q spring-boot:run "-Dspring-boot.run.profiles=demo-password-reset"
    if ($LASTEXITCODE -ne 0) {
        throw "Demo password recovery exited with code $LASTEXITCODE."
    }
}
finally {
    Pop-Location
    Remove-Item Env:TAXSPHERE_DEMO_RECOVERY_CONFIRM -ErrorAction SilentlyContinue
}
