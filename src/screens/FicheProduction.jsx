import React, { useState } from 'react'
import api from '../api.js'
import { useApp } from '../App.jsx'
import { F, N, Sheet, Chips, toInt, toNum, today, dateCourte } from '../util.jsx'

// Fiche de production d'un événement / d'une grande commande.
// Un bloc par produit (mini-burger, nem, mini tacos…) : combien de pièces, les ingrédients achetés
// (quantité + prix → dépense de l'événement), et ce qu'on a obtenu à la fin.
// Gardée avec l'événement (historique) ; on peut la reprendre pour une autre commande,
// les quantités sont alors recalculées pour le nouveau nombre de pièces.
export const VIDE_FICHE = { plats: [], notes: '' }
const nvPlat = () => ({ quoi: '', nb: '', ingr: [nvIngr()], obtenu: '' })
const nvIngr = () => ({ quoi: '', qte: '', prix: '' })

// Exemple donné par KIM le 9 décembre (prestation de 210 pièces)
const MODELE = {
  id: 'modele', client_nom: 'Modèle Kimmy\'s (exemple du 9 déc.)',
  fiche: {
    notes: '', plats: [
      { quoi: 'Mini burger', nb: '210', obtenu: '', ingr: [
        { quoi: 'Farine', qte: '6 kg', prix: '' }, { quoi: 'Viande hachée', qte: '3,36 kg', prix: '' },
        { quoi: 'Fromage en tranches (1 paquet = 40 burgers)', qte: '6 paquets', prix: '' }] },
      { quoi: 'Nem', nb: '420', obtenu: '', ingr: [
        { quoi: 'Viande hachée', qte: '2,33 kg', prix: '' }, { quoi: 'Feuilles de nem', qte: 'à préciser', prix: '' }] },
      { quoi: 'Mini tacos poulet pané', nb: '210', obtenu: '', ingr: [
        { quoi: 'Blanc de poulet', qte: '2,3 kg', prix: '' }, { quoi: 'Feuilles de tortillas (1 paquet = 72)', qte: '3 paquets', prix: '' },
        { quoi: 'Salade', qte: 'un peu', prix: '' }] },
      { quoi: 'Brochettes blanc de poulet (2 morceaux)', nb: '100', obtenu: '', ingr: [
        { quoi: 'Blanc de poulet (7 600 F/kg)', qte: '2 kg', prix: '15200' }] },
      { quoi: 'Brochettes filet de bœuf (2 morceaux, avec déco)', nb: '100', obtenu: '', ingr: [
        { quoi: 'Filet de bœuf (8 500 F/kg)', qte: '2 kg', prix: '17000' }] },
      { quoi: 'Accompagnement brochettes', nb: '200', obtenu: '', ingr: [
        { quoi: 'Poivrons + citron', qte: '', prix: '2500' }, { quoi: 'Piquets', qte: '', prix: '2000' },
        { quoi: 'Épices', qte: '', prix: '2000' }, { quoi: 'Plateau', qte: '', prix: '1000' }] }
    ]
  }
}

// anciennes fiches (première version) → nouvelle forme
const lire = fiche => {
  if (!fiche) return { ...VIDE_FICHE }
  if (fiche.plats) return { ...VIDE_FICHE, ...fiche }
  const plats = (fiche.prod || []).map(p => ({ quoi: p.quoi + (p.contenu ? ' (' + p.contenu + ')' : ''), nb: String((toNum(p.nb) || 0) * (toNum(p.pieces) || 1) || ''), ingr: [], obtenu: '' }))
  if ((fiche.achats || []).length) plats.push({ quoi: 'Achats', nb: '', ingr: fiche.achats.map(a => ({ ...a })), obtenu: '' })
  const obt = (fiche.obtenu || []).map(o => o.quoi + ' : ' + o.qte).join(', ')
  return { ...fiche, plats, notes: [fiche.notes, obt && 'Obtenu : ' + obt].filter(Boolean).join('\n') }
}
export const platsFiche = fiche => lire(fiche).plats
export const totalPieces = fiche => lire(fiche).plats.reduce((s, p) => s + (toNum(p.nb) || 0), 0)

// recalcule « 3,36 kg » pour un autre nombre de pièces ; les paquets/unités sont arrondis au-dessus
const fr = n => String(Math.round(n * 100) / 100).replace('.', ',')
export const ajuster = (qte, r) => {
  const m = String(qte || '').match(/^\s*(\d+(?:[.,]\d+)?)(.*)$/)
  if (!m || r === 1) return qte
  const v = parseFloat(m[1].replace(',', '.')) * r, unite = m[2]
  const poids = /kg|\bg\b|gramme|litre|\bl\b/i.test(unite) || /[.,]/.test(m[1])
  return (poids ? fr(v) : String(Math.ceil(v - 1e-9))) + unite
}
const ajusterPrix = (prix, r) => (toInt(prix) ? String(Math.round(toInt(prix) * r / 50) * 50) : prix)

export default function FicheProduction({ e, autres, caisseEv, onClose, onDone }) {
  const { ref, toast, comptable } = useApp()
  const [f, setF] = useState(() => lire(e.fiche))
  const [jour, setJour] = useState(today())
  const [paye, setPaye] = useState(caisseEv > 0 ? 'wave' : 'especes')
  const [copier, setCopier] = useState(false)
  const [source, setSource] = useState(null)  // fiche choisie pour la reprendre
  const [nbs, setNbs] = useState([])
  const [busy, setBusy] = useState(false)
  const majPlat = (i, k, v) => setF(x => ({ ...x, plats: x.plats.map((p, j) => (j === i ? { ...p, [k]: v } : p)) }))
  const majIngr = (i, k, champ, v) => setF(x => ({ ...x, plats: x.plats.map((p, j) => (j === i ? { ...p, ingr: p.ingr.map((l, m) => (m === k ? { ...l, [champ]: v } : l)) } : p)) }))
  const tous = f.plats.flatMap(p => p.ingr.map(l => ({ ...l, plat: p.quoi })))
  const nouveaux = tous.filter(a => !a.dep && a.quoi.trim() && toInt(a.prix) > 0)
  const totalAchats = tous.reduce((s, a) => s + (toInt(a.prix) || 0), 0)
  const catMP = ref.categoriesDepense.find(c => /mati/i.test(c.nom))?.id || ref.categoriesDepense[0]?.id

  const choisir = a => { const fi = lire(a.fiche); setSource({ a, fi }); setNbs(fi.plats.map(p => p.nb)) }
  const recopier = () => {
    const plats = source.fi.plats.map((p, i) => {
      const r = toNum(p.nb) > 0 && toNum(nbs[i]) > 0 ? toNum(nbs[i]) / toNum(p.nb) : 1
      return { quoi: p.quoi, nb: nbs[i] || p.nb, obtenu: '', ingr: p.ingr.map(l => ({ quoi: l.quoi, qte: ajuster(l.qte, r), prix: '', avant: ajusterPrix(l.prix || l.avant, r) })) }
    })
    setF(x => ({ ...x, plats, notes: [x.notes, source.fi.notes && 'Notes de ' + (source.a.client_nom || source.a.nom) + ' : ' + source.fi.notes].filter(Boolean).join('\n') }))
    setSource(null); setCopier(false)
    toast('Fiche recopiée, quantités recalculées. Notez les vrais prix au moment des achats.')
  }

  const sauver = async () => {
    setBusy(true)
    try {
      await api.sauverEvenement({ id: e.id, fiche: e.fiche || VIDE_FICHE })  // vérifie que le script 10 est passé avant de créer les dépenses
      const plats = f.plats.map(p => ({ ...p, ingr: [...p.ingr] }))
      if (nouveaux.length && comptable) {
        for (const p of plats) for (let k = 0; k < p.ingr.length; k++) {
          const a = p.ingr[k]
          if (a.dep || !a.quoi.trim() || !(toInt(a.prix) > 0)) continue
          await api.creerDepense({
            ...(jour < today() ? { date_jour: jour } : {}),
            libelle: a.quoi.trim() + (a.qte ? ' ' + a.qte : '') + (p.quoi ? ' (' + p.quoi.trim() + ')' : ''), montant: toInt(a.prix), categorie_id: catMP,
            avance_id: null, moyen: paye, evenement_id: e.id, note: 'Fiche de production'
          })
          p.ingr[k] = { ...a, dep: jour }
        }
      }
      const { prod, achats, obtenu, ...reste } = e.fiche || {}  // on garde le détail de la commande (reçu)
      const fiche = { ...reste, plats: plats.filter(p => p.quoi.trim() || p.ingr.some(l => l.quoi.trim())).map(p => ({ ...p, ingr: p.ingr.filter(l => l.quoi.trim()) })), notes: f.notes }
      await api.sauverEvenement({ id: e.id, fiche })
      toast(nouveaux.length && comptable ? 'Fiche enregistrée, achats ajoutés aux dépenses' : 'Fiche enregistrée')
      onDone(); onClose()
    } catch (err) { toast(/column|fiche/i.test(err.message) ? "Lancez d'abord le script 10 dans Supabase." : err.message, true) } finally { setBusy(false) }
  }

  const avecFiche = [...(autres || []).filter(a => a.id !== e.id && totalPieces(a.fiche) + lire(a.fiche).plats.length > 0), MODELE]

  return (
    <Sheet onClose={onClose}>
      <h2>Fiche de production<small className="muted" style={{ display: 'block', fontSize: 16 }}>{e.client_nom || e.nom}{e.date_evenement ? ' · ' + dateCourte(e.date_evenement) : ''}</small></h2>

      {!copier ? <button className="btn o" onClick={() => setCopier(true)}>Reprendre une ancienne fiche</button>
        : source ? <div className="card" style={{ marginTop: 6 }}>
          <b>Combien cette fois ?</b>
          <p className="muted" style={{ margin: '4px 0 0' }}>Fiche de {source.a.client_nom || source.a.nom}. Les quantités seront recalculées.</p>
          {source.fi.plats.map((p, i) => <div key={i} style={{ display: 'flex', gap: 8, alignItems: 'center', marginTop: 8 }}>
            <span style={{ flex: 1 }}><b>{p.quoi}</b><small className="muted" style={{ display: 'block' }}>avant : {p.nb || '—'}</small></span>
            <input className="inp" style={{ width: 100 }} inputMode="numeric" value={nbs[i] || ''} onChange={x => setNbs(n => n.map((v, j) => (j === i ? x.target.value : v)))} aria-label={'Combien ' + p.quoi} />
          </div>)}
          <button className="btn" onClick={recopier}>Recopier la fiche</button>
          <button className="btn o" onClick={() => setSource(null)}>Retour</button></div>
        : <div className="card" style={{ marginTop: 6 }}><b>Quelle fiche reprendre ?</b>
          {avecFiche.map(a => <button key={a.id} className="row" style={{ marginTop: 6 }} onClick={() => choisir(a)}>
            <div className="t"><b>{a.client_nom || a.nom}</b><small>{a.date_evenement ? dateCourte(a.date_evenement) + ' · ' : ''}{lire(a.fiche).plats.map(p => p.quoi).join(', ').slice(0, 80)}</small></div></button>)}
          <button className="btn o" onClick={() => setCopier(false)}>Annuler</button></div>}

      {f.plats.map((p, i) => {
        const cout = p.ingr.reduce((s, l) => s + (toInt(l.prix) || 0), 0)
        return <div key={i} className="card" style={{ marginTop: 12, borderLeft: '4px solid var(--or)' }}>
          <div style={{ display: 'flex', gap: 8 }}>
            <input className="inp" style={{ fontWeight: 800 }} value={p.quoi} onChange={x => majPlat(i, 'quoi', x.target.value)} placeholder="Produit (ex. Mini burger)" aria-label="Produit" />
            <input className="inp" style={{ width: 96 }} inputMode="numeric" value={p.nb} onChange={x => majPlat(i, 'nb', x.target.value)} placeholder="Pièces" aria-label="Nombre de pièces" />
          </div>
          <small className="muted" style={{ display: 'block', margin: '8px 0 2px' }}>Ingrédients achetés : quantité et prix</small>
          {p.ingr.map((l, k) => <div key={k} style={{ marginTop: 6, paddingTop: 6, borderTop: k ? '1px dashed var(--line)' : 'none' }}>
            <input className="inp" value={l.quoi} disabled={!!l.dep} onChange={x => majIngr(i, k, 'quoi', x.target.value)} placeholder="ex. Viande hachée" aria-label="Ingrédient" />
            <div style={{ display: 'flex', gap: 8, marginTop: 6, alignItems: 'center' }}>
              <input className="inp" value={l.qte} disabled={!!l.dep} onChange={x => majIngr(i, k, 'qte', x.target.value)} placeholder="ex. 3,36 kg" aria-label="Quantité" />
              <input className="inp" inputMode="numeric" value={l.prix} disabled={!!l.dep} onChange={x => majIngr(i, k, 'prix', x.target.value)} placeholder={toInt(l.avant) ? '≈ ' + N(toInt(l.avant)) + ' F' : 'Prix F'} aria-label="Prix" />
              {!l.dep && <button className="lnk" style={{ color: 'var(--bad)' }} onClick={() => majPlat(i, 'ingr', p.ingr.filter((_, m) => m !== k))} aria-label="Enlever">✕</button>}
            </div>
            {l.dep && <small className="muted">✓ Dans les dépenses ({dateCourte(l.dep)})</small>}
          </div>)}
          <button className="lnk" style={{ fontWeight: 800, color: 'var(--or)', marginTop: 8 }} onClick={() => majPlat(i, 'ingr', [...p.ingr, nvIngr()])}>+ Ingrédient</button>
          {cout > 0 && <div className="line"><span>Coût{toNum(p.nb) > 0 ? ' · ' + F(Math.round(cout / toNum(p.nb))) + ' la pièce' : ''}</span><b className="dn">{F(cout)}</b></div>}
          <label className="f" htmlFor={'ob' + i}>Obtenu à la fin</label>
          <input className="inp" id={'ob' + i} value={p.obtenu} onChange={x => majPlat(i, 'obtenu', x.target.value)} placeholder="ex. 215 pièces, ou 4 kg de farce" />
          {!p.ingr.some(l => l.dep) && <button className="lnk" style={{ color: 'var(--bad)', marginTop: 8 }} onClick={() => setF(x => ({ ...x, plats: x.plats.filter((_, j) => j !== i) }))}>Enlever ce produit</button>}
        </div>
      })}
      <button className="btn o" onClick={() => setF(x => ({ ...x, plats: [...x.plats, nvPlat()] }))}>+ Ajouter un produit</button>

      {totalAchats > 0 && <div className="line" style={{ fontSize: 18 }}><span>Total des achats</span><b className="dn">{F(totalAchats)}</b></div>}
      {nouveaux.length > 0 && comptable && <div className="card" style={{ marginTop: 8, background: 'var(--or-soft)' }}>
        <b>{nouveaux.length} achat{nouveaux.length > 1 ? 's' : ''} ({F(nouveaux.reduce((s, a) => s + toInt(a.prix), 0))}) iront dans les dépenses de l'événement</b>
        <label className="f">Payé avec</label>
        <Chips options={[['wave', "Caisse de l'événement"], ['especes', 'Caisse de tous les jours']]} value={paye} onChange={setPaye} />
        <label className="f" htmlFor="fp-d">Date des achats</label>
        <input className="inp" id="fp-d" type="date" value={jour} max={today()} onChange={x => x.target.value && setJour(x.target.value)} />
      </div>}

      <label className="f" htmlFor="fp-n">Notes pour la prochaine fois</label>
      <textarea className="inp" id="fp-n" rows={3} value={f.notes} onChange={x => setF({ ...f, notes: x.target.value })} placeholder="ex. Prévoir 1 kg de viande en plus" />

      <button className="btn" disabled={busy} onClick={sauver}>{busy ? 'Enregistrement…' : 'Enregistrer la fiche'}</button>
      <button className="btn o" onClick={onClose}>Annuler</button>
    </Sheet>
  )
}
