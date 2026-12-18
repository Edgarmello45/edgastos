# CUCS — Central Unificada de Checagem e Segurança

**Estado atual em 18/12/2026:** auditoria operacional aprovada na aplicação publicada, após execução real dos controles Firestore e validação cruzada das duas contas. Evidência observada: `FIRESTORE_AUTHZ_PRIVATE_AND_HOUSEHOLD_OK`; acesso privado próprio permitido; leitura de outra conta negada com `permission-denied`; leitura familiar permitida; leitura de outro grupo familiar negada com `permission-denied`; sem asserções falhas, erros por caso ou erros de limpeza. O status visual foi ajustado para exibir somente a confirmação resumida quando a auditoria estiver aprovada. A CI e o deploy da alteração visual mais recente ainda devem ser confirmados.

**Branch de trabalho:** `main`.
**Branch de trabalho:** `main`.  
**Publicação:** regras Firestore e Hosting publicados pelo workflow `Deploy EdGastos to Firebase`, execução `50357961940`, tentativa 4.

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

As claims administrativas foram aplicadas e verificadas no Firebase Authentication para as duas contas autorizadas, com `edgastos_access=true` e `edgastos_household_id=edgastos-familia`. **Correção de estado em 18/12/2026:** a versão atual de `firestore.rules` foi publicada em produção com sucesso na tentativa 4 do workflow `50357961940`. A execução confirmou também a publicação do Firebase Hosting. As tentativas anteriores falharam por permissões IAM; foi concedido à service account o papel Service Usage Viewer e, em seguida, Admin de regras do Firebase (`roles/firebaserules.admin`). A propagação das permissões permitiu concluir ambas as etapas. Esse deploy não comprova, por si só, os probes remotos nem a verificação cruzada entre as duas sessões.

## 5. Implementação e testes automatizados

- Núcleo: `js/core/cucs.mjs`.
- Integração com autenticação/entrada: `js/app.js`.
- Adaptadores e probes isolados: `js/firebase-firestore.js`.
- Regras versionadas: `firestore.rules`.
- Testes do núcleo: `tests/cucs.test.mjs`.
- Testes das regras no emulador: `tests/firestore-rules.test.mjs`.
- Testes de autenticação: `tests/auth-emulator.test.mjs`, cria uma identidade descartável no Firebase Authentication Emulator, autentica, encerra a sessão e remove a conta ao final.
- CI: `.github/workflows/cucs-ci.yml`, executa os testes do núcleo, autenticação no Auth Emulator e regras no Firestore Emulator em pull requests e atualizações de branches.

Os probes de autorização em produção executam quatro cenários isolados: acesso privado próprio permitido, leitura de outra conta negada, acesso familiar permitido e leitura de outro grupo familiar negada. Cada cenário é executado independentemente, preservando código e erro por caso; uma falha não deve impedir a coleta dos demais resultados. Os documentos temporários usam IDs exclusivos e devem ser removidos ao final. A CUCS só marca autorização como aprovada quando os quatro resultados esperados são comprovados. A CI do PR #14 (execução nº 121) passou integralmente, incluindo testes de sintaxe, dependências, núcleo CUCS e emuladores.

Os testes dos emuladores cobrem criação/login/logout de identidade descartável; dados privados com leitura, criação, alteração e exclusão por UID; dados compartilhados com operações permitidas e negadas por família; jornadas Uber com leitura e escrita autorizadas/negadas; probes CUCS com ciclo completo e confirmação de limpeza; e identidade sem claims. Esses testes são automatizados e não alteram o Firebase de produção. A identidade de teste é efêmera e não possui senha nem conta permanente.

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

1. Confirmar, na sessão real do aplicativo publicado, que os probes Firestore retornam evidências positivas e que os documentos temporários são removidos.
2. Executar no Firestore real os probes de leitura/gravação, acesso privado permitido, acesso privado negado e acesso à área familiar, usando a versão CUCS publicada.
3. Comprovar a leitura dos mesmos dados compartilhados nas duas sessões reais (titular e Davi); o probe executado por uma única sessão não substitui essa verificação cruzada.
4. Exercitar falhas de rede, recuperação, concorrência e repetição no serviço real.
5. Validar separadamente eventual migração do histórico Uber; não há evidência de migração concluída nesta etapa.
6. Observar os códigos técnicos seguros (`auth/...`) durante login real, caso haja falha.

**Conclusão:** as regras Firestore e a versão corrigida da CUCS estão publicadas. A CI e o deploy mais recentes foram aprovados (commit `e354fa3`, CI `50380876566`, deploy `50380876557`), incluindo publicação das regras e Hosting. A CUCS permanece sem aprovação operacional (`warning`) até que os probes reais sejam executados em sessões autenticadas e a validação cruzada titular/Davi seja comprovada. Testes aprovados no emulador e deploy bem-sucedido não devem ser apresentados como aprovação operacional.


## 9. Registro de obstáculos e medidas adotadas

- **Conexão GitHub / respostas 403:** a integração exigiu autorização e conexão ativa da aplicação GitHub. O procedimento adotado foi confirmar a conexão e as permissões da integração antes de repetir operações; nenhum erro 403 foi tratado como autorização para contornar controles.
- **Firebase Authentication e claims:** a autenticação por e-mail e Google foi habilitada; as contas autorizadas receberam e tiveram verificadas as claims `edgastos_access=true` e `edgastos_household_id=edgastos-familia`. Senhas e tokens não devem ser registrados neste documento.
- **Regras e testes:** as regras do Firestore permanecem restritivas. Testes automatizados usam emuladores e identidades descartáveis; eles não substituem validação no projeto de produção.
- **Diagnóstico de autorização:** os probes foram separados por cenário e passaram a preservar códigos de erro, asserções não atendidas e falhas de limpeza. Isso melhora a capacidade de identificar exatamente qual controle não foi comprovado, sem enfraquecer regras.
- **Cache de módulos JavaScript:** as importações de módulos CUCS usam identificadores de versão. Após alterar os módulos, os identificadores precisam ser renovados no `js/app.js` e a nova versão precisa ser publicada, evitando que o navegador reutilize módulos antigos.
- **Critério de conclusão:** CI verde e deploy bem-sucedido comprovam apenas testes automatizados e publicação. A aprovação operacional depende de probes reais no Firestore, validação com as duas sessões (titular e Davi) e exercícios de recuperação. Não registrar CUCS como aprovada antes dessas evidências.

**Histórico de publicação:** PR #14 foi incorporado à `main` no commit `7f521173281f4eb4ece7d7df6280dd34fcd289aa`; CI da branch e CI pós-merge passaram, e o deploy do Hosting (workflow nº 30) terminou com sucesso. PR #15 atualiza os identificadores de cache dos módulos e este memorial; aguarda CI e publicação.


## 10. Diagnóstico explícito dos probes de negação

A interface deve exibir os códigos técnicos não sensíveis retornados pelos dois testes negativos (deniedReadCode e householdDeniedReadCode), além dos resultados booleanos. Se o Firestore retornar READ_ALLOWED_UNEXPECTEDLY, o diagnóstico deve indicar explicitamente que a leitura proibida foi permitida, sem classificar isso como simples ausência de evidência. Se retornar outro código que não seja permission-denied, a mensagem deve preservar esse código para diferenciar falha de autorização de falha de rede/configuração. Esses detalhes não incluem UID, e-mail, tokens ou conteúdo financeiro.

A atualização de dezembro/2026 torna a evidência técnica visível na tela CUCS e renova o cache do app e dos módulos. Isso melhora a identificação da causa, mas não substitui a execução no Firestore de produção nem autoriza aprovação automática.


## 11. Sincronização de regras e publicação

A revisão identificou que o workflow anterior publicava o Hosting, mas não executava o deploy das regras do Firestore. Isso permitia que o código e o arquivo `firestore.rules` versionado evoluíssem sem uma publicação automática correspondente. A branch `cucs/restore-firebase-rules-deploy-20261218` corrigiu essa lacuna e foi incorporada à `main` por meio do PR #18. O workflow instala as dependências declaradas (`npm install`, pois o repositório não possui lockfile), executa testes do núcleo e dos emuladores Auth/Firestore, autentica no Google Cloud com o segredo de service account e publica `firestore.rules` antes do Hosting. A automação está ativa e sua execução de produção foi confirmada com sucesso no workflow `50357961940`, tentativa 4.

A publicação do Hosting e a publicação das regras são etapas distintas. O sucesso de uma não deve ser usado como evidência do sucesso da outra. O deploy só deve ocorrer depois dos testes de emulador; se a publicação das regras falhar, a etapa de Hosting não deve prosseguir.


## 12. Bloqueio IAM identificado no deploy de 18/12/2026

O workflow de produção nº 50352762025 e as primeiras tentativas do workflow `50357961940` registraram bloqueios IAM em sequência. O primeiro 403 ocorreu ao consultar o estado da API Firestore pela API Service Usage; após a concessão de Service Usage Viewer, a verificação da API passou e o Firebase CLI apontou falta de permissão no endpoint de teste/compilação do Firebase Rules. O Hosting foi corretamente ignorado enquanto as regras não eram publicadas.

**Causa confirmada:** a service account armazenada no segredo GitHub `FIREBASE_SERVICE_ACCOUNT_EDGASTOS_CD138` não tem permissão para consultar o estado dos serviços Google Cloud no projeto `edgastos-cd138`.

**Correção mínima necessária no Google Cloud Console (não conceder Owner/Editor):**
1. Identificar o e-mail da service account usada pelo segredo `FIREBASE_SERVICE_ACCOUNT_EDGASTOS_CD138` sem expor a chave JSON.
2. No projeto `edgastos-cd138`, abrir IAM e conceder a essa service account o papel **Service Usage Viewer** (`roles/serviceusage.serviceUsageViewer`), que permite consultar os serviços habilitados.
3. Confirmar que `firestore.googleapis.com` já está habilitado no projeto. Se não estiver, um administrador autorizado deve habilitá-lo; não ampliar automaticamente os privilégios da service account de deploy para administrar APIs.
4. Reexecutar o workflow **Deploy EdGastos to Firebase** na branch `main`. Exigir sucesso explícito em `Deploy Firestore security rules` e depois em `Deploy Firebase Hosting`.

A role Service Usage Viewer é deliberadamente menor que Service Usage Admin e não concede permissão para habilitar/desabilitar APIs. Se, após essa correção, o deploy avançar e apontar falta de permissão específica de publicação do Firestore, conceder somente a role mínima documentada para a operação de deploy de regras, após confirmar o erro exato.

**Evidência de estado:** CI do commit `84d2a954d27383b1d81b7618091cdfeec503ec99` passou; workflow de deploy nº 50352762025 falhou exclusivamente na etapa de publicação das regras por 403 Service Usage. O deploy de Hosting foi ignorado por segurança. A CUCS permanece pendente e não aprovada em produção até resolver IAM, publicar regras e executar probes reais com as duas sessões autorizadas.


## 13. Resolução do bloqueio IAM e evidência de publicação — 18/12/2026

O usuário confirmou a concessão à service account do papel **Service Usage Viewer** (`roles/serviceusage.serviceUsageViewer`) e, posteriormente, **Admin de regras do Firebase** (`roles/firebaserules.admin`). Após a propagação das permissões, a tentativa 4 do workflow `50357961940` terminou com `conclusion=success`. Os dois jobs foram aprovados: `validate` e `deploy`. No job `deploy`, as etapas `Deploy Firestore security rules` e `Deploy Firebase Hosting` terminaram com `success`; portanto, a versão versionada em `main` foi efetivamente publicada no projeto `edgastos-cd138`.

A inspeção do código publicado confirma que `js/app.js` chama `runCucsAudit` após a mudança de estado de autenticação e injeta `createFirestorePersistenceProbe` e `createFirestoreAuthorizationProbe` quando a conta possui as claims exigidas. O probe de autorização de uma sessão testa: leitura/gravação privada própria, negação de leitura de UID alheio, leitura/gravação em `shared/edgastos-familia` e negação de leitura em outro identificador familiar; os documentos temporários criados são removidos ao final, e falha de limpeza impede aprovação do cenário.

**Limite importante da evidência:** esse probe de produção é executado com uma sessão por vez. Ele não comprova sozinho que a segunda conta (Davi) consegue ler exatamente o mesmo documento compartilhado criado pela conta titular, nem substitui uma sessão real independente com as duas contas. Os testes de emulador cobrem essa regra de compartilhamento entre identidades simuladas, mas não são a validação cruzada de produção. Permanecem pendentes: executar CUCS no aplicativo publicado em cada sessão autorizada, confirmar os quatro cenários em ambas as sessões, comprovar leitura cruzada do mesmo registro compartilhado e testar recuperação/concorrência/rede.

**Estado operacional correto:** publicação concluída; CI e emuladores aprovados; CUCS ainda em `warning` até que as evidências reais e cruzadas acima sejam verificadas. Não marcar como aprovada apenas pelo sucesso do deploy.


## 14. Atualização final de execução — 18/12/2026

A correção dos IDs reservados nos probes negativos foi incorporada à `main` e o identificador de cache dos módulos foi renovado no commit `e354fa36158429d85a7a94cf295c8df35fbb7d75`. Para esse commit, a CI `50380876566` terminou com sucesso. O deploy `50380876557` também terminou com sucesso: validação, testes CUCS, testes Auth/Firestore Emulator, publicação das regras Firestore e publicação do Firebase Hosting, todas as etapas concluídas. A versão publicada contém os IDs válidos `cucs-forbidden-account-probe` e `cucs-forbidden-household` nos probes de autorização.

**Única etapa de aprovação que depende de uso real:** abrir a versão publicada, autenticar separadamente com a conta titular e com a conta Davi, executar a auditoria CUCS em cada sessão e confirmar que os quatro cenários de autorização passam, inclusive a leitura do mesmo documento compartilhado criado pela primeira conta. Sem essa execução e evidência observável nas duas sessões, o status deve continuar `warning`; não simular nem registrar resultados não observados.

## 15. Validação cruzada real entre duas contas — 18/12/2026

Foi implementado na aplicação um desafio temporário de leitura cruzada em duas sessões autenticadas, sem compartilhar senhas ou ampliar as regras do Firestore.

Fluxo operacional no mesmo navegador/dispositivo:
1. A primeira conta autorizada cria um documento aleatório em `shared/edgastos-familia/_cucs_cross_account` e guarda apenas o identificador e nonce temporários no armazenamento local do navegador.
2. O usuário encerra a primeira sessão e entra com a outra conta familiar autorizada.
3. A segunda conta lê o mesmo documento e grava uma confirmação vinculada ao nonce.
4. O usuário encerra a segunda sessão e retorna à primeira conta.
5. A primeira conta lê a confirmação da segunda, valida que os UIDs são diferentes, remove o documento temporário e registra o resultado da prova.
6. O desafio expira em 30 minutos; desafios expirados são removidos antes de reiniciar.

A auditoria CUCS agora inclui o controle `cross_account_access`. Mesmo que todos os testes unitários e do emulador passem, a auditoria permanece em `warning` enquanto a leitura cruzada real não for concluída. O registro temporário não contém dados financeiros.

**Limite operacional:** a execução ainda exige alternar as duas contas reais no mesmo navegador/dispositivo. Nenhuma senha é solicitada ou armazenada pela CUCS. O código foi integrado à `main`; aguarda a CI completa e o deploy desta revisão antes do teste real.


## 16. Aprovação operacional confirmada e simplificação da tela — 18/12/2026

O usuário executou o fluxo real com a conta titular e a conta familiar Davi, retornando à conta que iniciou o desafio. A aplicação publicada exibiu o texto verde:

`CUCS: Auditoria CUCS aprovada para os controles executados.`

A evidência técnica apresentada pela própria aplicação foi:

- `FIRESTORE_AUTHZ_PRIVATE_AND_HOUSEHOLD_OK`
- `stage=none`
- `private_allowed=true`
- `private_denied=true`
- `shared_allowed=true`
- `household_denied=true`
- `private_denied_read_code=permission-denied`
- `household_denied_read_code=permission-denied`
- `failed_assertions=none`
- `case_errors={}`
- `cleanup_error_codes=none`
- `error_code=none`

Esses resultados comprovam, para os controles executados, que a conta autorizada acessa seus próprios dados e os dados compartilhados da família, enquanto leituras de outra conta e de outro grupo familiar são negadas pelo Firestore. A aprovação operacional foi observada na aplicação publicada; não deve ser confundida com certificação externa ou garantia absoluta de segurança.

**Ajuste de apresentação:** quando `report.approved === true`, a tela passa a exibir apenas `CUCS: APROVADA — controles de segurança verificados.` O diagnóstico técnico detalhado deixa de ocupar a tela normal. Quando houver pendências, a interface continua exibindo as mensagens necessárias para diagnóstico. O detalhe técnico permanece preservado neste memorial e nos resultados de auditoria.

**Alteração de interface:** commit `6dac0357399ba8a8b90a1758f528d64a2766a667` em `main`. A CI e a publicação desta alteração visual devem ser confirmadas separadamente antes de considerar a limpeza visual entregue em produção.


## 17. Fluxo de cadastro e privacidade da tela de acesso — 18/12/2026

A tela de autenticação foi ajustada para limpar os campos de e-mail e senha após login bem-sucedido, ao sair da conta e quando a sessão termina. O preenchimento automático visual dos campos foi harmonizado com o fundo verde-claro da identidade visual, inclusive nos navegadores baseados em Chromium.

O cadastro agora ocorre em duas etapas:
1. Nome, sobrenome e e-mail.
2. Escolha entre criar credenciais de e-mail e senha (com confirmação da senha) ou continuar com uma conta Google ativa.

O nome informado é salvo no perfil de autenticação. A opção Google usa redirecionamento de autenticação e mantém temporariamente os dados do cadastro na sessão para concluir o perfil após o retorno. A criação/autenticação de uma conta não concede, por si só, acesso aos dados do EdGastos: os claims de autorização da CUCS continuam obrigatórios. Contas novas sem esses claims permanecem sem acesso até liberação administrativa.

A implementação foi publicada no código da branch `main`; a validação automatizada e a publicação de produção precisam ser confirmadas pelo fluxo de CI/deploy associado ao commit final.
