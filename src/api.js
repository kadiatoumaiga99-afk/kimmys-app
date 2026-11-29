import * as real from './db.js'
import * as mock from './mockdb.js'
// VITE_DEMO=1 : données d'exemple en mémoire (pour tester sans toucher la vraie base)
const api = import.meta.env.VITE_DEMO === '1' ? mock : real
export default api
