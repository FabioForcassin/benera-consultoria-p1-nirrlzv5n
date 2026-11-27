// Diagnóstico temporário do filtro de pesquisa_respostas. Remover depois de usar.
routerAdd(
  'GET',
  '/backend/v1/debug/pesquisa-respostas',
  (e) => {
    const auth = e.auth
    if (!auth) return e.unauthorizedError('Autenticação necessária.')

    let todos = []
    let erroTodos = ''
    try {
      todos = $app.findRecordsByFilter('pesquisa_respostas', 'id != ""', '-created', 50, 0)
    } catch (err) {
      erroTodos = String(err)
    }

    const filtrados = []
    let erroFiltro = ''
    try {
      const f = $app.findRecordsByFilter(
        'pesquisa_respostas',
        'project_key = {:pk}',
        '-created',
        50,
        0,
        { pk: 'STARIAN-001' },
      )
      for (const r of f) {
        filtrados.push(r.getString('project_key') + '|' + r.getString('momento'))
      }
    } catch (err) {
      erroFiltro = String(err)
    }

    const amostra = []
    for (const r of todos.slice(0, 5)) {
      amostra.push({
        project_key: r.getString('project_key'),
        momento: r.getString('momento'),
        texto: r.getString('resposta_texto').slice(0, 40),
      })
    }

    return e.json(200, {
      total: todos.length,
      filtrados: filtrados.length,
      listaFiltrada: filtrados,
      amostra: amostra,
      erroTodos: erroTodos,
      erroFiltro: erroFiltro,
    })
  },
  $apis.requireAuth(),
)
