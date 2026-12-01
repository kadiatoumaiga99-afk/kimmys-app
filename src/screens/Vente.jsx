import React, { useMemo, useState } from 'react'
import api from '../api.js'
import { useApp } from '../App.jsx'
import { F, Ico, Top, Sheet, Chips, Photo, MOYENS, moyenNom, toInt, uuid, initiales, compresser } from '../util.jsx'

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

  const produits = ref.produits.filter(p => p.actif)
  const liste = produits.filter(p => (!cat || p.categorie_id === cat) && p.nom.toLowerCase().includes(q.toLowerCase()))
  const n = Object.values(panier).reduce((a, b) => a + b, 0)
  const total = Object.entries(panier).reduce((s, [id, k]) => s + (produits.find(p => p.id === +id)?.prix || 0) * k, 0)
  const add = (id, d = 1) => setPanier(p => { const x = { ...p, [id]: (p[id] || 0) + d }; if (x[id] <= 0) delete x[id]; return x })

  if (fait) return <Fin fait={fait} onNew={() => { setFait(null); setPanier({}) }} />

  return (
    <section>
      <Top titre="Nouvelle vente" sous="Commande reçue au téléphone ou au comptoir" />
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
      {admin && <a className="btn o" href="#plus-ventes" style={{ textDecoration: 'none', marginBottom: n > 0 ? 90 : 0 }}>Voir ou supprimer les ventes du jour</a>}
      {n > 0 && !ouvert && (
        <div className="cart"><div className="t"><small>{n} article{n > 1 ? 's' : ''}</small><b>{F(total)}</b></div>
          <button className="cta" onClick={() => setOuvert(true)}>Continuer →</button></div>)}
      {ouvert && <Finaliser panier={panier} add={add} produits={produits} onClose={() => setOuvert(false)}
        onDone={f => { setOuvert(false); setFait(f) }} />}
    </section>
  )
}

function Finaliser({ panier, add, produits, onClose, onDone }) {
  const { ref, admin, me, toast } = useApp()
  const [client, setClient] = useState({ nom: '', telephone: '', quartier: '' })
  const [mode, setMode] = useState('retrait')
  const [livreur, setLivreur] = useState(ref.livreurs.find(l => l.actif)?.id || '')
  const [frais, setFrais] = useState('')
  const [fraisOM, setFraisOM] = useState(false)
  const [moyen, setMoyen] = useState('especes')
  const [split, setSplit] = useState({ especes: '', orange_money: '', wave: '' })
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
  const sommeSplit = Object.values(split).reduce((s, v) => s + toInt(v), 0)

  const chercher = async tel => {
    try { const c = await api.trouverClient(tel); if (c) { setClient(x => ({ ...x, nom: x.nom || c.nom, quartier: x.quartier || c.quartier || '' })); toast('Client retrouvé : ' + c.nom) } } catch { /* rien */ }
  }

  const valider = async () => {
    if (moyen === 'plusieurs' && sommeSplit !== aPayer) return toast(`Le total des paiements (${F(sommeSplit)}) doit faire ${F(aPayer)}.`, true)
    if (toInt(remise) > 0 && !motifRemise.trim()) return toast('Indiquez le motif de la remise.', true)
    setBusy(true)
    try {
      let client_id = null
      if (client.telephone.replace(/\D/g, '').length >= 8 && client.nom.trim()) client_id = (await api.sauverClient({ nom: client.nom.trim(), telephone: client.telephone, quartier: client.quartier || null })).id
      const id = uuid()
      const paiements = moyen === 'plusieurs'
        ? Object.entries(split).filter(([, v]) => toInt(v) > 0).map(([m, v]) => ({ moyen: m, montant: toInt(v) }))
        : aPayer > 0 ? [{ moyen, montant: aPayer }] : []
      await api.creerVente({
        vente: { id, client_id, client_nom: client.nom.trim() || null, mode, livreur_id: mode === 'livraison' && livreur ? +livreur : null, quartier: client.quartier || null,
          frais_livraison: mode === 'livraison' ? toInt(frais) : 0, evenement_id: ev || null, remise: toInt(remise), motif_remise: motifRemise || null, note: heureVoulue ? 'Pour ' + heureVoulue : null },
        lignes: lignes.map(l => ({ produit_id: l.p.id, quantite: l.q, prix_unitaire: l.p.prix })),
        paiements
      })
      if (fraisOM && toInt(frais) > 0 && admin) {
        await api.ajouterMouvements([{ type: 'livraison_a_reverser', moyen: 'orange_money', montant: toInt(frais), libelle: 'Livraison payée sur OM', vente_id: id, livreur_id: +livreur || null }])
      }
      const liv = ref.livreurs.find(l => l.id === +livreur)
      const texte = [`*Commande Kimmy's*${heureVoulue ? ' — pour ' + heureVoulue : ''}`, ...lignes.map(l => `• ${l.q} × ${l.p.nom}`),
        `Total : ${F(net)}${paiements.length ? ' (' + paiements.map(p => moyenNom(p.moyen)).join(' + ') + ')' : ''}`,
        client.nom ? `Client : ${client.nom}${client.telephone ? ' · ' + client.telephone : ''}` : null,
        mode === 'livraison' ? `Livraison : ${client.quartier || '—'}${liv ? ' · ' + liv.nom : ''}` : 'Retrait sur place'].filter(Boolean).join('\n')
      onDone({ texte, total: net })
    } catch (e) { toast(e.message, true) } finally { setBusy(false) }
  }

  return (
    <Sheet onClose={onClose}>
      <h2>Finaliser la vente</h2>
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
        {admin && toInt(frais) > 0 && <label className="line" style={{ justifyContent: 'flex-start', gap: 10 }}>
          <input type="checkbox" checked={fraisOM} onChange={e => setFraisOM(e.target.checked)} style={{ width: 22, height: 22 }} />
          Le client a payé la livraison sur l'OM de Kimmy's (à reverser au livreur)</label>}
        <label className="f" htmlFor="hv">Heure souhaitée</label>
        <input className="inp" id="hv" value={heureVoulue} onChange={e => setHeureVoulue(e.target.value)} placeholder="ex. 13 h" />
      </>}

      <label className="f">Paiement</label>
      <Chips options={[...MOYENS.filter(m => m[0] !== 'banque'), ['plusieurs', 'Plusieurs']]} value={moyen} onChange={setMoyen} />
      {moyen === 'plusieurs' && <div className="pl">
        {MOYENS.filter(m => m[0] !== 'banque').map(([m, l]) => (
          <div key={m} className="line"><span>{l}</span><input className="inp" style={{ width: 150, textAlign: 'right' }} inputMode="numeric" value={split[m]} onChange={e => setSplit({ ...split, [m]: e.target.value })} placeholder="0" /></div>))}
        <p className="muted" style={{ margin: 0 }}>Total saisi : {F(sommeSplit)} sur {F(aPayer)}</p>
      </div>}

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
  const wa = 'https://wa.me/?text=' + encodeURIComponent(fait.texte)
  return (
    <section>
      <Top titre="Vente enregistrée" sous="L'argent est dans la caisse, les emballages sont sortis du stock" back={false} />
      <div className="card"><div className="h"><b>Total encaissé</b><span className="pill p-ok">{F(fait.total)}</span></div>
        <div className="wa">{fait.texte}</div></div>
      <a className="btn g" href={wa} target="_blank" rel="noreferrer" style={{ textDecoration: 'none' }}>Envoyer sur WhatsApp</a>
      <button className="btn" onClick={onNew}>Nouvelle vente</button>
      <button className="btn o" onClick={() => (location.hash = 'accueil')}>Accueil</button>
    </section>
  )
}
