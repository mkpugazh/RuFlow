# Ruflow

Full-stack banking and payments application built with a React + Vite frontend, Spring Boot microservices backend, and PostgreSQL databases.

## Repository Structure

```text
ruflow/
├── database/              # PostgreSQL SQL dumps (schema + data) & restore script
│   ├── ruflow_account.sql
│   ├── ruflow_transfer.sql
│   ├── ruflow_card.sql
│   ├── restore.ps1
│   └── README.md
├── ruflow-backend/        # Spring Boot 4 / Java 21 microservices
│   ├── api-gateway/       # Port 8080 (routes /api/v1/**)
│   ├── account-service/   # Port 8081 -> ruflow_account
│   ├── transfer-service/  # Port 8082 -> ruflow_transfer
│   ├── card-service/      # Port 8083 -> ruflow_card
│   └── .env.example
└── ruflow-frontend/       # React 19 + Vite + Tailwind CSS
```

## Prerequisites

- **Java 21** & Maven Wrapper (`mvnw` / `mvnw.cmd`)
- **Node.js** & npm
- **PostgreSQL** (running on `localhost:5432`)

## Getting Started

### 1. Restore the PostgreSQL Databases

See [database/README.md](database/README.md) or run:

```powershell
.\database\restore.ps1
```

### 2. Configure & Run Backend Services

Set the `DB_PASSWORD` environment variable (see `ruflow-backend/.env.example`), then start each Spring Boot service using its Maven wrapper:

```powershell
$env:DB_PASSWORD = "your_postgres_password"

# Start each service in its own terminal:
cd ruflow-backend\account-service; .\mvnw.cmd spring-boot:run
cd ruflow-backend\transfer-service; .\mvnw.cmd spring-boot:run
cd ruflow-backend\card-service; .\mvnw.cmd spring-boot:run
cd ruflow-backend\api-gateway; .\mvnw.cmd spring-boot:run
```

### 3. Configure & Run the Frontend

```powershell
cd ruflow-frontend
npm install
# Optional: copy .env.example to .env and adjust values if needed
npm run dev
```
