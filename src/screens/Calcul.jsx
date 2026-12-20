import React, { useEffect, useState } from 'react'
import api from '../api.js'
import { useApp } from '../App.jsx'
import { N, Top, Sheet, Chips, toNum } from '../util.jsx'
import { partagerTexte } from '../export.js'

// Calcul de production : « je dois faire 250 box à 3 500 et 600 mini-box nems » →
// combien de pièces de chaque élément (marge entre parenthèses), puis quoi acheter (kg, paquets).
// Compositions et rendements sont partagés par toute l'équipe (table reglages, script 11).

// Compositions : KIM, 12 déc. Rendements réels : KIM, 12 déc. (farine, poulet, steaks) ; le reste vient du 9 déc.
export const DEFAUT = {
  elements: [
    { nom: 'Mini pizzas', ingr: [{ nom: 'Fromage râpé', qte: '', unite: 'g', pour: '' }] },
    { nom: 'Tacos poulet pané', ingr: [{ nom: 'Blanc de poulet', qte: 5, unite: 'kg', pour: 590, fournees: [[4, 450], [1, 140]] }, { nom: 'Feuilles de tortillas', qte: 1, unite: 'paquet', pour: 72 }] },
    { nom: 'Mini burgers', ingr: [{ nom: 'Farine', qte: 6, unite: 'kg', pour: 305, fournees: [[3, 160], [3, 145]] }, { nom: 'Viande hachée', qte: 4.5, unite: 'kg', pour: 400, fournees: [[3.5, 300], [1, 100]] }, { nom: 'Fromage en tranches', qte: 1, unite: 'paquet', pour: 40 }] },
    { nom: 'Nems panés', ingr: [{ nom: 'Viande hachée', qte: 6, unite: 'kg', pour: 900 }, { nom: 'Feuilles de riz', qte: 1, unite: 'paquet', pour: 44 }] },
    { nom: 'Tortillas viande', ingr: [{ nom: 'Feuilles de tortillas', qte: 1, unite: 'paquet', pour: 36 }, { nom: 'Viande hachée', qte: 2.5, unite: 'kg', pour: 250 }, { nom: 'Fromage râpé', qte: '', unite: 'g', pour: '' }] },
    { nom: 'Sauces', ingr: [] },
    { nom: 'Portions de frites', ingr: [] },
    { nom: 'Portions de salade', ingr: [] }
  ],
  produits: [
    { nom: 'Plateau petits fours 45 pièces', contenu: [['Mini pizzas', 15], ['Tacos poulet pané', 10], ['Mini burgers', 10], ['Nems panés', 10]] },
    { nom: 'Box individuelle 3 000', contenu: [['Mini burgers', 1], ['Tacos poulet pané', 1], ['Nems panés', 2], ['Sauces', 1]] },
    { nom: 'Box individuelle 3 500', contenu: [['Mini burgers', 1], ['Tacos poulet pané', 1], ['Nems panés', 2], ['Tortillas viande', 1], ['Sauces', 1]] },
    { nom: 'Mini-box nems panés', contenu: [['Nems panés', 3], ['Sauces', 1], ['Portions de frites', 1], ['Portions de salade', 1]] }
  ]
}
const PAR_PIECE = /paquet|sachet|pi[eè]ce|boite|boîte|carton|botte|tranche|unit/i
const fr = n => (Math.round(n * 100) / 100).toLocaleString('fr-FR')
const quantite = (v, unite) => (PAR_PIECE.test(unite) ? Math.ceil(v - 1e-9) : Math.round(v * 100) / 100)
const pluriel = (u, v) => (v > 1 && PAR_PIECE.test(u) && !u.endsWith('s') ? u + 's' : u)

export function calculer(cfg, nbs, marge) {
  const pieces = {}
  cfg.produits.forEach((p, i) => { const n = toNum(nbs[i]) || 0; if (n) p.contenu.forEach(([el, q]) => (pieces[el] = (pieces[el] || 0) + n * toNum(q))) })
  const plus = v => (marge.type === 'pct' ? Math.ceil(v * marge.v / 100) : marge.type === 'nb' ? marge.v : 0)
  const lignes = Object.entries(pieces).map(([el, v]) => ({ el, v, m: plus(v) }))
  const achats = {}, aRemplir = []
  for (const l of lignes) {
    const e = cfg.elements.find(x => x.nom === l.el)
    for (const g of e?.ingr || []) {
      if (!(toNum(g.pour) > 0) || !(toNum(g.qte) > 0)) { if (g.nom.trim() && !aRemplir.includes(g.nom.trim())) aRemplir.push(g.nom.trim()); continue }
      const k = g.nom.trim().toLowerCase() + '|' + g.unite
      const a = achats[k] || (achats[k] = { nom: g.nom.trim(), unite: g.unite, v: 0, vm: 0 })
      a.v += l.v / toNum(g.pour) * toNum(g.qte); a.vm += (l.v + l.m) / toNum(g.pour) * toNum(g.qte)
    }
  }
  const liste = Object.values(achats).map(a => { const q = quantite(a.v, a.unite), qm = quantite(a.vm, a.unite); return { ...a, q, m: Math.round((qm - q) * 100) / 100 } })
  const sansRendement = lignes.filter(l => !(cfg.elements.find(x => x.nom === l.el)?.ingr || []).length).map(l => l.el)
  return { lignes, liste, sansRendement, aRemplir }
}

export default function Calcul() {
  const { admin, toast } = useApp()
  const [cfg, setCfg] = useState(null)
  const [nbs, setNbs] = useState([])
  const [marge, setMarge] = useState({ type: 'nb', v: 10 })
  const [edit, setEdit] = useState(false)
  useEffect(() => { api.reglage('production').then(v => setCfg(v || DEFAUT)).catch(() => setCfg(DEFAUT)) }, [])
  if (!cfg) return <section><Top titre="Calcul de production" sous="" /><p className="muted">Chargement…</p></section>

  const r = calculer(cfg, nbs, marge)
  const mtxt = (m, u = '') => (m ? ' (+' + fr(m) + (u ? ' ' + u : '') + ')' : '')
  const texte = () => {
    const quoi = cfg.produits.map((p, i) => (toNum(nbs[i]) ? toNum(nbs[i]) + ' × ' + p.nom : null)).filter(Boolean).join(', ')
    return "Production Kimmy's : " + quoi + '\n\nÀ préparer :\n' + r.lignes.map(l => '• ' + l.el + ' : ' + N(l.v) + mtxt(l.m)).join('\n') +
      (r.liste.length ? '\n\nÀ acheter :\n' + r.liste.map(a => '• ' + a.nom + ' : ' + fr(a.q) + ' ' + pluriel(a.unite, a.q) + mtxt(a.m, a.unite)).join('\n') : '')
  }

  return (
    <section>
      <Top titre="Calcul de production" sous="Combien faire, combien acheter" />
      <label className="f">Combien faut-il en faire ?</label>
      {cfg.produits.map((p, i) => <div key={i} className="row" style={{ marginTop: 6 }}>
        <div className="t"><b>{p.nom}</b><small>{p.contenu.map(([el, q]) => q + ' ' + el.toLowerCase()).join(', ')}</small></div>
        <input className="inp" style={{ width: 90, textAlign: 'center', fontWeight: 800 }} inputMode="numeric" placeholder="0" value={nbs[i] || ''}
          onChange={x => setNbs(n => { const c = [...n]; c[i] = x.target.value; return c })} aria-label={'Nombre ' + p.nom} />
      </div>)}
      <label className="f">Marge (affichée entre parenthèses)</label>
      <Chips options={[['nb:10', '+10'], ['nb:20', '+20'], ['pct:10', '+10 %'], ['aucune:0', 'Aucune']]} value={marge.type + ':' + marge.v}
        onChange={v => { const [type, n] = v.split(':'); setMarge({ type, v: +n }) }} />

      {r.lignes.length > 0 && <>
        <div className="sec"><h2>À préparer</h2></div>
        <div className="card">{r.lignes.map(l => <div key={l.el} className="line" style={{ fontSize: 17 }}><span>{l.el}</span><b>{N(l.v)} <small className="muted">{mtxt(l.m)}</small></b></div>)}</div>
        <div className="sec"><h2>À acheter</h2></div>
        <div className="card">
          {r.liste.map(a => <div key={a.nom + a.unite} className="line" style={{ fontSize: 17 }}><span>{a.nom}</span><b>{fr(a.q)} {pluriel(a.unite, a.q)} <small className="muted">{mtxt(a.m, a.unite)}</small></b></div>)}
          {!r.liste.length && <p className="muted" style={{ margin: 0 }}>Pas encore de quantités d'achat pour ces éléments.</p>}
          {r.aRemplir.length > 0 && <p className="muted" style={{ margin: '8px 0 0' }}>Quantité à remplir plus tard pour : {r.aRemplir.join(', ')} (dans « Compositions et quantités »).</p>}
          {r.sansRendement.length > 0 && <p className="muted" style={{ margin: '8px 0 0' }}>Quantités d'achat pas encore connues pour : {r.sansRendement.join(', ')}. Ajoutez-les dans « Compositions et quantités ».</p>}
        </div>
        <button className="btn g" onClick={() => partagerTexte(texte()).catch(e => toast(e.message, true))}>Envoyer sur WhatsApp</button>
        <button className="btn o" onClick={() => setNbs([])}>Effacer</button>
      </>}
      {admin && <button className="btn o" onClick={() => setEdit(true)}>Compositions et quantités</button>}
      {edit && <Reglages cfg={cfg} onClose={() => setEdit(false)} onSave={setCfg} />}
    </section>
  )
}

// Modifier les produits (ce qu'il y a dedans) et les éléments (ce qu'il faut acheter pour en faire combien)
function Reglages({ cfg, onClose, onSave }) {
  const { toast } = useApp()
  const [c, setC] = useState(() => structuredClone(cfg))
  const [onglet, setOnglet] = useState('produits')
  const [busy, setBusy] = useState(false)
  const maj = fn => setC(x => { const y = structuredClone(x); fn(y); return y })
  const noms = c.elements.map(e => e.nom).filter(Boolean)
  const sauver = async () => {
    setBusy(true)
    try {
      const propre = {
        elements: c.elements.filter(e => e.nom.trim()).map(e => ({ nom: e.nom.trim(), ingr: e.ingr.filter(g => g.nom.trim()).map(g => ({ ...g, qte: toNum(g.qte), pour: toNum(g.pour) })) })),
        produits: c.produits.filter(p => p.nom.trim()).map(p => ({ nom: p.nom.trim(), contenu: p.contenu.filter(([el, q]) => el && toNum(q) > 0).map(([el, q]) => [el, toNum(q)]) }))
      }
      await api.sauverReglage('production', propre)
      onSave(propre); toast('Enregistré pour toute l\'équipe'); onClose()
    } catch (e) { toast(/reglages|relation|schema/i.test(e.message) ? "Lancez d'abord le script 11 dans Supabase." : e.message, true) } finally { setBusy(false) }
  }
  return (
    <Sheet onClose={onClose}>
      <h2>Compositions et quantités</h2>
      <div className="tabs"><button className={'tab' + (onglet === 'produits' ? ' on' : '')} onClick={() => setOnglet('produits')}>Produits</button>
        <button className={'tab' + (onglet === 'elements' ? ' on' : '')} onClick={() => setOnglet('elements')}>Achats</button></div>

      {onglet === 'produits' ? <>
        {c.produits.map((p, i) => <div key={i} className="card" style={{ marginTop: 10 }}>
          <input className="inp" style={{ fontWeight: 800 }} value={p.nom} onChange={x => maj(y => { y.produits[i].nom = x.target.value })} placeholder="Produit (ex. Box individuelle 3 500)" aria-label="Produit" />
          {p.contenu.map(([el, q], k) => <div key={k} style={{ display: 'flex', gap: 8, marginTop: 6, alignItems: 'center' }}>
            <input className="inp" style={{ width: 70 }} inputMode="decimal" value={q} onChange={x => maj(y => { y.produits[i].contenu[k][1] = x.target.value })} aria-label="Combien" />
            <select className="inp" value={el} onChange={x => maj(y => { y.produits[i].contenu[k][0] = x.target.value })} aria-label="Élément">
              <option value="">Choisir…</option>{noms.map(n => <option key={n} value={n}>{n}</option>)}</select>
            <button className="lnk" style={{ color: 'var(--bad)' }} onClick={() => maj(y => { y.produits[i].contenu.splice(k, 1) })} aria-label="Enlever">✕</button>
          </div>)}
          <button className="lnk" style={{ fontWeight: 800, color: 'var(--or)', marginTop: 8 }} onClick={() => maj(y => { y.produits[i].contenu.push(['', 1]) })}>+ Élément</button>
          <button className="lnk" style={{ color: 'var(--bad)', marginTop: 8, marginLeft: 16 }} onClick={() => maj(y => { y.produits.splice(i, 1) })}>Enlever ce produit</button>
        </div>)}
        <button className="btn o" onClick={() => maj(y => { y.produits.push({ nom: '', contenu: [['', 1]] }) })}>+ Nouveau produit</button>
      </> : <>
        <p className="muted">Pour chaque élément : ce qu'on achète et pour combien de pièces. Ex. « Viande hachée 3,36 kg pour 210 » ou « Fromage 1 paquet pour 40 ».</p>
        {c.elements.map((e, i) => <div key={i} className="card" style={{ marginTop: 10 }}>
          <input className="inp" style={{ fontWeight: 800 }} value={e.nom} onChange={x => maj(y => { y.elements[i].nom = x.target.value })} placeholder="Élément (ex. Mini burgers)" aria-label="Élément" />
          {e.ingr.map((g, k) => <div key={k} style={{ marginTop: 8, paddingTop: 8, borderTop: '1px dashed var(--line)' }}>
            <input className="inp" value={g.nom} onChange={x => maj(y => { y.elements[i].ingr[k].nom = x.target.value })} placeholder="On achète (ex. Viande hachée)" aria-label="Ingrédient" />
            <div style={{ display: 'flex', gap: 6, marginTop: 6, alignItems: 'center' }}>
              <input className="inp" style={{ width: 74 }} inputMode="decimal" value={String(g.qte).replace('.', ',')} onChange={x => maj(y => { y.elements[i].ingr[k].qte = x.target.value })} aria-label="Quantité" />
              <select className="inp" style={{ width: 100 }} value={g.unite} onChange={x => maj(y => { y.elements[i].ingr[k].unite = x.target.value })} aria-label="Unité">
                {['kg', 'g', 'litre', 'paquet', 'sachet', 'pièce', 'boîte'].map(u => <option key={u}>{u}</option>)}</select>
              <span>pour</span>
              <input className="inp" style={{ width: 74 }} inputMode="numeric" value={g.pour} onChange={x => maj(y => { y.elements[i].ingr[k].pour = x.target.value })} aria-label="Pour combien de pièces" />
              <button className="lnk" style={{ color: 'var(--bad)' }} onClick={() => maj(y => { y.elements[i].ingr.splice(k, 1) })} aria-label="Enlever">✕</button>
            </div>
            <Fournees g={g} onAdd={(q, o) => maj(y => { const h = y.elements[i].ingr[k]; h.fournees = [...(h.fournees || (toNum(h.qte) && toNum(h.pour) ? [[toNum(h.qte), toNum(h.pour)]] : [])), [q, o]]; h.qte = h.fournees.reduce((s, f) => s + f[0], 0); h.pour = h.fournees.reduce((s, f) => s + f[1], 0) })} />
          </div>)}
          <button className="lnk" style={{ fontWeight: 800, color: 'var(--or)', marginTop: 8 }} onClick={() => maj(y => { y.elements[i].ingr.push({ nom: '', qte: 1, unite: 'kg', pour: 100 }) })}>+ Ce qu'on achète</button>
        </div>)}
        <button className="btn o" onClick={() => maj(y => { y.elements.push({ nom: '', ingr: [] }) })}>+ Nouvel élément</button>
      </>}
      <button className="btn" disabled={busy} onClick={sauver}>{busy ? 'Enregistrement…' : 'Enregistrer'}</button>
      <button className="btn o" onClick={onClose}>Annuler</button>
    </Sheet>
  )
}

// Chaque fournée (« 3 kg de farine → 145 pains ») s'ajoute : le calcul utilise la moyenne de toutes les fournées
function Fournees({ g, onAdd }) {
  const [ouvert, setOuvert] = useState(false); const [q, setQ] = useState(''); const [o, setO] = useState('')
  const f = g.fournees || []
  return <div style={{ marginTop: 6 }}>
    {f.length > 1 && <small className="muted" style={{ display: 'block' }}>Moyenne de {f.length} fournées : {f.map(([a, b]) => String(a).replace('.', ',') + ' ' + g.unite + ' → ' + b).join(' · ')}</small>}
    {ouvert ? <div style={{ display: 'flex', gap: 6, alignItems: 'center', marginTop: 6 }}>
      <input className="inp" style={{ width: 74 }} inputMode="decimal" value={q} onChange={x => setQ(x.target.value)} placeholder={g.unite} aria-label="Quantité de la fournée" />
      <span>→</span>
      <input className="inp" style={{ width: 80 }} inputMode="numeric" value={o} onChange={x => setO(x.target.value)} placeholder="obtenu" aria-label="Obtenu" />
      <button className="btn sm" style={{ width: 'auto', marginTop: 0, padding: '0 12px' }} disabled={!(toNum(q) > 0 && toNum(o) > 0)} onClick={() => { onAdd(toNum(q), toNum(o)); setQ(''); setO(''); setOuvert(false) }}>Ajouter</button>
    </div> : <button className="lnk" style={{ fontWeight: 700, color: 'var(--or)' }} onClick={() => setOuvert(true)}>+ Nouvelle fournée</button>}
  </div>
}
