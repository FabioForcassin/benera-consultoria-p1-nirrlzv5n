// QA-1 — Reaplica a senha de teste das fixtures a partir do segredo FIXTURE_TEST_PASSWORD.
// Motivo (02/12/2026): a fixture u-admin@example.invalid deixou de autenticar com a senha
// de QA — só ela; lead, consultor e revisor seguiam autenticando. Sem sessão de admin,
// as 113 verificações do lado administrativo devolvem 401 e o QA diário vira ruído.
// Este arquivo NÃO muda dado de cliente: atinge apenas as quatro fixtures @example.invalid.
// O valor da senha nunca aparece em código, log ou evidência — só no cofre de segredos.
migrate(
  (app) => {
    const senha = $secrets.get('FIXTURE_TEST_PASSWORD')
    if (!senha) {
      console.log('QA-1: FIXTURE_TEST_PASSWORD ausente — migração não altera senhas')
      return
    }

    const fixtures = [
      'u-admin@example.invalid',
      'u-lead@example.invalid',
      'u-consultor@example.invalid',
      'u-reviewer@example.invalid',
    ]
    for (const email of fixtures) {
      try {
        const rec = app.findAuthRecordByEmail('_pb_users_auth_', email)
        rec.setPassword(senha)
        rec.setVerified(true)
        app.save(rec)
        console.log('QA-1: senha de teste reaplicada para ' + email)
      } catch (_) {
        console.log('QA-1: fixture não encontrada: ' + email)
      }
    }
  },
  // down: no-op de propósito. Reverter para senha aleatória quebraria o QA diário.
  (app) => {
    console.log('QA-1: rollback sem efeito (senha de QA das fixtures preservada)')
  },
)
