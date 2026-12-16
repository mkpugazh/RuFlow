# RuFlow — Commercial Banking & Treasury Operations Platform

**RuFlow** is a full-stack commercial banking, payments, and treasury management platform built with a **Spring Boot 4 / Java 21 microservices architecture**, **database-per-service PostgreSQL persistence**, an **API Gateway with distributed correlation tracing**, and a **React 19 + Redux Toolkit** web workspace.

Designed to mirror real-world fintech engineering patterns, RuFlow separates account & double-entry ledger management, inter-account transfers & payment requests, and corporate card governance into independently deployable services behind a unified gateway.

---

## System Architecture

```mermaid
flowchart LR
    FE["React 19 + Vite Frontend<br/>(:5173)"] -->|/api/v1/**| GW["API Gateway<br/>Spring Cloud Gateway WebMVC (:8080)<br/>CORS + X-Correlation-Id Filter"]

    GW -->|/api/v1/accounts/**<br/>/api/v1/ledger/**| ACC["Account Service (:8081)"]
    GW -->|/api/v1/transfers/**| TRN["Transfer Service (:8082)"]
    GW -->|/api/v1/cards/**| CRD["Card Service (:8083)"]

    TRN -->|Account & Ledger Sync| ACC
    CRD -->|Account Verification| ACC

    ACC --> DB1[("PostgreSQL<br/>ruflow_account")]
    TRN --> DB2[("PostgreSQL<br/>ruflow_transfer")]
    CRD --> DB3[("PostgreSQL<br/>ruflow_card")]
```

---

## Key Engineering Highlights

- **Microservices & Database-per-Service Isolation**: Four Spring Boot services (`api-gateway`, `account-service`, `transfer-service`, `card-service`), each owning its dedicated PostgreSQL database (`ruflow_account`, `ruflow_transfer`, `ruflow_card`) with explicit service-to-service HTTP boundaries.
- **Double-Entry Ledger & Minor-Unit Financial Precision**: Monetary amounts are stored as `BIGINT` minor units (`available_minor`, `amount_minor`, `running_balance_minor`) to avoid floating-point precision errors, paired with `DEBIT`/`CREDIT` journal entries and account-code tracking.
- **Centralized API Gateway & Request Tracing**: Built on `spring-cloud-starter-gateway-server-webmvc` with centralized route predicates, CORS configuration, and a custom `CorrelationIdFilter` that assigns and returns `X-Correlation-Id` headers across requests.
- **Corporate Card & Spend Governance**: Supports issuing physical/virtual cards, freezing/unfreezing cards, toggling payment channels, and configuring per-transaction/monthly spend limits.
- **Transfers & Payment Requests**: End-to-end transfer execution, transaction history filtering, saved recipient management, and payment request workflows (`POST`/`PATCH` lifecycle).
- **Modern Frontend State & Routing**: Built with React 19, Redux Toolkit (`@reduxjs/toolkit`), React Router v7 protected routes, and Tailwind CSS v4 across six dedicated views (`/dashboard`, `/transfers`, `/ledger`, `/cards`, `/analytics`, `/audit`).
- **Reproducible Database Onboarding**: Version-controlled plain-SQL PostgreSQL exports (`schema + seed data`) with an automated PowerShell restore script (`database/restore.ps1`).

---

## Tech Stack

| Layer | Technologies |
| --- | --- |
| **Frontend** | React 19, Vite 8, Redux Toolkit, React Redux, React Router v7, Tailwind CSS v4 |
| **API Gateway** | Java 21, Spring Boot 4.2, Spring Cloud Gateway Server WebMVC (`2026.0.0`) |
| **Backend Services** | Java 21, Spring Boot 4.2, Spring WebMVC, Spring Data JPA / Hibernate, Jakarta Validation |
| **Databases** | PostgreSQL (`ruflow_account`, `ruflow_transfer`, `ruflow_card`) |
| **Build & Tooling** | Maven Wrapper (`mvnw` / `mvnw.cmd`), npm, ESLint |

---

## Services & Core API Endpoints

| Service | Port | Database | Key Endpoints |
| --- | --- | --- | --- |
| **api-gateway** | `8080` | — | Routes `/api/v1/accounts/**`, `/api/v1/ledger/**`, `/api/v1/transfers/**`, `/api/v1/cards/**` |
| **account-service** | `8081` | `ruflow_account` | `POST /api/v1/accounts/auth/verify`, `GET/POST /api/v1/accounts`, `GET/POST /api/v1/accounts/{id}/ledger`, `GET /api/v1/ledger`, `GET/POST /api/v1/audit/logs`, `POST /api/v1/audit/sessions/{sessionId}/revoke` |
| **transfer-service** | `8082` | `ruflow_transfer` | `GET/POST /api/v1/transfers`, `GET /api/v1/transfers/{id}`, `GET /api/v1/transfers/transactions`, `GET /api/v1/transfers/recipients`, `GET/POST /api/v1/transfers/requests`, `PATCH /api/v1/transfers/requests/{id}` |
| **card-service** | `8083` | `ruflow_card` | `GET/POST /api/v1/cards`, `GET /api/v1/cards/{id}`, `PATCH /api/v1/cards/{id}/freeze`, `PATCH /api/v1/cards/{id}/channels`, `PATCH /api/v1/cards/{id}/limits` |

---

## Frontend Modules

- **Login (`/login`)**: Operator verification against `account-service` (`/api/v1/accounts/auth/verify`).
- **Dashboard (`/dashboard`)**: Live account balances, pending holds, monthly inflow/outflow summary, quick actions, and recent ledger activity.
- **Transfers (`/transfers`)**: Initiate transfers, manage saved recipients, inspect session/previous transactions, and track payment requests.
- **Ledger (`/ledger`)**: Double-entry inspector with credit/debit totals and running balances.
- **Cards & Limits (`/cards`)**: Issued corporate/virtual cards, freeze toggles, channel controls, and spend-limit utilization.
- **Analytics (`/analytics`)**: Cash-flow (inflow vs. outflow) and category spend visualizations.
- **Audit & Security (`/audit`)**: Authenticated operator context, service audit trail, and active session visibility.

---

## Repository Structure

```text
ruflow/
├── database/                        # PostgreSQL plain-SQL dumps & restore automation
│   ├── ruflow_account.sql           # Schema + seed data for account-service
│   ├── ruflow_transfer.sql          # Schema + seed data for transfer-service
│   ├── ruflow_card.sql              # Schema + seed data for card-service
│   ├── restore.ps1                  # Automated Windows PowerShell restore script
│   └── README.md
├── ruflow-backend/                  # Spring Boot 4 / Java 21 microservices
│   ├── api-gateway/                 # Port 8080 (Gateway routing, CORS, CorrelationIdFilter)
│   ├── account-service/             # Port 8081 (Accounts, Auth verify, Ledger, Audit)
│   ├── transfer-service/            # Port 8082 (Transfers, Recipients, Payment requests)
│   ├── card-service/                # Port 8083 (Cards, Freeze, Channels, Limits)
│   └── .env.example
└── ruflow-frontend/                 # React 19 + Vite + Tailwind CSS SPA
    ├── src/
    │   ├── app/                     # Redux store & React Router configuration
    │   ├── components/              # Financial chart components
    │   ├── context/                 # Auth, Workspace, and Notification contexts
    │   ├── features/                # Redux slices (accounts, transfers, ledger, cards, analytics, audit)
    │   ├── layouts/                 # Authenticated AppShell layout
    │   ├── pages/                   # Workspace pages
    │   └── utils/                   # API gateway client & currency/account formatters
    └── .env.example
```

---

## Local Setup & Quick Start

### Prerequisites

- **Java 21** (Maven Wrapper included in each service)
- **Node.js 18+** & **npm**
- **PostgreSQL** running on `localhost:5432`

### 1. Restore the PostgreSQL Databases

Run the automated restore script from the repository root (prompts for your PostgreSQL password if `$env:PGPASSWORD` is not set):

```powershell
.\database\restore.ps1
```

See [database/README.md](database/README.md) for manual `psql` commands.

### 2. Start Backend Microservices

Set `DB_PASSWORD` (see [ruflow-backend/.env.example](ruflow-backend/.env.example)) and run each service in its own terminal:

```powershell
$env:DB_PASSWORD = "your_postgres_password"

cd ruflow-backend\account-service; .\mvnw.cmd spring-boot:run
cd ruflow-backend\transfer-service; .\mvnw.cmd spring-boot:run
cd ruflow-backend\card-service; .\mvnw.cmd spring-boot:run
cd ruflow-backend\api-gateway; .\mvnw.cmd spring-boot:run
```

### 3. Start the Frontend

```powershell
cd ruflow-frontend
npm install
npm run dev
```

Open `http://localhost:5173` in your browser (Vite proxies `/api` requests to the API Gateway at `http://localhost:8080`).

### Sample Demo Operators (Included in `ruflow_account.sql`)

| Role | Operator Name | Mail ID | Account ID |
| --- | --- | --- | --- |
| `OWNER` | `Aarav Sharma` | `aarav.sharma@ruflow.test` | `acc_test_01` |
| `ADMIN` | `Diya Krishnan` | `diya.krishnan@ruflow.test` | `acc_test_02` |
| `OPERATOR` | `Rohan Verma` | `rohan.verma@ruflow.test` | `acc_test_03` |
| `MEMBER` | `Ananya Iyer` | `ananya.iyer@ruflow.test` | `acc_test_04` |
