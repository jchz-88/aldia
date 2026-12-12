import { expect, test, type Page } from '@playwright/test'
import { CUENTAS, SERVICIOS, ingresar } from './datos'

// Prueba de cierre de la Etapa 4: un evento del agente recorre todo el circuito (clasificación,
// acción, análisis, plan, ejecución), Calidad lo verifica como no eficaz (reapertura, ronda 2) y
// después como eficaz, y la acción cierra con PDF e historial completo. Usa Soporte Clínica Norte
// de la semilla: correr `npm run db:reset` antes. El PDF necesita la función generar-pdf
// servida en local (`supabase functions serve`).

const DESCRIPCION = 'Un pedido urgente de admisión quedó dos días sin respuesta'
const TITULO = 'Pedidos urgentes de admisión sin respuesta'

const menu = (page: Page) => page.getByRole('navigation', { name: 'Menú' }).first()

async function elegirClinica(page: Page) {
  await page.getByRole('combobox', { name: 'Servicio' }).click()
  await page.getByRole('option', { name: new RegExp(SERVICIOS.clinica) }).click()
}

/** Abre la acción de la prueba desde Mis pendientes (enlace directo a la ficha). */
async function abrirDesdePendientes(page: Page, texto: string | RegExp) {
  await menu(page).getByRole('link', { name: 'Mis pendientes' }).click()
  for (const pestana of ['Vencidos', 'Esta semana', 'Próximos']) {
    await page.getByRole('tab', { name: new RegExp(pestana) }).click()
    const item = page.getByRole('link').filter({ hasText: texto }).first()
    if (await item.count()) {
      await item.click()
      return
    }
  }
  throw new Error(`No apareció en Mis pendientes: ${texto}`)
}

async function paso(page: Page, boton: string, confirmar: string, comentario?: string) {
  await page.getByRole('button', { name: boton, exact: true }).first().click()
  const dialogo = page.getByRole('dialog')
  if (comentario) await dialogo.getByRole('textbox').fill(comentario)
  await dialogo.getByRole('button', { name: confirmar, exact: true }).click()
  await expect(dialogo).toBeHidden()
}

async function nuevaTarea(page: Page, titulo: string, responsable: string) {
  await page.getByRole('button', { name: 'Nueva tarea' }).click()
  const dialogo = page.getByRole('dialog')
  await dialogo.getByLabel('Tarea').fill(titulo)
  await dialogo.getByRole('combobox', { name: 'Responsable' }).click()
  await page.getByRole('option', { name: responsable }).click()
  const fecha = new Date(Date.now() + 7 * 86_400_000).toISOString().slice(0, 10)
  await dialogo.getByLabel('Fecha límite').fill(fecha)
  await dialogo.getByRole('button', { name: 'Guardar' }).click()
  await expect(dialogo).toBeHidden()
  await expect(page.getByText(titulo)).toBeVisible()
}

async function verificar(page: Page, eficaz: boolean, evidencia: string) {
  await page.getByRole('button', { name: 'Verificar eficacia' }).first().click()
  const dialogo = page.getByRole('dialog')
  await dialogo.getByRole('button', { name: eficaz ? /^Eficaz/ : /^No eficaz/ }).click()
  await dialogo.getByRole('textbox').fill(evidencia)
  await dialogo.getByRole('button', { name: 'Registrar verificación' }).click()
  await expect(dialogo).toBeHidden()
}

test.describe.serial('Prueba de cierre · Etapa 4', () => {
  test('el agente registra el evento en menos de un minuto', async ({ page }) => {
    await ingresar(page, CUENTAS.agente)
    await elegirClinica(page)
    await page.getByRole('button', { name: 'Registrar evento' }).click()
    await page.getByRole('button', { name: 'Queja del cliente' }).click()
    await page.getByLabel('Contalo en pocas palabras').fill(DESCRIPCION)
    await page.getByLabel('Ticket (si hay)').fill('CN-9001')
    await page.getByRole('button', { name: 'Registrar', exact: true }).click()
    await expect(page.getByText(/Listo: EVT-\d+ registrado/)).toBeVisible()
    await expect(page.getByRole('heading', { level: 1, name: 'Mis pendientes' })).toBeVisible()
  })

  test('el PM clasifica el evento (gravedad alta) y crea la acción', async ({ page }) => {
    await ingresar(page, CUENTAS.pmClinica)
    await elegirClinica(page)
    await menu(page).getByRole('link', { name: 'Eventos' }).click()
    await page.getByText(DESCRIPCION).first().click()
    const panel = page.getByRole('complementary', { name: 'Detalle del evento' })
    await expect(panel).toContainText('Ana Agente')

    await panel.getByRole('button', { name: 'Clasificar' }).click()
    let dialogo = page.getByRole('dialog')
    await dialogo.getByRole('button', { name: 'No conformidad' }).click()
    await dialogo.getByRole('button', { name: 'Alta' }).click()
    await expect(dialogo).toContainText('la gravedad lo exige')
    await dialogo.getByRole('button', { name: 'Clasificar' }).click()
    await expect(dialogo).toBeHidden()
    await expect(panel.getByRole('button', { name: 'Cerrar sin acción' })).toHaveCount(0)

    await panel.getByRole('button', { name: 'Crear acción' }).click()
    dialogo = page.getByRole('dialog')
    await dialogo.getByLabel('Título').fill(TITULO)
    await dialogo.getByRole('combobox', { name: 'Responsable' }).click()
    await page.getByRole('option', { name: 'Tomás Líder' }).click()
    await dialogo.getByRole('button', { name: 'Crear acción' }).click()
    await expect(page.getByRole('heading', { level: 1, name: TITULO })).toBeVisible()
    await expect(page.getByText('Abierta').first()).toBeVisible()
  })

  test('el responsable analiza con 5 porqués, arma el plan y pasa a ejecución', async ({ page }) => {
    await ingresar(page, CUENTAS.tl)
    await abrirDesdePendientes(page, TITULO)
    await expect(page.getByRole('heading', { level: 1, name: TITULO })).toBeVisible()
    await paso(page, 'Empezar el análisis', 'Empezar')

    await page.getByRole('tab', { name: 'Análisis' }).click()
    await page.getByRole('button', { name: '5 porqués' }).click()
    await page.getByLabel('¿Por qué? (1)').fill('El pedido quedó en la cola general')
    await page.getByLabel('¿Por qué? (2)').fill('La cola general no distingue urgencias')
    await page.getByLabel('Causa raíz').fill('No hay una regla para priorizar los pedidos urgentes de admisión')
    await page.getByRole('button', { name: 'Guardar análisis' }).click()
    await expect(page.getByText('Método de análisis elegido')).toBeVisible()

    await page.getByRole('tab', { name: 'Plan' }).click()
    const enDias = (n: number) => new Date(Date.now() + n * 86_400_000).toISOString().slice(0, 10)
    await page.getByLabel('Fecha límite del plan').fill(enDias(15))
    await page.getByLabel('Cómo se verifica la eficacia').fill('Revisar los urgentes del mes siguiente')
    await page.getByLabel('Cuándo se verifica').fill(enDias(40))
    await page.getByRole('button', { name: 'Guardar', exact: true }).click()
    await nuevaTarea(page, 'Definir la regla de urgencias de admisión', 'Ana Agente')
    await paso(page, 'Pasar a ejecución', 'Pasar a ejecución')
    await expect(page.getByText('En ejecución').first()).toBeVisible()
  })

  test('el agente hace su tarea desde Mis pendientes', async ({ page }) => {
    await ingresar(page, CUENTAS.agente)
    await abrirDesdePendientes(page, 'Definir la regla de urgencias de admisión')
    await page.getByRole('tab', { name: 'Plan' }).click()
    const tarea = page.getByRole('listitem').filter({ hasText: 'Definir la regla de urgencias de admisión' })
    await tarea.getByRole('button', { name: 'Hecha' }).click()
    await expect(tarea.getByText('Hecha').first()).toBeVisible()
  })

  test('el responsable pasa a verificación', async ({ page }) => {
    await ingresar(page, CUENTAS.tl)
    await abrirDesdePendientes(page, TITULO)
    await paso(page, 'Pasar a verificación', 'Pasar a verificación')
    await expect(page.getByText('En verificación').first()).toBeVisible()
  })

  test('Calidad la verifica como no eficaz y la acción se reabre', async ({ page }) => {
    await ingresar(page, CUENTAS.calidad)
    await abrirDesdePendientes(page, TITULO)
    await verificar(page, false, 'Siguen entrando urgentes sin responder en el día')
    await expect(page.getByText('La acción volvió a análisis con una ronda nueva.')).toBeVisible()
    await expect(page.getByText('En análisis').first()).toBeVisible()
  })

  test('ronda 2: el responsable suma una tarea nueva y vuelve a verificación', async ({ page }) => {
    await ingresar(page, CUENTAS.tl)
    await abrirDesdePendientes(page, TITULO)
    await expect(page.getByText('Al menos una tarea del plan (de esta ronda)')).toBeVisible()
    await page.getByRole('tab', { name: 'Plan' }).click()
    await nuevaTarea(page, 'Revisar la cola de urgentes cada mañana', 'Tomás Líder')
    await paso(page, 'Pasar a ejecución', 'Pasar a ejecución')
    const tarea = page.getByRole('listitem').filter({ hasText: 'Revisar la cola de urgentes cada mañana' })
    await tarea.getByRole('button', { name: 'Hecha' }).click()
    await expect(tarea.getByText('Hecha').first()).toBeVisible()
    await paso(page, 'Pasar a verificación', 'Pasar a verificación')
    await expect(page.getByText('En verificación').first()).toBeVisible()
  })

  test('Calidad la verifica como eficaz: cierra con PDF e historial completo', async ({ page }) => {
    await ingresar(page, CUENTAS.calidad)
    await abrirDesdePendientes(page, TITULO)
    await verificar(page, true, 'Los urgentes del mes se respondieron en el día')
    await expect(page.getByText('Cerrada').first()).toBeVisible()
    await page.getByRole('tab', { name: 'Verificación' }).click()
    await expect(page.getByText('Ronda 1')).toBeVisible()
    await expect(page.getByText('Ronda 2')).toBeVisible()
    await expect(page.getByRole('button', { name: 'Abrir PDF' })).toBeVisible({ timeout: 30_000 })

    await page.getByRole('tab', { name: 'Historial' }).click()
    const historial = page.getByRole('tabpanel')
    for (const texto of ['Empezó el análisis', 'Pasó a ejecución', 'Pasó a verificación', 'No eficaz', 'Verificada como eficaz', 'PDF']) {
      await expect(historial.getByText(new RegExp(texto)).first()).toBeVisible()
    }
  })
})
