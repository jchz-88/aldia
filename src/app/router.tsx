import { createBrowserRouter, Navigate } from 'react-router'
import { Ingresar } from './Ingresar'

export const router = createBrowserRouter([
  { path: '/ingresar', element: <Ingresar /> },
  { path: '*', element: <Navigate to="/ingresar" replace /> },
])
