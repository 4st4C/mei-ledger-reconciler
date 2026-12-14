<div align="center">

# MEI Ledger Reconciler

**Full-Stack Personal & Micro-Enterprise (MEI) Financial Ledger, Automated CSV/OFX Bank Reconciliation Engine & Tax Compliance Tracker**

[![TypeScript](https://img.shields.io/badge/TypeScript-5.x-3178C6?style=for-the-badge&logo=typescript&logoColor=white)]([https://www.typescriptlang.org/](https://www.typescriptlang.org/))
[![Fastify](https://img.shields.io/badge/Fastify-5.x-000000?style=for-the-badge&logo=fastify&logoColor=white)](https://fastify.dev/)
[![Prisma](https://img.shields.io/badge/Prisma-ORM-2D3748?style=for-the-badge&logo=prisma&logoColor=white)](https://www.prisma.io/)
[![MySQL](https://img.shields.io/badge/MySQL-8.0-4479A1?style=for-the-badge&logo=mysql&logoColor=white)](https://www.mysql.com/)
[![React](https://img.shields.io/badge/React-18-61DAFB?style=for-the-badge&logo=react&logoColor=black)](https://react.dev/)
[![Docker](https://img.shields.io/badge/Docker-Compose-2496ED?style=for-the-badge&logo=docker&logoColor=white)](https://www.docker.com/)

</div>

---

## Overview

**MEI Ledger Reconciler** solves a core accounting challenge faced by independent software developers and micro-entrepreneurs in Brazil: keeping **Personal (`PF`)** and **Micro-Enterprise (`MEI`)** cash flows strictly separated while automating bank statement ingestion and monitoring the annual **R$ 81,000.00 Simples Nacional revenue cap**.

### Key Capabilities

* **Idempotent CSV & OFX Statement Ingestion:** Parses multi-delimiter Brazilian bank CSV files and standard SGML/XML `.ofx` (`<STMTTRN>`) bank exports. Computes a deterministic **SHA-256 fingerprint** (`accountId + date + amount + type + description`) to prevent duplicate entries when overlapping statements are re-uploaded.
* **Regex-Driven Auto-Categorization Engine:** Evaluates imported descriptions against prioritized database rules (`DAS|SIMPLES NACIONAL`, `AWS|VERCEL`, `NFSE`, etc.) to classify and reconcile transactions automatically on ingestion.
* **Real-Time MEI Annual Cap & Linear Projection:** Tracks year-to-date PJ revenue against the statutory R$ 81,000 ceiling, projects annualized run-rate, and triggers `SAFE`, `WARNING`, or `CRITICAL` compliance alerts.
* **Financial Goals & Emergency Reserve Tracking:** Tracks PF and MEI savings targets with one-click monthly contributions.

---

## Quick Start (Docker Compose)

```bash
git clone https://github.com/4st4C/mei-ledger-reconciler.git
cd mei-ledger-reconciler
docker compose up --build
```

* **Web Dashboard:** `http://localhost:5173`
* **REST API:** `http://localhost:3333/health`
* **Sample Files for Testing Upload:** Located in `./sample-data/extrato_mei_exemplo.csv` and `./sample-data/extrato_pf_exemplo.ofx`.
