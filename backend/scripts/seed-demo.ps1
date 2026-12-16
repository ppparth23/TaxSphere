param(
    [string]$BackendUrl = $(if ($env:TAXSPHERE_BACKEND_URL) { $env:TAXSPHERE_BACKEND_URL } else { "http://localhost:8080" })
)

$ErrorActionPreference = "Stop"
$scriptDir = Split-Path -Parent $MyInvocation.MyCommand.Path
$env:TAXSPHERE_BACKEND_URL = $BackendUrl
node (Join-Path $scriptDir "seed-demo.mjs")
