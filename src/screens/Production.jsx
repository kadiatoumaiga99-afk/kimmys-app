import React, { useEffect, useState } from 'react'
import api from '../api.js'
import { useApp } from '../App.jsx'
import { F, N, Ico, Top, Sheet, Chips, MOYENS, toInt, toNum, today, heure, uuid, compresser } from '../util.jsx'
import DepenseSheet from './Depense.jsx'

export default function Production() {
  const { ref, admin, me, toast } = useApp()
  const [d, setD] = useState(null)
  const [sheet, setSheet] = useState(null)
  const [n, setN] = useState(0)
  const refresh = () => setN(x => x + 1)

  useEffect(() => {
    Promise.all([api.productions(today()), api.pertes(today()), api.depenses(today())])
      .then(([prods, pertes, deps]) => setD({ prods, pertes, deps: deps.filter(x => !x.annule_le) }))
      .catch(e => toast(e.message, true))
  }, [n])

  const nomArticle = s => s.ingredient_id ? ref.ingredients.find(i => i.id === s.ingredient_id)?.nom : ref.emballages.find(e => e.id === s.emballage_id)?.nom
  const catNom = id => ref.categoriesDepense.find(c => c.id === id)?.nom

  return (
    <section>
      <Top titre="Production" sous="Ce qu'on fabrique et ce qu'on achète pour" />
      <button className="big-btn" style={{ background: 'var(--choc)', marginBottom: 8 }} onClick={() => (location.hash = 'calcul')}>
        <span className="dot"><Ico n="prod" s={2.4} /></span><span><b>Calcul de production</b><small>Combien faire, combien acheter</small></span>
      </button>
      <button className="big-btn" onClick={() => setSheet('fiche')}>
        <span className="dot"><Ico n="plus" s={2.6} /></span>
        <span><b>Nouvelle fiche production</b><small>Les achats notés partent tout seuls dans les dépenses</small></span>
      </button>
      <div className="two">
        <div>
          <div className="sec"><h2>Aujourd'hui</h2></div>
          <div className="list">
            {d && !d.prods.length && <div className="empty">Aucune production notée aujourd'hui.</div>}
            {d && d.prods.map(p => {
              const achats = p.production_lignes.filter(l => l.achete && l.prix)
              return (
                <div key={p.id} className="card">
                  <div className="h"><b>{p.libelle}{p.pieces ? ` · ${p.pieces} pièces` : ''}</b>{p.type === 'evenement' ? <span className="pill p-or">Événement</span> : <span className="pill p-ok">Fait</span>}</div>
                  <div className="muted">{heure(p.created_at)}{p.evenement_id ? ' · ' + (ref.evenements.find(e => e.id === p.evenement_id)?.nom || '') : ''}</div>
                  <div style={{ fontSize: 14, marginTop: 6 }}>{p.production_lignes.map(l => `${l.libelle}${l.quantite ? ' ' + N(l.quantite) : ''}${l.achete ? ' (acheté)' : ''}`).join(' · ')}</div>
                  {achats.length > 0 && <div className="f"><span className="muted">{achats.length} achat{achats.length > 1 ? 's' : ''} envoyé{achats.length > 1 ? 's' : ''} aux dépenses</span><b>{F(achats.reduce((s, l) => s + l.prix, 0))}</b></div>}
                </div>)
            })}
          </div>
          <div className="sec"><h2>{admin ? 'Dépenses du jour' : 'Mes dépenses du jour'}</h2><button onClick={() => setSheet('depense')}>+ Autre dépense</button></div>
          <div className="list">
            {d && !d.deps.length && <div className="empty">Aucune dépense aujourd'hui.</div>}
            {d && d.deps.map(x => <div key={x.id} className="row"><div className="t"><b>{x.libelle}</b><small>{catNom(x.categorie_id)}{x.avance_id ? ' · sur l\'avance' : ''}{x.production_id ? ' · fiche production' : ''}</small></div><span className="amt dn">−{F(x.montant)}</span></div>)}
          </div>
        </div>
        <div>
          <div className="sec"><h2>Fiches recettes</h2><button onClick={() => setSheet({ recette: { nom: '', lignes: [] } })}>+ Recette</button></div>
          <p className="muted" style={{ marginTop: -4 }}>La recette sert de modèle : quand on ouvre une fiche production, les ingrédients sont déjà remplis.</p>
          <div className="tiles">{ref.recettes.map(r => (
            <button key={r.id} className="tile" onClick={() => setSheet({ recette: r })}><b>{r.nom}</b><small>{r.lignes.length ? `${r.lignes.length} ingrédient${r.lignes.length > 1 ? 's' : ''}` : 'À remplir'}{r.pieces_obtenues ? ` · ${r.pieces_obtenues} p.` : ''}</small></button>))}</div>
          <div className="sec"><h2>Pertes du jour</h2><button onClick={() => setSheet('perte')}>+ Perte</button></div>
          <div className="list">
            {d && !d.pertes.length && <div className="empty">Aucune perte notée aujourd'hui.</div>}
            {d && d.pertes.map(p => <div key={p.id} className="row"><div className="t"><b>{nomArticle(p)} · {N(-p.quantite)}</b><small>{p.note}</small></div></div>)}
          </div>
        </div>
      </div>
      {sheet === 'fiche' && <FicheSheet onClose={() => setSheet(null)} onDone={refresh} />}
      {sheet === 'depense' && <DepenseSheet onClose={() => setSheet(null)} onDone={refresh} />}
      {sheet === 'perte' && <PerteSheet onClose={() => setSheet(null)} onDone={refresh} />}
      {sheet?.recette && <RecetteSheet r={sheet.recette} onClose={() => setSheet(null)} />}
    </section>
  )
}

const ligneVide = () => ({ k: uuid(), ingredient_id: '', libelle: '', quantite: '', achete: false, prix: '', paye: '', categorie_id: '', photo: null })

function FicheSheet({ onClose, onDone }) {
  const { ref, admin, comptable, me, toast } = useApp()
  const [type, setType] = useState('journaliere')
  const [ev, setEv] = useState('')
  const [recette, setRecette] = useState('')
  const [libelle, setLibelle] = useState('')
  const [pieces, setPieces] = useState('')
  const [lignes, setLignes] = useState([ligneVide()])
  const [avs, setAvs] = useState([])
  const [busy, setBusy] = useState(false)

  useEffect(() => { api.avances(today()).then(a => setAvs(a.filter(x => !x.cloturee))).catch(() => {}) }, [])
  const payeDefaut = avs.find(a => a.remise_a === me.id)?.id || avs[0]?.id || (comptable ? 'especes' : '')
  const options = [...avs.map(a => [a.id, 'Avance ' + (a.remise_a_nom || '')]), ...(comptable ? MOYENS : [])]

  const choisirRecette = id => {
    setRecette(id); const r = ref.recettes.find(x => x.id === +id); if (!r) return
    setLibelle(r.nom); if (r.pieces_obtenues) setPieces(String(r.pieces_obtenues))
    if (r.lignes.length) setLignes(r.lignes.map(l => ({ ...ligneVide(), ingredient_id: String(l.ingredient_id), quantite: String(l.quantite).replace('.', ',') })))
  }
  const maj = (k, patch) => setLignes(ls => ls.map(l => l.k === k ? { ...l, ...patch } : l))
  const ing = id => ref.ingredients.find(i => i.id === +id)
  const catAuto = l => l.categorie_id ? +l.categorie_id : ing(l.ingredient_id)?.categorie_depense_id || ref.categoriesDepense.find(c => c.nom === 'Dépenses diverses')?.id
  const achats = lignes.filter(l => l.achete && toInt(l.prix) > 0)
  const totalAchats = achats.reduce((s, l) => s + toInt(l.prix), 0)
  const coutStock = lignes.filter(l => !l.achete && l.ingredient_id).reduce((s, l) => s + toNum(l.quantite) * (ing(l.ingredient_id)?.dernier_prix_unitaire || 0), 0)
  const sansPrix = lignes.filter(l => !l.achete && l.ingredient_id && !ing(l.ingredient_id)?.dernier_prix_unitaire).length

  const valider = async () => {
    if (!libelle.trim()) return toast('Indiquez ce que vous fabriquez.', true)
    const valides = lignes.filter(l => l.ingredient_id || l.libelle.trim())
    for (const l of valides) {
      if (l.achete && !toInt(l.prix)) return toast(`Indiquez le prix payé pour « ${l.libelle || ing(l.ingredient_id)?.nom} ».`, true)
      if (l.achete && !(l.paye || payeDefaut)) return toast("Pas d'avance aujourd'hui : demandez une avance à Hadizatou avant de noter des achats.", true)
    }
    setBusy(true)
    try {
      const p = { id: uuid(), date_jour: today(), type, recette_id: recette ? +recette : null, libelle: libelle.trim(), pieces: toInt(pieces) || null, evenement_id: type === 'evenement' && ev ? ev : null }
      const rows = []
      for (const l of valides) {
        const paye = l.paye || payeDefaut, av = avs.find(a => a.id === paye)
        rows.push({
          ingredient_id: l.ingredient_id ? +l.ingredient_id : null, libelle: l.ingredient_id ? (ing(l.ingredient_id)?.nom || '') : l.libelle.trim(),
          quantite: toNum(l.quantite) || null, achete: l.achete,
          ...(l.achete ? { prix: toInt(l.prix), avance_id: av ? av.id : null, moyen: av ? av.moyen : paye, categorie_id: catAuto(l),
            justificatif_path: l.photo ? await api.uploadPhoto(await compresser(l.photo), 'recus') : null } : {})
        })
      }
      await api.creerProduction(p, rows)
      toast(achats.length ? `Production enregistrée · ${achats.length} achat${achats.length > 1 ? 's' : ''} ajouté${achats.length > 1 ? 's' : ''} aux dépenses` : 'Production enregistrée')
      onDone(); onClose()
    } catch (e) { toast(e.message, true) } finally { setBusy(false) }
  }

  return (
    <Sheet onClose={onClose}>
      <h2>Fiche production</h2>
      <label className="f">Type</label>
      <Chips options={[['journaliere', 'Production du jour'], ...(admin && ref.evenements.length ? [['evenement', 'Pour un événement']] : [])]} value={type} onChange={setType} />
      {type === 'evenement' && <select className="inp" style={{ marginTop: 8 }} value={ev} onChange={e => setEv(e.target.value)} aria-label="Événement">
        <option value="">Choisir l'événement</option>{ref.evenements.map(e => <option key={e.id} value={e.id}>{e.nom}</option>)}</select>}
      <label className="f" htmlFor="rc">Recette (remplit les ingrédients)</label>
      <select className="inp" id="rc" value={recette} onChange={e => choisirRecette(e.target.value)}>
        <option value="">Sans recette</option>{ref.recettes.map(r => <option key={r.id} value={r.id}>{r.nom}{r.lignes.length ? '' : ' (vide)'}</option>)}</select>
      <div style={{ display: 'flex', gap: 8, marginTop: 8 }}>
        <input className="inp" style={{ flex: 2 }} value={libelle} onChange={e => setLibelle(e.target.value)} placeholder="Ce qu'on fabrique" aria-label="Ce qu'on fabrique" />
        <input className="inp" style={{ flex: 1 }} inputMode="numeric" value={pieces} onChange={e => setPieces(e.target.value)} placeholder="Pièces" aria-label="Nombre de pièces" />
      </div>
      <label className="f">Ingrédients et achats</label>
      <p className="muted" style={{ margin: 0 }}>Pour chaque ligne : pris dans le stock, ou acheté aujourd'hui (avec le prix payé).</p>
      {lignes.map(l => {
        const i = ing(l.ingredient_id)
        return (
          <div key={l.k} className="pl">
            <div className="r1">
              <select className="inp" style={{ flex: 2 }} value={l.ingredient_id} onChange={e => maj(l.k, { ingredient_id: e.target.value })} aria-label="Ingrédient">
                <option value="">Autre (écrire)</option>{ref.ingredients.filter(x => x.actif).map(x => <option key={x.id} value={x.id}>{x.nom}</option>)}</select>
              <input className="inp" style={{ flex: 1 }} inputMode="decimal" value={l.quantite} onChange={e => maj(l.k, { quantite: e.target.value })} placeholder={i ? i.unite : 'Qté'} aria-label="Quantité" />
              <button className="x" onClick={() => setLignes(ls => ls.filter(x => x.k !== l.k))} aria-label="Supprimer la ligne">×</button>
            </div>
            {!l.ingredient_id && <input className="inp" style={{ marginTop: 8 }} value={l.libelle} onChange={e => maj(l.k, { libelle: e.target.value, achete: true })} placeholder="Libellé (ex. Transport marché)" aria-label="Libellé" />}
            <div className="seg">
              <button className={!l.achete ? 'on' : ''} onClick={() => maj(l.k, { achete: false })} disabled={!l.ingredient_id}>Pris dans le stock</button>
              <button className={l.achete ? 'on' : ''} onClick={() => maj(l.k, { achete: true })}>Acheté aujourd'hui</button>
            </div>
            {l.achete && <>
              <div className="r2">
                <input className="inp" inputMode="numeric" value={l.prix} onChange={e => maj(l.k, { prix: e.target.value })} placeholder="Prix payé" aria-label="Prix payé" />
                <select className="inp" value={l.paye || payeDefaut} onChange={e => maj(l.k, { paye: e.target.value })} aria-label="Payé avec">
                  {!options.length && <option value="">Pas d'avance</option>}{options.map(([v, t]) => <option key={v} value={v}>{t}</option>)}</select>
              </div>
              <div className="r2">
                <select className="inp" value={catAuto(l) || ''} onChange={e => maj(l.k, { categorie_id: e.target.value })} aria-label="Catégorie de dépense">
                  {ref.categoriesDepense.map(c => <option key={c.id} value={c.id}>{c.nom}</option>)}</select>
                <label className="inp" style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 14, color: 'var(--mute)', overflow: 'hidden' }}>
                  <Ico n="cam" c="var(--mute)" />{l.photo ? 'Reçu ajouté' : 'Photo du reçu'}
                  <input type="file" accept="image/*" capture="environment" hidden onChange={e => maj(l.k, { photo: e.target.files[0] || null })} /></label>
              </div>
            </>}
          </div>)
      })}
      <button className="btn o" onClick={() => setLignes(ls => [...ls, ligneVide()])}>+ Ajouter un ingrédient ou un achat</button>
      <div className="sum">
        <div className="line"><span>{achats.length} achat{achats.length > 1 ? 's' : ''} ajouté{achats.length > 1 ? 's' : ''} aux dépenses</span><b>{F(totalAchats)}</b></div>
        {achats.map(l => <div key={l.k} className="line"><small>{l.ingredient_id ? ing(l.ingredient_id)?.nom : l.libelle || 'Sans libellé'} · {ref.categoriesDepense.find(c => c.id === catAuto(l))?.nom}</small><small>{F(toInt(l.prix))}</small></div>)}
        {toInt(pieces) > 0 && <div className="line"><span>Coût de revient estimé</span><b>{F((totalAchats + coutStock) / toInt(pieces))} / pièce</b></div>}
        {toInt(pieces) > 0 && sansPrix > 0 && <small>({sansPrix} ingrédient{sansPrix > 1 ? 's' : ''} du stock sans prix connu : le coût se précisera après les premiers achats)</small>}
      </div>
      <button className="btn" disabled={busy} onClick={valider}>{busy ? 'Enregistrement…' : 'Enregistrer la production'}</button>
      <button className="btn o" onClick={onClose}>Annuler</button>
    </Sheet>
  )
}

function PerteSheet({ onClose, onDone }) {
  const { ref, toast } = useApp()
  const [art, setArt] = useState(''); const [q, setQ] = useState(''); const [motif, setMotif] = useState('Brûlé'); const [note, setNote] = useState(''); const [busy, setBusy] = useState(false)
  const go = async () => {
    setBusy(true)
    try {
      await api.mouvementStock({ ingredient_id: art.startsWith('i') ? +art.slice(1) : null, emballage_id: art.startsWith('e') ? +art.slice(1) : null, quantite: -toNum(q), motif: 'perte', note: motif + (note ? ' · ' + note : '') })
      toast('Perte enregistrée'); onDone(); onClose()
    } catch (e) { toast(e.message, true) } finally { setBusy(false) }
  }
  return (
    <Sheet onClose={onClose}>
      <h2>Noter une perte</h2>
      <p className="muted" style={{ margin: 0 }}>Les invendus ne sont pas une perte : ils passent au lendemain. Une perte, c'est ce qui est jeté.</p>
      <label className="f" htmlFor="pa">Article</label>
      <select className="inp" id="pa" value={art} onChange={e => setArt(e.target.value)}><option value="">Choisir</option>
        <optgroup label="Ingrédients">{ref.ingredients.map(i => <option key={i.id} value={'i' + i.id}>{i.nom} ({i.unite})</option>)}</optgroup>
        <optgroup label="Emballages">{ref.emballages.map(e => <option key={e.id} value={'e' + e.id}>{e.nom}</option>)}</optgroup></select>
      <label className="f" htmlFor="pq">Quantité perdue</label><input className="inp" id="pq" inputMode="decimal" value={q} onChange={e => setQ(e.target.value)} />
      <label className="f">Motif</label><Chips options={['Brûlé', 'Tombé', 'Abîmé', 'Périmé', 'Déchiré', 'Invendu jeté', 'Autre'].map(x => [x, x])} value={motif} onChange={setMotif} />
      <input className="inp" style={{ marginTop: 8 }} value={note} onChange={e => setNote(e.target.value)} placeholder="Précision (facultatif)" aria-label="Précision" />
      <button className="btn" disabled={busy || !art || !toNum(q)} onClick={go}>Enregistrer la perte</button>
      <button className="btn o" onClick={onClose}>Annuler</button>
    </Sheet>
  )
}

function RecetteSheet({ r, onClose }) {
  const { ref, reloadRef, toast } = useApp()
  const [nom, setNom] = useState(r.nom); const [pieces, setPieces] = useState(r.pieces_obtenues ? String(r.pieces_obtenues) : '')
  const [lignes, setLignes] = useState(r.lignes.map(l => ({ k: uuid(), ingredient_id: String(l.ingredient_id), quantite: String(l.quantite).replace('.', ',') })))
  const [busy, setBusy] = useState(false)
  const maj = (k, p) => setLignes(ls => ls.map(l => l.k === k ? { ...l, ...p } : l))
  const go = async () => {
    if (!nom.trim()) return toast('Donnez un nom à la recette.', true)
    setBusy(true)
    try {
      await api.sauverRecette({ id: r.id, nom: nom.trim(), pieces_obtenues: toInt(pieces) || null }, lignes.filter(l => l.ingredient_id && toNum(l.quantite) > 0).map(l => ({ ingredient_id: +l.ingredient_id, quantite: toNum(l.quantite) })))
      await reloadRef(); toast('Recette enregistrée'); onClose()
    } catch (e) { toast(e.message, true) } finally { setBusy(false) }
  }
  return (
    <Sheet onClose={onClose}>
      <h2>Fiche recette</h2>
      <label className="f" htmlFor="rn">Nom</label><input className="inp" id="rn" value={nom} onChange={e => setNom(e.target.value)} />
      <label className="f" htmlFor="rp">Nombre de pièces obtenues</label><input className="inp" id="rp" inputMode="numeric" value={pieces} onChange={e => setPieces(e.target.value)} placeholder="ex. 240" />
      <label className="f">Ingrédients pour cette quantité</label>
      {lignes.map(l => (
        <div key={l.k} className="pl"><div className="r1">
          <select className="inp" style={{ flex: 2 }} value={l.ingredient_id} onChange={e => maj(l.k, { ingredient_id: e.target.value })} aria-label="Ingrédient">
            <option value="">Choisir</option>{ref.ingredients.map(i => <option key={i.id} value={i.id}>{i.nom}</option>)}</select>
          <input className="inp" style={{ flex: 1 }} inputMode="decimal" value={l.quantite} onChange={e => maj(l.k, { quantite: e.target.value })} placeholder={ref.ingredients.find(i => i.id === +l.ingredient_id)?.unite || 'Qté'} aria-label="Quantité" />
          <button className="x" onClick={() => setLignes(ls => ls.filter(x => x.k !== l.k))} aria-label="Supprimer">×</button></div></div>))}
      <button className="btn o" onClick={() => setLignes(ls => [...ls, { k: uuid(), ingredient_id: '', quantite: '' }])}>+ Ajouter un ingrédient</button>
      <button className="btn" disabled={busy} onClick={go}>Enregistrer la recette</button>
      <button className="btn o" onClick={onClose}>Annuler</button>
    </Sheet>
  )
}
