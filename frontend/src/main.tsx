import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.tsx'
import { PublicDashboard } from './components/PublicDashboard.tsx'
import { AuthProvider } from './context/AuthContext.tsx'
import { ThemeProvider, initTheme } from './theme/ThemeProvider.tsx'
import { TooltipProvider } from './components/ui/tooltip.tsx'

const match = window.location.pathname.match(/^\/p\/([^/]+)\/?$/)
const storageKey = match ? 'dashcraft-public-theme' : 'dashcraft-theme'

initTheme(storageKey)

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <TooltipProvider delay={200}>
      <ThemeProvider storageKey={storageKey}>
        {match ? (
          <PublicDashboard key={match[1]} slug={match[1]} />
        ) : (
          <AuthProvider>
            <App />
          </AuthProvider>
        )}
      </ThemeProvider>
    </TooltipProvider>
  </StrictMode>,
)
