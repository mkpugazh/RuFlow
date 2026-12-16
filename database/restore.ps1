param(
    [string]$HostName = "localhost",
    [int]$Port = 5432,
    [string]$User = "postgres"
)

$ErrorActionPreference = "Stop"

$psqlCmd = Get-Command psql -ErrorAction SilentlyContinue | Select-Object -ExpandProperty Source -First 1
if (-not $psqlCmd) {
    $psqlCmd = Get-ChildItem "C:\Program Files\PostgreSQL\*\bin\psql.exe" -ErrorAction SilentlyContinue |
        Sort-Object FullName -Descending |
        Select-Object -ExpandProperty FullName -First 1
}

if (-not $psqlCmd) {
    Write-Error "psql.exe was not found in PATH or C:\Program Files\PostgreSQL\*\bin\. Please install PostgreSQL client tools or add psql to PATH."
    exit 1
}

if (-not $env:PGPASSWORD) {
    $securePwd = Read-Host "Enter PostgreSQL password for user '$User'" -AsSecureString
    $bstr = [System.Runtime.InteropServices.Marshal]::SecureStringToBSTR($securePwd)
    try {
        $env:PGPASSWORD = [System.Runtime.InteropServices.Marshal]::PtrToStringAuto($bstr)
    }
    finally {
        [System.Runtime.InteropServices.Marshal]::ZeroFreeBSTR($bstr)
    }
}

$databases = @("ruflow_account", "ruflow_transfer", "ruflow_card")

foreach ($db in $databases) {
    $sqlFile = Join-Path $PSScriptRoot "$db.sql"
    if (-not (Test-Path $sqlFile)) {
        Write-Warning "SQL dump file not found: $sqlFile (skipping)"
        continue
    }

    Write-Host "Checking database '$db'..."
    $exists = & $psqlCmd -h $HostName -p $Port -U $User -d postgres -tAc "SELECT 1 FROM pg_database WHERE datname = '$db';"
    if ($exists -ne "1") {
        Write-Host "Creating database '$db'..."
        & $psqlCmd -h $HostName -p $Port -U $User -d postgres -v ON_ERROR_STOP=1 -c "CREATE DATABASE $db;"
    }

    Write-Host "Restoring '$sqlFile' into '$db'..."
    & $psqlCmd -h $HostName -p $Port -U $User -d $db -v ON_ERROR_STOP=1 -f $sqlFile
}

Write-Host "Database restore complete."
