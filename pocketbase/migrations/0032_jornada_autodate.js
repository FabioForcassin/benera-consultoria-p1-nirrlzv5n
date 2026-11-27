// 0032 — Acrescenta os campos de sistema que faltaram nas coleções da jornada.
//
// Causa: ao criar as coleções por migration com `new Collection({...})`, o PocketBase
// NÃO inclui os campos automáticos `created`/`updated`. Consequência encontrada em
// teste: qualquer `sort=-created` falha com "invalid sort field", e como o hook
// engolia o erro, a lista vinha vazia — o dado estava gravado e não aparecia.
//
// Aqui os campos são adicionados com verificação para poder rodar duas vezes.
migrate(
  (app) => {
    const alvos = [
      'jornada_blocos',
      'jornada_eventos',
      'projeto_interlocutores',
      'projeto_portal',
      'pesquisa_perguntas',
      'pesquisa_respostas',
    ]
    for (const nome of alvos) {
      let col = null
      try {
        col = app.findCollectionByNameOrId(nome)
      } catch (_) {
        continue
      }
      let temCreated = false
      let temUpdated = false
      for (const f of col.fields) {
        if (f.name === 'created') temCreated = true
        if (f.name === 'updated') temUpdated = true
      }
      if (!temCreated) col.fields.add(new AutodateField({ name: 'created', onCreate: true }))
      if (!temUpdated)
        col.fields.add(new AutodateField({ name: 'updated', onCreate: true, onUpdate: true }))
      app.save(col)
    }
  },
  (app) => {
    // Sem rollback destrutivo: remover created/updated quebraria os registros existentes.
  },
)
