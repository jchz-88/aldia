import { z } from 'zod'
import { t } from '@/i18n'

export const correoEsquema = z.string().trim().toLowerCase().email(t('comun.correo_invalido'))

export const ingresoEsquema = z.object({
  correo: correoEsquema,
  contrasena: z.string().min(1, t('comun.obligatorio')),
})

export const registroEsquema = z.object({
  nombre: z.string().trim().min(2, t('comun.obligatorio')),
  contrasena: z.string().min(8, t('validacion.contrasena_corta')),
})

export const contrasenaEsquema = z.object({
  contrasena: z.string().min(8, t('validacion.contrasena_corta')),
})
