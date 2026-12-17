# CUCS — Central Unificada de Checagem e Segurança

**Estado atual:** estrutura e testes automatizados implementados; regras Firestore publicadas em produção; aprovação operacional ainda pendente dos probes reais, verificação cruzada de duas contas e testes de recuperação.  
**Branch de trabalho:** `cucs/complete-central-checks`  
**Proteção:** não considerar o site atualizado enquanto o Hosting não receber esta versão; não mesclar nem publicar o Hosting sem revisão.

## 1. Objetivo

A CUCS é a camada transversal de diagnóstico, validação e bloqueio seguro do EdGastos. Ela não substitui Firebase Authentication, regras do Firestore, backups ou controles administrativos. Nenhuma checagem pode declarar sucesso apenas porque uma configuração foi informada: controles remotos exigem evidência produzida por adaptador real.

## 2. Controles cobertos

1. **Identidade e acesso:** configuração Firebase, sessão autenticada e claims de autorização; negar por padrão quando a identidade não estiver comprovada.
2. **Conectividade:** detectar indisponibilidade de rede.
3. **Armazenamento local:** gravar, ler, comparar e remover uma chave temporária.
4. **Persistência remota:** gravar, ler, comparar e remover documento temporário no Firestore, sem tocar em lançamentos financeiros.
5. **Autorização:** testar acesso permitido e negado em dados privados e na área compartilhada da família.
6. **Integridade:** validar campos e valores e detectar IDs duplicados.
7. **Versão e migração:** validar versão do esquema e comparar contagens de origem/destino antes de qualquer descarte da origem.
8. **Jornadas Uber:** validar data, horários, duração, odômetro e ganhos brutos.
9. **Diagnóstico:** cada checagem retorna identificador, resultado, severidade e código de evidência quando disponível.

## 3. Estados

- **blocked:** falha em configuração essencial, sessão ou identidade autorizada; não permitir entrada.
- **warning:** há controles sem evidência; não declarar a CUCS aprovada.
- **ok:** todos os controles obrigatórios executados e aprovados. Não significa certificação externa nem garantia absoluta.

## 4. Regras de segurança do Firestore

O arquivo versionado `firestore.rules` aplica estas políticas:

- `/users/{uid}/...`: somente o próprio UID com `edgastos_access=true`.
- `/shared/{householdId}/...`: exige acesso EdGastos e claim `edgastos_household_id` igual ao identificador da família solicitado.
- `/uber_jornadas/{journeyId}`: exige acesso EdGastos e claim de família `edgastos-familia`.
- `/_cucs_healthchecks/{uid}/probes/{probeId}`: somente o próprio UID autorizado.

As claims administrativas foram aplicadas e verificadas no Firebase Authentication para as duas contas autorizadas, com `edgastos_access=true` e `edgastos_household_id=edgastos-familia`. As regras versionadas nesta branch foram posteriormente publicadas com sucesso no projeto `edgastos-cd138` (compilação e liberação confirmadas pelo Firebase CLI). A publicação das regras não publica o aplicativo no Hosting e não comprova, por si só, os probes remotos.

## 5. Implementação e testes automatizados

- Núcleo: `js/core/cucs.mjs`.
- Integração com autenticação/entrada: `js/app.js`.
- Adaptadores e probes isolados: `js/firebase-firestore.js`.
- Regras versionadas: `firestore.rules`.
- Testes do núcleo: `tests/cucs.test.mjs`.
- Testes das regras no emulador: `tests/firestore-rules.test.mjs`.
- CI: `.github/workflows/cucs-ci.yml`, executa os testes do núcleo e as regras no emulador Firestore em pull requests e atualizações de branches.

Os testes do emulador cobrem dados privados por UID, compartilhamento entre duas identidades com a mesma claim familiar, negação para identidade sem claim e família diferente, jornadas Uber e probes CUCS. Esses testes são automatizados e não alteram o banco de produção.

## 6. Prevenção de perda e migração

- Preservar a origem durante qualquer migração.
- Comparar contagens e, no adaptador real, IDs/conteúdo entre origem e destino.
- Só marcar migração como concluída após leitura de conferência.
- Só remover dados locais depois de confirmação explícita de integridade do destino e política de retenção definida.
- Em falha, manter a origem intacta e registrar o erro; não repetir gravações cegamente.
- Detecção de duplicidade por ID é proteção auxiliar; idempotência e transações precisam ser garantidas pelo adaptador remoto.

## 7. Dependências e CI de segurança

- SDK JavaScript do Firebase atualizado para `13.5.1` no navegador e no ambiente de testes.
- `@firebase/rules-unit-testing` atualizado para `6.0.0` e Firebase CLI para `16.0.0`.
- A verificação no commit `f72ffeb` eliminou as vulnerabilidades altas e críticas encontradas anteriormente (0 altas, 0 críticas); restaram 7 moderadas na árvore de dependências da CLI/empacotamento.
- A CI aplica correções não-breaking (`npm audit fix` sem `--force`) e bloqueia a entrega se houver vulnerabilidades altas ou críticas. As moderadas permanecem registradas para revisão; não se força downgrade ou mudança major automaticamente.

## 8. Pendências para aprovação operacional

1. Publicar a versão CUCS do aplicativo no Firebase Hosting após revisão e validação do build; até lá, a URL pública pode continuar servindo a versão anterior.
2. Executar no Firestore real os probes de leitura/gravação, acesso privado permitido, acesso privado negado e acesso à área familiar, usando a versão CUCS publicada.
3. Comprovar a leitura dos mesmos dados compartilhados nas duas sessões reais (titular e Davi); o probe executado por uma única sessão não substitui essa verificação cruzada.
4. Exercitar falhas de rede, recuperação, concorrência e repetição no serviço real.
5. Validar separadamente eventual migração do histórico Uber; não há evidência de migração concluída nesta etapa.
6. Diagnosticar o login com o código técnico seguro (`auth/...`) introduzido no commit `01c3ff3`; esse código ainda precisa ser observado no site com a versão de diagnóstico publicada.

**Conclusão:** as regras Firestore estão publicadas, mas a CUCS permanece sem aprovação operacional (`warning`) até que a versão do aplicativo seja publicada no Hosting e os controles remotos e cruzados tenham evidências reais. Testes aprovados no emulador não devem ser apresentados como aprovação de produção.
