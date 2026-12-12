import React, { createContext, useCallback, useContext, useEffect, useState } from 'react'
import api from './api.js'
import { Ico } from './util.jsx'
import Login from './screens/Login.jsx'
import Accueil from './screens/Accueil.jsx'
import Vente from './screens/Vente.jsx'
import Caisse from './screens/Caisse.jsx'
import Production from './screens/Production.jsx'
import Stock from './screens/Stock.jsx'
import Plus from './screens/Plus.jsx'
import Calcul from './screens/Calcul.jsx'
import DepenseSheet from './screens/Depense.jsx'

const Ctx = createContext(null)
export const useApp = () => useContext(Ctx)

const ECRANS = { accueil: Accueil, vente: Vente, caisse: Caisse, production: Production, stock: Stock, plus: Plus, calcul: Calcul }
const route = () => {
  const [page, ...rest] = location.hash.slice(1).split('-')
  return { page: ECRANS[page] ? page : 'accueil', sous: rest.join('-') }
}

export default function App() {
  const [sess, setSess] = useState(undefined)
  const [me, setMe] = useState(null)
  const [ref, setRef] = useState(null)
  const [r, setR] = useState(route())
  const [msg, setMsg] = useState(null)
  const [erreur, setErreur] = useState(null)
  const [dep, setDep] = useState(false)

  useEffect(() => {
    api.session().then(setSess)
    const sub = api.surAuth(s => setSess(s))
    const onHash = () => { setR(route()); window.scrollTo(0, 0) }
    window.addEventListener('hashchange', onHash)
    return () => { sub.unsubscribe(); window.removeEventListener('hashchange', onHash) }
  }, [])

  const toast = useCallback((t, err) => { setMsg({ t, err }); clearTimeout(window.__t); window.__t = setTimeout(() => setMsg(null), err ? 5000 : 2600) }, [])

  const charger = useCallback(async (uid) => {
    try {
      const p = await api.profil(uid)
      if (!p || !p.actif) { setErreur("Ce compte n'a pas encore de rôle. Demandez à KIM ou Hadizatou de l'activer."); return }
      setMe(p)
      setRef(await api.referentiel(['gerante', 'comptable'].includes(p.role)))
    } catch (e) { setErreur(e.message) }
  }, [])

  useEffect(() => { if (sess?.user) charger(sess.user.id); else { setMe(null); setRef(null) } }, [sess?.user?.id])

  if (sess === undefined) return null
  if (!sess) return <Login />
  if (erreur) return <div className="login"><div className="empty">{erreur}</div><button className="btn o" onClick={() => { setErreur(null); api.deconnexion() }}>Se déconnecter</button></div>
  if (!me || !ref) return <div className="login"><div className="hero" /><p className="muted" style={{ textAlign: 'center' }}>Chargement…</p></div>

  const admin = ['gerante', 'comptable'].includes(me.role)
  const ctx = { me, ref, admin, comptable: admin, toast, sous: r.sous, reloadRef: async () => setRef(await api.referentiel(admin)) }
  const Ecran = ECRANS[r.page]
  // Barre du bas : les deux gestes du quotidien au milieu, Vente et Dépense
  const nav = [['accueil', 'home', 'Accueil'], admin ? ['caisse', 'caisse', 'Caisse'] : ['stock', 'stock', 'Stock'], ['vente', 'plus', 'Vente'], ['depense', 'down', 'Dépense'], ['plus', 'menu', 'Menu']]

  return (
    <Ctx.Provider value={ctx}>
      {api.DEMO && <div className="demo">Mode démo : données d'exemple, rien n'est enregistré</div>}
      <div className="app"><Ecran key={r.page + r.sous} /></div>
      <nav className="nav" aria-label="Navigation">
        {nav.map(([p, ico, label]) => p === 'vente' || p === 'depense'
          ? <button key={p} className={'mid' + (p === 'depense' ? ' dep' : '')} onClick={() => (p === 'vente' ? (location.hash = 'vente') : setDep(true))}><span><Ico n={ico} s={2.6} /></span>{label}</button>
          : <button key={p} className={r.page === p ? 'on' : ''} onClick={() => (location.hash = p)}><Ico n={ico} s={2} />{label}</button>)}
      </nav>
      {dep && <DepenseSheet onClose={() => setDep(false)} onDone={() => (location.hash = admin ? 'caisse' : 'accueil')} />}
      {msg && <div className={'toast' + (msg.err ? ' err' : '')} role="status">{msg.t}</div>}
    </Ctx.Provider>
  )
}
