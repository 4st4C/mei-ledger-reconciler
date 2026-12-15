# MEI Ledger Reconciler

Sistema Full-Stack de **conciliação bancária idempotente**, **segregação patrimonial PF/MEI**, **pareamento atômico de Pró-Labore** e **monitoramento de teto anual de faturamento (R$ 81.000,00)** para Microempreendedores Individuais (MEI / PJ).

---

## Arquitetura & Decisões de Engenharia

O projeto foi estruturado com separação explícita entre regras de domínio, persistência e interface, permitindo execução tanto em ambiente completo (**Fastify + Prisma + MySQL 8 via Docker**) quanto em modo **Sandbox persistente no navegador** (Vercel) sem duplicar lógica de negócio.

```mermaid
flowchart LR
    UI["React 18 + React Router\n(Dashboard, Import, Reconciliation, Governance)"]
    REPO["LedgerRepository\n(Interface Contratual)"]
    HTTP["HttpLedgerRepository\n(REST API)"]
    SBX["SandboxLedgerRepository\n(LocalStorage + Seed)"]
    API["Fastify 5 + Zod Validation"]
    SVC["Reconciler & MEI Tracker\n(SHA-256 / FITID / $transaction)"]
    DB[("MySQL 8.0 + Prisma ORM\n(Unique Constraints + AuditLog)")]

    UI --> REPO
    REPO --> HTTP --> API --> SVC --> DB
    REPO -. fallback offline .-> SBX
```

### Destaques Técnicos Implementados

1. **Idempotência Determinística na Importação (`SHA-256` & `FITID`)**:
   * Extratos `.ofx` utilizam o identificador bancário `<FITID>` combinado ao `accountId` para impedir reimportações duplicadas.
   * Extratos `.csv` geram impressão digital determinística (`accountId + data ISO + valor em centavos inteiros + tipo + descrição normalizada`), protegida tanto na pré-visualização (*dry-run*) quanto por constraint `@unique` (`importHash`) no MySQL.
2. **Aritmética Monetária em Centavos Inteiros**:
   * Os parsers normalizam formatos brasileiros (`R$ 6.950,00`) e internacionais (`6950.00`) para centavos inteiros (`amountCents`) antes da persistência em `DECIMAL(12,2)`, evitando desvios de ponto flutuante.
3. **Transações Atômicas (`prisma.$transaction`) & Partida Dobrada**:
   * Lotes de importação, transferências de Pró-Labore entre conta CNPJ (`MEI`) e conta Pessoa Física (`PF`) e aportes em metas atualizam saldos, vinculam pares (`pairedTransactionId`) e gravam eventos na trilha de auditoria (`AuditLog`) de forma atômica.
4. **Padrão Repository & Navegação Multi-página**:
   * Front-end modularizado com `React Router` (`/`, `/reconciliation`, `/import`, `/governance`) consumindo a interface `LedgerRepository`.
5. **Testes Automatizados (`Vitest`)**:
   * Cobertura unitária para parsers CSV/OFX, normalização monetária, deduplicação idempotente, regras regex de auto-categorização e detecção de transferências Pró-Labore.

---

## Estrutura do Repositório

```text
mei-ledger-reconciler/
├── backend/
│   ├── prisma/
│   │   ├── schema.prisma        # Modelos Account, Category, AutoRule, Transaction, FinancialGoal, AuditLog
│   │   └── seed.ts              # Dados iniciais realistas (Contas MEI/PF, regras regex e histórico)
│   └── src/
│       ├── parsers/             # Parsers de extratos CSV e OFX (com extração de FITID e classificação TRANSFER)
│       ├── services/            # Motor de conciliação idempotente (reconciler.ts) e compliance MEI (meiTracker.ts)
│       ├── routes/              # Rotas Fastify validadas com Zod (api.ts)
│       └── __tests__/           # Suíte de testes unitários com Vitest
├── frontend/
│   └── src/
│       ├── domain/              # Tipos e parsers financeiros desacoplados da UI
│       ├── repositories/        # HttpLedgerRepository & SandboxLedgerRepository
│       ├── pages/               # DashboardPage, ReconciliationPage, ImportStatementPage, GovernancePage
│       ├── components/          # AppShell (navegação e alternância de escopo Consolidado/MEI/PF)
│       └── __tests__/           # Testes unitários do parser e do SandboxRepository
├── sample-data/                 # Arquivos reais de exemplo (.csv MEI e .ofx PF) para testar o upload
└── docker-compose.yml           # Orquestração MySQL 8.0 + API Fastify + Nginx SPA
```

---

## Como Executar

### 1. Ambiente Completo via Docker Compose (MySQL + API + Front-end)

```bash
docker compose up --build -d
```

* **Aplicação Web:** `http://localhost:5173`
* **API Healthcheck:** `http://localhost:3333/health`
* **Arquivos de teste:** utilize `sample-data/extrato_mei_exemplo.csv` e `sample-data/extrato_pf_exemplo.ofx` na aba **Importar Extrato**.

### 2. Executar Suítes de Testes Unitários (Backend & Frontend)

```bash
# Backend
cd backend && npm install && npm test

# Frontend
cd frontend && npm install && npm test
```
