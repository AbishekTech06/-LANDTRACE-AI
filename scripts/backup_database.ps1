param(
    [string]$ContainerName = "landtrace-postgis",
    [string]$DbUser = "landtrace",
    [string]$DbName = "landtrace",
    [string]$OutputDir = ".\backups",
    [string]$ExternalDatabaseUrl = ""
)

$ErrorActionPreference = "Stop"
New-Item -ItemType Directory -Force -Path $OutputDir | Out-Null
$timestamp = Get-Date -Format "yyyyMMdd_HHmmss"
$outFile = Join-Path $OutputDir "landtrace_backup_$timestamp.sql"

if ($ExternalDatabaseUrl) {
    Write-Host "Creating PostgreSQL backup from external DATABASE_URL -> $outFile"
    pg_dump "$ExternalDatabaseUrl" --no-owner --no-acl -f "$outFile"
} else {
    Write-Host "Creating PostgreSQL backup from Docker container '$ContainerName' -> $outFile"
    docker exec $ContainerName pg_dump -U $DbUser -d $DbName --no-owner --no-acl | Set-Content -Path $outFile -Encoding UTF8
}

$item = Get-Item $outFile
$hash = (Get-FileHash $outFile -Algorithm SHA256).Hash
Write-Host "Backup complete: $($item.FullName) ($($item.Length) bytes) SHA256=$hash"
