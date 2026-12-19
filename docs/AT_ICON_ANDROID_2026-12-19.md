# AT — Auditoria técnica do ícone Android
**Data:** 19/12/2026  
**Repositório:** Edgarmello45/edgastos  
**Branch auditada:** `android/apk-primeira-compilacao`  
**Commit auditado:** `4ac04917958224706b7c8d5d2a7d02a68f711681`  
**Application ID esperado:** `com.edgastos.app`

## 1. Escopo e evidências
- Workflow Android APK: execução `50529773296`, concluída com sucesso.
- Preparação do bundle e da arte: sucesso.
- Geração do projeto Android/Capacitor: sucesso.
- Geração de ícones nativos: sucesso.
- Sincronização Capacitor: sucesso.
- Compilação `assembleDebug`: sucesso.
- Etapa automatizada **Audit launcher icon inside final APK**: sucesso.
- Artefato produzido: `EdGastos-Android-debug.zip`, contendo `app-debug.apk` (6.503.403 bytes no ZIP de artefato; APK interno com 6.890.719 bytes).
- SHA-256 do ZIP: `cb94c03e43b08dd705f45d1c33e4676d43222cfe68c1a6ce8895548cb9ad78c3`.

## 2. Verificações executadas no APK baixado
- Recursos `mipmap` do ícone presentes nas densidades ldpi, mdpi, hdpi, xhdpi, xxhdpi e xxxhdpi.
- XML de ícone adaptativo presente em `res/mipmap-anydpi-v26/ic_launcher.xml`.
- Recursos de foreground e background presentes.
- PNG launcher xxxhdpi extraído do APK: 192×192, RGBA, com variação de pixels e arte EG visível; não é um quadrado branco vazio.
- O verificador executado no CI confirma o pacote `com.edgastos.app`, a referência do ícone no manifesto e a presença dos recursos raster/adaptativos.

## 3. Causa raiz e correção validada
A arte aprovada em `assets/app-icon.svg` contém uma imagem WebP em data URI. A preparação anterior aceitava somente PNG e não conseguia rasterizar corretamente essa origem, levando à geração/empacotamento de ícone inválido ou branco. O script atual `scripts/prepare-android.mjs` aceita PNG/WebP/JPEG, decodifica a arte incorporada e gera os arquivos quadrados de ícone legado, foreground transparente, background e splash. O fluxo nativo então gera e empacota os recursos Android. A compilação mais recente e o teste dentro do APK passaram.

## 4. Achado adicional — atualização entre versões
A auditoria comparou o certificado do APK de uma execução anterior (`50518867070`) com o certificado do APK atual (`50529773296`). Ambos são certificados Android Debug, mas os fingerprints SHA-256 são diferentes:
- APK anterior: `FA:6E:F7:14:FF:74:29:A4:C6:9A:4E:95:89:00:58:93:E0:84:AE:FE:07:90:54:68:98:55:F8:F8:B5:B0:56:8A`
- APK atual: `19:18:D8:E5:B1:AB:DB:38:36:2E:6C:CA:FD:B7:3C:36:F4:FD:E4:07:B7:F9:A7:0A:EB:63:10:29:97:88:40:BC`

**Consequência:** APKs debug assinados por runners efêmeros não garantem atualização sobre a instalação anterior. Não distribuir este APK como atualização compatível. A chave de assinatura persistente de release ainda precisa ser criada/guardada pelo responsável e configurada como segredo do GitHub Actions; depois disso, gerar APK release e validar a continuidade de assinatura.

## 5. Pendências para encerramento integral da etapa Android
1. Configurar keystore de release persistente e os segredos necessários no GitHub Actions (sem versionar a chave no repositório).
2. Adicionar/confirmar lockfile de dependências para builds reproduzíveis; atualmente `package-lock.json` não existe nesta branch.
3. Gerar APK release assinado com a chave persistente.
4. Conferir fingerprint idêntico entre builds consecutivos e testar atualização sem desinstalar.
5. Confirmar visualmente o ícone na tela inicial do Samsung e o funcionamento do app instalado.

## 6. Parecer da AT
**APROVADO:** correção da geração/empacotamento da arte do ícone no APK de CI; o APK baixado contém recursos launcher raster e adaptativos e não contém o ícone branco vazio.

**AINDA PENDENTE:** liberação como atualização instalável, assinatura persistente, reprodutibilidade do build e confirmação visual no aparelho. Portanto, a etapa de distribuição Android não está encerrada e este artefato debug não deve ser apresentado como APK final de atualização.

**Regra:** preservar `com.edgastos.app`, não desinstalar uma instalação válida para contornar divergência de assinatura e não avançar para distribuição até a assinatura persistente e o teste de atualização passarem.
