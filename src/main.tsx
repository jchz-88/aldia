import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { RouterProvider } from 'react-router'
import { Toaster } from '@/components/ui/sonner'
import { OrganizacionProvider } from './app/organizacion'
import { router } from './app/router'
import { SesionProvider } from './app/sesion'
import './index.css'

const queryClient = new QueryClient({
  defaultOptions: { queries: { staleTime: 30_000, retry: 1, refetchOnWindowFocus: false } },
})

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <QueryClientProvider client={queryClient}>
      <SesionProvider>
        <OrganizacionProvider>
          <RouterProvider router={router} />
          <Toaster position="top-center" richColors />
        </OrganizacionProvider>
      </SesionProvider>
    </QueryClientProvider>
  </StrictMode>,
)
