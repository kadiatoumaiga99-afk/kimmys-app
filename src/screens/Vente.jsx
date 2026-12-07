import React, { useEffect, useMemo, useState } from 'react'
import api from '../api.js'
import { useApp } from '../App.jsx'
import { F, Ico, Top, Sheet, Chips, Photo, toInt, uuid, initiales, compresser, today, heure, dateLongue, dateCourte } from '../util.jsx'

export default function Vente() {
  const { ref, admin, me, toast, reloadRef } = useApp()
  const [cat, setCat] = useState(0)
  const photo = async (p, file) => {
    try { toast('Envoi de la photo…'); const path = await api.uploadPhoto(await compresser(file, 800), 'produits'); await api.majProduit(p.id, { photo_path: path }); await reloadRef(); toast('Photo ajoutée') } catch (e) { toast(e.message, true) }
  }
  const [q, setQ] = useState('')
  const [panier, setPanier] = useState({})
  const [ouvert, setOuvert] = useState(false)
  const [fait, setFait] = useState(null)
  const [jour, setJour] = useState(today())  // vente notée après coup : choisir le jour
  const passe = jour < today()

  const produits = ref.produits.filter(p => p.actif)
  const liste = produits.filter(p => (!cat || p.categorie_id === cat) && p.nom.toLowerCase().includes(q.toLowerCase()))
  const n = Object.values(panier).reduce((a, b) => a + b, 0)
  const total = Object.entries(panier).reduce((s, [id, k]) => s + (produits.find(p => p.id === +id)?.prix || 0) * k, 0)
  const add = (id, d = 1) => setPanier(p => { const x = { ...p, [id]: (p[id] || 0) + d }; if (x[id] <= 0) delete x[id]; return x })

  if (fait) return <Fin fait={fait} onNew={() => { setFait(null); setPanier({}) }} />


  return (
    <section>
      <Top titre="Ventes" sous="Commande reçue au téléphone ou au comptoir" />
      <label className={'datev' + (passe ? ' passe' : '')}>
        <Ico n="cal" /><span><small>Date de la vente</small><b>{passe ? dateLongue(new Date(jour + 'T12:00:00Z')) : "Aujourd'hui"}</b></span><em>Changer</em>
        <input type="date" value={jour} max={today()} onChange={e => e.target.value && setJour(e.target.value)} aria-label="Date de la vente" />
      </label>
      {admin && !passe && <VentesDuJour />}
      <label className="search"><Ico n="search" /><input value={q} onChange={e => setQ(e.target.value)} placeholder="Chercher un produit…" aria-label="Chercher un produit" /></label>
      <div className="cats">
        <button className={'cat' + (!cat ? ' on' : '')} onClick={() => setCat(0)}><div className="c">★</div>Tout</button>
        {ref.categoriesProduit.map(c => (
          <button key={c.id} className={'cat' + (cat === c.id ? ' on' : '')} onClick={() => setCat(c.id)}>
            <div className="c">{ref.urls[c.photo_path] ? <img src={ref.urls[c.photo_path]} alt="" /> : initiales(c.nom)}</div>{c.nom}
          </button>))}
      </div>
      <div className="grid" style={{ marginTop: 8 }}>
        {liste.map(p => (
          <div key={p.id} className="prod">
            <div style={{ position: 'relative' }}>
              <button className="img" style={{ width: '100%' }} onClick={() => add(p.id)} aria-label={'Ajouter ' + p.nom}>
                {ref.urls[p.photo_path] ? <img src={ref.urls[p.photo_path]} alt="" /> : initiales(p.nom)}
                {panier[p.id] > 0 && <span className="q">×{panier[p.id]}</span>}
              </button>
              {admin && <label className="camb"><Ico n="cam" />{p.photo_path ? 'Changer' : 'Photo'}
                <input type="file" accept="image/*" hidden onChange={e => e.target.files[0] && photo(p, e.target.files[0])} /></label>}
            </div>
            <h3>{p.nom}</h3><p>{p.composition}</p>
            <div className="ft"><b>{F(p.prix)}</b><button className="plus" onClick={() => add(p.id)} aria-label={'Ajouter ' + p.nom}>+</button></div>
          </div>))}
        {!liste.length && <div className="empty">Aucun produit trouvé.</div>}
      </div>
      {n > 0 && <div style={{ height: 90 }} />}
      {n > 0 && !ouvert && (
        <div className="cart"><div className="t"><small>{n} article{n > 1 ? 's' : ''}</small><b>{F(total)}</b></div>
          <button className="cta" onClick={() => setOuvert(true)}>Continuer →</button></div>)}
      {ouvert && <Finaliser jour={jour} panier={panier} add={add} produits={produits} onClose={() => setOuvert(false)}
        onDone={f => { setOuvert(false); setFait(f) }} />}
    </section>
  )
}

function Finaliser({ jour, panier, add, produits, onClose, onDone }) {
  const { ref, admin, me, toast } = useApp()
  const [client, setClient] = useState({ nom: '', telephone: '', quartier: '' })
  const [mode, setMode] = useState('retrait')
  const [livreur, setLivreur] = useState(ref.livreurs.find(l => l.actif)?.id || '')
  const [frais, setFrais] = useState('')
  const [remise, setRemise] = useState('')
  const [motifRemise, setMotifRemise] = useState('')
  const [ev, setEv] = useState('')
  const [montantEv, setMontantEv] = useState('')
  const [heureVoulue, setHeureVoulue] = useState('')
  const [busy, setBusy] = useState(false)

  const lignes = Object.entries(panier).map(([id, q]) => ({ p: produits.find(p => p.id === +id), q })).filter(l => l.p)
  const brut = lignes.reduce((s, l) => s + l.p.prix * l.q, 0)
  const net = Math.max(0, brut - toInt(remise))
  const aPayer = ev ? (montantEv === '' ? net : toInt(montantEv)) : net

  const chercher = async tel => {
    try { const c = await api.trouverClient(tel); if (c) { setClient(x => ({ ...x, nom: x.nom || c.nom, quartier: x.quartier || c.quartier || '' })); toast('Client retrouvé : ' + c.nom) } } catch { /* rien */ }
  }

  const valider = async () => {
    if (toInt(remise) > 0 && !motifRemise.trim()) return toast('Indiquez le motif de la remise.', true)
    setBusy(true)
    try {
      let client_id = null
      if (client.telephone.replace(/\D/g, '').length >= 8 && client.nom.trim()) client_id = (await api.sauverClient({ nom: client.nom.trim(), telephone: client.telephone, quartier: client.quartier || null })).id
      const id = uuid()
      const paiements = aPayer > 0 ? [{ moyen: 'especes', montant: aPayer }] : []  // une seule caisse
      await api.creerVente({
        vente: { id, ...(jour < today() ? { created_at: jour + 'T12:00:00Z' } : {}), client_id, client_nom: client.nom.trim() || null, mode, livreur_id: mode === 'livraison' && livreur ? +livreur : null, quartier: client.quartier || null,
          frais_livraison: mode === 'livraison' ? toInt(frais) : 0, evenement_id: ev || null, remise: toInt(remise), motif_remise: motifRemise || null, note: heureVoulue ? 'Pour ' + heureVoulue : null },
        lignes: lignes.map(l => ({ produit_id: l.p.id, quantite: l.q, prix_unitaire: l.p.prix })),
        paiements
      })
      const liv = ref.livreurs.find(l => l.id === +livreur)
      const texte = [`*Commande Kimmy's*${heureVoulue ? ' — pour ' + heureVoulue : ''}`, ...lignes.map(l => `• ${l.q} × ${l.p.nom}`),
        `Total : ${F(net)}`,
        client.nom ? `Client : ${client.nom}${client.telephone ? ' · ' + client.telephone : ''}` : null,
        mode === 'livraison' ? `Livraison : ${client.quartier || '—'}${liv ? ' · ' + liv.nom : ''}` : 'Retrait sur place'].filter(Boolean).join('\n')
      onDone({ texte, total: net, id })
    } catch (e) { toast(e.message, true) } finally { setBusy(false) }
  }

  return (
    <Sheet onClose={onClose}>
      <h2>Finaliser la vente</h2>
      {jour < today() && <p className="pill p-warn" style={{ display: 'inline-block' }}>Vente du {dateCourte(jour)}</p>}
      {lignes.map(({ p, q }) => (
        <div key={p.id} className="line"><span>{p.nom}<br /><small className="muted">{F(p.prix)}</small></span>
          <span className="qty"><button onClick={() => add(p.id, -1)} aria-label="Retirer">−</button><b>{q}</b><button onClick={() => add(p.id)} aria-label="Ajouter">+</button></span></div>))}
      {!lignes.length && <p className="muted">Panier vide.</p>}
      <div className="line" style={{ fontSize: 18, borderTop: '1px dashed var(--line)', marginTop: 6, paddingTop: 10 }}><span>Total</span><b>{F(net)}</b></div>

      <label className="f" htmlFor="tel">Téléphone du client</label>
      <input className="inp" id="tel" inputMode="tel" value={client.telephone} onChange={e => setClient({ ...client, telephone: e.target.value })} onBlur={e => chercher(e.target.value)} placeholder="Facultatif" />
      <label className="f" htmlFor="cn">Nom du client</label>
      <input className="inp" id="cn" value={client.nom} onChange={e => setClient({ ...client, nom: e.target.value })} placeholder="Facultatif" />

      <label className="f">Mode</label>
      <Chips options={[['retrait', 'Retrait sur place'], ['livraison', 'Livraison']]} value={mode} onChange={setMode} />
      {mode === 'livraison' && <>
        <label className="f" htmlFor="qu">Quartier / adresse</label>
        <input className="inp" id="qu" value={client.quartier} onChange={e => setClient({ ...client, quartier: e.target.value })} />
        <label className="f">Livreur</label>
        {ref.livreurs.filter(l => l.actif).length
          ? <Chips options={ref.livreurs.filter(l => l.actif).map(l => [l.id, l.nom])} value={+livreur} onChange={setLivreur} />
          : <p className="muted">Aucun livreur enregistré (Menu &gt; Livreurs).</p>}
        <label className="f" htmlFor="fr">Frais de livraison (payés au livreur, hors chiffre d'affaires)</label>
        <input className="inp" id="fr" inputMode="numeric" value={frais} onChange={e => setFrais(e.target.value)} placeholder="ex. 1 500" />
        <label className="f" htmlFor="hv">Heure souhaitée</label>
        <input className="inp" id="hv" value={heureVoulue} onChange={e => setHeureVoulue(e.target.value)} placeholder="ex. 13 h" />
      </>}

      <details style={{ marginTop: 14 }}>
        <summary style={{ fontWeight: 700, cursor: 'pointer' }}>Remise ou événement</summary>
        <label className="f" htmlFor="re">Remise (prix spécial)</label>
        <input className="inp" id="re" inputMode="numeric" value={remise} onChange={e => setRemise(e.target.value)} placeholder="0" />
        {toInt(remise) > 0 && <input className="inp" style={{ marginTop: 8 }} value={motifRemise} onChange={e => setMotifRemise(e.target.value)} placeholder="Motif de la remise" />}
        {admin && ref.evenements.length > 0 && <>
          <label className="f" htmlFor="ev">Événement</label>
          <select className="inp" id="ev" value={ev} onChange={e => setEv(e.target.value)}>
            <option value="">Aucun</option>
            {ref.evenements.filter(e => e.statut !== 'annule').map(e => <option key={e.id} value={e.id}>{e.nom}</option>)}
          </select>
          {ev && <><label className="f" htmlFor="me">Montant encaissé maintenant (acompte)</label>
            <input className="inp" id="me" inputMode="numeric" value={montantEv} onChange={e => setMontantEv(e.target.value)} placeholder={String(net)} /></>}
        </>}
      </details>

      <button className="btn g" disabled={busy || !lignes.length} onClick={valider}>{busy ? 'Enregistrement…' : `Encaisser ${F(aPayer)}`}</button>
      <button className="btn o" onClick={onClose}>Retour</button>
    </Sheet>
  )
}

function Fin({ fait, onNew }) {
  const { admin } = useApp()
  const [supp, setSupp] = useState(false)
  const wa = 'https://wa.me/?text=' + encodeURIComponent(fait.texte)
  return (
    <section>
      <Top titre="Vente enregistrée" sous="L'argent est dans la caisse, les emballages sont sortis du stock" back={false} />
      <div className="card"><div className="h"><b>Total encaissé</b><span className="pill p-ok">{F(fait.total)}</span></div>
        <div className="wa">{fait.texte}</div></div>
      <a className="btn g" href={wa} target="_blank" rel="noreferrer" style={{ textDecoration: 'none' }}>Envoyer sur WhatsApp</a>
      <button className="btn" onClick={onNew}>Nouvelle vente</button>
      <button className="btn o" onClick={() => (location.hash = 'accueil')}>Accueil</button>
      {admin && (supp ? <SupprimerVente id={fait.id} onDone={onNew} onCancel={() => setSupp(false)} />
        : <button className="btn r" onClick={() => setSupp(true)}>Erreur ? Supprimer cette vente</button>)}
    </section>
  )
}

// Supprimer une vente : un motif en un geste, l'argent et les emballages sont remis automatiquement
export function SupprimerVente({ id, onDone, onCancel }) {
  const { me, toast } = useApp()
  const [motif, setMotif] = useState('Erreur de saisie'); const [busy, setBusy] = useState(false)
  const go = async () => { setBusy(true); try { await api.annulerVente(id, motif.trim(), me.id); toast('Vente supprimée : argent et emballages remis'); onDone() } catch (e) { toast(e.message, true) } finally { setBusy(false) } }
  return <div className="card" style={{ marginTop: 10, background: 'var(--bad-soft)' }}>
    <b>Pourquoi supprimer ?</b>
    <Chips options={[['Erreur de saisie', 'Erreur de saisie'], ['Client a annulé', 'Client a annulé'], ['Doublon', 'Vente en double']]} value={motif} onChange={setMotif} />
    <input className="inp" style={{ marginTop: 8 }} value={motif} onChange={e => setMotif(e.target.value)} aria-label="Motif" />
    <button className="btn r" disabled={busy || !motif.trim()} onClick={go}>Supprimer la vente</button>
    <button className="btn o" onClick={onCancel}>Garder la vente</button>
  </div>
}

function VentesDuJour() {
  const { ref, toast } = useApp()
  const [v, setV] = useState(null); const [open, setOpen] = useState(false); const [sel, setSel] = useState(null); const [n, setN] = useState(0)
  useEffect(() => { api.ventes(today()).then(x => setV(x.filter(y => !y.annule_le))).catch(e => toast(e.message, true)) }, [n])
  const pn = id => ref.produits.find(p => p.id === id)?.nom || '?'
  if (!v) return null
  return <>
    <button className="row" style={{ marginBottom: 10 }} onClick={() => setOpen(true)}>
      <div className="t"><b>Ventes d'aujourd'hui : {v.length} · {F(v.reduce((s, x) => s + x.total, 0))}</b><small>Touchez pour voir ou supprimer une vente</small></div>
      <span className="pill p-or">Voir</span></button>
    {open && <Sheet onClose={() => { setOpen(false); setSel(null) }}>
      <h2>Ventes d'aujourd'hui</h2>
      {!v.length && <p className="muted">Aucune vente aujourd'hui.</p>}
      {v.map(x => <div key={x.id} className="card" style={{ marginTop: 8 }}>
        <div className="line" style={{ padding: 0 }}><span><b>{heure(x.created_at)}{x.client_nom ? ' · ' + x.client_nom : ''}</b><br /><small className="muted">{x.vente_lignes.map(l => `${l.quantite} × ${pn(l.produit_id)}`).join(', ')}</small></span><b>{F(x.total)}</b></div>
        {sel === x.id ? <SupprimerVente id={x.id} onDone={() => { setSel(null); setN(k => k + 1) }} onCancel={() => setSel(null)} />
          : <button className="btn sm r" onClick={() => setSel(x.id)}>Supprimer</button>}
      </div>)}
    </Sheet>}
  </>
}
