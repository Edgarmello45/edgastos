# CUVI — Registro de decisões e execução

## Primeira etapa: ícone do aplicativo

**Status da decisão:** APROVADO PELO RESPONSÁVEL PELO PROJETO  
**Data do registro:** 19/12/2026  
**Escopo:** ícone que foi apresentado ao responsável e aprovado expressamente na conversa.

### Decisão vinculante

O ícone apresentado foi aprovado. Essa aprovação deve ser preservada como referência oficial. Não é permitido redesenhar, substituir, reinterpretar, alterar cores, proporções ou elementos sem autorização expressa do responsável pelo projeto.

Toda aprovação futura de etapa, tela, identidade visual, comportamento ou funcionalidade deve ser registrada no CUVI antes de ser considerada decisão oficial de projeto.

### Estado técnico verificado no repositório

Na branch `main` do repositório `Edgarmello45/edgastos` foram encontrados:

- `manifest.webmanifest`: já existe e declara o nome EdGastos e o modo standalone.
- `service-worker.js`: já existe e implementa instalação/cache básico.
- `index.html`: já referencia o manifesto e `/assets/app-icon.svg`.
- `assets/app-icon.svg`: existe, mas incorpora a imagem `edgastos-marca-oficial.png`.
- `js/app.js`: não foi encontrada nele a chamada de registro do service worker.

**Conclusão técnica:** há uma base PWA parcial no EdGastos, mas isso não comprova que a instalação esteja operacional. Também não foi possível confirmar, apenas pela inspeção do repositório, que o arquivo de ícone atualmente referenciado seja exatamente a arte aprovada nesta etapa.

### Critérios obrigatórios para concluir esta etapa

1. Obter e versionar o arquivo original exato do ícone aprovado, sem recriá-lo ou substituí-lo por aproximação.
2. Configurar os arquivos de ícone nos tamanhos e formatos exigidos pelos navegadores Android/PWA, preservando a arte aprovada.
3. Corrigir e validar o manifesto e as referências do HTML.
4. Garantir o registro do service worker em contexto seguro (HTTPS) e testar instalação, abertura standalone e atualização.
5. Publicar a versão de teste e validar no Android real.
6. Só marcar como concluído após confirmação de instalação e abertura no dispositivo.

### Regra de integridade

A aprovação visual não equivale a implementação, publicação ou instalação. Cada uma dessas fases deve ter evidência própria. Não declarar a etapa concluída enquanto os critérios acima não forem verificados.

---
Este arquivo registra a decisão aprovada e o diagnóstico inicial. Não altera a branch principal nem publica uma versão do aplicativo.


## Registro complementar: aprovação operacional do CUCS

**Status:** APROVADO PELO RESPONSÁVEL PELO PROJETO  
**Data da confirmação final:** 19/12/2026  
**Escopo:** conclusão da auditoria de segurança e validação cruzada entre a conta titular e a conta familiar autorizada.

### Evidências confirmadas na aplicação

- A conta titular concluiu a auditoria após o retorno da segunda conta.
- A segunda conta familiar leu e confirmou o registro temporário do desafio.
- A conta que iniciou o teste retornou e concluiu a confirmação.
- A aplicação exibiu: `CUCS: APROVADA — controles de segurança verificados.`
- Os quatro cenários de autorização Firestore apresentaram os resultados esperados: acesso próprio permitido, leitura de outra conta negada, acesso familiar permitido e leitura de outro grupo familiar negada.
- Diagnóstico técnico: `FIRESTORE_AUTHZ_PRIVATE_AND_HOUSEHOLD_OK`; `failed_assertions=none`; `case_errors={}`; `cleanup_error_codes=none`; `error_code=none`.

### Decisão

A aprovação operacional do CUCS está confirmada no escopo implementado. Não repetir a auditoria nem alterar as regras que passaram sem uma nova evidência concreta. Esta decisão não representa certificação externa nem garantia absoluta de segurança.

### Separação de escopos

A aprovação do CUCS não conclui a instalação PWA nem a etapa do ícone CUVI. O ícone original aprovado em 19/12/2026 continua sendo a referência visual obrigatória; seu arquivo binário original ainda precisa ser localizado e incorporado sem redesenho. A etapa técnica de instalação permanece em andamento.


### Atualização técnica do ícone — 19/12/2026

A arte aprovada foi recuperada da seção 14 do manual técnico de identidade visual e incorporada à branch `cuvi/primeira-etapa-icone-aprovado` em `assets/app-icon.svg`, como SVG auto-contido, sem depender de arquivo de imagem externo. O service worker recebeu a versão de cache `edgastos-shell-v2`.

**Implementação em branch:** commits `95c2a6029374ea81af92227171bc9f783ab308f3` e `5af34ece3e587ee6395e0fb52a731869b2f2e31e`.  
**Pendente:** validação da CI, publicação controlada no Hosting e confirmação visual no Samsung Android. A aprovação visual original permanece inalterada; esta atualização registra apenas a preparação técnica.


### Atualização da AT do ícone Android — 19/12/2026

- **Branch auditada:** `android/apk-primeira-compilacao`; commit `4ac04917958224706b7c8d5d2a7d02a68f711681`.
- **CI Android:** execução `50529773296` aprovada; geração de recursos nativos, build APK e etapa de inspeção do ícone dentro do APK concluídos com sucesso.
- **Inspeção do artefato:** APK contém ícones raster nas densidades Android, XML adaptativo, foreground e background. PNG extraído do APK mostra a arte EG, não um quadrado branco vazio.
- **Causa raiz corrigida:** o SVG aprovado usa WebP incorporado; o script passou a decodificar WebP e gerar os recursos Android corretamente.
- **Decisão CUVI preservada:** nenhuma alteração/reinterpretação da arte aprovada foi autorizada; o SVG continua apontando para a arte incorporada já registrada.
- **PENDENTE:** assinatura persistente de release, lockfile reprodutível e conferência visual no Samsung. A comparação entre dois APKs debug mostrou fingerprints diferentes; não tratar os APKs atuais como atualizações compatíveis.
- **Parecer:** geração/empacotamento do ícone APROVADOS tecnicamente; distribuição Android/atualização ainda PENDENTE. A aprovação visual original permanece inalterada e não é substituída por aprovação automática do CI.
