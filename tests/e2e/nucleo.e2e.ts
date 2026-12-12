import { expect, test } from '@playwright/test'
import { CONTRASENA_DEV, CUENTAS, SERVICIOS, correoUnico, ingresar } from './datos'

const menu = (page: import('@playwright/test').Page) => page.getByRole('navigation', { name: 'Menú' }).first()

test.describe('Prueba de cierre · aislamiento entre organizaciones', () => {
  test('Boreal no ve nada de Austral', async ({ page }) => {
    await ingresar(page, CUENTAS.adminBoreal)
    await expect(page.getByText('Servicios Boreal S.R.L.').first()).toBeVisible()
    await menu(page).getByRole('link', { name: 'Servicios' }).click()
    await expect(page.getByRole('cell', { name: SERVICIOS.puertoFrio })).toBeVisible()
    await expect(page.getByText(SERVICIOS.logistica)).toHaveCount(0)
    await expect(page.getByText(SERVICIOS.clinica)).toHaveCount(0)

    await menu(page).getByRole('link', { name: 'Usuarios' }).click()
    await expect(page.getByText(CUENTAS.adminBoreal)).toBeVisible()
    await expect(page.getByText(CUENTAS.adminAustral)).toHaveCount(0)
  })

  test('Austral no ve nada de Boreal', async ({ page }) => {
    await ingresar(page, CUENTAS.adminAustral)
    await menu(page).getByRole('link', { name: 'Servicios' }).click()
    await expect(page.getByRole('cell', { name: SERVICIOS.logistica })).toBeVisible()
    await expect(page.getByText(SERVICIOS.puertoFrio)).toHaveCount(0)
  })
})

test.describe('Prueba de cierre · un usuario con dos perfiles en dos servicios', () => {
  test('ve sus dos servicios y cada perfil en su servicio', async ({ page }) => {
    await ingresar(page, CUENTAS.doble)
    await expect(page.getByRole('heading', { name: '¡Hola, Diego!' })).toBeVisible()
    await expect(page.getByText(SERVICIOS.logistica).first()).toBeVisible()
    await expect(page.getByText(SERVICIOS.clinica).first()).toBeVisible()

    const perfiles = page.locator('section', { has: page.getByRole('heading', { name: 'Mis perfiles' }) })
    await expect(perfiles.getByRole('listitem').filter({ hasText: 'PM' })).toContainText(SERVICIOS.logistica)
    await expect(perfiles.getByRole('listitem').filter({ hasText: 'Agente' })).toContainText(SERVICIOS.clinica)
  })

  test('como PM delega en su servicio y como agente no', async ({ page }) => {
    await ingresar(page, CUENTAS.doble)
    await menu(page).getByRole('link', { name: 'Usuarios' }).click()
    await page.getByRole('button', { name: 'Invitar' }).click()
    const dialogo = page.getByRole('dialog')

    await dialogo.getByLabel('Alcance').click()
    await page.getByRole('option', { name: new RegExp(SERVICIOS.logistica) }).click()
    await dialogo.getByLabel('Perfil').click()
    await expect(page.getByRole('option', { name: 'Supervisión' })).toBeVisible()
    await expect(page.getByRole('option', { name: 'Dirección' })).toHaveCount(0)
    await page.keyboard.press('Escape')

    await dialogo.getByLabel('Alcance').click()
    await page.getByRole('option', { name: new RegExp(SERVICIOS.clinica) }).click()
    await expect(dialogo.getByText('Con tus perfiles no podés asignar perfiles en este alcance.')).toBeVisible()
    await expect(dialogo.getByRole('button', { name: 'Invitar' })).toBeDisabled()
  })

  test('un agente no ve Usuarios ni Configuración', async ({ page }) => {
    await ingresar(page, CUENTAS.agente)
    await expect(menu(page).getByRole('link', { name: 'Usuarios' })).toHaveCount(0)
    await expect(menu(page).getByRole('link', { name: 'Configuración' })).toHaveCount(0)
    await page.goto('/org/usuarios')
    await expect(page.getByText('Esta sección no es para tu perfil')).toBeVisible()
  })
})

test.describe('Invitación de punta a punta', () => {
  test('la Admin invita, la persona crea su cuenta, acepta y ve su servicio', async ({ page, browser }) => {
    const correo = correoUnico('tl')
    await ingresar(page, CUENTAS.adminAustral)
    await menu(page).getByRole('link', { name: 'Usuarios' }).click()
    await page.getByRole('button', { name: 'Invitar' }).click()
    const dialogo = page.getByRole('dialog')
    await dialogo.getByLabel('Correo').fill(correo)
    await dialogo.getByLabel('Alcance').click()
    await page.getByRole('option', { name: new RegExp(SERVICIOS.logistica) }).click()
    await dialogo.getByLabel('Perfil').click()
    await page.getByRole('option', { name: 'Team leader' }).click()
    await dialogo.getByRole('button', { name: 'Invitar' }).click()

    await expect(dialogo.getByRole('heading', { name: 'Invitación lista' })).toBeVisible()
    const enlace = await dialogo.getByRole('textbox').inputValue()
    expect(enlace).toContain('/ingresar?invitacion=')

    // La persona invitada, en otro navegador y sin sesión.
    const otro = await browser.newContext()
    const invitada = await otro.newPage()
    await invitada.goto(enlace)
    await expect(invitada.getByText('Te invitaron a Mesa Austral S.A.')).toBeVisible()
    await expect(invitada.getByText(`Vas a entrar como Team leader con el correo ${correo}.`)).toBeVisible()
    await invitada.getByLabel('Tu nombre y apellido').fill('Tomás Prueba')
    await invitada.getByLabel(/Elegí una contraseña/).fill(CONTRASENA_DEV)
    await invitada.getByRole('button', { name: 'Crear mi cuenta' }).click()
    await invitada.getByRole('button', { name: 'Aceptar la invitación' }).click()

    // Un team leader entra a Mis pendientes, su pantalla de inicio (D-025).
    await expect(invitada.getByRole('heading', { level: 1, name: 'Mis pendientes' })).toBeVisible()
    await invitada.getByRole('navigation', { name: 'Menú' }).first().getByRole('link', { name: 'Servicios' }).click()
    await expect(invitada.getByText(SERVICIOS.logistica).first()).toBeVisible()
    await expect(invitada.getByText(SERVICIOS.clinica)).toHaveCount(0)
    await expect(invitada.getByRole('button', { name: /Abrir avisos \(1 sin leer\)/ })).toBeVisible()

    // El enlace ya no sirve otra vez.
    await invitada.goto(enlace)
    await expect(invitada.getByRole('button', { name: 'Aceptar la invitación' })).toHaveCount(0)
    await otro.close()

    // La invitación figura como aceptada para la Admin.
    await page.getByRole('button', { name: 'Cerrar' }).first().click()
    await page.reload()
    await page.getByRole('tab', { name: 'Invitaciones' }).click()
    await expect(page.getByRole('listitem').filter({ hasText: correo })).toContainText('Aceptada')
  })
})
