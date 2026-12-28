# Ultron List

Uma lista de supermercado elegante, rápida e instalável (PWA), com histórico local de listas.

## Recursos
- Criar, renomear, concluir e excluir listas.
- Adicionar produtos com quantidade, categoria e preço opcional.
- Marcar itens comprados, acompanhar progresso e total estimado.
- Biblioteca com todas as listas salvas e opção de reabrir/duplicar.
- Salvamento automático no navegador com `localStorage`; os dados permanecem após fechar ou atualizar o app no mesmo navegador/dispositivo.
- Instalação como aplicativo (PWA), com manifesto e service worker para acesso offline após a primeira visita.
- Layout responsivo, acessível e com tema azul-marinho, branco e dourado.
- Tela de rota não encontrada e tratamento de erros inesperados.

## Publicação no GitHub Pages
O workflow em `.github/workflows/deploy.yml` publica automaticamente o conteúdo da raiz sempre que houver push na branch `main`.
1. No GitHub, abra **Settings → Pages**.
2. Em **Build and deployment**, selecione **GitHub Actions** (se ainda não estiver selecionado).
3. Aguarde a execução do workflow **Deploy Ultron List** em **Actions**.
4. O endereço esperado é: https://wendelartur9-alt.github.io/Ultron-list/

## Persistência e privacidade
As listas são armazenadas localmente no navegador via `localStorage`. Não existe conta nem sincronização entre dispositivos. Limpar os dados do navegador ou usar outro navegador/dispositivo remove/não compartilha esse armazenamento. Exporte ou mantenha uma cópia antes de limpar os dados do navegador.

## Desenvolvimento
Não há etapa de build nem dependências: HTML, CSS e JavaScript nativos.
Abra `index.html` em um servidor local para testar o comportamento de PWA (por exemplo, Live Server). Service workers exigem HTTPS ou localhost.

## Estrutura
- `index.html` — estrutura e telas.
- `styles.css` — identidade visual e responsividade.
- `app.js` — listas, biblioteca, persistência e interações.
- `manifest.webmanifest` — metadados de instalação.
- `sw.js` — cache offline e atualização do shell.
- `404.html` — página personalizada de rota inexistente.
- `assets/` — ícones do aplicativo.
- `.github/workflows/deploy.yml` — publicação automática.

## Licença
Uso pessoal e educacional. Adicione uma licença explícita caso pretenda redistribuir o projeto.
