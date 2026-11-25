/* Layout Component — AppShell
 *
 * v2 (25/11, UX-02/16/17): este arquivo era `<div><Outlet/></div>`. Cada página
 * desenhava o próprio cabeçalho, com rótulo próprio e versão própria — o produto
 * mostrava quatro versões diferentes na mesma sessão (v0.0.48/49/63/73) e o usuário
 * nunca sabia onde estava. Agora existe UM shell: topbar fixa, item ativo, breadcrumb,
 * título de página e versão única do build.
 *
 * Regra de ouro: página nova NÃO desenha header próprio. Ela usa PageHeader e vive aqui.
 */
import { useEffect, useState } from 'react'
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom'
import { ListChecks, FolderKanban, BarChart3, UserPlus, LogOut, Menu, X } from 'lucide-react'
import { useAuth } from '@/contexts/AuthContext'
import { BeneraLogo } from '@/components/BeneraLogo'

// Versão do produto — declarada AQUI e em nenhum outro lugar.
// Antes cada tela tinha a sua (v0.0.48/49/63/73) e o produto mostrava quatro
// números diferentes na mesma sessão. Ao subir versão, muda só esta linha.
const VERSAO_BUILD = 'v0.0.112'

const TITULOS: Record<string, string> = {
  '/dashboard': 'Início',
  '/fila': 'Minha fila',
  '/projetos': 'Projetos',
  '/painel': 'Painel operacional',
  '/convites': 'Equipe e convites',
  '/sharepoint': 'SharePoint',
}

export default function Layout() {
  const { user, isAuthenticated, isAdmin, isLider, logout } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()
  const [menuAberto, setMenuAberto] = useState(false)
  const [pendentes, setPendentes] = useState<number | null>(null)

  // Título da página no navegador (UX-17): antes era fixo em toda rota.
  useEffect(() => {
    const nome = TITULOS[location.pathname] || 'Benera'
    document.title = `${nome} · Benera Consultoria`
  }, [location.pathname])

  // Badge da fila: quantas tarefas precisam do usuário agora.
  useEffect(() => {
    if (!isAuthenticated) return
    let vivo = true
    const carregar = async () => {
      try {
        const pb = (await import('@/lib/pocketbase/client')).default
        const r = (await pb.send('/backend/v1/minhas-tarefas', { method: 'GET' })) as {
          contagens?: { pendentes?: number; vencidas?: number; bloqueadas?: number }
        }
        const c = r.contagens || {}
        if (vivo) setPendentes((c.pendentes || 0) + (c.vencidas || 0))
      } catch {
        if (vivo) setPendentes(null)
      }
    }
    void carregar()
    return () => {
      vivo = false
    }
  }, [isAuthenticated, location.pathname])

  // Fecha o menu mobile ao trocar de rota
  useEffect(() => {
    setMenuAberto(false)
  }, [location.pathname])

  const ehRotaPublica =
    location.pathname === '/' ||
    location.pathname === '/ativar-acesso' ||
    location.pathname === '/forgot-password' ||
    location.pathname === '/reset-password' ||
    location.pathname === '/verify-email'

  // Nas rotas públicas o shell não aparece: a tela é de marca, não de aplicação.
  if (ehRotaPublica) {
    return <Outlet />
  }

  const podeAdministrar = isAdmin || isLider

  const itens = [
    { para: '/fila', rotulo: 'Minha fila', Icone: ListChecks, badge: pendentes },
    { para: '/projetos', rotulo: 'Projetos', Icone: FolderKanban, badge: null },
    { para: '/painel', rotulo: 'Painel', Icone: BarChart3, badge: null },
  ]

  const nomeUsuario = user?.name || user?.email?.split('@')[0] || 'Usuário'
  const iniciais = nomeUsuario
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase())
    .join('')

  const tituloPagina = TITULOS[location.pathname] || 'Benera'

  const sair = () => {
    logout()
    navigate('/', { replace: true })
  }

  return (
    <div className="min-h-screen bg-[#F8FAFC] flex flex-col">
      <header className="bg-white border-b border-slate-200 sticky top-0 z-40">
        <div className="max-w-[1400px] mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center gap-6">
          <Link to="/dashboard" className="shrink-0 flex items-center gap-3">
            <BeneraLogo variant="dark" size="md" />
          </Link>

          {/* Navegação principal — desktop */}
          <nav className="hidden md:flex items-center gap-1">
            {itens.map(({ para, rotulo, Icone, badge }) => (
              <NavLink
                key={para}
                to={para}
                className={({ isActive }) =>
                  `relative inline-flex items-center gap-2 px-3 py-2 rounded-lg text-[13.5px] transition-colors ${
                    isActive
                      ? 'bg-[#0B3556]/[0.07] text-[#0B3556] font-semibold'
                      : 'text-slate-600 hover:text-[#0B3556] hover:bg-slate-50 font-medium'
                  }`
                }
              >
                <Icone className="w-4 h-4" />
                {rotulo}
                {badge !== null && badge > 0 && (
                  <span className="ml-0.5 inline-flex items-center justify-center min-w-[18px] h-[18px] px-1 rounded-full bg-[#C9A24B] text-white text-[10.5px] font-bold">
                    {badge > 99 ? '99+' : badge}
                  </span>
                )}
              </NavLink>
            ))}
            {podeAdministrar && (
              <NavLink
                to="/convites"
                className={({ isActive }) =>
                  `inline-flex items-center gap-2 px-3 py-2 rounded-lg text-[13.5px] transition-colors ${
                    isActive
                      ? 'bg-[#0B3556]/[0.07] text-[#0B3556] font-semibold'
                      : 'text-slate-600 hover:text-[#0B3556] hover:bg-slate-50 font-medium'
                  }`
                }
              >
                <UserPlus className="w-4 h-4" />
                Equipe
              </NavLink>
            )}
          </nav>

          <div className="ml-auto flex items-center gap-2">
            <div className="hidden sm:flex items-center gap-2 pl-3 border-l border-slate-200">
              <div className="w-8 h-8 rounded-full bg-[#0B3556] text-white text-[11px] font-bold flex items-center justify-center">
                {iniciais || 'U'}
              </div>
              <div className="leading-tight">
                <div className="text-[13px] font-semibold text-slate-800 max-w-[140px] truncate">
                  {nomeUsuario}
                </div>
                <div className="text-[11px] text-slate-500 capitalize">
                  {isAdmin ? 'Administrador' : isLider ? 'Líder' : user?.role || 'Usuário'}
                </div>
              </div>
            </div>
            <button
              onClick={sair}
              className="hidden sm:inline-flex items-center gap-1.5 px-2.5 py-2 rounded-lg text-[13px] font-medium text-slate-600 hover:text-red-600 hover:bg-red-50"
              title="Sair"
            >
              <LogOut className="w-4 h-4" />
            </button>
            <button
              onClick={() => setMenuAberto((v) => !v)}
              className="md:hidden p-2 rounded-lg text-slate-700 hover:bg-slate-100"
              aria-label="Abrir menu"
            >
              {menuAberto ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
          </div>
        </div>

        {/* Navegação mobile */}
        {menuAberto && (
          <div className="md:hidden border-t border-slate-200 bg-white px-4 py-3 space-y-1">
            {itens.map(({ para, rotulo, Icone, badge }) => (
              <NavLink
                key={para}
                to={para}
                className={({ isActive }) =>
                  `flex items-center gap-2 px-3 py-2.5 rounded-lg text-sm ${
                    isActive
                      ? 'bg-[#0B3556]/[0.07] text-[#0B3556] font-semibold'
                      : 'text-slate-700 font-medium'
                  }`
                }
              >
                <Icone className="w-4 h-4" />
                {rotulo}
                {badge !== null && badge > 0 && (
                  <span className="ml-auto inline-flex items-center justify-center min-w-[18px] h-[18px] px-1 rounded-full bg-[#C9A24B] text-white text-[10.5px] font-bold">
                    {badge}
                  </span>
                )}
              </NavLink>
            ))}
            {podeAdministrar && (
              <NavLink
                to="/convites"
                className="flex items-center gap-2 px-3 py-2.5 rounded-lg text-sm text-slate-700 font-medium"
              >
                <UserPlus className="w-4 h-4" />
                Equipe
              </NavLink>
            )}
            <button
              onClick={sair}
              className="w-full flex items-center gap-2 px-3 py-2.5 rounded-lg text-sm font-medium text-red-600"
            >
              <LogOut className="w-4 h-4" />
              Sair
            </button>
          </div>
        )}
      </header>

      {/* Breadcrumb: onde estou, e como voltar sem perder o filtro */}
      <div className="bg-white border-b border-slate-100">
        <div className="max-w-[1400px] mx-auto px-4 sm:px-6 lg:px-8 py-2.5 flex items-center gap-2 text-[12.5px] text-slate-500">
          <Link to="/dashboard" className="hover:text-[#0B3556]">
            Início
          </Link>
          {location.pathname !== '/dashboard' && (
            <>
              <span className="text-slate-300">/</span>
              <span className="font-medium text-slate-700">{tituloPagina}</span>
            </>
          )}
        </div>
      </div>

      <main className="flex-1 w-full">
        <Outlet />
      </main>

      <footer className="border-t border-slate-200 bg-white py-3 mt-auto">
        <div className="max-w-[1400px] mx-auto px-4 sm:px-6 lg:px-8 flex items-center justify-between text-[11.5px] text-slate-400">
          <span>© 2026 Benera Consultoria · ambiente restrito</span>
          <span className="font-mono">{VERSAO_BUILD}</span>
        </div>
      </footer>
    </div>
  )
}
