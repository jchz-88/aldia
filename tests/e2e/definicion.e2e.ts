import { expect, test, type Page } from '@playwright/test'
import { CUENTAS, SERVICIOS, ingresar } from './datos'

// Prueba de cierre de la Etapa 2: un pliego ficticio cargado y aprobado abre el nivel 2 y
// genera los indicadores. Usa el pliego de Logística del Sur de la semilla (en Borrador):
// correr `npm run db:reset` antes, porque el circuito deja el servicio aprobado.

const menu = (page: Page) => page.getByRole('navigation', { name: 'Menú' }).first()

async function abrirDefinicion(page: Page) {
  await menu(page).getByRole('link', { name: 'Servicios' }).click()
  await page.getByRole('link', { name: SERVICIOS.logistica }).first().click()
  await expect(page.getByRole('heading', { level: 1, name: SERVICIOS.logistica })).toBeVisible()
}

async function salir(page: Page) {
  await page.context().clearCookies()
  await page.evaluate(() => localStorage.clear())
}

test.describe('Nivel 1 · lectura por perfil', () => {
  test('el PM ve la definición pero no la carga ni la envía', async ({ page }) => {
    await ingresar(page, CUENTAS.pm)
    await abrirDefinicion(page)
    await page.getByRole('tab', { name: 'ANS' }).click()
    await expect(page.getByText('Incidentes P1 resueltos en 4 h')).toBeVisible()
    await expect(page.getByRole('button', { name: 'Nuevo ANS' })).toHaveCount(0)
    await expect(page.getByRole('button', { name: 'Editar' })).toHaveCount(0)
    await expect(page.getByRole('button', { name: 'Enviar a revisión' })).toHaveCount(0)
  })

  test('un agente no ve la definición del contrato', async ({ page }) => {
    await ingresar(page, CUENTAS.doble)  // agente en Clínica Norte
    await menu(page).getByRole('link', { name: 'Servicios' }).click()
    await expect(page.getByRole('link', { name: SERVICIOS.clinica })).toHaveCount(0)
    const fila = page.getByRole('row').filter({ hasText: SERVICIOS.clinica })
    await expect(fila).toBeVisible()
  })
})

test.describe.serial('Prueba de cierre · Etapa 2', () => {
  test('Administración adjunta el pliego y envía la definición a revisión', async ({ page }) => {
    await ingresar(page, CUENTAS.administracion)
    await abrirDefinicion(page)
    await expect(page.getByText('Borrador', { exact: true })).toBeVisible()

    // Archivo del pliego: fila en adjuntos + subida a Storage + lectura con URL firmada.
    await page.getByRole('tab', { name: 'Documentos' }).click()
    await page.locator('input[type=file]').first().setInputFiles({
      name: 'pliego-ficticio.pdf', mimeType: 'application/pdf', buffer: Buffer.from('%PDF-1.4\n% pliego ficticio de prueba\n'),
    })
    await expect(page.getByText('Archivo adjuntado.')).toBeVisible()
    // Al abrirlo se pide una URL firmada (Storage la da solo a quien ve la fila) y el archivo se lee.
    const firma = page.waitForResponse((r) => r.url().includes('/storage/v1/object/sign/adjuntos/'))
    await page.getByRole('button', { name: 'pliego-ficticio.pdf' }).click()
    const respuesta = await firma
    expect(respuesta.ok()).toBe(true)
    const { signedURL } = (await respuesta.json()) as { signedURL: string }
    const lectura = await page.request.get(new URL(respuesta.url()).origin + '/storage/v1' + signedURL)
    expect(lectura.ok()).toBe(true)
    expect(await lectura.text()).toContain('pliego ficticio de prueba')

    await page.getByRole('button', { name: 'Enviar a revisión' }).click()
    await page.getByRole('dialog').getByRole('button', { name: 'Enviar' }).click()
    await expect(page.getByText('La definición está en revisión. Mientras tanto no se puede editar.')).toBeVisible()
    await page.getByRole('tab', { name: 'Obligaciones' }).click()
    await expect(page.getByRole('button', { name: 'Editar' })).toHaveCount(0)
  })

  test('Dirección observa y la definición vuelve a Borrador con el comentario', async ({ page }) => {
    await ingresar(page, CUENTAS.direccion)
    await abrirDefinicion(page)
    await page.getByRole('button', { name: 'Observar' }).click()
    const dialogo = page.getByRole('dialog')
    await expect(dialogo.getByRole('button', { name: 'Observar' })).toBeDisabled()
    await dialogo.getByLabel('¿Qué hay que corregir?').fill('Falta la penalidad del ANS de abandono')
    await dialogo.getByRole('button', { name: 'Observar' }).click()
    await expect(page.getByText('Borrador', { exact: true })).toBeVisible()
  })

  test('Administración corrige y reenvía', async ({ page }) => {
    await ingresar(page, CUENTAS.administracion)
    await abrirDefinicion(page)
    await expect(page.getByText('Falta la penalidad del ANS de abandono')).toBeVisible()

    await page.getByRole('tab', { name: 'ANS' }).click()
    await page.getByRole('listitem').filter({ hasText: 'Abandono de llamadas' }).getByRole('button', { name: 'Editar' }).click()
    await page.getByRole('dialog').getByLabel('Penalidad').fill('Descuento del 1 % por cada punto sobre la meta')
    await page.getByRole('dialog').getByRole('button', { name: 'Guardar' }).click()
    await expect(page.getByText('Penalidad: Descuento del 1 % por cada punto sobre la meta')).toBeVisible()

    await page.getByRole('button', { name: 'Enviar a revisión' }).click()
    await page.getByRole('dialog').getByRole('button', { name: 'Enviar' }).click()
    await expect(page.getByText('Definición en revisión').first()).toBeVisible()
  })

  test('Dirección aprueba N1: se abre el nivel 2 y se generan los indicadores', async ({ page }) => {
    await ingresar(page, CUENTAS.direccion)
    await abrirDefinicion(page)
    await page.getByRole('button', { name: 'Aprobar N1' }).click()
    await page.getByRole('dialog').getByRole('button', { name: 'Aprobar' }).click()

    await expect(page.getByText('En construcción', { exact: true })).toBeVisible()
    const niveles = page.getByRole('list', { name: 'Niveles del servicio' })
    await expect(niveles.getByRole('listitem').nth(1).getByRole('link')).toContainText('Entrar')
    await expect(niveles.getByRole('listitem').nth(2)).toContainText('Falta aprobar la construcción')

    await page.getByRole('tab', { name: 'Aprobación N1' }).click()
    await expect(page.getByText('Aprobada', { exact: true })).toBeVisible()
    await expect(page.getByText('Observada', { exact: true })).toBeVisible()
    const indicadores = page.locator('section', { has: page.getByRole('heading', { name: 'Indicadores generados' }) })
    await expect(indicadores.getByRole('listitem')).toHaveCount(3)
    await expect(indicadores).toContainText('Incidentes P1 resueltos en 4 h')
  })

  test('lo aprobado queda congelado y los cambios entran por adenda', async ({ page }) => {
    await ingresar(page, CUENTAS.administracion)
    await abrirDefinicion(page)
    await page.getByRole('tab', { name: 'Documentos' }).click()
    await expect(page.getByText('Aprobado', { exact: true }).first()).toBeVisible()
    await expect(page.getByRole('button', { name: 'Editar' })).toHaveCount(0)

    await page.getByRole('button', { name: 'Cargar adenda' }).click()
    const dialogo = page.getByRole('dialog')
    await dialogo.getByLabel('Título').fill('Adenda 1 · Atención por chat')
    await dialogo.getByRole('button', { name: 'Guardar' }).click()
    await expect(dialogo.getByRole('alert')).toHaveText('En una adenda la fecha de inicio es obligatoria.')
    await dialogo.getByLabel('Vigente desde').fill('2027-06-01')
    await dialogo.getByRole('button', { name: 'Guardar' }).click()
    await expect(page.getByRole('listitem').filter({ hasText: 'Adenda 1 · Atención por chat' })
      .getByRole('button', { name: 'Editar' })).toBeVisible()
    await salir(page)
  })
})
