// Jornada e pesquisa — leitura e escrita administrativa.
//
// As coleções novas nasceram com todas as regras em null (só superusuário), que é o
// padrão seguro. Estas rotas dão acesso controlado:
//
//   GET  /backend/v1/jornada/{project_key}       — blocos do serviço + eventos publicados
//   GET  /backend/v1/jornada-modelo/{service_id} — modelo de blocos do tipo de serviço
//   GET  /backend/v1/pesquisa/{project_key}      — perguntas + respostas do projeto
//   POST /backend/v1/projetos/{key}/publicar     — publica um evento na jornada do cliente
//   POST /backend/v1/projetos/{key}/interlocutores — cadastra interlocutor
//   GET  /backend/v1/projetos/{key}/interlocutores — lista interlocutores
//   POST /backend/v1/projetos/{key}/portal       — cria/reemite o token do portal
//
// Todas exigem autenticação. Publicar, interlocutor e token: admin ou líder.
routerAdd(
  'GET',
  '/backend/v1/jornada/{key}',
  (e) => {
    if (e.hasSuperuserAuth()) return e.next()
    const auth = e.auth
    if (!auth) return e.unauthorizedError('Autenticação necessária.')

    const chave = (e.request.pathValue('key') || '').trim()
    let projeto = null
    try {
      projeto = $app.findFirstRecordByData('projects', 'project_key', chave)
    } catch (_) {
      return e.notFoundError('Projeto não encontrado.')
    }

    const papel = auth.getString('role')
    const podeGlobal = papel === 'admin' || papel === 'lider'
    if (!podeGlobal) {
      const v = $app.findRecordsByFilter(
        'project_members',
        'user_id = {:uid} && project_key = {:pk}',
        '-created',
        1,
        0,
        { uid: auth.id, pk: chave },
      )
      if (v.length === 0) return e.forbiddenError('Você não tem vínculo com este projeto.')
    }

    // blocos do tipo de serviço do projeto
    const servicoId = projeto.getString('service_type_id')
    const blocos = []
    try {
      const bs = $app.findRecordsByFilter(
        'jornada_blocos',
        'service_type_id = {:sid} && ativo = true',
        'ordem',
        50,
        0,
        { sid: servicoId },
      )
      for (const b of bs) {
        blocos.push({
          id: b.id,
          titulo: b.getString('titulo'),
          resumo: b.getString('resumo'),
          explicacao: b.getString('explicacao'),
          marcos: (b.getString('marcos') || '').split('|').filter(Boolean),
          ordem: b.getInt('ordem'),
          semana_inicio: b.getInt('semana_inicio'),
          semana_fim: b.getInt('semana_fim'),
        })
      }
    } catch (_) {}

    // eventos: TODOS para o interno (inclusive rascunho)
    const eventos = []
    try {
      const evs = $app.findRecordsByFilter(
        'jornada_eventos',
        'project_key = {:pk}',
        'data',
        200,
        0,
        { pk: chave },
      )
      for (const ev of evs) {
        eventos.push({
          id: ev.id,
          bloco_id: ev.getString('bloco_id'),
          tipo: ev.getString('tipo'),
          titulo: ev.getString('titulo'),
          descricao: ev.getString('descricao'),
          data: ev.getString('data'),
          publicado: ev.getBool('publicado'),
          arquivo_url: ev.getString('arquivo_url'),
          arquivo_nome: ev.getString('arquivo_nome'),
          responsavel_cliente: ev.getString('responsavel_cliente'),
          prazo_cliente: ev.getString('prazo_cliente'),
          publicado_por: ev.getString('publicado_por'),
          email_enviado_em: ev.getString('email_enviado_em'),
        })
      }
    } catch (_) {}

    let portal = null
    try {
      const p = $app.findFirstRecordByData('projeto_portal', 'project_key', chave)
      portal = {
        token: p.getString('token'),
        ativo: p.getBool('ativo'),
        acessos: p.getInt('acessos'),
        primeiro_acesso: p.getString('primeiro_acesso'),
      }
    } catch (_) {}

    return e.json(200, {
      project_key: chave,
      project_name: projeto.getString('name'),
      stage: projeto.getString('stage'),
      due_date: projeto.getString('due_date'),
      blocos: blocos,
      eventos: eventos,
      portal: portal,
    })
  },
  $apis.requireAuth(),
)

// ---------------------------------------------------------------- modelo por serviço
// GET /backend/v1/jornada-modelo/{service_id} — os blocos que aquele tipo de serviço tem.
// Serve para o gestor ver a jornada ANTES de criar o projeto, e para o portal do cliente
// montar a página sem depender de evento já publicado.
routerAdd(
  'GET',
  '/backend/v1/jornada-modelo/{service_id}',
  (e) => {
    if (e.hasSuperuserAuth()) return e.next()
    const auth = e.auth
    if (!auth) return e.unauthorizedError('Autenticação necessária.')

    const servicoId = (e.request.pathValue('service_id') || '').trim()
    if (!servicoId) throw new BadRequestError('Informe o tipo de serviço.')

    let nomeServico = ''
    try {
      nomeServico = $app.findRecordById('service_types', servicoId).getString('name')
    } catch (_) {
      return e.notFoundError('Tipo de serviço não encontrado.')
    }

    const blocos = []
    try {
      const bs = $app.findRecordsByFilter(
        'jornada_blocos',
        'service_type_id = {:sid} && ativo = true',
        'ordem',
        50,
        0,
        { sid: servicoId },
      )
      for (const b of bs) {
        blocos.push({
          id: b.id,
          titulo: b.getString('titulo'),
          resumo: b.getString('resumo'),
          explicacao: b.getString('explicacao'),
          marcos: (b.getString('marcos') || '').split('|').filter(Boolean),
          ordem: b.getInt('ordem'),
          semana_inicio: b.getInt('semana_inicio'),
          semana_fim: b.getInt('semana_fim'),
        })
      }
    } catch (errBloco) {
      console.log('jornada_blocos falhou: ' + String(errBloco))
    }

    const duracao = blocos.length ? Math.max(...blocos.map((b) => b.semana_fim || 0)) : 0

    return e.json(200, {
      service_type_id: servicoId,
      service_name: nomeServico,
      duracao_semanas: duracao,
      blocos: blocos,
    })
  },
  $apis.requireAuth(),
)

// ---------------------------------------------------------------- publicar evento
routerAdd(
  'POST',
  '/backend/v1/projetos/{key}/publicar',
  (e) => {
    if (e.hasSuperuserAuth()) return e.next()
    const auth = e.auth
    if (!auth) return e.unauthorizedError('Autenticação necessária.')
    if (!['admin', 'lider', 'consultor'].includes(auth.getString('role'))) {
      return e.forbiddenError('Somente quem conduz o projeto pode publicar na jornada.')
    }

    const chave = (e.request.pathValue('key') || '').trim()
    try {
      $app.findFirstRecordByData('projects', 'project_key', chave)
    } catch (_) {
      return e.notFoundError('Projeto não encontrado.')
    }

    const data = new DynamicModel({
      bloco_id: '',
      tipo: '',
      titulo: '',
      descricao: '',
      data: '',
      arquivo_url: '',
      arquivo_nome: '',
      responsavel_cliente: '',
      prazo_cliente: '',
      publicar: false,
    })
    e.bindBody(data)

    const titulo = (data.titulo || '').trim()
    if (titulo.length < 3) throw new BadRequestError('Título do evento é obrigatório.')

    const col = $app.findCollectionByNameOrId('jornada_eventos')
    const rec = new Record(col)
    rec.set('project_key', chave)
    if (data.bloco_id) rec.set('bloco_id', data.bloco_id)
    rec.set('tipo', (data.tipo || 'marco').trim())
    rec.set('titulo', titulo.slice(0, 200))
    rec.set('descricao', (data.descricao || '').slice(0, 3000))
    if (data.data) rec.set('data', String(data.data).replace('T', ' ').replace('Z', ''))
    if (data.arquivo_url) rec.set('arquivo_url', String(data.arquivo_url).slice(0, 500))
    if (data.arquivo_nome) rec.set('arquivo_nome', String(data.arquivo_nome).slice(0, 200))
    if (data.responsavel_cliente)
      rec.set('responsavel_cliente', String(data.responsavel_cliente).slice(0, 200))
    if (data.prazo_cliente)
      rec.set('prazo_cliente', String(data.prazo_cliente).replace('T', ' ').replace('Z', ''))
    rec.set('publicado', !!data.publicar)
    if (data.publicar) rec.set('publicado_por', auth.getString('email'))
    $app.save(rec)

    try {
      const auditCol = $app.findCollectionByNameOrId('audit_log')
      const log = new Record(auditCol)
      log.set('actor_id', auth.id)
      log.set('actor_email', auth.getString('email'))
      log.set('action', data.publicar ? 'jornada_publicada' : 'jornada_rascunho')
      log.set('project_key', chave)
      log.set('detail', titulo.slice(0, 200))
      $app.save(log)
    } catch (_) {}

    return e.json(201, { id: rec.id, publicado: rec.getBool('publicado') })
  },
  $apis.requireAuth(),
)

// ---------------------------------------------------------------- interlocutores
routerAdd(
  'POST',
  '/backend/v1/projetos/{key}/interlocutores',
  (e) => {
    if (e.hasSuperuserAuth()) return e.next()
    const auth = e.auth
    if (!auth) return e.unauthorizedError('Autenticação necessária.')
    if (!['admin', 'lider'].includes(auth.getString('role'))) {
      return e.forbiddenError('Somente administrador ou líder cadastram interlocutores.')
    }
    const chave = (e.request.pathValue('key') || '').trim()

    const data = new DynamicModel({ nome: '', email: '', papel: '', recebe_email: true })
    e.bindBody(data)
    const nome = (data.nome || '').trim()
    const email = (data.email || '').trim().toLowerCase()
    if (nome.length < 2) throw new BadRequestError('Nome do interlocutor é obrigatório.')
    if (email.indexOf('@') < 1) throw new BadRequestError('E-mail inválido.')

    const col = $app.findCollectionByNameOrId('projeto_interlocutores')
    const rec = new Record(col)
    rec.set('project_key', chave)
    rec.set('nome', nome.slice(0, 150))
    rec.set('email', email.slice(0, 200))
    rec.set('papel', (data.papel || '').slice(0, 100))
    rec.set('recebe_email', data.recebe_email !== false)
    rec.set('acessos', 0)
    $app.save(rec)
    return e.json(201, { id: rec.id, nome: nome, email: email })
  },
  $apis.requireAuth(),
)

routerAdd(
  'GET',
  '/backend/v1/projetos/{key}/interlocutores',
  (e) => {
    if (e.hasSuperuserAuth()) return e.next()
    const auth = e.auth
    if (!auth) return e.unauthorizedError('Autenticação necessária.')
    const chave = (e.request.pathValue('key') || '').trim()
    let regs = []
    try {
      regs = $app.findRecordsByFilter(
        'projeto_interlocutores',
        'project_key = {:pk}',
        '-id',
        50,
        0,
        {
          pk: chave,
        },
      )
    } catch (errInter) {
      console.log('interlocutores falhou: ' + String(errInter))
    }
    const items = []
    for (const r of regs) {
      items.push({
        id: r.id,
        nome: r.getString('nome'),
        email: r.getString('email'),
        papel: r.getString('papel'),
        recebe_email: r.getBool('recebe_email'),
        acessos: r.getInt('acessos'),
        ultimo_acesso: r.getString('ultimo_acesso'),
      })
    }
    return e.json(200, { items: items, total: items.length })
  },
  $apis.requireAuth(),
)

// ---------------------------------------------------------------- token do portal
routerAdd(
  'POST',
  '/backend/v1/projetos/{key}/portal',
  (e) => {
    if (e.hasSuperuserAuth()) return e.next()
    const auth = e.auth
    if (!auth) return e.unauthorizedError('Autenticação necessária.')
    if (!['admin', 'lider'].includes(auth.getString('role'))) {
      return e.forbiddenError('Somente administrador ou líder liberam o portal do cliente.')
    }
    const chave = (e.request.pathValue('key') || '').trim()
    try {
      $app.findFirstRecordByData('projects', 'project_key', chave)
    } catch (_) {
      return e.notFoundError('Projeto não encontrado.')
    }

    // reusa o token existente (para o link não mudar a cada clique)
    let rec = null
    try {
      rec = $app.findFirstRecordByData('projeto_portal', 'project_key', chave)
    } catch (_) {
      rec = null
    }
    let token = ''
    if (rec) {
      token = rec.getString('token')
      rec.set('ativo', true)
      $app.save(rec)
    } else {
      token = $security.randomString(40)
      const col = $app.findCollectionByNameOrId('projeto_portal')
      rec = new Record(col)
      rec.set('project_key', chave)
      rec.set('token', token)
      rec.set('ativo', true)
      rec.set('acessos', 0)
      $app.save(rec)
    }

    try {
      const auditCol = $app.findCollectionByNameOrId('audit_log')
      const log = new Record(auditCol)
      log.set('actor_id', auth.id)
      log.set('actor_email', auth.getString('email'))
      log.set('action', 'portal_liberado')
      log.set('project_key', chave)
      log.set('detail', 'token do portal ativo')
      $app.save(log)
    } catch (_) {}

    return e.json(200, { token: token, link: '/p/' + token, ativo: true })
  },
  $apis.requireAuth(),
)

// ---------------------------------------------------------------- pesquisa
routerAdd(
  'GET',
  '/backend/v1/pesquisa/{key}',
  (e) => {
    if (e.hasSuperuserAuth()) return e.next()
    const auth = e.auth
    if (!auth) return e.unauthorizedError('Autenticação necessária.')
    const chave = (e.request.pathValue('key') || '').trim()

    let perguntas = []
    try {
      const ps = $app.findRecordsByFilter('pesquisa_perguntas', 'ativa = true', 'ordem', 100, 0)
      for (const p of ps) {
        perguntas.push({
          id: p.id,
          pergunta: p.getString('pergunta'),
          ajuda: p.getString('ajuda'),
          momento: p.getString('momento') || 'abertura',
          tipo: p.getString('tipo') || 'texto',
          opcoes: (p.getString('opcoes') || '').split('|').filter(Boolean),
          ordem: p.getInt('ordem'),
          obrigatoria: p.getBool('obrigatoria'),
        })
      }
    } catch (_) {}

    // ATENÇÃO: não engolir o erro. Um catch vazio aqui já escondeu defeito real:
    // ordenar por campo inexistente devolvia lista vazia com o dado gravado no banco.
    // Ordena por -id, que existe em qualquer coleção.
    let respostas = []
    try {
      const rs = $app.findRecordsByFilter(
        'pesquisa_respostas',
        'project_key = {:pk}',
        '-id',
        200,
        0,
        {
          pk: chave,
        },
      )
      for (const r of rs) {
        respostas.push({
          id: r.id,
          pergunta_id: r.getString('pergunta_id'),
          momento: r.getString('momento'),
          resposta_texto: r.getString('resposta_texto'),
          resposta_escala: r.getInt('resposta_escala'),
          respondido_por: r.getString('respondido_por'),
        })
      }
    } catch (errResposta) {
      console.log('pesquisa_respostas falhou: ' + String(errResposta))
    }

    return e.json(200, { perguntas: perguntas, respostas: respostas })
  },
  $apis.requireAuth(),
)

routerAdd(
  'POST',
  '/backend/v1/pesquisa/{key}',
  (e) => {
    if (e.hasSuperuserAuth()) return e.next()
    const auth = e.auth
    if (!auth) return e.unauthorizedError('Autenticação necessária.')
    const chave = (e.request.pathValue('key') || '').trim()

    // O corpo chega com `respostas` como ARRAY JSON. DynamicModel não desserializa
    // array em campo string (o bind falha antes de chegar aqui), então lemos o corpo
    // cru e extraímos os campos manualmente.
    let corpo = {}
    try {
      corpo = e.requestInfo().body || {}
    } catch (_) {
      corpo = {}
    }
    const momento = String(corpo.momento || 'abertura').trim()
    const respondidoPor = String(corpo.respondido_por || auth.getString('email'))

    let lista = corpo.respostas
    if (typeof lista === 'string') {
      try {
        lista = JSON.parse(lista)
      } catch (_) {
        throw new BadRequestError('Respostas inválidas.')
      }
    }
    if (!Array.isArray(lista) || lista.length === 0) {
      throw new BadRequestError('Nenhuma resposta enviada.')
    }

    const col = $app.findCollectionByNameOrId('pesquisa_respostas')
    let gravadas = 0
    for (const r of lista) {
      if (!r || !r.pergunta_id) continue
      const rec = new Record(col)
      rec.set('project_key', chave)
      rec.set('pergunta_id', String(r.pergunta_id))
      rec.set('momento', momento)
      if (r.resposta_texto) rec.set('resposta_texto', String(r.resposta_texto).slice(0, 2000))
      if (typeof r.resposta_escala === 'number') rec.set('resposta_escala', r.resposta_escala)
      rec.set('respondido_por', respondidoPor.slice(0, 200))
      $app.save(rec)
      gravadas++
    }

    try {
      const auditCol = $app.findCollectionByNameOrId('audit_log')
      const log = new Record(auditCol)
      log.set('actor_id', auth.id)
      log.set('actor_email', auth.getString('email'))
      log.set('action', 'pesquisa_respondida')
      log.set('project_key', chave)
      log.set('detail', momento + ': ' + gravadas + ' respostas')
      $app.save(log)
    } catch (_) {}

    return e.json(201, { gravadas: gravadas, momento: momento })
  },
  $apis.requireAuth(),
)
