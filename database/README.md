# Ruflow PostgreSQL Databases

This directory contains plain-SQL exports (schema and data) for the three PostgreSQL databases used by the `ruflow-backend` microservices:

| Database | Service | File |
| --- | --- | --- |
| `ruflow_account` | `account-service` (port `8081`) | `ruflow_account.sql` |
| `ruflow_transfer` | `transfer-service` (port `8082`) | `ruflow_transfer.sql` |
| `ruflow_card` | `card-service` (port `8083`) | `ruflow_card.sql` |

## Restore Locally on Windows (PowerShell)

Run the helper script from this directory or the repository root:

```powershell
.\database\restore.ps1
```

Optional parameters:
- `-HostName` (default: `localhost`)
- `-Port` (default: `5432`)
- `-User` (default: `postgres`)

You can set `$env:PGPASSWORD` beforehand or enter the password when prompted.

## Restore to Neon (Free Cloud PostgreSQL)

Create one Neon project and run the commands below using your Neon connection URI (replacing `<db>` with `neondb` to create the databases, then with each database name to restore):

```powershell
# 1. Create the 3 databases in Neon
psql "postgresql://<user>:<password>@<neon-host>/neondb?sslmode=require" -c "CREATE DATABASE ruflow_account;"
psql "postgresql://<user>:<password>@<neon-host>/neondb?sslmode=require" -c "CREATE DATABASE ruflow_transfer;"
psql "postgresql://<user>:<password>@<neon-host>/neondb?sslmode=require" -c "CREATE DATABASE ruflow_card;"

# 2. Restore schema + data into each Neon database
psql "postgresql://<user>:<password>@<neon-host>/ruflow_account?sslmode=require" -f database/ruflow_account.sql
psql "postgresql://<user>:<password>@<neon-host>/ruflow_transfer?sslmode=require" -f database/ruflow_transfer.sql
psql "postgresql://<user>:<password>@<neon-host>/ruflow_card?sslmode=require" -f database/ruflow_card.sql
```

## Manual Local Restore (`psql`)

```bash
psql -h localhost -U postgres -c "CREATE DATABASE ruflow_account;"
psql -h localhost -U postgres -c "CREATE DATABASE ruflow_transfer;"
psql -h localhost -U postgres -c "CREATE DATABASE ruflow_card;"

psql -h localhost -U postgres -d ruflow_account -f database/ruflow_account.sql
psql -h localhost -U postgres -d ruflow_transfer -f database/ruflow_transfer.sql
psql -h localhost -U postgres -d ruflow_card -f database/ruflow_card.sql
```
