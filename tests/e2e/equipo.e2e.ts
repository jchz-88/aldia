import { expect, test, type Page } from '@playwright/test'
import { CUENTAS, SERVICIOS, ingresar } from './datos'

// Prueba de cierre de la Etapa 3: un servicio pasa a «En operación» con su equipo; la dotación
// faltante y una certificación vencida se ven y avisan. Usa Soporte Clínica Norte de la semilla
// (Listo para operar, con un agente menos y el mínimo del servicio en 60 %): correr
// `npm run db:reset` antes, porque el circuito deja el servicio en operación.

const menu = (page: Page) => page.getByRole('navigation', { name: 'Menú' }).first()

async function abrirClinica(page: Page) {
  await menu(page).getByRole('link', { name: 'Servicios' }).click()
  await page.getByRole('link', { name: SERVICIOS.clinica }).first().click()
  await expect(page.getByRole('heading', { level: 1, name: SERVICIOS.clinica })).toBeVisible()
}

test.describe.serial('Prueba de cierre · Etapa 3', () => {
  test('la construcción quedó aprobada con turnos, dotación mapeada y plan', async ({ page }) => {
    await ingresar(page, CUENTAS.pmClinica)
    await abrirClinica(page)
    await menu(page).getByRole('link', { name: 'Construcción' }).click()
    await expect(page.getByText(/Construcción aprobada por Martín Dirección/)).toBeVisible()
    await expect(page.getByText('Cruza la medianoche')).toBeVisible()
    await page.getByRole('tab', { name: 'Dotación' }).click()
    await expect(page.getByText('Mapeado')).toHaveCount(2)
    await page.getByRole('tab', { name: 'Plan de transición' }).click()
    await expect(page.getByText('1 de 2 tareas hechas')).toBeVisible()
    await expect(page.getByText('Vencida')).toBeVisible()
  })

  test('el PM ve la dotación faltante y pasa el servicio a operación', async ({ page }) => {
    await ingresar(page, CUENTAS.pmClinica)
    await abrirClinica(page)
    await menu(page).getByRole('link', { name: 'Equipo' }).click()
    await expect(page.getByText('Listo para operar').first()).toBeVisible()
    await expect(page.getByRole('status')).toContainText('Faltan 1 persona(s): hay 3 de 4 exigidas.')
    await expect(page.getByText('Falta 1')).toBeVisible()

    await page.getByRole('button', { name: 'Pasar a operación' }).click()
    const dialogo = page.getByRole('dialog')
    await dialogo.getByLabel('Comentario (opcional)').fill('Arrancamos con un agente menos; se suma en enero')
    await dialogo.getByRole('button', { name: 'Pasar a operación' }).click()
    await expect(page.getByText('¡Listo! El servicio está en operación.')).toBeVisible()
    await expect(page.getByText('En operación', { exact: true }).first()).toBeVisible()
    await expect(page.getByText(/En operación desde la habilitación de Rocío PM/)).toBeVisible()
    // La dotación faltante sigue a la vista con el servicio en operación.
    await expect(page.getByRole('status')).toContainText('Faltan 1 persona(s)')
  })

  test('la certificación vencida se ve en el equipo y en la ficha, y avisa', async ({ page }) => {
    await ingresar(page, CUENTAS.pmClinica)
    await abrirClinica(page)
    await menu(page).getByRole('link', { name: 'Equipo' }).click()
    await page.getByRole('tab', { name: 'Personas' }).click()
    await expect(page.getByText('1 vencida(s)')).toBeVisible()
    await page.getByRole('tab', { name: 'Certificaciones' }).click()
    const vencida = page.getByRole('listitem').filter({ hasText: 'ITIL 4 Foundation' })
    await expect(vencida).toContainText('Vencida')
    await vencida.getByRole('link', { name: 'Tomás Líder' }).click()
    await expect(page.getByRole('heading', { level: 1, name: 'Tomás Líder' })).toBeVisible()
    await expect(page.getByRole('listitem').filter({ hasText: 'ITIL 4 Foundation' })).toContainText('Vencida')

    await page.getByRole('button', { name: /Abrir avisos/ }).click()
    await expect(page.getByText('La certificación de Tomás Líder está vencida')).toBeVisible()
    await expect(page.getByText('Soporte Clínica Norte: falta dotación')).toBeVisible()
  })

  test('el líder recibe el aviso de su certificación vencida', async ({ page }) => {
    await ingresar(page, CUENTAS.tl)
    await page.getByRole('button', { name: /Abrir avisos/ }).click()
    await expect(page.getByText('Tu certificación está vencida')).toBeVisible()
  })
})

test('un agente ve solo su ficha en Equipo', async ({ page }) => {
  await ingresar(page, CUENTAS.agente)
  await page.getByRole('combobox', { name: 'Servicio' }).click()
  await page.getByRole('option', { name: new RegExp(SERVICIOS.clinica) }).click()
  await expect(menu(page).getByRole('link', { name: 'Construcción' })).toHaveCount(0)
  await menu(page).getByRole('link', { name: 'Equipo' }).click()
  await expect(page.getByRole('tab', { name: 'Dotación' })).toHaveCount(0)
  await page.getByRole('link', { name: 'Ver mi ficha' }).click()
  await expect(page.getByRole('heading', { level: 1, name: 'Ana Agente' })).toBeVisible()
  await expect(page.getByText('Con brecha')).toBeVisible()
  await expect(page.getByRole('button', { name: 'Evaluar' })).toHaveCount(0)

  // La persona adjunta el certificado de su propia certificación.
  await page.locator('input[type=file][data-certificacion]').first().setInputFiles({
    name: 'mi-certificado.pdf', mimeType: 'application/pdf', buffer: Buffer.from('%PDF-1.4 ficticio'),
  })
  await expect(page.getByText('Archivo adjuntado.')).toBeVisible()
  await expect(page.getByRole('button', { name: 'mi-certificado.pdf', exact: true })).toBeVisible()
})
