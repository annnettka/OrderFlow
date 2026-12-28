import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { QueryClientProvider } from '@tanstack/react-query'
import { BrowserRouter } from 'react-router-dom'
import { App } from '@/App'
import { createQueryClient } from '@/lib/query-client'
import '@/styles.css'
import '@/enterprise.css'
import '@fontsource-variable/inter'

const root = document.getElementById('root')
if (!root) throw new Error('Application root is missing.')

createRoot(root).render(
  <StrictMode>
    <QueryClientProvider client={createQueryClient()}>
      <BrowserRouter>
        <App />
      </BrowserRouter>
    </QueryClientProvider>
  </StrictMode>,
)
