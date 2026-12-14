# MEI Ledger Reconciler

Sistema de conciliação bancária automatizada, apuração fiscal e controle de limite anual de faturamento para Microempreendedores Individuais (**MEI / PJ**).

## Arquitetura & Fluxo

```mermaid
flowchart LR
    EXT[Extrato Bancário / OFX / CSV] --> MATCH[Motor de Conciliação]
    NF[Notas Fiscais & Recebíveis] --> MATCH
    MATCH --> LEDGER[(Razão Contábil & Caixa)]
    LEDGER --> DAS[Apuração Mensal DAS-MEI]
    LEDGER --> CAP[Monitor de Teto Anual R$ 81.000]
    DAS --> UI[Dashboard Web React]
    CAP --> UI
```

## Funcionalidades
- **Conciliação Bancária:** Cruzamento entre lançamentos bancários e documentos fiscais.
- **Teto Anual MEI (`R$` 81.000,00):** Projeção de faturamento acumulado e alertas de desenquadramento.
- **Gestão DAS-MEI:** Controle de guias mensais pagas, a vencer e em atraso.

## Execução
```bash
docker compose up --build -d
```
