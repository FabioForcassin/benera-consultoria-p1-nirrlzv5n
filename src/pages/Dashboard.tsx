import { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { User } from 'lucide-react'
import { useAuth } from '@/contexts/AuthContext'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'

export default function Dashboard() {
  const { user, isAuthenticated, isLoading, logout, isAdmin, role } = useAuth()
  const isLider = role === 'lider'
  const navigate = useNavigate()
  const [profileModalOpen, setProfileModalOpen] = useState(false)

  // v2 (25/11, UX-14): o dashboard deixou de mostrar "Sessão Autenticada" e três cards
  // de módulo que não eram clicáveis. Agora mostra os números do dia e as próximas
  // tarefas — o que a pessoa abre o sistema para saber.
  const [numeros, setNumeros] = useState({
    vencidas: 0,
    pendentes: 0,
    bloqueadas: 0,
    projetos: 0,
  })
  const [proximas, setProximas] = useState<
    {
      id: string
      titulo: string
      project_key: string
      project_name: string
      project_stage: string
      rotuloPrazo: string
      atrasada: boolean
    }[]
  >([])

  useEffect(() => {
    if (!isAuthenticated) return
    let vivo = true
    const fmt = (iso: string) => {
      if (!iso) return ''
      const [a, m, d] = iso.slice(0, 10).split('-')
      return a && m && d ? `${d}/${m}/${a}` : iso
    }
    const rotulo = (iso: string, atrasada: boolean, status: string) => {
      if (!iso) return 'sem prazo'
      const alvo = new Date(iso.slice(0, 10) + 'T00:00:00')
      const hoje = new Date()
      hoje.setHours(0, 0, 0, 0)
      const dif = Math.round((hoje.getTime() - alvo.getTime()) / 86400000)
      if (status === 'concluida') return fmt(iso)
      if (dif > 0) return `venceu há ${dif}d`
      if (dif === 0) return 'vence hoje'
      return `em ${Math.abs(dif)}d`
    }
    const carregar = async () => {
      try {
        const pb = (await import('@/lib/pocketbase/client')).default
        const [f, p] = await Promise.all([
          pb.send('/backend/v1/minhas-tarefas', { method: 'GET' }),
          pb.send('/backend/v1/projects', { method: 'GET' }),
        ])
        if (!vivo) return
        const fila = f as {
          contagens?: { pendentes?: number; vencidas?: number; bloqueadas?: number }
          pendentes?: {
            id: string
            titulo: string
            project_key: string
            project_name: string
            project_stage: string
            due_date: string
            status: string
            atrasada: boolean
          }[]
          vencidas?: {
            id: string
            titulo: string
            project_key: string
            project_name: string
            project_stage: string
            due_date: string
            status: string
            atrasada: boolean
          }[]
        }
        const c = fila.contagens || {}
        const projs = (p as { items: unknown[] }).items || []
        setNumeros({
          vencidas: c.vencidas || 0,
          pendentes: c.pendentes || 0,
          bloqueadas: c.bloqueadas || 0,
          projetos: projs.length,
        })
        // Vencidas primeiro, depois pendentes — o que precisa de ação antes.
        const lista = [...(fila.vencidas || []), ...(fila.pendentes || [])].slice(0, 5)
        setProximas(
          lista.map((t) => ({
            id: t.id,
            titulo: t.titulo,
            project_key: t.project_key,
            project_name: t.project_name,
            project_stage: t.project_stage,
            atrasada: t.atrasada,
            rotuloPrazo: rotulo(t.due_date, t.atrasada, t.status),
          })),
        )
      } catch {
        // silencioso: o dashboard não pode quebrar por número que não veio
      }
    }
    void carregar()
    return () => {
      vivo = false
    }
  }, [isAuthenticated])

  // Proteção da rota: se não autenticado após carregamento, redireciona para /
  useEffect(() => {
    if (!isLoading && !isAuthenticated) {
      navigate('/', { replace: true })
    }
  }, [isLoading, isAuthenticated, navigate])

  const handleLogout = () => {
    logout()
    navigate('/', { replace: true })
  }

  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50">
        <div className="flex flex-col items-center gap-3">
          <div className="w-8 h-8 border-4 border-[#0B3556] border-t-transparent rounded-full animate-spin" />
          <p className="text-xs font-semibold text-slate-500 uppercase tracking-wider">
            Carregando painel corporativo...
          </p>
        </div>
      </div>
    )
  }

  if (!isAuthenticated || !user) {
    return null
  }

  const userName = user.name || user.email.split('@')[0] || 'Usuário'

  return (
    <div className="min-h-screen bg-[#F8FAFC] flex flex-col">
      <main className="flex-1 max-w-[1400px] w-full mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <div className="flex items-start justify-between gap-4 flex-wrap">
          <div>
            <h1 className="text-[26px] font-bold tracking-tight text-[#0B3556]">
              Olá, {userName.split(' ')[0]}
            </h1>
            <p className="mt-1 text-[14px] text-slate-600">
              O que precisa de você agora — o resto está a um clique.
            </p>
          </div>
          <Button
            variant="outline"
            size="sm"
            onClick={() => setProfileModalOpen(true)}
            className="text-[13px] font-semibold border-slate-200 text-slate-700 hover:text-[#0B3556] hover:bg-slate-50 gap-1.5"
          >
            <User className="w-4 h-4" />
            Meu perfil
          </Button>
        </div>

        {/* Números do dia: o que responder antes de qualquer rolagem */}
        <div className="mt-6 grid grid-cols-2 lg:grid-cols-4 gap-4">
          <Link
            to="/fila"
            className="p-5 rounded-xl bg-white border border-slate-200 hover:border-[#0B3556]/40 hover:shadow-sm transition-all"
          >
            <div className="text-[11px] font-bold uppercase tracking-wider text-[#B45309]">
              Vencidas
            </div>
            <div className="mt-1.5 text-[30px] font-bold leading-none text-[#B45309]">
              {numeros.vencidas}
            </div>
            <div className="mt-1.5 text-[12px] text-slate-500">resolver hoje</div>
          </Link>
          <Link
            to="/fila"
            className="p-5 rounded-xl bg-white border border-slate-200 hover:border-[#0B3556]/40 hover:shadow-sm transition-all"
          >
            <div className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
              Minhas pendentes
            </div>
            <div className="mt-1.5 text-[30px] font-bold leading-none text-[#0B3556]">
              {numeros.pendentes}
            </div>
            <div className="mt-1.5 text-[12px] text-slate-500">tarefas atribuídas a você</div>
          </Link>
          <Link
            to="/fila"
            className="p-5 rounded-xl bg-white border border-slate-200 hover:border-[#0B3556]/40 hover:shadow-sm transition-all"
          >
            <div className="text-[11px] font-bold uppercase tracking-wider text-red-700">
              Bloqueadas
            </div>
            <div className="mt-1.5 text-[30px] font-bold leading-none text-red-700">
              {numeros.bloqueadas}
            </div>
            <div className="mt-1.5 text-[12px] text-slate-500">esperando outra pessoa</div>
          </Link>
          <Link
            to="/projetos"
            className="p-5 rounded-xl bg-white border border-slate-200 hover:border-[#0B3556]/40 hover:shadow-sm transition-all"
          >
            <div className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
              Projetos ativos
            </div>
            <div className="mt-1.5 text-[30px] font-bold leading-none text-slate-800">
              {numeros.projetos}
            </div>
            <div className="mt-1.5 text-[12px] text-slate-500">na sua carteira</div>
          </Link>
        </div>

        {/* Próximas tarefas — o trabalho real, não módulos decorativos */}
        <div className="mt-8">
          <div className="flex items-center justify-between mb-3">
            <h2 className="text-[16px] font-bold text-[#0B3556]">Suas próximas tarefas</h2>
            <Link to="/fila" className="text-[13px] font-semibold text-[#0B3556] hover:underline">
              Ver a fila completa
            </Link>
          </div>
          {proximas.length === 0 ? (
            <div className="p-6 rounded-xl bg-white border border-slate-200 text-center">
              <p className="text-[14px] text-slate-600">Nenhuma tarefa atribuída a você agora.</p>
              <Link
                to="/projetos"
                className="inline-block mt-3 text-[13px] font-semibold text-[#0B3556] hover:underline"
              >
                Ver os projetos da carteira
              </Link>
            </div>
          ) : (
            <div className="rounded-xl bg-white border border-slate-200 divide-y divide-slate-100 overflow-hidden">
              {proximas.map((t) => (
                <Link
                  key={t.id}
                  to={`/projetos?projeto=${encodeURIComponent(t.project_key)}&tarefa=${encodeURIComponent(t.id)}`}
                  className="flex items-center gap-4 px-5 py-3.5 hover:bg-slate-50 transition-colors"
                >
                  <div className="min-w-0 flex-1">
                    <div className="text-[14px] font-semibold text-slate-800 truncate">
                      {t.titulo}
                    </div>
                    <div className="text-[12.5px] text-slate-600 mt-0.5">
                      {t.project_name} · {t.project_stage}
                    </div>
                  </div>
                  <div
                    className={`text-[12.5px] font-semibold shrink-0 ${
                      t.atrasada ? 'text-[#B45309]' : 'text-slate-500'
                    }`}
                  >
                    {t.rotuloPrazo}
                  </div>
                </Link>
              ))}
            </div>
          )}
        </div>
      </main>

      {/* Modal / Placeholder de Edição de Perfil */}
      <Dialog open={profileModalOpen} onOpenChange={setProfileModalOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="text-lg font-bold text-[#0B3556] flex items-center gap-2">
              <User className="w-5 h-5 text-[#C9A24B]" />
              <span>Editar Perfil</span>
            </DialogTitle>
            <DialogDescription className="text-xs text-slate-500">
              Informações do usuário autenticado no sistema corporativo Benera.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4 py-2">
            <div className="p-3.5 rounded-lg bg-slate-50 border border-slate-200 space-y-2 text-xs">
              <div className="flex justify-between">
                <span className="text-slate-500">Nome:</span>
                <span className="font-semibold text-slate-800">{user.name || 'Não informado'}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Email:</span>
                <span className="font-semibold text-slate-800 font-mono">{user.email}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Perfil:</span>
                <span className="font-semibold text-[#0B3556]">
                  {(() => {
                    const roleLabels: Record<string, string> = {
                      admin: 'Administrador',
                      lider: 'Líder',
                      consultor: 'Consultor',
                      revisor: 'Revisor',
                    }
                    return roleLabels[user.role ?? ''] ?? 'Sem papel definido'
                  })()}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">ID do Usuário:</span>
                <span className="font-mono text-slate-400 text-[10px]">{user.id}</span>
              </div>
            </div>

            <p className="text-xs text-slate-500 leading-relaxed">
              Alterações cadastrais e troca de email são processadas via central administrativa do
              Skip Cloud ou através do suporte interno pelo email{' '}
              <span className="font-semibold text-[#0B3556]">contato@benera.com.br</span>.
            </p>
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => setProfileModalOpen(false)}
              className="text-xs"
            >
              Fechar
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  )
}
