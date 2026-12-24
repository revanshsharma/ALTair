import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import '@fontsource/cinzel/700.css'
import '@fontsource/share-tech-mono/400.css'
import './index.css'
import App from './App'

const root = document.getElementById('root')
if (!root) throw new Error('Missing root element.')

createRoot(root).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
