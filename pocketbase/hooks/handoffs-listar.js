// Handoffs — LISTAR os bloqueios/passagens de bastão abertos de um projeto.
// GET /backend/v1/projects/{key}/handoffs
//
// Antes só existia o POST: o bloqueio era criado com 201 e não havia como consultá-lo
// (a rota de leitura não existia, respondia 404). O bloqueio ficava só na auditoria e
// ninguém conseguia responder "quais estão abertos neste projeto" (achado P1 do
// stress test de 17/11).
//
// Permissão: admin e líder veem qualquer projeto; consultor e revisor veem os projetos
// em que têm vínculo. Sem vínculo = 403 auditado (mesmo padrão das demais rotas).
routerAdd(
  'GET',
  '/backend/v1/projects/{key}/handoffs',
  (e) => {
    if (e.hasSuperuserAuth()) return e.next()
    const auth = e.auth
    if (!auth) return e.unauthorizedError('Autenticação necessária.')

    const chave = (e.request.pathValue('key') || '').trim()
    if (!chave) throw new BadRequestError('Informe a chave do projeto.')

    // projeto precisa existir
    let projeto = null
    try {
      projeto = $app.findFirstRecordByData('projects', 'project_key', chave)
    } catch (_) {
      return e.notFoundError('Projeto não encontrado.')
    }

    const papel = auth.getString('role')
    const podeGlobal = papel === 'admin' || papel === 'lider'

    if (!podeGlobal) {
      const vinculos = $app.findRecordsByFilter(
        'project_members',
        'user_id = {:uid} && project_key = {:pk}',
        '-created',
        1,
        0,
        { uid: auth.id, pk: chave },
      )
      if (vinculos.length === 0) {
        try {
          const auditCol = $app.findCollectionByNameOrId('audit_log')
          const log = new Record(auditCol)
          log.set('actor_id', auth.id)
          log.set('actor_email', auth.getString('email'))
          log.set('action', 'access_denied')
          log.set('project_key', chave)
          log.set('detail', 'listar handoffs sem vínculo ao projeto')
          $app.save(log)
        } catch (_) {}
        return e.forbiddenError('Você não tem vínculo com este projeto.')
      }
    }

    let registros = []
    try {
      registros = $app.findRecordsByFilter('handoffs', 'project_key = {:pk}', '-created', 200, 0, {
        pk: chave,
      })
    } catch (_) {
      registros = []
    }

    const itens = []
    const abertos = []
    for (const h of registros) {
      const item = {
        id: h.id,
        handoff_key: h.getString('handoff_key'),
        motivo: h.getString('motivo'),
        status: h.getString('status'),
        task_id: h.getString('task_id'),
        created: h.getString('created'),
      }
      itens.push(item)
      const st = (item.status || '').toLowerCase()
      if (st !== 'resolvido' && st !== 'concluido' && st !== 'fechado') abertos.push(item)
    }

    return e.json(200, {
      project_key: chave,
      project_name: projeto.getString('name'),
      total: itens.length,
      abertos: abertos.length,
      items: itens,
    })
  },
  $apis.requireAuth(),
)
