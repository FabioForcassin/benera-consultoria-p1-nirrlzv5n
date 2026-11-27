// 0030 — Pesquisa de objetivos (abertura e fechamento) por projeto.
//
// Por que existe: hoje o projeto começa sem registro do que o cliente esperava. No fim,
// ninguém consegue comparar "o que ele pediu" com "o que foi entregue" — a calibração
// fica na memória de quem falou com ele. Esta coleção guarda a expectativa declarada
// NO KICKOFF e a resposta de fechamento, para comparar lado a lado e alimentar NPS.
//
// Duas coleções novas (coleção nova persiste; campo em coleção existente não):
//   pesquisa_perguntas  — o roteiro, configurável por tipo de serviço
//   pesquisa_respostas  — a resposta de um projeto, em um momento
migrate(
  (app) => {
    // ---------------------------------------------- perguntas
    let colPerg = null
    try {
      colPerg = app.findCollectionByNameOrId('pesquisa_perguntas')
    } catch (_) {
      colPerg = new Collection({
        name: 'pesquisa_perguntas',
        type: 'base',
        listRule: null,
        viewRule: null,
        createRule: null,
        updateRule: null,
        deleteRule: null,
      })
      colPerg.fields.add(new TextField({ name: 'pergunta', required: true, max: 300 }))
      colPerg.fields.add(new TextField({ name: 'ajuda', max: 300 }))
      colPerg.fields.add(
        new TextField({ name: 'momento', max: 20 }), // abertura | fechamento | ambos
      )
      colPerg.fields.add(
        new SelectField({
          name: 'tipo',
          maxSelect: 1,
          values: ['texto', 'escala', 'opcao'],
        }),
      )
      colPerg.fields.add(new TextField({ name: 'opcoes', max: 500 })) // separadas por |
      colPerg.fields.add(new NumberField({ name: 'ordem' }))
      colPerg.fields.add(new BoolField({ name: 'obrigatoria' }))
      colPerg.fields.add(new BoolField({ name: 'ativa' }))
      // vazio = vale para todos os tipos de serviço
      colPerg.fields.add(
        new RelationField({
          name: 'service_type_id',
          maxSelect: 1,
          collectionId: app.findCollectionByNameOrId('service_types').id,
          cascadeDelete: false,
        }),
      )
      app.save(colPerg)
    }

    // ---------------------------------------------- respostas
    let colResp = null
    try {
      colResp = app.findCollectionByNameOrId('pesquisa_respostas')
    } catch (_) {
      colResp = new Collection({
        name: 'pesquisa_respostas',
        type: 'base',
        listRule: null,
        viewRule: null,
        createRule: null,
        updateRule: null,
        deleteRule: null,
      })
      colResp.fields.add(new TextField({ name: 'project_key', required: true, max: 100 }))
      colResp.fields.add(
        new RelationField({
          name: 'pergunta_id',
          maxSelect: 1,
          collectionId: colPerg.id,
          cascadeDelete: true,
        }),
      )
      colResp.fields.add(new TextField({ name: 'momento', max: 20 })) // abertura | fechamento
      colResp.fields.add(new TextField({ name: 'resposta_texto', max: 2000 }))
      colResp.fields.add(new NumberField({ name: 'resposta_escala' }))
      colResp.fields.add(new TextField({ name: 'respondido_por', max: 200 }))
      colResp.fields.add(new TextField({ name: 'papel_interlocutor', max: 100 }))
      app.save(colResp)
    }

    // ---------------------------------------------- roteiro padrão de abertura
    // Só semeia se a coleção estiver vazia (idempotente em re-execução).
    const existentes = app.findRecordsByFilter('pesquisa_perguntas', 'id != ""', 'ordem', 50, 0)
    if (existentes.length === 0) {
      const padrao = [
        {
          pergunta: 'O que motivou a empresa a buscar este projeto agora?',
          ajuda: 'O gatilho real. Se houver mais de um, liste em ordem de importância.',
          tipo: 'texto',
          ordem: 1,
        },
        {
          pergunta: 'O que precisa ter mudado quando o projeto terminar?',
          ajuda: 'Descreva a mudança concreta que você quer ver na prática, não o documento.',
          tipo: 'texto',
          ordem: 2,
        },
        {
          pergunta: 'Como você vai saber que valeu o investimento?',
          ajuda: 'O critério que você usaria para dizer: "isso funcionou".',
          tipo: 'texto',
          ordem: 3,
        },
        {
          pergunta: 'Quais são os três principais riscos para este projeto dar certo?',
          ajuda: 'Inclua riscos internos: tempo do time, dados indisponíveis, decisão travada.',
          tipo: 'texto',
          ordem: 4,
        },
        {
          pergunta: 'Quem precisa estar envolvido para o projeto andar?',
          ajuda: 'Nome e papel. Quem pode aprovar, quem fornece dado, quem pode travar.',
          tipo: 'texto',
          ordem: 5,
        },
        {
          pergunta: 'O que você espera da nossa relação de trabalho?',
          ajuda: 'Cadência, canal, nível de detalhe, o que te incomoda em consultoria.',
          tipo: 'texto',
          ordem: 6,
        },
      ]
      for (const p of padrao) {
        const rec = new Record(colPerg)
        rec.set('pergunta', p.pergunta)
        rec.set('ajuda', p.ajuda)
        rec.set('tipo', p.tipo)
        rec.set('momento', 'abertura')
        rec.set('ordem', p.ordem)
        rec.set('obrigatoria', p.ordem <= 3)
        rec.set('ativa', true)
        app.save(rec)
      }

      // Pergunta de fechamento: a mesma régua, olhando para trás.
      const fechamento = [
        {
          pergunta: 'Voltando ao que você declarou no início: aquilo foi atendido?',
          ajuda: 'Compare com a resposta da abertura, que aparece logo acima.',
          tipo: 'escala',
          ordem: 101,
        },
        {
          pergunta: 'O que ficou abaixo do que você esperava?',
          ajuda: 'Seja direto. É esta resposta que corrige o próximo projeto.',
          tipo: 'texto',
          ordem: 102,
        },
        {
          pergunta: 'O que superou a expectativa?',
          ajuda: 'O que devemos repetir sem falta.',
          tipo: 'texto',
          ordem: 103,
        },
      ]
      for (const p of fechamento) {
        const rec = new Record(colPerg)
        rec.set('pergunta', p.pergunta)
        rec.set('ajuda', p.ajuda)
        rec.set('tipo', p.tipo)
        rec.set('momento', 'fechamento')
        rec.set('ordem', p.ordem)
        rec.set('obrigatoria', p.ordem === 101)
        rec.set('ativa', true)
        app.save(rec)
      }
    }
  },
  (app) => {
    try {
      app.delete(app.findCollectionByNameOrId('pesquisa_respostas'))
    } catch (_) {}
    try {
      app.delete(app.findCollectionByNameOrId('pesquisa_perguntas'))
    } catch (_) {}
  },
)
