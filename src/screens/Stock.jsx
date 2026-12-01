import React, { useEffect, useState } from 'react'
import api from '../api.js'
import { useApp } from '../App.jsx'
import { N, Ico, Top, Sheet, Chips, Photo, toNum, compresser } from '../util.jsx'

const ONGLETS = [['emballage', 'Emballages'], ['ingredient', 'Ingrédients'], ['energie', 'Énergie']]

export default function Stock() {
  const { ref, toast, reloadRef } = useApp()
  const [st, setSt] = useState(null)
  const photo = async (s, file) => {
    try { toast('Envoi de la photo…'); const p = await api.uploadPhoto(await compresser(file, 600), 'articles'); await api.majArticle(s.genre === 'emballage' ? 'emballage' : 'ingredient', s.id, { photo_path: p }); await reloadRef(); setN(x => x + 1); toast('Photo ajoutée') } catch (e) { toast(e.message, true) }
  }
  const [tab, setTab] = useState('emballage')
  const [sel, setSel] = useState(null)
  const [n, setN] = useState(0)
  useEffect(() => { api.stock().then(setSt).catch(e => toast(e.message, true)) }, [n])
  const prixU = s => +((s.genre === 'emballage' ? ref.emballages : ref.ingredients).find(x => x.id === s.id)?.dernier_prix_unitaire || 0)
  const liste = st ? st.filter(s => s.genre === tab) : []
  const nbAlertes = g => st ? st.filter(s => s.genre === g && s.alerte).length : 0

  return (
    <section>
      <Top titre="Stock" sous="Mis à jour à chaque vente, achat et production" />
      <div className="tabs">{ONGLETS.map(([g, l]) => <button key={g} className={'tab' + (tab === g ? ' on' : '')} onClick={() => setTab(g)}>{l}{nbAlertes(g) ? ` · ${nbAlertes(g)}` : ''}</button>)}</div>
      <div className="list">
        {st && !liste.length && <div className="empty">Aucun article.</div>}
        {liste.map(s => (
          <div key={s.genre + s.id} className="row" role="button" tabIndex={0} onClick={() => setSel(s)}>
            <label className="camr" title={s.photo_path ? 'Changer la photo' : 'Ajouter une photo'} onClick={e => e.stopPropagation()}>
              {ref.urls[s.photo_path] ? <img src={ref.urls[s.photo_path]} alt="" style={{ width: 44, height: 44, objectFit: 'cover', borderRadius: 12 }} /> : <Ico n="cam" />}
              <input type="file" accept="image/*" hidden onChange={e => e.target.files[0] && photo(s, e.target.files[0])} /></label>
            <div className="t"><b>{s.nom}</b><small>Alerte sous {N(s.seuil_alerte)} {s.unite}{prixU(s) ? ` · ${N(prixU(s))} F l'unité` : ''}</small></div>
            <span className="amt">{N(s.quantite)} <small className="muted">{s.unite}</small></span>
            {s.alerte ? <span className="pill p-bad">Bas</span> : <span className="pill p-ok">OK</span>}
          </div>))}
      </div>
      <button className="btn o" onClick={() => setSel({ nouveau: true, genre: tab })}>+ Ajouter un article</button>
      <p className="muted">Touchez l'appareil photo pour ajouter la photo d'un article. Touchez l'article pour compter le stock (inventaire), changer le seuil ou le prix.</p>
      {sel && <ArticleSheet s={sel} onClose={() => setSel(null)} onDone={() => setN(x => x + 1)} />}
    </section>
  )
}

function ArticleSheet({ s, onClose, onDone }) {
  const { ref, admin, reloadRef, toast } = useApp()
  const art = s.nouveau ? null : (s.genre === 'emballage' ? ref.emballages : ref.ingredients).find(x => x.id === s.id)
  const [prix, setPrix] = useState(art?.dernier_prix_unitaire ? String(+art.dernier_prix_unitaire) : '')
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
      {admin && <><label className="f" htmlFor="ap">Prix d'achat par {unite || 'unité'} (FCFA)</label><input className="inp" id="ap" inputMode="decimal" value={prix} onChange={e => setPrix(e.target.value)} /></>}
      <button className="btn" disabled={busy || !nom.trim()} onClick={() => run(async () => {
        await api.ajouterArticle(genreTable, { nom: nom.trim(), unite, seuil_alerte: toNum(seuil), ...(admin && toNum(prix) ? { dernier_prix_unitaire: toNum(prix) } : {}), ...(genreTable === 'ingredient' ? { type: s.genre } : {}) }); await reloadRef()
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
      {admin && <><label className="f" htmlFor="ipx">Prix d'achat par {s.unite} (FCFA)</label>
        <div style={{ display: 'flex', gap: 8 }}><input className="inp" id="ipx" inputMode="decimal" value={prix} onChange={e => setPrix(e.target.value)} placeholder="ex. 150" />
          <button className="btn sm o" style={{ width: 140, marginTop: 0, height: 48 }} disabled={busy || !toNum(prix)} onClick={() => run(async () => { await api.majArticle(genreTable, s.id, { dernier_prix_unitaire: toNum(prix) }); await reloadRef() }, 'Prix enregistré')}>Enregistrer</button></div>
        <p className="muted" style={{ margin: '4px 0 0' }}>Mis à jour tout seul à chaque achat noté avec une quantité. Sert au coût de revient des box.</p></>}
      <label className="f" htmlFor="ip">Photo</label>
      {ref.urls[s.photo_path] && <img src={ref.urls[s.photo_path]} alt="" style={{ width: 120, height: 120, objectFit: 'cover', borderRadius: 14, display: 'block', marginBottom: 8 }} />}
      <label className="btn o" style={{ marginTop: 0, cursor: 'pointer' }}><Ico n="cam" c="var(--choc)" />{s.photo_path ? 'Changer la photo' : 'Ajouter une photo'}
        <input id="ip" type="file" accept="image/*" hidden onChange={e => e.target.files[0] && photo(e.target.files[0])} /></label>
      <button className="btn o" onClick={onClose}>Fermer</button>
    </Sheet>
  )
}
