import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import App from './App'
import './studio.css'
import './v13.css'
import './v14.css'

createRoot(document.getElementById('root')!).render(<StrictMode><App /></StrictMode>)
