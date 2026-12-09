// Reçu de paiement Kimmy's : image PNG sobre (fond blanc), dessinée dans le téléphone, à partager ou imprimer.
import { F } from './util.jsx'

const charger = src => new Promise(ok => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => ok(null); i.src = src })
const dateFr = iso => new Date(iso).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' })
const CHOC = '#541008', OR = '#EA6A2C', TXT = '#2b1d1a', GRIS = '#8a7b76', LIGNE = '#EDE3DE'
const POL = '"Helvetica Neue", Helvetica, Arial, sans-serif'

export async function recuImage({ ev, paiement, payeAvant }) {
  const S = 2, W = 794, H = 2400  // dessiné grand, puis coupé à la hauteur utile
  const c = document.createElement('canvas'); c.width = W * S; c.height = H * S
  const g = c.getContext('2d'); g.scale(S, S)
  const t = (txt, x, y, { taille = 15, gras = false, couleur = TXT, align = 'left', espace = 0 } = {}) => {
    g.font = `${gras ? 600 : 400} ${taille}px ${POL}`; g.fillStyle = couleur; g.textAlign = align
    if ('letterSpacing' in g) g.letterSpacing = espace + 'px'
    g.fillText(txt, x, y); if ('letterSpacing' in g) g.letterSpacing = '0px'
  }
  const trait = (y, x0 = 64, x1 = W - 64, coul = LIGNE, ep = 1) => { g.strokeStyle = coul; g.lineWidth = ep; g.beginPath(); g.moveTo(x0, y); g.lineTo(x1, y); g.stroke() }

  g.fillStyle = '#fff'; g.fillRect(0, 0, W, H)
  g.fillStyle = OR; g.fillRect(0, 0, W, 5)

  // En-tête
  const logo = await charger('./logo-recu.png')
  if (logo) { const h = 70, w = logo.width * h / logo.height; g.drawImage(logo, 64, 52, w, h) }
  t('REÇU DE PAIEMENT', W - 64, 78, { taille: 13, gras: true, couleur: CHOC, align: 'right', espace: 2.5 })
  t('N° ' + paiement.id.slice(0, 8).toUpperCase(), W - 64, 102, { taille: 13, couleur: GRIS, align: 'right' })
  t(dateFr(paiement.date_heure), W - 64, 122, { taille: 13, couleur: GRIS, align: 'right' })
  trait(162)

  // Client et commande
  let y = 205
  t('REÇU DE', 64, y, { taille: 11, gras: true, couleur: GRIS, espace: 1.5 })
  t('COMMANDE', W / 2 + 10, y, { taille: 11, gras: true, couleur: GRIS, espace: 1.5 })
  y += 26
  t(ev.client_nom || '—', 64, y, { taille: 18, gras: true })
  t(ev.nom || '—', W / 2 + 10, y, { taille: 18, gras: true })
  y += 24
  if (ev.client_tel) t(ev.client_tel, 64, y, { taille: 14, couleur: GRIS })
  const liv = [ev.date_evenement ? 'Livraison le ' + dateFr(ev.date_evenement + 'T12:00:00Z') : null, ev.heure_livraison ? 'à ' + ev.heure_livraison : null].filter(Boolean).join(' ')
  if (liv) t(liv, W / 2 + 10, y, { taille: 14, couleur: GRIS })
  if (ev.lieu) t('Quartier : ' + ev.lieu, W / 2 + 10, y + 21, { taille: 14, couleur: GRIS })

  // Détail de la commande
  y = 330
  const X_Q = W - 330, X_PU = W - 200
  g.fillStyle = '#FBF6F3'; g.fillRect(64, y - 26, W - 128, 40)
  t('DÉSIGNATION', 80, y, { taille: 11, gras: true, couleur: GRIS, espace: 1.5 })
  t('QTÉ', X_Q, y, { taille: 11, gras: true, couleur: GRIS, align: 'right', espace: 1.5 })
  t('PRIX U.', X_PU, y, { taille: 11, gras: true, couleur: GRIS, align: 'right', espace: 1.5 })
  t('MONTANT', W - 80, y, { taille: 11, gras: true, couleur: GRIS, align: 'right', espace: 1.5 })
  y += 46
  const court = (txt, max) => { g.font = `400 15px ${POL}`; if (g.measureText(txt).width <= max) return txt; while (txt.length > 3 && g.measureText(txt + '…').width > max) txt = txt.slice(0, -1); return txt + '…' }
  const arts = (ev.fiche && ev.fiche.commande) || []
  if (arts.length) {
    for (const l of arts) {
      t(court(l.nom, X_Q - 140), 80, y, { taille: 15 })
      t(String(l.qte).replace('.', ','), X_Q, y, { taille: 15, align: 'right' })
      if (l.prix) { t(F(l.prix), X_PU, y, { taille: 15, align: 'right', couleur: GRIS }); t(F(l.qte * l.prix), W - 80, y, { taille: 15, align: 'right' }) }
      trait(y + 16); y += 40
    }
  } else if (ev.description) {
    for (const ligne of ev.description.split('\n').map(x => x.trim()).filter(Boolean).slice(0, 15)) { t(court(ligne, W - 200), 80, y, { taille: 15 }); trait(y + 16); y += 40 }
  } else { t(court(ev.nom || 'Commande', X_Q - 140), 80, y, { taille: 15 }); trait(y + 16); y += 40 }
  y += 8
  t('Prix total de la commande', X_PU, y, { taille: 16, gras: true, couleur: CHOC, align: 'right' })
  t(F(ev.montant_total), W - 80, y, { taille: 16, gras: true, couleur: CHOC, align: 'right' })

  // Paiement : montant reçu à gauche, récapitulatif à droite
  y += 70
  const reste = ev.montant_total - payeAvant - paiement.montant
  const yP = y
  t('MONTANT REÇU', 64, yP, { taille: 11, gras: true, couleur: GRIS, espace: 1.5 })
  t(F(paiement.montant), 64, yP + 42, { taille: 34, gras: true, couleur: CHOC })
  g.fillStyle = OR; g.fillRect(64, yP + 56, 48, 3)
  t(reste <= 0 ? 'Solde de la commande' : payeAvant ? 'Avance complémentaire' : 'Avance', 64, yP + 84, { taille: 14, couleur: GRIS })
  const x0 = W / 2 + 10
  t('Total payé à ce jour', x0, yP + 30, { taille: 14, couleur: GRIS }); t(F(payeAvant + paiement.montant), W - 80, yP + 30, { taille: 14, align: 'right' })
  trait(yP + 48, x0, W - 64)
  t('Reste à payer', x0, yP + 78, { taille: 16, gras: true, couleur: CHOC })
  t(reste > 0 ? F(reste) : 'Soldé', W - 80, yP + 78, { taille: 16, gras: true, couleur: reste > 0 ? OR : '#2e8b57', align: 'right' })
  y = yP + 140

  // Conditions
  if (ev.conditions) {
    t('CONDITIONS', 64, y, { taille: 11, gras: true, couleur: GRIS, espace: 1.5 }); y += 26
    g.font = `400 14px ${POL}`
    let l = ''
    for (const m of ev.conditions.split(/\s+/)) {
      if (g.measureText(l + m).width > W - 128) { t(l.trim(), 64, y, { taille: 14 }); y += 22; l = '' }
      l += m + ' '
    }
    if (l.trim()) { t(l.trim(), 64, y, { taille: 14 }); y += 22 }
    y += 20
  }
  const Hf = Math.max(820, y + 110)

  // Pied de page
  trait(Hf - 92)
  t("Merci pour votre confiance.", W / 2, Hf - 60, { taille: 14, couleur: CHOC, align: 'center' })
  t("Kimmy's · Reçu établi le " + dateFr(new Date().toISOString()), W / 2, Hf - 38, { taille: 12, couleur: GRIS, align: 'center' })

  // on garde seulement la hauteur utile
  const fin = document.createElement('canvas'); fin.width = W * S; fin.height = Hf * S
  fin.getContext('2d').drawImage(c, 0, 0)
  const blob = await new Promise(ok => fin.toBlob(ok, 'image/png'))
  return { blob, nom: `Recu_Kimmys_${(ev.client_nom || ev.nom || '').replace(/\W+/g, '_')}_${paiement.id.slice(0, 6)}.png` }
}
