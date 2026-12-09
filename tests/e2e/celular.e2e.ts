import { expect, test } from '@playwright/test'
import { CUENTAS, SERVICIOS, ingresar } from './datos'

test('en celular el menú pasa abajo y los servicios a tarjetas', async ({ page, isMobile }) => {
  test.skip(!isMobile, 'Solo en el proyecto celular')
  await ingresar(page, CUENTAS.adminAustral)
  const menuInferior = page.getByRole('navigation', { name: 'Menú' }).last()
  await expect(menuInferior).toBeVisible()
  await menuInferior.getByRole('link', { name: 'Servicios' }).click()
  await expect(page.getByRole('table')).toBeHidden()
  await expect(page.getByRole('listitem').filter({ hasText: SERVICIOS.logistica })).toBeVisible()
})
