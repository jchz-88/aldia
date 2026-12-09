import { createBrowserRouter, Navigate } from 'react-router'
import { Configuracion } from '@/features/configuracion/Configuracion'
import { Ingresar, Restablecer } from '@/features/ingreso/Ingresar'
import { Inicio } from '@/features/inicio/Inicio'
import { Servicios } from '@/features/servicios/Servicios'
import { Usuarios } from '@/features/usuarios/Usuarios'
import { Layout, RequierePermiso } from './Layout'

export const router = createBrowserRouter([
  { path: '/ingresar', element: <Ingresar /> },
  { path: '/restablecer', element: <Restablecer /> },
  {
    element: <Layout />,
    children: [
      { path: '/', element: <Inicio /> },
      { path: '/servicios', element: <Servicios /> },
      { path: '/org/usuarios', element: <RequierePermiso modulo="organizacion" verbo="V"><Usuarios /></RequierePermiso> },
      { path: '/org/configuracion', element: <RequierePermiso modulo="organizacion" verbo="V"><Configuracion /></RequierePermiso> },
    ],
  },
  { path: '*', element: <Navigate to="/" replace /> },
])
