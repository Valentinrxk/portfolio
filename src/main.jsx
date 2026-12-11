import { createRoot } from 'react-dom/client'
import './styles/reset.css'
import './styles/variables.css'
import './styles/typography.css'
import './styles/animations.css'
import './App.css'
import App from './App.jsx'
import { langOf } from './seo'

// el HTML servido ya trae la página dibujada (scripts/prerender.mjs): la app la reemplaza
createRoot(document.getElementById('root')).render(
    <App lang={langOf(window.location.href)} />
)
