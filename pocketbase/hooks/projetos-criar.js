// DESATIVADO em 25/11 — substituído por projetos-criar-v2.js
//
// Motivo: a criação de projeto não aceitava sp_folder, então todo projeto criado pela
// tela nascia sem pasta do SharePoint e o consultor não conseguia anexar arquivo
// (achado P1 do stress test). A v2 aceita sp_folder na criação, com as mesmas guardas
// de caminho do projeto-editar.js.
//
// A rota POST /backend/v1/projects agora é registrada por projetos-criar-v2.js.
// Este arquivo fica inerte de propósito: deletar arquivo NÃO remove a rota já
// registrada no pod, e um arquivo vazio quebraria o carregamento dos hooks.
