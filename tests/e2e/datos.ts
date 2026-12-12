import { expect, type Page } from '@playwright/test'

/** Contraseña de las cuentas de la semilla de desarrollo (supabase/seed/00_dev.sql). Solo local. */
export const CONTRASENA_DEV = 'aldia-dev-2026'

export const CUENTAS = {
  adminAustral: 'admin@austral.test',
  direccion: 'direccion@austral.test',
  administracion: 'administracion@austral.test',
  pm: 'pm@austral.test',
  doble: 'doble@austral.test',
  agente: 'agente@austral.test',
  pmClinica: 'pm.clinica@austral.test',
  tl: 'tl@austral.test',
  calidad: 'calidad@austral.test',
  adminBoreal: 'admin@boreal.test',
} as const

export const SERVICIOS = {
  logistica: 'Mesa de ayuda Logística del Sur 2027',
  clinica: 'Soporte Clínica Norte',
  puertoFrio: 'Mesa de ayuda Puerto Frío',
} as const

export async function ingresar(page: Page, correo: string, contrasena = CONTRASENA_DEV) {
  await page.goto('/ingresar')
  await page.getByLabel('Correo').fill(correo)
  await page.getByLabel('Contraseña').fill(contrasena)
  await page.getByRole('button', { name: 'Ingresar' }).click()
  // Cada perfil entra a su pantalla de inicio (D-025): Inicio o Mis pendientes.
  await expect(page.getByRole('heading', { level: 1, name: /^(¡Hola|Mis pendientes)/ })).toBeVisible()
}

/** Correo único por corrida, para que las pruebas que crean cuentas se puedan repetir. */
export function correoUnico(prefijo: string) {
  return `${prefijo}.${Date.now()}.${Math.floor(Math.random() * 1e6)}@prueba.test`
}
