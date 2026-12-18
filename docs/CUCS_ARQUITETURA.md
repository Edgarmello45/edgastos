# CUCS — Central Unificada de Checagem e Segurança

**Estado atual:** correção dos probes independentes incorporada à `main`; CI automatizada aprovada; deploy do Hosting confirmado. Aprovação operacional ainda pendente dos probes reais, verificação cruzada de duas contas e testes de recuperação.  
**Branch de trabalho:** `main` (correções incorporadas via PR #14; atualização de cache e deste memorial em PR #15).  
**Publicação:** versão com probes independentes publicada no Firebase Hosting pelo workflow nº 30. A atualização de cache dos módulos e deste memorial depende da conclusão do PR #15 e do respectivo deploy.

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

As claims administrativas foram aplicadas e verificadas no Firebase Authentication para as duas contas autorizadas, com `edgastos_access=true` e `edgastos_household_id=edgastos-familia`. **Correção de estado em 18/12/2026:** a versão atual de `firestore.rules` está versionada na `main`, mas a tentativa automatizada de publicação desta versão falhou antes de enviar as regras: a service account autenticou, porém recebeu HTTP 403 ao consultar `serviceusage.services.get` para `firestore.googleapis.com`. Portanto, não afirmar que esta revisão das regras foi publicada em produção até uma execução posterior terminar com sucesso. A publicação das regras não publica o aplicativo no Hosting e não comprova, por si só, os probes remotos.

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

**Conclusão:** as regras Firestore e a versão CUCS do aplicativo estão publicadas. A CUCS permanece sem aprovação operacional (`warning`) até que os controles remotos e cruzados tenham evidências reais. Testes aprovados no emulador não devem ser apresentados como aprovação de produção.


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

A revisão identificou que o workflow anterior publicava o Hosting, mas não executava o deploy das regras do Firestore. Isso permitia que o código e o arquivo `firestore.rules` versionado evoluíssem sem uma publicação automática correspondente. A branch `cucs/restore-firebase-rules-deploy-20261218` corrige essa lacuna: instala as dependências declaradas no `package.json` (`npm install`, pois o repositório ainda não possui lockfile), executa testes do núcleo e dos emuladores Auth/Firestore, autentica no Google Cloud usando o segredo de service account já utilizado no deploy e publica `firestore.rules` antes do Hosting. A mudança ainda depende de CI da branch, revisão/merge e execução bem-sucedida do workflow de produção; até lá, não afirmar que essa automação está ativa.

A publicação do Hosting e a publicação das regras são etapas distintas. O sucesso de uma não deve ser usado como evidência do sucesso da outra. O deploy só deve ocorrer depois dos testes de emulador; se a publicação das regras falhar, a etapa de Hosting não deve prosseguir.


## 12. Bloqueio IAM identificado no deploy de 18/12/2026

O workflow de produção nº 50352762025 concluiu a validação com sucesso (testes do núcleo CUCS e Auth/Firestore Emulators), autenticou no Google Cloud, mas falhou na etapa `Deploy Firestore security rules`. O Firebase CLI tentou verificar se `firestore.googleapis.com` está habilitado e recebeu HTTP 403 `Permission denied to get service` da API Service Usage. O Hosting foi corretamente ignorado porque as regras não foram publicadas.

**Causa confirmada:** a service account armazenada no segredo GitHub `FIREBASE_SERVICE_ACCOUNT_EDGASTOS_CD138` não tem permissão para consultar o estado dos serviços Google Cloud no projeto `edgastos-cd138`.

**Correção mínima necessária no Google Cloud Console (não conceder Owner/Editor):**
1. Identificar o e-mail da service account usada pelo segredo `FIREBASE_SERVICE_ACCOUNT_EDGASTOS_CD138` sem expor a chave JSON.
2. No projeto `edgastos-cd138`, abrir IAM e conceder a essa service account o papel **Service Usage Viewer** (`roles/serviceusage.serviceUsageViewer`), que permite consultar os serviços habilitados.
3. Confirmar que `firestore.googleapis.com` já está habilitado no projeto. Se não estiver, um administrador autorizado deve habilitá-lo; não ampliar automaticamente os privilégios da service account de deploy para administrar APIs.
4. Reexecutar o workflow **Deploy EdGastos to Firebase** na branch `main`. Exigir sucesso explícito em `Deploy Firestore security rules` e depois em `Deploy Firebase Hosting`.

A role Service Usage Viewer é deliberadamente menor que Service Usage Admin e não concede permissão para habilitar/desabilitar APIs. Se, após essa correção, o deploy avançar e apontar falta de permissão específica de publicação do Firestore, conceder somente a role mínima documentada para a operação de deploy de regras, após confirmar o erro exato.

**Evidência de estado:** CI do commit `84d2a954d27383b1d81b7618091cdfeec503ec99` passou; workflow de deploy nº 50352762025 falhou exclusivamente na etapa de publicação das regras por 403 Service Usage. O deploy de Hosting foi ignorado por segurança. A CUCS permanece pendente e não aprovada em produção até resolver IAM, publicar regras e executar probes reais com as duas sessões autorizadas.
