# CUCS — Central Unificada de Checagem e Segurança

**Estado:** estrutura central e testes locais implementados; aprovação operacional ainda pendente de infraestrutura e evidências reais.  
**Branch de trabalho:** `cucs/complete-central-checks`  
**Regra de proteção:** não integrar esta branch à `main` nem liberar a integração Uber antes dos critérios de aprovação.

## 1. Objetivo e princípio
A CUCS é a camada transversal de diagnóstico, validação e bloqueio seguro do EdGastos. Ela não substitui Firebase Authentication, regras do Firestore, backups nem controles administrativos. Nenhuma checagem pode declarar sucesso apenas porque uma configuração foi informada: controles remotos exigem evidência produzida por adaptador real.

## 2. Domínios sob responsabilidade da CUCS
1. **Identidade e acesso:** configuração Firebase, sessão autenticada e autorização explícita; negar por padrão quando a identidade não estiver comprovada.
2. **Conectividade:** detectar indisponibilidade e impedir que falha de rede seja apresentada como gravação concluída.
3. **Armazenamento local:** testar leitura/gravação de uma chave temporária e removê-la ao final.
4. **Persistência remota:** health check isolado de escrita, leitura do mesmo valor e limpeza; nunca usar lançamento financeiro real como dado de teste.
5. **Autorização do banco:** executar caso positivo (usuário autorizado) e negativo (usuário não autorizado); ambos são obrigatórios.
6. **Integridade de registros:** validar campos e valores; detectar IDs duplicados.
7. **Versão e migração:** identificar versão do esquema e comparar contagens de origem/destino antes de qualquer descarte da origem.
8. **Jornadas Uber:** validar data real, horários, duração, odômetro e ganhos brutos.
9. **Diagnóstico e evidências:** cada checagem retorna identificador, resultado, severidade, mensagem e evidência/código quando disponível.

## 3. Estados e comportamento seguro
- **blocked:** falha em configuração essencial, sessão ou identidade autorizada; não permitir entrada.
- **warning:** há controles sem evidência; não declarar a CUCS aprovada.
- **ok:** todos os controles obrigatórios executados e aprovados. Não significa certificação externa nem garantia absoluta.

## 4. Regras de migração e prevenção de perda
- Preservar a origem durante a migração.
- Comparar contagem e, no adaptador real, IDs/conteúdo entre origem e destino.
- Só marcar migração como concluída após leitura de conferência.
- Só remover dados locais depois de confirmação explícita de integridade do destino e política de retenção definida.
- Em falha, manter a origem intacta e registrar o erro; não repetir gravações cegamente.
- A detecção de duplicidade por ID é uma proteção auxiliar; idempotência e transações precisam ser garantidas pelo adaptador remoto.

## 5. Integração e execução
- Núcleo: `js/core/cucs.mjs`.
- Integração atual com autenticação/entrada: `js/app.js`.
- Validação de jornada Uber: `js/modules/uber.js`.
- Testes: `tests/cucs.test.mjs`.
- CI: `.github/workflows/cucs-ci.yml`, executa `node --test tests/cucs.test.mjs`.

## 6. Regras Firestore e probes reais adicionados na branch\n- Regras versionadas em `firestore.rules`: dados privados sob `/users/{uid}/...` exigem `edgastos_access=true` e UID correspondente.\n- Coleção `/uber_jornadas/{journeyId}` é compartilhada entre as contas com `edgastos_access=true`; essa claim deve ser atribuída exclusivamente ao titular e a Davi. O modelo corresponde à integração Uber existente na PR #2.\n- Área compartilhada futura `/shared/{householdId}/...` exige `edgastos_access=true` e claim `edgastos_household_id` igual ao identificador da família.\n- Coleção temporária `/_cucs_healthchecks/{uid}/probes/{probeId}` permite somente ao próprio usuário autorizado executar o teste isolado.\n- Adaptador `js/firebase-firestore.js` executa gravação, leitura, comparação e limpeza do probe; também testa escrita/leitura permitida no próprio UID e leitura negada em UID alheio.\n- `js/app.js` conecta os probes à auditoria após autenticação e confirmação da claim de acesso.\n- Testes de regras em emulador adicionados em `tests/firestore-rules.test.mjs`, executados pelo CI com `firebase emulators:exec`. Eles cobrem titular, Davi, UID alheio, identidade sem claim, área compartilhada, coleção Uber e probes CUCS.\n- As regras ainda precisam ser publicadas no projeto Firebase e testadas no ambiente real. A simples presença do arquivo no GitHub não altera as regras ativas.\n\n## 7. Pendências externas que impedem aprovação operacional
- O repositório ainda não contém adaptador Firestore nem regras versionadas (`firestore.rules`).
- Não foi executado health check real de leitura/gravação no projeto Firebase.
- Não foram executados os testes reais positivo e negativo das regras do Firestore.
- As claims de acesso autorizadas para o usuário e Davi ainda precisam ser provisionadas e testadas.
- Não há evidência real de migração do histórico Uber para Firestore.
- Falhas de rede, recuperação, concorrência e repetição precisam ser exercitadas contra o serviço real.

**Conclusão:** a arquitetura central e a camada automatizada de testes estão estruturadas, mas a CUCS deve permanecer em `warning` e o acesso protegido por negação padrão enquanto os controles remotos não tiverem evidência real. Não marcar como concluída/aprovada apenas por passar nos testes simulados.
