import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import HRDesk from './HRDesk.jsx'

createRoot(document.getElementById('root')).render(
  <StrictMode><HRDesk /></StrictMode>
)
