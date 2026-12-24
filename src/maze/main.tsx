import './debug/errors' // first, so it also catches errors thrown while the app loads
import { createRoot } from 'react-dom/client'
import { App } from './App'
import './style.css'

createRoot(document.getElementById('root')!).render(<App />)
