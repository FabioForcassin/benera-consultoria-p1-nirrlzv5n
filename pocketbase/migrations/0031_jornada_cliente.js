// 0031 — Jornada do cliente: blocos por tipo de serviço e eventos publicados.
//
// Decisão de arquitetura (27/11): o portal do cliente NÃO lê a tabela de tarefas.
// Ele lê `jornada_eventos`, que só recebe o que o consultor publicar. Nada interno
// escapa porque nunca esteve lá — é a diferença entre filtrar e não existir.
//
//   jornada_blocos   — os grandes marcos do tipo de serviço (Kick-off, Diagnóstico,
//                      Desenho, Implantação), com o texto que o cliente lê ao abrir
//   jornada_eventos  — o que aconteceu/acontecerá dentro de um bloco de um projeto:
//                      reunião, documento recebido, entrega, ação do cliente
migrate(
  (app) => {
    const colServiceTypes = app.findCollectionByNameOrId('service_types')

    // ---------------------------------------------- blocos (modelo por serviço)
    let colBlocos = null
    try {
      colBlocos = app.findCollectionByNameOrId('jornada_blocos')
    } catch (_) {
      colBlocos = new Collection({
        name: 'jornada_blocos',
        type: 'base',
        listRule: null,
        viewRule: null,
        createRule: null,
        updateRule: null,
        deleteRule: null,
      })
      colBlocos.fields.add(
        new RelationField({
          name: 'service_type_id',
          maxSelect: 1,
          collectionId: colServiceTypes.id,
          cascadeDelete: true,
        }),
      )
      colBlocos.fields.add(new TextField({ name: 'titulo', required: true, max: 120 }))
      colBlocos.fields.add(new TextField({ name: 'resumo', max: 300 }))
      // o texto que abre quando o cliente clica no bloco
      colBlocos.fields.add(new TextField({ name: 'explicacao', max: 4000 }))
      colBlocos.fields.add(new TextField({ name: 'marcos', max: 1000 })) // separados por |
      colBlocos.fields.add(new NumberField({ name: 'ordem' }))
      colBlocos.fields.add(new NumberField({ name: 'semana_inicio' }))
      colBlocos.fields.add(new NumberField({ name: 'semana_fim' }))
      colBlocos.fields.add(new BoolField({ name: 'ativo' }))
      app.save(colBlocos)
    }

    // ---------------------------------------------- eventos (instância do projeto)
    let colEventos = null
    try {
      colEventos = app.findCollectionByNameOrId('jornada_eventos')
    } catch (_) {
      colEventos = new Collection({
        name: 'jornada_eventos',
        type: 'base',
        listRule: null,
        viewRule: null,
        createRule: null,
        updateRule: null,
        deleteRule: null,
      })
      colEventos.fields.add(new TextField({ name: 'project_key', required: true, max: 100 }))
      colEventos.fields.add(
        new RelationField({
          name: 'bloco_id',
          maxSelect: 1,
          collectionId: colBlocos.id,
          cascadeDelete: false,
        }),
      )
      colEventos.fields.add(
        new SelectField({
          name: 'tipo',
          maxSelect: 1,
          values: ['reuniao', 'documento', 'entrega', 'acao_cliente', 'marco', 'nota'],
        }),
      )
      colEventos.fields.add(new TextField({ name: 'titulo', required: true, max: 200 }))
      colEventos.fields.add(new TextField({ name: 'descricao', max: 3000 }))
      colEventos.fields.add(new DateField({ name: 'data' }))
      // publicado = aparece no portal do cliente. Rascunho não aparece.
      colEventos.fields.add(new BoolField({ name: 'publicado' }))
      // arquivo entregue ao cliente (link do SharePoint ou do workspace)
      colEventos.fields.add(new TextField({ name: 'arquivo_url', max: 500 }))
      colEventos.fields.add(new TextField({ name: 'arquivo_nome', max: 200 }))
      // ação que depende do cliente: dono e prazo
      colEventos.fields.add(new TextField({ name: 'responsavel_cliente', max: 200 }))
      colEventos.fields.add(new DateField({ name: 'prazo_cliente' }))
      colEventos.fields.add(new TextField({ name: 'publicado_por', max: 200 }))
      // notificou o cliente por e-mail?
      colEventos.fields.add(new DateField({ name: 'email_enviado_em' }))
      app.save(colEventos)
    }

    // ---------------------------------------------- interlocutores do projeto
    let colInter = null
    try {
      colInter = app.findCollectionByNameOrId('projeto_interlocutores')
    } catch (_) {
      colInter = new Collection({
        name: 'projeto_interlocutores',
        type: 'base',
        listRule: null,
        viewRule: null,
        createRule: null,
        updateRule: null,
        deleteRule: null,
      })
      colInter.fields.add(new TextField({ name: 'project_key', required: true, max: 100 }))
      colInter.fields.add(new TextField({ name: 'nome', required: true, max: 150 }))
      colInter.fields.add(new TextField({ name: 'email', required: true, max: 200 }))
      colInter.fields.add(new TextField({ name: 'papel', max: 100 })) // RH, CFO, Sponsor
      colInter.fields.add(new BoolField({ name: 'recebe_email' }))
      colInter.fields.add(new DateField({ name: 'ultimo_acesso' }))
      colInter.fields.add(new NumberField({ name: 'acessos' }))
      app.save(colInter)
    }

    // ---------------------------------------------- token do portal (por projeto)
    let colPortal = null
    try {
      colPortal = app.findCollectionByNameOrId('projeto_portal')
    } catch (_) {
      colPortal = new Collection({
        name: 'projeto_portal',
        type: 'base',
        listRule: null,
        viewRule: null,
        createRule: null,
        updateRule: null,
        deleteRule: null,
      })
      colPortal.fields.add(new TextField({ name: 'project_key', required: true, max: 100 }))
      // token em texto puro aqui é proposital: é ele que vai no link, e o dono
      // precisa poder copiá-lo de novo. Não é senha — é capability revogável.
      colPortal.fields.add(new TextField({ name: 'token', required: true, max: 80 }))
      colPortal.fields.add(new BoolField({ name: 'ativo' }))
      colPortal.fields.add(new DateField({ name: 'primeiro_acesso' }))
      colPortal.fields.add(new NumberField({ name: 'acessos' }))
      app.save(colPortal)
    }

    // ---------------------------------------------- semeia os blocos por serviço
    const servicos = app.findRecordsByFilter('service_types', 'id != ""', 'name', 50, 0)
    for (const s of servicos) {
      const nome = s.getString('name')
      const jaTem = app.findRecordsByFilter(
        'jornada_blocos',
        'service_type_id = {:sid}',
        'ordem',
        1,
        0,
        { sid: s.id },
      )
      if (jaTem.length > 0) continue

      let blocos = []
      if (nome.indexOf('Cargos') >= 0) {
        blocos = [
          {
            titulo: 'Kick-off',
            resumo: 'Alinhamento de expectativas e organização do trabalho',
            explicacao:
              'É o encontro de abertura. Nele confirmamos o que motivou o projeto, quem participa de cada etapa e o calendário. Saímos com escopo, cronograma e pontos focais definidos por escrito.\n\nO que precisamos de você: a lista de pessoas que serão entrevistadas e o organograma atualizado.',
            marcos: ['Reunião de abertura|Enviar organograma|Enviar base de colaboradores'],
            semIni: 1,
            semFim: 2,
          },
          {
            titulo: 'Diagnóstico',
            resumo: 'Entender a estrutura atual e o que ela explica',
            explicacao:
              'Aqui investigamos como a empresa está organizada hoje: quais cargos existem, como as pessoas foram posicionadas, onde a remuneração está fora de faixa e o que isso provoca.\n\nO trabalho inclui entrevistas com gestores, leitura das descrições de cargo e comparação com o mercado. Nada é proposto nesta fase — primeiro entendemos, depois desenhamos.\n\nO que precisamos de você: disponibilidade dos gestores para entrevistas de 45 minutos e acesso à base de salários.',
            marcos: [
              'Entrevistas com gestores|Leitura de descrições|Comparação com mercado|Relatório de diagnóstico',
            ],
            semIni: 3,
            semFim: 8,
          },
          {
            titulo: 'Desenho',
            resumo: 'Construir a estrutura e as faixas salariais',
            explicacao:
              'É onde a estrutura nasce: avaliação e hierarquização dos cargos, definição de grades e construção das faixas salariais com base no mercado.\n\nEsta é a fase com mais decisão da sua parte — cada escolha de posicionamento muda o custo da folha. Trabalhamos com simulação antes de fechar, para você ver o impacto.\n\nO que precisamos de você: validação dos cargos-chave e a leitura de negócio sobre onde a empresa quer investir.',
            marcos: [
              'Avaliação de cargos|Definição de grades|Faixas salariais|Simulação de impacto',
            ],
            semIni: 9,
            semFim: 12,
          },
          {
            titulo: 'Implantação e entrega',
            resumo: 'Colocar em prática e deixar o time autônomo',
            explicacao:
              'A estrutura aprovada vira rotina: comunicação ao time, treinamento de quem vai operar, e a política escrita para consulta futura.\n\nO objetivo do acompanhamento é que a Benera saia de cena e o time consiga manter a estrutura sozinho — com critério de promoção, regra de exceção e calendário de revisão.\n\nO que fica com você: manual de cargos e salários, planilha de faixas e o roteiro de manutenção.',
            marcos: ['Plano de comunicação|Treinamento do RH|Entrega do manual|Acompanhamento'],
            semIni: 13,
            semFim: 14,
          },
        ]
      } else if (nome.indexOf('Organizacional') >= 0 || nome.indexOf('Desenho') >= 0) {
        blocos = [
          {
            titulo: 'Kick-off',
            resumo: 'Alinhamento de escopo e leitura do contexto',
            explicacao:
              'Abertura do projeto: confirmamos o que a empresa espera da nova estrutura e como as decisões são tomadas hoje.\n\nO que precisamos de você: organograma atual, quantidade de áreas e a lista de quem decide.',
            marcos: ['Reunião de abertura|Organograma atual|Mapa de decisões'],
            semIni: 1,
            semFim: 2,
          },
          {
            titulo: 'Imersão',
            resumo: 'Entender como o trabalho realmente acontece',
            explicacao:
              'Vamos a campo: entrevistas, observação de rotina e leitura de processos. O objetivo é separar a estrutura que está no papel da estrutura que opera de verdade.\n\nÉ a fase mais artesanal do projeto e a que mais depende de acesso. Sem falar com quem faz, o desenho sai bonito e inútil.',
            marcos: ['Entrevistas com liderança|Mapeamento de processos|Leitura de sobreposições'],
            semIni: 3,
            semFim: 6,
          },
          {
            titulo: 'Desenho organizacional',
            resumo: 'Propor a estrutura, camadas e alçadas',
            explicacao:
              'Construímos a estrutura proposta: agrupamento de áreas, número de camadas, amplitude de controle e onde cada decisão deve morar.\n\nApresentamos mais de um cenário quando há trade-off real — centralizar reduz custo e aumenta tempo de resposta; descentralizar faz o contrário. A escolha é sua, com o impacto à vista.',
            marcos: ['Estrutura proposta|Cenários alternativos|Alçadas e delegação'],
            semIni: 7,
            semFim: 14,
          },
          {
            titulo: 'Recomendação e implantação',
            resumo: 'Decidir, comunicar e transicionar',
            explicacao:
              'A estrutura escolhida vira decisão formal, com plano de transição: quem muda de área, quais posições nascem, quais deixam de existir e como comunicar sem gerar ruído.\n\nO que fica com você: organograma aprovado, descrição de alçadas e o roteiro de comunicação.',
            marcos: ['Apresentação final|Plano de transição|Comunicação ao time'],
            semIni: 15,
            semFim: 18,
          },
        ]
      } else if (nome.indexOf('Variável') >= 0) {
        blocos = [
          {
            titulo: 'Kick-off',
            resumo: 'Alinhar o que o variável precisa provocar',
            explicacao:
              'Antes de calcular qualquer meta, é preciso saber que comportamento o programa deve estimular. Um variável mal desenhado premia o que a empresa não quer.\n\nO que precisamos de você: os indicadores que já existem e a meta do negócio para o próximo ciclo.',
            marcos: ['Reunião de abertura|Indicadores disponíveis|Meta do ciclo'],
            semIni: 1,
            semFim: 2,
          },
          {
            titulo: 'Diagnóstico',
            resumo: 'Ler o programa atual e o que ele produz',
            explicacao:
              'Analisamos o modelo vigente: quais indicadores são medidos, como as metas são definidas, quem recebe e quanto custa. E, principalmente, se o programa mudou algum comportamento.',
            marcos: ['Análise do modelo atual|Histórico de pagamentos|Entrevistas com gestores'],
            semIni: 3,
            semFim: 5,
          },
          {
            titulo: 'Desenho do modelo',
            resumo: 'Definir indicadores, metas e regras de pagamento',
            explicacao:
              'Construímos a arquitetura do programa: quais indicadores entram, como se combinam, qual o peso de cada um, como as metas são calibradas e como o pagamento se distribui ao longo do ano.\n\nSimulamos o custo em cenários de atingimento — pessimista, provável e otimista — antes de fechar.',
            marcos: ['Indicadores e pesos|Regra de pagamento|Simulação de custo'],
            semIni: 6,
            semFim: 10,
          },
          {
            titulo: 'Implantação',
            resumo: 'Comunicar, operar e acompanhar',
            explicacao:
              'O programa entra em vigor com regra escrita, comunicação ao time e o primeiro ciclo acompanhado de perto, para corrigir o que a teoria não previu.',
            marcos: ['Regulamento|Comunicação|Primeiro ciclo acompanhado'],
            semIni: 11,
            semFim: 12,
          },
        ]
      } else {
        blocos = [
          {
            titulo: 'Kick-off',
            resumo: 'Abertura e alinhamento',
            explicacao: 'Encontro de abertura: expectativas, escopo e calendário.',
            marcos: ['Reunião de abertura|Escopo validado'],
            semIni: 1,
            semFim: 2,
          },
          {
            titulo: 'Diagnóstico',
            resumo: 'Entender o cenário atual',
            explicacao: 'Levantamento e análise do cenário atual com as pessoas envolvidas.',
            marcos: ['Levantamento de dados|Entrevistas'],
            semIni: 3,
            semFim: 8,
          },
          {
            titulo: 'Desenho',
            resumo: 'Construir a solução',
            explicacao:
              'Construção da proposta com apresentação de cenários quando houver escolha.',
            marcos: ['Proposta|Validação'],
            semIni: 9,
            semFim: 14,
          },
          {
            titulo: 'Entrega',
            resumo: 'Implantar e acompanhar',
            explicacao: 'Implantação, comunicação e acompanhamento inicial.',
            marcos: ['Plano de implantação|Entrega final'],
            semIni: 15,
            semFim: 18,
          },
        ]
      }

      let ordem = 1
      for (const b of blocos) {
        const rec = new Record(colBlocos)
        rec.set('service_type_id', s.id)
        rec.set('titulo', b.titulo)
        rec.set('resumo', b.resumo)
        rec.set('explicacao', b.explicacao)
        rec.set('marcos', b.marcos.join('|'))
        rec.set('ordem', ordem++)
        rec.set('semana_inicio', b.semIni)
        rec.set('semana_fim', b.semFim)
        rec.set('ativo', true)
        app.save(rec)
      }
    }
  },
  (app) => {
    for (const nome of [
      'projeto_portal',
      'projeto_interlocutores',
      'jornada_eventos',
      'jornada_blocos',
    ]) {
      try {
        app.delete(app.findCollectionByNameOrId(nome))
      } catch (_) {}
    }
  },
)
