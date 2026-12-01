import React from 'react'
import { createRoot } from 'react-dom/client'
import App from './App.jsx'
import './style.css'
import { registerSW } from 'virtual:pwa-register'

// Mise à jour automatique : l'appli vérifie s'il y a une nouvelle version à chaque ouverture et se recharge seule
registerSW({
  immediate: true,
  onRegisteredSW(_url, r) {
    if (!r) return
    const verifier = () => r.update().catch(() => {})
    document.addEventListener('visibilitychange', () => document.visibilityState === 'visible' && verifier())
    setInterval(verifier, 30 * 60 * 1000)
  }
})

createRoot(document.getElementById('root')).render(<App />)
