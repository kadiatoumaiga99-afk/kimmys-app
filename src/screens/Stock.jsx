import React, { useEffect, useState } from 'react'
import api from '../api.js'
import { useApp } from '../App.jsx'
import { N, Top, Sheet, Chips, Photo, toNum, compresser } from '../util.jsx'

const ONGLETS = [['emballage', 'Emballages'], ['ingredient', 'Ingrédients'], ['energie', 'Énergie']]

export default function Stock() {
  const { ref, toast } = useApp()
  const [st, setSt] = useState(null)
  const [tab, setTab] = useState('emballage')
  const [sel, setSel] = useState(null)
  const [n, setN] = useState(0)
  useEffect(() => { api.stock().then(setSt).catch(e => toast(e.message, true)) }, [n])
  const liste = st ? st.filter(s => s.genre === tab) : []
  const nbAlertes = g => st ? st.filter(s => s.genre === g && s.alerte).length : 0

  return (
    <section>
      <Top titre="Stock" sous="Mis à jour à chaque vente, achat et production" />
      <div className="tabs">{ONGLETS.map(([g, l]) => <button key={g} className={'tab' + (tab === g ? ' on' : '')} onClick={() => setTab(g)}>{l}{nbAlertes(g) ? ` · ${nbAlertes(g)}` : ''}</button>)}</div>
      <div className="list">
        {st && !liste.length && <div className="empty">Aucun article.</div>}
        {liste.map(s => (
          <button key={s.genre + s.id} className="row" onClick={() => setSel(s)}>
            <Photo url={ref.urls[s.photo_path]} nom={s.nom} />
            <div className="t"><b>{s.nom}</b><small>Alerte sous {N(s.seuil_alerte)} {s.unite}</small></div>
            <span className="amt">{N(s.quantite)} <small className="muted">{s.unite}</small></span>
            {s.alerte ? <span className="pill p-bad">Bas</span> : <span className="pill p-ok">OK</span>}
          </button>))}
      </div>
      <button className="btn o" onClick={() => setSel({ nouveau: true, genre: tab })}>+ Ajouter un article</button>
      <p className="muted">Touchez un article pour compter le stock réel (inventaire), changer le seuil d'alerte ou ajouter sa photo.</p>
      {sel && <ArticleSheet s={sel} onClose={() => setSel(null)} onDone={() => setN(x => x + 1)} />}
    </section>
  )
}

function ArticleSheet({ s, onClose, onDone }) {
  const { reloadRef, toast } = useApp()
  const [compte, setCompte] = useState('')
  const [seuil, setSeuil] = useState(s.nouveau ? '' : String(s.seuil_alerte).replace('.', ','))
  const [nom, setNom] = useState(s.nom || ''); const [unite, setUnite] = useState(s.unite || (s.genre === 'emballage' ? 'pièce' : 'kg'))
  const [busy, setBusy] = useState(false)
  const genreTable = s.genre === 'emballage' ? 'emballage' : 'ingredient'
  const run = async (fn, ok) => { setBusy(true); try { await fn(); toast(ok); onDone(); onClose() } catch (e) { toast(e.message, true) } finally { setBusy(false) } }

  if (s.nouveau) return (
    <Sheet onClose={onClose}>
      <h2>Nouvel article</h2>
      <label className="f" htmlFor="an">Nom</label><input className="inp" id="an" value={nom} onChange={e => setNom(e.target.value)} />
      <label className="f" htmlFor="au">Unité</label><input className="inp" id="au" value={unite} onChange={e => setUnite(e.target.value)} placeholder="pièce, kg, litre, paquet…" />
      <label className="f" htmlFor="as">Seuil d'alerte</label><input className="inp" id="as" inputMode="decimal" value={seuil} onChange={e => setSeuil(e.target.value)} />
      <button className="btn" disabled={busy || !nom.trim()} onClick={() => run(async () => {
        await api.ajouterArticle(genreTable, { nom: nom.trim(), unite, seuil_alerte: toNum(seuil), ...(genreTable === 'ingredient' ? { type: s.genre } : {}) }); await reloadRef()
      }, 'Article ajouté')}>Ajouter</button>
      <button className="btn o" onClick={onClose}>Annuler</button>
    </Sheet>)

  const ecart = compte === '' ? 0 : toNum(compte) - s.quantite
  const photo = async file => run(async () => { const p = await api.uploadPhoto(await compresser(file, 600), 'articles'); await api.majArticle(genreTable, s.id, { photo_path: p }); await reloadRef() }, 'Photo ajoutée')
  return (
    <Sheet onClose={onClose}>
      <h2>{s.nom}</h2>
      <div className="line"><span>Stock selon l'appli</span><b>{N(s.quantite)} {s.unite}</b></div>
      <label className="f" htmlFor="ic">Inventaire : quantité comptée</label>
      <input className="inp" id="ic" inputMode="decimal" value={compte} onChange={e => setCompte(e.target.value)} placeholder={'En ' + s.unite} />
      {compte !== '' && <p style={{ fontWeight: 700, color: ecart ? 'var(--warn)' : 'var(--ok)' }}>{ecart ? `Écart : ${ecart > 0 ? '+' : ''}${N(ecart)} ${s.unite}` : 'Pas d\'écart'}</p>}
      <button className="btn" disabled={busy || compte === '' || !ecart} onClick={() => run(() => api.mouvementStock({
        [genreTable === 'emballage' ? 'emballage_id' : 'ingredient_id']: s.id, quantite: ecart, motif: 'inventaire', note: `Compté ${N(toNum(compte))} ${s.unite}`
      }), 'Inventaire enregistré')}>Corriger le stock</button>
      <label className="f" htmlFor="is">Seuil d'alerte</label>
      <div style={{ display: 'flex', gap: 8 }}><input className="inp" id="is" inputMode="decimal" value={seuil} onChange={e => setSeuil(e.target.value)} />
        <button className="btn sm o" style={{ width: 140, marginTop: 0, height: 48 }} disabled={busy} onClick={() => run(async () => { await api.majArticle(genreTable, s.id, { seuil_alerte: toNum(seuil) }); await reloadRef() }, 'Seuil modifié')}>Enregistrer</button></div>
      <label className="f" htmlFor="ip">Photo</label>
      <input className="inp" id="ip" type="file" accept="image/*" style={{ paddingTop: 11 }} onChange={e => e.target.files[0] && photo(e.target.files[0])} />
      <button className="btn o" onClick={onClose}>Fermer</button>
    </Sheet>
  )
}
