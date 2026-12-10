import '@biofigure-lab/i18n'
import { TooltipProvider } from '@biofigure-lab/ui/components/tooltip/Tooltip'
import { stopIosInputZoom } from '@biofigure-lab/ui/lib/ios-input-zoom'
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'

import './fonts.css'
import './index.css'
import { App } from './App'

stopIosInputZoom()

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <TooltipProvider>
      <App />
    </TooltipProvider>
  </StrictMode>,
)
