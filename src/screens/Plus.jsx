import React, { useEffect, useState } from 'react'
import api from '../api.js'
import { useApp } from '../App.jsx'
import { exporterMois, partagerFichier, LIVRETS } from '../export.js'
import DepenseSheet from './Depense.jsx'
import { F, N, Ico, Top, Sheet, Chips, Photo, ROLES, moyenNom, toInt, toNum, today, heure, dateCourte, compresser } from '../util.jsx'

export default function Plus() {
  const { sous, admin, me } = useApp()
  const pages = { anciens: Anciens, exports: Exports, ventes: Ventes, depenses: Depenses, evenements: Evenements, catalogue: Catalogue, livreurs: Livreurs, equipe: Equipe }
  if (pages[sous]) { const P = pages[sous]; return <P /> }
  const T = [['ventes', 'list', 'Ventes', 'Historique, annulation'], ['depenses', 'down', 'Dépenses', admin ? 'Toutes les dépenses' : 'Mes dépenses'],
    ...(admin ? [['anciens', 'inv', 'Anciens livrets', 'Juin 2025 à novembre 2026'], ['exports', 'inv', 'Exports Excel', 'Livrets du mois'], ['evenements', 'cal', 'Événements', 'Acomptes, soldes, marge'], ['catalogue', 'tag', 'Catalogue', 'Produits, prix, photos'], ['livreurs', 'bike', 'Livreurs', 'Liste des livreurs'], ['equipe', 'users', 'Équipe', 'Rôles et accès']] : [])]
  return (
    <section>
      <Top titre="Menu" sous={`${me.nom} · ${ROLES[me.role]}`} />
      <div className="tiles">
        {T.map(([k, ic, t, s]) => <button key={k} className="tile" onClick={() => (location.hash = 'plus-' + k)}><span className="dot" style={{ width: 40, height: 40 }}><Ico n={ic} c="var(--or)" /></span><b>{t}</b><small>{s}</small></button>)}
        <button className="tile" onClick={() => (location.hash = 'stock')}><span className="dot" style={{ width: 40, height: 40 }}><Ico n="stock" c="var(--or)" /></span><b>Stock</b><small>Emballages, ingrédients</small></button>
        <button className="tile" onClick={() => (location.hash = 'production')}><span className="dot" style={{ width: 40, height: 40 }}><Ico n="prod" c="var(--or)" /></span><b>Production</b><small>Fiches, recettes, pertes</small></button>
      </div>
      <button className="btn r" onClick={() => api.deconnexion()}>Se déconnecter</button>
      <p className="muted" style={{ textAlign: 'center' }}>Kimmy's · version du {__VERSION__}</p>
    </section>
  )
}

const nomMois = m => new Date(m + '-01T00:00:00Z').toLocaleDateString('fr-FR', { month: 'long', year: 'numeric', timeZone: 'UTC' })
function Anciens() {
  const { toast } = useApp()
  const [mois, setMois] = useState(null); const [m, setM] = useState(''); const [l, setL] = useState(null); const [q, setQ] = useState('')
  useEffect(() => { api.historiqueMois().then(x => { setMois(x); if (x[0]) setM(x[0].mois) }).catch(e => toast(e.message, true)) }, [])
  useEffect(() => { if (m) { setL(null); api.historique(m).then(setL).catch(e => toast(e.message, true)) } }, [m])
  const lignes = l ? l.filter(x => x.ordre > 0 && (!q || (x.libelle || '').toLowerCase().includes(q.toLowerCase()))) : []
  const tot = k => lignes.reduce((s, x) => s + (x[k] || 0), 0)
  const fin = l && l.length ? [...l].reverse().find(x => x.solde != null)?.solde : null
  return (
    <section>
      <Top titre="Anciens livrets" sous="Vos livrets de caisse, pour consultation" />
      {mois && !mois.length && <div className="empty">Les anciens livrets ne sont pas encore chargés.</div>}
      {mois && mois.length > 0 && <select className="inp" value={m} onChange={e => setM(e.target.value)} aria-label="Mois" style={{ marginBottom: 10, textTransform: 'capitalize' }}>
        {mois.map(x => <option key={x.mois} value={x.mois}>{nomMois(x.mois)}</option>)}</select>}
      {l && <div className="card">
        <div className="line"><span>Report</span><b>{F(l.find(x => x.ordre === 0)?.solde || 0)}</b></div>
        <div className="line"><span>Entrées</span><b className="up">+{F(tot('entree'))}</b></div>
        <div className="line"><span>Sorties</span><b className="dn">−{F(tot('sortie'))}</b></div>
        <div className="line" style={{ fontSize: 18 }}><span>À reporter</span><b>{F(fin || 0)}</b></div></div>}
      {l && <label className="search" style={{ marginTop: 10 }}><Ico n="search" /><input value={q} onChange={e => setQ(e.target.value)} placeholder="Chercher (ex. viande, EDM)…" aria-label="Chercher" /></label>}
      <div className="list">
        {lignes.map(x => (
          <div key={x.ordre} className="row">
            <div className="t"><b>{x.libelle}</b><small>{x.date_jour ? dateCourte(x.date_jour) : ''}{x.solde != null ? ' · solde ' + F(x.solde) : ''}</small></div>
            <span className={'amt ' + (x.entree ? 'up' : 'dn')}>{x.entree ? '+' + F(x.entree) : x.sortie ? '−' + F(x.sortie) : ''}</span></div>))}
      </div>
    </section>
  )
}

function useJour() {
  const [jour, setJour] = useState(today())
  const lendemain = j => new Date(new Date(j + 'T00:00:00Z').getTime() + 864e5).toISOString().slice(0, 10)
  const sel = <input className="inp" type="date" value={jour} max={today()} onChange={e => e.target.value && setJour(e.target.value)} aria-label="Jour" style={{ marginBottom: 10 }} />
  return [jour, lendemain(jour), sel]
}

function Ventes() {
  const { ref, admin, me, toast } = useApp()
  const [jour, fin, sel] = useJour()
  const [v, setV] = useState(null); const [det, setDet] = useState(null); const [n, setN] = useState(0)
  useEffect(() => { setV(null); api.ventes(jour, fin).then(setV).catch(e => toast(e.message, true)) }, [jour, n])
  const ok = v ? v.filter(x => !x.annule_le) : []
  const pn = id => ref.produits.find(p => p.id === id)?.nom || '?'
  return (
    <section>
      <Top titre="Ventes" sous={v ? `${ok.length} vente${ok.length > 1 ? 's' : ''} · ${F(ok.reduce((s, x) => s + x.total, 0))}` : ''} />
      {sel}
      <div className="list">
        {v && !ok.length && <div className="empty">Aucune vente ce jour-là.</div>}
        {v && v.filter(x => !x.annule_le).map(x => (
          <button key={x.id} className="row" onClick={() => setDet(x)} style={x.annule_le ? { opacity: .5 } : undefined}>
            <div className="t"><b>{x.client_nom || 'Client'}{x.annule_le ? ' · SUPPRIMÉE' : ''}</b>
              <small>{heure(x.created_at)} · {x.vente_lignes.map(l => `${l.quantite} × ${pn(l.produit_id)}`).join(', ')}</small>
              {x.mode === 'livraison' && <small>Livraison</small>}</div>
            <span className="amt">{F(x.total)}</span></button>))}
      </div>
      {det && <Sheet onClose={() => setDet(null)}>
        <h2>{det.client_nom || 'Vente'}</h2>
        {det.vente_lignes.map(l => <div key={l.id} className="line"><span>{l.quantite} × {pn(l.produit_id)}</span><b>{F(l.quantite * l.prix_unitaire)}</b></div>)}
        {det.remise > 0 && <div className="line"><span>Remise ({det.motif_remise})</span><b>−{F(det.remise)}</b></div>}
        <div className="line" style={{ fontSize: 18 }}><span>Total</span><b>{F(det.total)}</b></div>
        {det.vente_paiements.map(p => <div key={p.id} className="line"><span>Encaissé</span><b>{F(p.montant)}</b></div>)}
        {det.mode === 'livraison' && <div className="line"><span>Livraison</span><b>{det.quartier || ''} {ref.livreurs.find(l => l.id === det.livreur_id)?.nom || ''}</b></div>}
        {det.annule_le ? <p className="pill p-bad">Supprimée : {det.motif_annulation}</p> : admin && <Annuler label="Supprimer cette vente" onGo={async m => { await api.annulerVente(det.id, m, me.id); toast('Vente supprimée : argent et emballages remis'); setDet(null); setN(x => x + 1) }} />}
        <button className="btn o" onClick={() => setDet(null)}>Fermer</button>
      </Sheet>}
    </section>
  )
}

function Annuler({ onGo, label = 'Annuler' }) {
  const { toast } = useApp(); const [m, setM] = useState(''); const [busy, setBusy] = useState(false)
  return <>
    <label className="f" htmlFor="mo">{label} : pourquoi ? (obligatoire)</label><input className="inp" id="mo" value={m} onChange={e => setM(e.target.value)} />
    <button className="btn r" disabled={busy || !m.trim()} onClick={async () => { setBusy(true); try { await onGo(m.trim()) } catch (e) { toast(e.message, true) } finally { setBusy(false) } }}>{label}</button>
  </>
}

function Depenses() {
  const { ref, admin, me, toast } = useApp()
  const [jour, fin, sel] = useJour()
  const [d, setD] = useState(null); const [det, setDet] = useState(null); const [url, setUrl] = useState(null); const [n, setN] = useState(0)
  useEffect(() => { setD(null); api.depenses(jour).then(x => setD(x.filter(y => y.date_jour === jour))).catch(e => toast(e.message, true)) }, [jour, n])
  useEffect(() => { setUrl(null); if (det?.justificatif_path) api.urls([det.justificatif_path]).then(u => setUrl(u[det.justificatif_path])).catch(() => {}) }, [det])
  const cat = id => ref.categoriesDepense.find(c => c.id === id)?.nom
  const ok = d ? d.filter(x => !x.annule_le) : []
  return (
    <section>
      <Top titre="Dépenses" sous={d ? `${ok.length} dépense${ok.length > 1 ? 's' : ''} · ${F(ok.reduce((s, x) => s + x.montant, 0))}` : ''} />
      {sel}
      <div className="list">
        {d && !d.length && <div className="empty">Aucune dépense ce jour-là.</div>}
        {d && d.map(x => (
          <button key={x.id} className="row" onClick={() => setDet(x)} style={x.annule_le ? { opacity: .5 } : undefined}>
            <div className="t"><b>{x.libelle}{x.annule_le ? ' · ANNULÉE' : ''}</b><small>{cat(x.categorie_id)}{x.avance_id ? ' · avance' : ' · ' + moyenNom(x.moyen)}{x.justificatif_path ? ' · reçu' : ''}{x.production_id ? ' · production' : ''}</small></div>
            <span className="amt dn">−{F(x.montant)}</span></button>))}
      </div>
      {det && <Sheet onClose={() => setDet(null)}>
        <h2>{det.libelle}</h2>
        <div className="line"><span>Montant</span><b>{F(det.montant)}</b></div>
        <div className="line"><span>Catégorie</span><b>{cat(det.categorie_id)}</b></div>
        <div className="line"><span>Payé</span><b>{det.avance_id ? "Sur l'avance" : moyenNom(det.moyen)}</b></div>
        {det.quantite && <div className="line"><span>Quantité</span><b>{N(det.quantite)}</b></div>}
        {det.note && <p className="muted">{det.note}</p>}
        {url && <img src={url} alt="Reçu" style={{ width: '100%', borderRadius: 14, marginTop: 10 }} />}
        {det.annule_le ? <p className="pill p-bad">Annulée : {det.motif_annulation}</p> : admin && <Annuler onGo={async m => { await api.annulerDepense(det.id, m, me.id); toast('Dépense annulée'); setDet(null); setN(x => x + 1) }} />}
        <button className="btn o" onClick={() => setDet(null)}>Fermer</button>
      </Sheet>}
    </section>
  )
}

function Evenements() {
  const { toast, reloadRef, comptable } = useApp()
  const [ev, setEv] = useState(null); const [ed, setEd] = useState(null); const [n, setN] = useState(0)
  const [paie, setPaie] = useState(null); const [dep, setDep] = useState(null); const [mt, setMt] = useState(''); const [busy, setBusy] = useState(false)
  useEffect(() => { api.evenements().then(setEv).catch(e => toast(e.message, true)) }, [n])
  const statut = { a_venir: ['À venir', 'p-or'], en_cours: ['En cours', 'p-warn'], termine: ['Terminé', 'p-ok'], annule: ['Annulé', 'p-mute'] }
  return (
    <section>
      <Top titre="Événements" sous="Grosses commandes : acomptes, solde, marge" />
      <button className="big-btn" onClick={() => setEd({ nom: '', date_evenement: '', lieu: '', montant_total: '', description: '', statut: 'a_venir' })}><span className="dot"><Ico n="plus" s={2.6} /></span><span><b>Nouvel événement</b><small>Mariage, baptême, grosse commande…</small></span></button>
      <div className="list" style={{ marginTop: 14 }}>
        {ev && !ev.length && <div className="empty">Aucun événement.</div>}
        {ev && ev.map(e => {
          const reliquat = e.encaisse - e.depenses
          return (
          <div key={e.id} className="card">
            <div className="h"><h3>{e.nom}</h3><span className={'pill ' + statut[e.statut][1]}>{statut[e.statut][0]}</span></div>
            <div className="muted">{e.date_evenement ? dateCourte(e.date_evenement) : 'Date à fixer'}{e.lieu ? ' · ' + e.lieu : ''}</div>
            <div className="line"><span>Prix convenu</span><b>{F(e.montant_total)}</b></div>
            <div className="line"><span>Déjà payé par le client</span><b className="up">{F(e.encaisse)}</b></div>
            <div className="line"><span>Reste à payer par le client</span><b style={{ color: 'var(--or)' }}>{F(e.reste_a_encaisser)}</b></div>
            <div className="line"><span>Dépenses de l'événement</span><b className="dn">{F(e.depenses)}</b></div>
            <div className="line"><span>Reliquat (argent de l'événement en caisse)</span><b>{F(reliquat)}</b></div>
            <div className="line" style={{ fontSize: 17 }}><span>Bénéfice (prix − dépenses)</span><b className={e.marge_prevue >= 0 ? 'up' : 'dn'}>{F(e.marge_prevue)}</b></div>
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
              <button className="btn sm" style={{ flex: 1 }} onClick={() => setPaie(e)}>+ Paiement client</button>
              {comptable && <button className="btn sm r" style={{ flex: 1 }} onClick={() => setDep(e)}>+ Dépense</button>}
              <button className="btn sm o" style={{ flex: 1 }} onClick={() => setEd(e)}>Modifier</button>
            </div>
          </div>)})}
      </div>
      <p className="muted">L'argent des événements entre dans la caisse unique. On peut s'en servir pour le quotidien : le reliquat montre ce qui revient à l'événement. Seules les dépenses notées « pour l'événement » comptent dans son bénéfice.</p>
      {ed && <Sheet onClose={() => setEd(null)}>
        <h2>{ed.id ? 'Modifier l\'événement' : 'Nouvel événement'}</h2>
        {[['nom', 'Nom (ex. Mariage Diarra)'], ['lieu', 'Lieu'], ['description', 'Produits commandés']].map(([k, l]) => <React.Fragment key={k}><label className="f">{l}</label><input className="inp" value={ed[k] || ''} onChange={e => setEd({ ...ed, [k]: e.target.value })} /></React.Fragment>)}
        <label className="f">Date</label><input className="inp" type="date" value={ed.date_evenement || ''} onChange={e => setEd({ ...ed, date_evenement: e.target.value })} />
        <label className="f">Montant total convenu</label><input className="inp" inputMode="numeric" value={ed.montant_total} onChange={e => setEd({ ...ed, montant_total: e.target.value })} />
        <label className="f">Statut</label><Chips options={Object.entries(statut).map(([k, [l]]) => [k, l])} value={ed.statut} onChange={v => setEd({ ...ed, statut: v })} />
        <button className="btn" disabled={!ed.nom?.trim()} onClick={async () => {
          try {
            await api.sauverEvenement({ id: ed.id, nom: ed.nom.trim(), lieu: ed.lieu || null, description: ed.description || null, date_evenement: ed.date_evenement || null, montant_total: toInt(ed.montant_total), statut: ed.statut })
            toast('Événement enregistré'); setEd(null); setN(x => x + 1); reloadRef()
          } catch (e) { toast(e.message, true) }
        }}>Enregistrer</button>
        <button className="btn o" onClick={() => setEd(null)}>Annuler</button>
      </Sheet>}
      {paie && <Sheet onClose={() => { setPaie(null); setMt('') }}>
        <h2>Paiement du client</h2>
        <p className="muted" style={{ margin: 0 }}>{paie.nom} · reste à payer {F(paie.reste_a_encaisser)}. L'argent entre dans la caisse, étiqueté avec l'événement.</p>
        <label className="f" htmlFor="pm">Montant reçu</label><input className="inp" id="pm" inputMode="numeric" value={mt} onChange={e => setMt(e.target.value)} placeholder={String(paie.reste_a_encaisser)} />
        <button className="btn g" disabled={busy || !toInt(mt)} onClick={async () => {
          setBusy(true)
          try { await api.ajouterMouvements([{ type: 'acompte_evenement', moyen: 'especes', montant: toInt(mt), libelle: (toInt(mt) >= paie.reste_a_encaisser ? 'Solde ' : 'Acompte ') + paie.nom, evenement_id: paie.id }]); toast('Paiement enregistré'); setPaie(null); setMt(''); setN(x => x + 1) }
          catch (e) { toast(e.message, true) } finally { setBusy(false) }
        }}>Encaisser {F(toInt(mt))}</button>
      </Sheet>}
      {dep && <DepenseSheet evenementId={dep.id} onClose={() => setDep(null)} onDone={() => setN(x => x + 1)} />}
    </section>
  )
}

function Catalogue() {
  const { ref, reloadRef, toast } = useApp()
  const [ed, setEd] = useState(null); const [photo, setPhoto] = useState(null); const [busy, setBusy] = useState(false)
  const ouvrir = p => { setPhoto(null); setEd({ ...p, prix: String(p.prix ?? ''), emb: ref.produitEmballages.filter(x => x.produit_id === p.id).map(x => ({ emballage_id: String(x.emballage_id), quantite: String(x.quantite) })) }) }
  const go = async () => {
    setBusy(true)
    try {
      const photo_path = photo ? await api.uploadPhoto(await compresser(photo, 800), 'produits') : ed.photo_path
      await api.sauverProduit({ ...ed, nom: ed.nom.trim(), prix: toInt(ed.prix), categorie_id: ed.categorie_id ? +ed.categorie_id : null, photo_path },
        ed.emb.filter(e => e.emballage_id && toNum(e.quantite) > 0).map(e => ({ emballage_id: +e.emballage_id, quantite: toNum(e.quantite) })))
      await reloadRef(); toast('Produit enregistré'); setEd(null)
    } catch (e) { toast(e.message, true) } finally { setBusy(false) }
  }
  return (
    <section>
      <Top titre="Catalogue" sous={`${ref.produits.filter(p => p.actif).length} produits en vente`} />
      <button className="btn o" style={{ marginTop: 0 }} onClick={() => ouvrir({ nom: '', composition: '', prix: '', categorie_id: '', actif: true })}>+ Nouveau produit</button>
      <div className="list" style={{ marginTop: 12 }}>
        {ref.produits.map(p => (
          <button key={p.id} className="row" onClick={() => ouvrir(p)} style={p.actif ? undefined : { opacity: .5 }}>
            <Photo url={ref.urls[p.photo_path]} nom={p.nom} /><div className="t"><b>{p.nom}</b><small>{p.composition}{p.actif ? '' : ' · retiré de la vente'}</small></div><span className="amt">{F(p.prix)}</span></button>))}
      </div>
      {ed && <Sheet onClose={() => setEd(null)}>
        <h2>{ed.id ? 'Modifier le produit' : 'Nouveau produit'}</h2>
        <label className="f">Nom</label><input className="inp" value={ed.nom} onChange={e => setEd({ ...ed, nom: e.target.value })} />
        <label className="f">Composition</label><input className="inp" value={ed.composition || ''} onChange={e => setEd({ ...ed, composition: e.target.value })} />
        <label className="f">Prix (FCFA)</label><input className="inp" inputMode="numeric" value={ed.prix} onChange={e => setEd({ ...ed, prix: e.target.value })} />
        <label className="f">Catégorie</label><Chips options={ref.categoriesProduit.map(c => [c.id, c.nom])} value={+ed.categorie_id} onChange={v => setEd({ ...ed, categorie_id: v })} />
        <label className="f">Emballages utilisés (sortent du stock à chaque vente)</label>
        {ed.emb.map((e, i) => (
          <div key={i} className="pl"><div className="r1">
            <select className="inp" style={{ flex: 2 }} value={e.emballage_id} onChange={x => setEd({ ...ed, emb: ed.emb.map((y, j) => j === i ? { ...y, emballage_id: x.target.value } : y) })} aria-label="Emballage">
              <option value="">Choisir</option>{ref.emballages.map(m => <option key={m.id} value={m.id}>{m.nom}</option>)}</select>
            <input className="inp" style={{ flex: 1 }} inputMode="decimal" value={e.quantite} onChange={x => setEd({ ...ed, emb: ed.emb.map((y, j) => j === i ? { ...y, quantite: x.target.value } : y) })} aria-label="Quantité" />
            <button className="x" onClick={() => setEd({ ...ed, emb: ed.emb.filter((_, j) => j !== i) })} aria-label="Supprimer">×</button></div></div>))}
        <button className="btn sm o" onClick={() => setEd({ ...ed, emb: [...ed.emb, { emballage_id: '', quantite: '1' }] })}>+ Emballage</button>
        {(() => { const c = ed.emb.reduce((t, e) => t + toNum(e.quantite) * (+ref.emballages.find(m => m.id === +e.emballage_id)?.dernier_prix_unitaire || 0), 0)
          return c > 0 && <div className="line"><span className="muted">Coût des emballages par box</span><b>{F(c)}</b></div> })()}
        <label className="f">Photo de la box</label>
        {(photo || ref.urls[ed.photo_path]) && <img src={photo ? URL.createObjectURL(photo) : ref.urls[ed.photo_path]} alt="" style={{ width: '100%', maxWidth: 260, aspectRatio: '4/3', objectFit: 'cover', borderRadius: 14, display: 'block', marginBottom: 8 }} />}
        <label className="btn o" style={{ marginTop: 0, cursor: 'pointer' }}><Ico n="cam" c="var(--choc)" />{photo || ed.photo_path ? 'Changer la photo' : 'Ajouter une photo'}
          <input type="file" accept="image/*" hidden onChange={e => setPhoto(e.target.files[0] || null)} /></label>
        <label className="line" style={{ justifyContent: 'flex-start', gap: 10, marginTop: 10 }}><input type="checkbox" checked={ed.actif} onChange={e => setEd({ ...ed, actif: e.target.checked })} style={{ width: 22, height: 22 }} /> En vente</label>
        <button className="btn" disabled={busy || !ed.nom.trim() || !toInt(ed.prix)} onClick={go}>Enregistrer</button>
        <button className="btn o" onClick={() => setEd(null)}>Annuler</button>
      </Sheet>}
    </section>
  )
}

function Livreurs() {
  const { ref, reloadRef, toast } = useApp()
  const [nom, setNom] = useState(''); const [tel, setTel] = useState('')
  const run = async fn => { try { await fn(); await reloadRef() } catch (e) { toast(e.message, true) } }
  return (
    <section>
      <Top titre="Livreurs" sous="Livreurs internes de Kimmy's" />
      <div className="list">{ref.livreurs.map(l => (
        <div key={l.id} className="row" style={l.actif ? undefined : { opacity: .5 }}><div className="t"><b>{l.nom}</b><small>{l.telephone || ''}</small></div>
          <button className="lnk" onClick={() => run(() => api.majLivreur(l.id, { actif: !l.actif }))}>{l.actif ? 'Retirer' : 'Remettre'}</button></div>))}</div>
      <label className="f">Nouveau livreur</label>
      <input className="inp" value={nom} onChange={e => setNom(e.target.value)} placeholder="Nom" aria-label="Nom" />
      <input className="inp" style={{ marginTop: 8 }} inputMode="tel" value={tel} onChange={e => setTel(e.target.value)} placeholder="Téléphone (facultatif)" aria-label="Téléphone" />
      <button className="btn" disabled={!nom.trim()} onClick={() => run(async () => { await api.ajouterLivreur({ nom: nom.trim(), telephone: tel || null }); setNom(''); setTel(''); toast('Livreur ajouté') })}>Ajouter</button>
    </section>
  )
}

function Equipe() {
  const { me, toast } = useApp()
  const [pr, setPr] = useState(null); const [n, setN] = useState(0)
  useEffect(() => { api.profils().then(setPr).catch(e => toast(e.message, true)) }, [n])
  const maj = async (id, patch) => { try { await api.majProfil(id, patch); setN(x => x + 1); toast('Modifié') } catch (e) { toast(e.message, true) } }
  return (
    <section>
      <Top titre="Équipe" sous="Qui peut faire quoi" />
      <div className="list">{pr && pr.map(p => (
        <div key={p.id} className="card" style={p.actif ? undefined : { opacity: .6 }}>
          <div className="h"><b>{p.nom}</b><span className="muted">{p.email?.replace('@kimmys.app', '')}</span></div>
          <div style={{ marginTop: 8 }}><Chips options={Object.entries(ROLES)} value={p.role} onChange={v => p.id !== me.id && maj(p.id, { role: v })} /></div>
          {p.id !== me.id && <button className="lnk" style={{ marginTop: 8 }} onClick={() => maj(p.id, { actif: !p.actif })}>{p.actif ? 'Bloquer l\'accès' : 'Rendre l\'accès'}</button>}
        </div>))}</div>
      <p className="muted">Gérante et comptable voient tout ; seule la comptable sort l'argent de la caisse. Stock : ventes, stock, production et ses propres dépenses, sans la caisse ni les marges. Pour créer un nouveau compte : Supabase &gt; Authentication &gt; Users (identifiant prénom@kimmys.app).</p>
    </section>
  )
}

function Exports() {
  const { ref, toast } = useApp()
  const [mois, setMois] = useState(today().slice(0, 7))
  const [choix, setChoix] = useState(LIVRETS.map(l => l[0]))
  const [busy, setBusy] = useState(false)
  const bascule = k => setChoix(c => c.includes(k) ? c.filter(x => x !== k) : [...c, k])
  const go = async () => {
    setBusy(true)
    try { const f = await exporterMois(mois, choix, ref); await partagerFichier(f); toast('Fichier Excel prêt : ' + f.nom) }
    catch (e) { toast(e.message, true) } finally { setBusy(false) }
  }
  return (
    <section>
      <Top titre="Exports Excel" sous="Tout l'historique est gardé : choisissez un mois" />
      <label className="f" htmlFor="mo">Mois</label>
      <input className="inp" id="mo" type="month" value={mois} max={today().slice(0, 7)} onChange={e => e.target.value && setMois(e.target.value)} />
      <label className="f">Livrets à mettre dans le fichier</label>
      <div className="chips">{LIVRETS.map(([k, l]) => <button key={k} className={'chip' + (choix.includes(k) ? ' on' : '')} onClick={() => bascule(k)}>{choix.includes(k) ? '✓ ' : ''}{l}</button>)}</div>
      <button className="btn" disabled={busy || !choix.length} onClick={go}>{busy ? 'Préparation…' : 'Télécharger le fichier Excel'}</button>
      <div className="card" style={{ marginTop: 16 }}>
        <b>Dans le fichier</b>
        <p className="muted" style={{ margin: '6px 0 0' }}>Un onglet par livret. Caisse : comme vos livrets (Report, entrées, sorties, solde, À reporter). Marges : comme votre onglet MARGES. Ventes : chaque vente et le total par produit. Dépenses : chaque dépense et le total par catégorie. Production : chaque fiche avec ses ingrédients et achats. Stock : l'état actuel et les mouvements du mois. Les opérations annulées restent visibles avec leur motif.</p>
        <p className="muted" style={{ margin: '6px 0 0' }}>Sur iPhone, choisissez « Enregistrer dans Fichiers » ou envoyez-le directement sur WhatsApp.</p>
      </div>
    </section>
  )
}
