// DESATIVADO em 25/11 — substituído por convite-criar-v2.js
//
// Motivo: o token do convite era gerado, gravado apenas como hash e nunca devolvido
// nem enviado por e-mail, o que tornava a ativação impossível (achado P0 do stress
// test de 17/11). A v2 devolve o token uma única vez na resposta.
//
// A rota POST /backend/v1/invites agora é registrada por convite-criar-v2.js.
// Este arquivo fica inerte de propósito: deletar arquivo NÃO remove a rota já
// registrada no pod, e um arquivo vazio quebraria o carregamento dos hooks.
