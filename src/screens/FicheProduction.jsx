import React, { useState } from 'react'
import api from '../api.js'
import { useApp } from '../App.jsx'
import { F, N, Sheet, Chips, toInt, toNum, today, dateCourte } from '../util.jsx'

// Fiche de production d'un événement / d'une grande commande :
// ce qu'on prépare, ce qu'on achète (devient une dépense de l'événement), ce qu'on a obtenu.
// Gardée avec l'événement : on la retrouve dans l'historique et on peut la reprendre pour un autre événement.
export const VIDE_FICHE = { prod: [], achats: [], obtenu: [], notes: '' }
const nvProd = () => ({ quoi: '', nb: '', pieces: '', contenu: '' })
const nvAchat = () => ({ quoi: '', qte: '', prix: '' })
const nvObt = () => ({ quoi: '', qte: '' })
export const totalPieces = fiche => (fiche?.prod || []).reduce((s, p) => s + (toNum(p.nb) || 0) * (toNum(p.pieces) || 0), 0)

export default function FicheProduction({ e, autres, caisseEv, onClose, onDone }) {
  const { ref, toast, comptable } = useApp()
  const [f, setF] = useState(() => ({ ...VIDE_FICHE, ...(e.fiche || {}) }))
  const [jour, setJour] = useState(today())
  const [paye, setPaye] = useState(caisseEv > 0 ? 'wave' : 'especes')
  const [copier, setCopier] = useState(false)
  const [busy, setBusy] = useState(false)
  const maj = (k, i, champ, v) => setF(x => ({ ...x, [k]: x[k].map((l, j) => (j === i ? { ...l, [champ]: v } : l)) }))
  const ajouter = (k, l) => setF(x => ({ ...x, [k]: [...x[k], l] }))
  const enlever = (k, i) => setF(x => ({ ...x, [k]: x[k].filter((_, j) => j !== i) }))
  const nouveaux = f.achats.filter(a => !a.dep && a.quoi.trim() && toInt(a.prix) > 0)
  const totalAchats = f.achats.reduce((s, a) => s + (toInt(a.prix) || 0), 0)
  const pieces = totalPieces(f)
  const catMP = ref.categoriesDepense.find(c => /mati/i.test(c.nom))?.id || ref.categoriesDepense[0]?.id

  const reprendre = a => {
    const src = a.fiche || VIDE_FICHE
    setF(x => ({ ...x, prod: (src.prod || []).map(p => ({ ...p })), achats: (src.achats || []).map(({ dep, ...l }) => l), obtenu: [], notes: x.notes }))
    setCopier(false); toast('Fiche reprise de ' + (a.client_nom || a.nom) + '. Corrigez les quantités si besoin.')
  }

  const sauver = async () => {
    setBusy(true)
    try {
      // les nouveaux achats deviennent des dépenses de l'événement (saisie unique)
      await api.sauverEvenement({ id: e.id, fiche: { ...VIDE_FICHE, ...(e.fiche || {}) } })  // vérifie que le script 10 est passé avant de créer les dépenses
      const achats = [...f.achats]
      if (nouveaux.length && comptable) {
        for (let i = 0; i < achats.length; i++) {
          const a = achats[i]
          if (a.dep || !a.quoi.trim() || !(toInt(a.prix) > 0)) continue
          await api.creerDepense({
            ...(jour < today() ? { date_jour: jour } : {}),
            libelle: a.quoi.trim() + (a.qte ? ' (' + a.qte + ')' : ''), montant: toInt(a.prix), categorie_id: catMP,
            avance_id: null, moyen: paye, evenement_id: e.id, note: 'Fiche de production'
          })
          achats[i] = { ...a, dep: jour }
        }
      }
      const fiche = {
        ...(e.fiche || {}),  // garde le détail de la commande (articles du reçu)
        prod: f.prod.filter(p => p.quoi.trim() || toNum(p.nb)), achats: achats.filter(a => a.quoi.trim()),
        obtenu: f.obtenu.filter(o => o.quoi.trim()), notes: f.notes
      }
      await api.sauverEvenement({ id: e.id, fiche })
      toast(nouveaux.length && comptable ? 'Fiche enregistrée, achats ajoutés aux dépenses' : 'Fiche enregistrée')
      onDone(); onClose()
    } catch (err) { toast(/column|fiche/i.test(err.message) ? "Lancez d'abord le script 10 dans Supabase." : err.message, true) } finally { setBusy(false) }
  }

  const avecFiche = (autres || []).filter(a => a.id !== e.id && a.fiche && ((a.fiche.prod || []).length || (a.fiche.achats || []).length))

  return (
    <Sheet onClose={onClose}>
      <h2>Fiche de production<small className="muted" style={{ display: 'block', fontSize: 16 }}>{e.client_nom || e.nom}{e.date_evenement ? ' · ' + dateCourte(e.date_evenement) : ''}</small></h2>

      {avecFiche.length > 0 && (copier
        ? <div className="card" style={{ marginTop: 6 }}><b>Reprendre la fiche d'un autre événement</b>
          {avecFiche.map(a => <button key={a.id} className="row" style={{ marginTop: 6 }} onClick={() => reprendre(a)}>
            <div className="t"><b>{a.client_nom || a.nom}</b><small>{a.date_evenement ? dateCourte(a.date_evenement) + ' · ' : ''}{N(totalPieces(a.fiche))} pièces · {(a.fiche.achats || []).length} achats</small></div></button>)}
          <button className="btn o" onClick={() => setCopier(false)}>Annuler</button></div>
        : <button className="btn o" onClick={() => setCopier(true)}>Reprendre une ancienne fiche</button>)}

      <label className="f">1. Ce qu'on prépare</label>
      {f.prod.map((p, i) => <div key={i} className="card" style={{ marginTop: 6 }}>
        <input className="inp" value={p.quoi} onChange={x => maj('prod', i, 'quoi', x.target.value)} placeholder="ex. Box petits fours" aria-label="Quoi" />
        <div style={{ display: 'flex', gap: 8, marginTop: 6, alignItems: 'center' }}>
          <input className="inp" inputMode="numeric" value={p.nb} onChange={x => maj('prod', i, 'nb', x.target.value)} placeholder="Combien" aria-label="Nombre" />
          <span>×</span>
          <input className="inp" inputMode="numeric" value={p.pieces} onChange={x => maj('prod', i, 'pieces', x.target.value)} placeholder="Pièces dans 1" aria-label="Pièces par unité" />
        </div>
        {toNum(p.nb) > 0 && toNum(p.pieces) > 0 && <p style={{ margin: '6px 0 0', fontWeight: 800 }}>= {N(toNum(p.nb) * toNum(p.pieces))} pièces</p>}
        <input className="inp" style={{ marginTop: 6 }} value={p.contenu} onChange={x => maj('prod', i, 'contenu', x.target.value)} placeholder="Dedans : ex. 2 nems, 2 mini-burgers, 1 tortilla" aria-label="Contenu" />
        <button className="lnk" style={{ color: 'var(--bad)', marginTop: 6 }} onClick={() => enlever('prod', i)}>Enlever</button>
      </div>)}
      <button className="btn o" onClick={() => ajouter('prod', nvProd())}>+ Ajouter un produit</button>
      {pieces > 0 && <div className="line" style={{ fontSize: 18 }}><span>Total des pièces</span><b>{N(pieces)}</b></div>}

      <label className="f">2. Ce qu'on achète</label>
      {f.achats.map((a, i) => <div key={i} className="card" style={{ marginTop: 6 }}>
        <input className="inp" value={a.quoi} disabled={!!a.dep} onChange={x => maj('achats', i, 'quoi', x.target.value)} placeholder="ex. Viande hachée" aria-label="Article" />
        <div style={{ display: 'flex', gap: 8, marginTop: 6 }}>
          <input className="inp" value={a.qte} disabled={!!a.dep} onChange={x => maj('achats', i, 'qte', x.target.value)} placeholder="Quantité (ex. 5 kg)" aria-label="Quantité" />
          <input className="inp" inputMode="numeric" value={a.prix} disabled={!!a.dep} onChange={x => maj('achats', i, 'prix', x.target.value)} placeholder="Prix F" aria-label="Prix" />
        </div>
        {a.dep ? <p className="muted" style={{ margin: '6px 0 0' }}>✓ Dans les dépenses de l'événement ({dateCourte(a.dep)}). Pour corriger : touchez la dépense sur la fiche de l'événement.</p>
          : <button className="lnk" style={{ color: 'var(--bad)', marginTop: 6 }} onClick={() => enlever('achats', i)}>Enlever</button>}
      </div>)}
      <button className="btn o" onClick={() => ajouter('achats', nvAchat())}>+ Ajouter un achat</button>
      {totalAchats > 0 && <div className="line" style={{ fontSize: 18 }}><span>Total des achats</span><b className="dn">{F(totalAchats)}</b></div>}
      {nouveaux.length > 0 && comptable && <div className="card" style={{ marginTop: 8, background: 'var(--or-soft)' }}>
        <b>{nouveaux.length} nouvel{nouveaux.length > 1 ? 's' : ''} achat{nouveaux.length > 1 ? 's' : ''} ({F(nouveaux.reduce((s, a) => s + toInt(a.prix), 0))}) iront dans les dépenses de l'événement</b>
        <label className="f">Payé avec</label>
        <Chips options={[['wave', "Caisse de l'événement"], ['especes', 'Caisse de tous les jours']]} value={paye} onChange={setPaye} />
        <label className="f" htmlFor="fp-d">Date des achats</label>
        <input className="inp" id="fp-d" type="date" value={jour} max={today()} onChange={x => x.target.value && setJour(x.target.value)} />
      </div>}

      <label className="f">3. Ce qu'on a obtenu</label>
      {f.obtenu.map((o, i) => <div key={i} style={{ display: 'flex', gap: 8, marginTop: 6, alignItems: 'center' }}>
        <input className="inp" value={o.quoi} onChange={x => maj('obtenu', i, 'quoi', x.target.value)} placeholder="ex. Petits fours" aria-label="Quoi" />
        <input className="inp" style={{ width: 110 }} inputMode="numeric" value={o.qte} onChange={x => maj('obtenu', i, 'qte', x.target.value)} placeholder="Combien" aria-label="Combien" />
        <button className="lnk" style={{ color: 'var(--bad)' }} onClick={() => enlever('obtenu', i)} aria-label="Enlever">✕</button>
      </div>)}
      <button className="btn o" onClick={() => ajouter('obtenu', nvObt())}>+ Ajouter</button>

      <label className="f" htmlFor="fp-n">Notes pour la prochaine fois</label>
      <textarea className="inp" id="fp-n" rows={3} value={f.notes} onChange={x => setF({ ...f, notes: x.target.value })} placeholder="ex. Prévoir 1 kg de viande en plus" />

      <button className="btn" disabled={busy} onClick={sauver}>{busy ? 'Enregistrement…' : 'Enregistrer la fiche'}</button>
      <button className="btn o" onClick={onClose}>Annuler</button>
    </Sheet>
  )
}
