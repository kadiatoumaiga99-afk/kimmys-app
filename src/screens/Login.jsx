import React, { useState } from 'react'
import api from '../api.js'

export default function Login() {
  const [id, setId] = useState('')
  const [mdp, setMdp] = useState('')
  const [err, setErr] = useState('')
  const [busy, setBusy] = useState(false)
  const go = async e => {
    e.preventDefault(); setErr(''); setBusy(true)
    try { await api.connexion(id, mdp) } catch (x) { setErr(x.message) } finally { setBusy(false) }
  }
  return (
    <form className="login" onSubmit={go}>
      <div className="hero" role="img" aria-label="Kimmy's" />
      <h1 style={{ fontSize: 28 }}>Bonjour !</h1>
      <p className="muted" style={{ marginTop: 4 }}>Connectez-vous avec votre identifiant (ex. « hadizatou ») ou votre e-mail.</p>
      <label className="f" htmlFor="id">Identifiant</label>
      <input className="inp" id="id" value={id} onChange={e => setId(e.target.value)} autoCapitalize="none" autoCorrect="off" autoComplete="username" required />
      <label className="f" htmlFor="mdp">Mot de passe</label>
      <input className="inp" id="mdp" type="password" value={mdp} onChange={e => setMdp(e.target.value)} autoComplete="current-password" required={!api.DEMO} />
      {err && <p style={{ color: 'var(--bad)', fontWeight: 700, margin: '10px 0 0' }}>{err}</p>}
      <button className="btn" disabled={busy}>{busy ? 'Connexion…' : 'Se connecter'}</button>
      {api.DEMO && <p className="muted" style={{ textAlign: 'center' }}>Démo : tapez kim, hadizatou, binta ou hawa.</p>}
    </form>
  )
}
