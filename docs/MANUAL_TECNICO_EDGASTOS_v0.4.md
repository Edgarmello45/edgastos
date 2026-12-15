# EdGastos — Manual Técnico

**Versão:** 0.4  
**Data de revisão:** 15/12/2026  
**Repositório:** `Edgarmello45/edgastos`  
**Branch de referência:** `main`

## 1. Objetivo e escopo

O EdGastos é um aplicativo de controle financeiro pessoal, de uso individual. A aplicação está organizada por áreas independentes, com painel inicial e módulos de serviços. A identidade visual aprovada deve ser preservada; a marca de referência no repositório é `assets/edgastos-marca-oficial.png`.

## 2. Estado técnico verificado

| Componente | Estado observado |
|---|---|
| Tela de login | Estrutura HTML e estilos presentes |
| Firebase Authentication | Integração por e-mail/senha presente em `js/firebase.js` e `js/app.js` |
| Painel principal | Estrutura de áreas presente |
| Módulo Uber | Registro de jornada e cálculo bruto/km/hora implementados |
| Persistência Uber | Atualmente usa `localStorage` do navegador; não é sincronizada com Firebase |
| Outras áreas | Ainda exibem aviso de que serão configuradas |
| Firebase Hosting | Configuração e workflow presentes |
| Publicação automática | Bloqueada pela ausência da credencial de serviço no GitHub Actions |

Este documento registra o estado encontrado no código; não representa certificação de segurança nem validação de produção.

## 3. Central unificada de checagem

Adotar uma central única de validação antes de liberar telas, gravações ou operações sensíveis. A central deverá retornar um resultado padronizado, com estado, código e mensagem compreensível, sem expor segredos.

Verificações mínimas propostas:

1. **Configuração:** confirmar que a configuração necessária existe e está completa antes de inicializar serviços.
2. **Autenticação:** confirmar sessão válida antes de exibir dados pessoais.
3. **Autorização:** validar que o usuário autenticado só acessa os próprios registros.
4. **Integridade:** validar datas, horários, quilometragem e valores antes de salvar.
5. **Persistência:** confirmar gravação bem-sucedida e tratar falhas sem apagar dados.
6. **Conectividade:** distinguir indisponibilidade de rede de falha de autenticação ou permissão.
7. **Publicação:** verificar credenciais e resultado do workflow antes de considerar uma versão publicada.

A central deverá ser implementada em código compartilhado e chamada pelos módulos; por enquanto, é uma diretriz documentada, não uma funcionalidade já entregue.

## 4. Segurança e proteção de dados

- Não colocar chaves privadas, JSON de conta de serviço, tokens ou senhas no repositório, no código do navegador ou em mensagens de chat.
- A configuração Firebase usada no cliente contém identificadores de projeto e uma API key de aplicação. Essa API key não substitui autenticação nem regras de autorização; deve ter restrições apropriadas no Google Cloud/Firebase.
- Ativar e revisar as regras do Firebase (Firestore/Storage, caso sejam utilizados) para negar acesso por padrão e permitir somente os dados pertencentes ao usuário autenticado.
- Não considerar `localStorage` um banco seguro ou sincronizado. O histórico Uber atual fica restrito ao navegador/dispositivo e pode ser perdido ao limpar os dados locais.
- Antes de migrar o histórico para Firestore, definir esquema, regras de segurança, validação e estratégia de backup.
- Mensagens de erro para o usuário devem ser claras, mas não revelar detalhes internos, credenciais ou informações de outros usuários.

## 5. Histórico dos obstáculos e medidas preventivas

### 5.1 Erro 403 / falha de publicação

O histórico de execução do GitHub Actions de 15/12/2026 apresentou:

`No credentials found. Provide the firebaseServiceAccount input or authenticate beforehand`

A execução concluiu o checkout do repositório, mas falhou na etapa de publicação do Firebase Hosting. O workflow espera o secret:

`FIREBASE_SERVICE_ACCOUNT_EDGASTOS_CD138`

**Medida corretiva necessária:** criar/confirmar no GitHub Actions o secret com esse nome e seu conteúdo JSON válido, gerado para a conta de serviço apropriada do projeto Firebase. A chave deve ser inserida diretamente nas configurações de Secrets do repositório, nunca em arquivo versionado ou neste chat. Depois, executar novamente o workflow e conferir o resultado.

**Prevenção:** incluir verificação prévia de presença da credencial, registrar mensagens de erro acionáveis e conferir o resultado do deploy antes de anunciar publicação concluída. A existência do secret não deve ser presumida apenas porque o workflow está no repositório.

### 5.2 Diferenças de interface e dificuldade de configuração

As instruções devem corresponder à interface atualmente exibida ao usuário e ser divididas em etapas curtas. Quando uma etapa depender de credencial privada ou acesso ao computador, interromper a execução remota e orientar o usuário sem solicitar que compartilhe segredos.

### 5.3 Identidade visual divergente

A marca oficial aprovada deve ser reutilizada a partir do arquivo de referência do projeto. Não recriar, substituir ou publicar uma alternativa de logo sem aprovação expressa. Conferir o caminho e o nome do arquivo antes de cada atualização de tela.

## 6. Critérios mínimos antes de considerar uma versão pronta

- Login e logout testados com conta autorizada.
- Rotas/telas protegidas por sessão.
- Regras de banco e armazenamento revisadas e testadas com acesso permitido e negado.
- Validação dos dados de cada módulo.
- Persistência confirmada após recarregar a aplicação e em outro dispositivo, quando sincronização for requisito.
- Testes de falha de rede, sessão expirada e permissão negada.
- Workflow de publicação concluído com sucesso.
- Conferência visual em celular usando a marca oficial e o manual visual aprovado.

## 7. Pendências atuais

1. Configurar o secret de serviço do Firebase no GitHub Actions e repetir a publicação.
2. Confirmar a configuração final do Firebase Authentication e testar o fluxo real de cadastro/login.
3. Definir e implementar a persistência segura do módulo Uber no Firebase; atualmente o histórico está apenas no armazenamento local.
4. Implementar os módulos ainda pendentes do painel.
5. Implementar a central unificada de checagem descrita na seção 3.
6. Executar os testes de segurança e aceitação antes de uso com dados financeiros reais.
