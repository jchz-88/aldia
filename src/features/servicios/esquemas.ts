import { z } from 'zod'
import { t } from '@/i18n'

export const servicioEsquema = z.object({
  nombre: z.string().trim().min(1, t('comun.obligatorio')),
  cliente_nombre: z.string().trim().min(1, t('comun.obligatorio')),
  cliente_area: z.string().trim(),
  pm_id: z.string(),
  fecha_inicio: z.string(),
  fecha_fin: z.string(),
}).refine((s) => !s.fecha_inicio || !s.fecha_fin || s.fecha_fin >= s.fecha_inicio, {
  message: t('validacion.hasta_antes'), path: ['fecha_fin'],
})

export type ServicioForm = z.infer<typeof servicioEsquema>
