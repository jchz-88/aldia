import { createBrowserRouter, Navigate } from 'react-router'
import { Construccion } from '@/features/construccion/Construccion'
import { Configuracion } from '@/features/configuracion/Configuracion'
import { Definicion } from '@/features/definicion/Definicion'
import { Equipo } from '@/features/equipo/Equipo'
import { Persona } from '@/features/equipo/Persona'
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
      { path: '/s/:id/definicion', element: <Definicion /> },
      { path: '/s/:id/construccion', element: <Construccion /> },
      { path: '/s/:id/equipo', element: <Equipo /> },
      { path: '/s/:id/persona/:uid', element: <Persona /> },
      { path: '/org/usuarios', element: <RequierePermiso modulo="organizacion" verbo="V"><Usuarios /></RequierePermiso> },
      { path: '/org/configuracion', element: <RequierePermiso modulo="organizacion" verbo="V"><Configuracion /></RequierePermiso> },
    ],
  },
  { path: '*', element: <Navigate to="/" replace /> },
])
