param(
    [Parameter(Mandatory = $true)]
    [string]$BackupFile,
    [string]$ContainerName = "landtrace-postgis",
    [string]$DbUser = "landtrace",
    [string]$DbName = "landtrace"
)

$ErrorActionPreference = "Stop"
if (-not (Test-Path $BackupFile)) {
    throw "Backup file not found: $BackupFile"
}

Write-Host "SAFETY CHECK: Restoring '$BackupFile' into '$DbName' inside '$ContainerName'."
$confirm = Read-Host "Type RESTORE to confirm"
if ($confirm -ne "RESTORE") {
    Write-Host "Restore aborted safely."
    exit 0
}

Get-Content -Path $BackupFile -Raw | docker exec -i $ContainerName psql -U $DbUser -d $DbName
Write-Host "Restore completed."
