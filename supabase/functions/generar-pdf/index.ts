// Edge Function generar-pdf (PLAN §9, D-031): PDF de evidencia de una acción cerrada.
// La llama la app con el token de la persona justo después de cerrar la acción (o desde la
// ficha si quedó sin PDF). Revisa con ese token que la persona ve la acción y que está cerrada;
// arma el PDF desde la base con la service role, lo sube a adjuntos y lo registra con
// app.registrar_pdf_accion (deja el hash SHA-256 en historial). Si ya existe, lo devuelve.
import { createClient } from 'npm:@supabase/supabase-js@2'
import { PDFDocument, StandardFonts, rgb, type PDFFont, type PDFPage } from 'npm:pdf-lib@1.17.1'

const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
}

const ESTADOS: Record<string, string> = {
  abierta: 'Abierta', en_analisis: 'En análisis', en_ejecucion: 'En ejecución',
  en_verificacion: 'En verificación', cerrada: 'Cerrada', cancelada: 'Cancelada',
  pendiente: 'Pendiente', en_curso: 'En curso', hecha: 'Hecha',
  registrado: 'Registrado', clasificado: 'Clasificado', con_accion: 'Con acción',
}
const PASOS: Record<string, string> = {
  alta: 'Alta', edicion: 'Edición', iniciar_analisis: 'Empezó el análisis',
  pasar_a_ejecucion: 'Pasó a ejecución', pasar_a_verificacion: 'Pasó a verificación',
  verificar: 'Verificada como eficaz', reabrir: 'No eficaz: vuelve a análisis', cancelar: 'Cancelada',
  tarea: 'Avance de tarea', tarea_alta: 'Tarea nueva', tarea_edicion: 'Tarea editada', pdf: 'PDF generado',
}
const TIPOS: Record<string, string> = { correctiva: 'Correctiva', preventiva: 'Preventiva', mejora: 'Mejora' }
const GRAVEDADES: Record<string, string> = { baja: 'baja', media: 'media', alta: 'alta', critica: 'crítica' }
const ORIGENES: Record<string, string> = {
  evento: 'Evento', auditoria_interaccion: 'Auditoría de interacción', medicion: 'Medición', devolucion: 'Devolución',
  queja: 'Queja', documento: 'Documento', auditoria: 'Auditoría', migracion: 'Migración', otro: 'Otro',
}
const RAMAS: Record<string, string> = {
  metodo: 'Método', mano_obra: 'Mano de obra', maquina: 'Máquina', material: 'Material',
  medicion: 'Medición', medio_ambiente: 'Medio ambiente',
}
const fecha = (s: string | null) => (s ? new Date(s).toLocaleDateString('es-AR', { timeZone: 'America/Argentina/Buenos_Aires' }) : '—')
const fechaHora = (s: string) =>
  new Date(s).toLocaleString('es-AR', { timeZone: 'America/Argentina/Buenos_Aires', dateStyle: 'short', timeStyle: 'short' })

// Helvetica estándar solo admite WinAnsi: se reemplaza lo que no entra.
const limpio = (s: unknown) =>
  String(s ?? '')
    .replace(/[‘’]/g, "'").replace(/[“”]/g, '"').replace(/[–—]/g, '-').replace(/→/g, '>')
    .replace(/[^\x09\x0A\x0D\x20-\x7E\xA0-\xFF]/g, '')

class Hoja {
  doc: PDFDocument
  page!: PDFPage
  y = 0
  constructor(doc: PDFDocument, public normal: PDFFont, public negrita: PDFFont) {
    this.doc = doc
    this.nueva()
  }
  nueva() {
    this.page = this.doc.addPage([595, 842])
    this.y = 800
  }
  espacio(alto: number) {
    if (this.y - alto < 60) this.nueva()
  }
  texto(s: unknown, { tam = 10, negrita = false, color = rgb(0.12, 0.16, 0.19), sangria = 0 } = {}) {
    const fuente = negrita ? this.negrita : this.normal
    const ancho = 595 - 100 - sangria
    for (const parrafo of limpio(s).split('\n')) {
      let linea = ''
      for (const palabra of parrafo.split(' ')) {
        const prueba = linea ? `${linea} ${palabra}` : palabra
        if (fuente.widthOfTextAtSize(prueba, tam) > ancho && linea) {
          this.linea(linea, tam, fuente, color, sangria)
          linea = palabra
        } else linea = prueba
      }
      this.linea(linea, tam, fuente, color, sangria)
    }
  }
  // this.y marca el borde de arriba de la próxima línea: se baja la altura de la letra antes de
  // escribir, así un texto grande no pisa al de arriba.
  linea(s: string, tam: number, fuente: PDFFont, color: ReturnType<typeof rgb>, sangria: number) {
    this.espacio(tam + 4)
    this.y -= tam
    this.page.drawText(s, { x: 50 + sangria, y: this.y, size: tam, font: fuente, color })
    this.y -= 4
  }
  titulo(s: string) {
    this.y -= 8
    this.espacio(30)
    this.texto(s, { tam: 12, negrita: true, color: rgb(0.06, 0.36, 0.39) })
    this.page.drawLine({ start: { x: 50, y: this.y + 1 }, end: { x: 545, y: this.y + 1 }, thickness: 0.5, color: rgb(0.8, 0.84, 0.86) })
    this.y -= 6
  }
  dato(etiqueta: string, valor: unknown) {
    this.texto(`${etiqueta}: ${limpio(valor) || '—'}`)
  }
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors })
  const responder = (cuerpo: unknown, status = 200) => Response.json(cuerpo, { status, headers: cors })
  try {
    const { accion_id } = (await req.json()) as { accion_id?: string }
    if (!accion_id) return responder({ error: 'Falta la acción' }, 400)

    const url = Deno.env.get('SUPABASE_URL')!
    const usuario = createClient(url, Deno.env.get('SUPABASE_ANON_KEY')!, {
      global: { headers: { Authorization: req.headers.get('Authorization') ?? '' } },
      auth: { persistSession: false },
    })
    const admin = createClient(url, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, { auth: { persistSession: false } })

    const { data: yo } = await usuario.auth.getUser()
    if (!yo.user) return responder({ error: 'Ingresá de nuevo' }, 401)

    // Con el token de la persona: si no la ve, no existe.
    const { data: visible } = await usuario.from('acciones').select('id').eq('id', accion_id).maybeSingle()
    if (!visible) return responder({ error: 'No encontramos la acción' }, 404)

    const { data: ac } = await admin.from('acciones').select('*').eq('id', accion_id).single()
    if (ac.estado !== 'cerrada') return responder({ error: 'La acción todavía no está cerrada' }, 409)
    if (ac.pdf_adjunto_id) return responder({ adjunto_id: ac.pdf_adjunto_id })

    const [srv, org, tareas, hist, evento] = await Promise.all([
      admin.from('servicios').select('nombre, cliente_nombre, codigo').eq('id', ac.servicio_id).single(),
      admin.from('organizaciones').select('nombre').eq('id', ac.organizacion_id).single(),
      admin.from('tareas').select('*').eq('accion_id', ac.id).eq('activo', true).order('creado_en'),
      admin.from('historial').select('*').eq('entidad', 'acciones').eq('ref_id', ac.id).order('fecha'),
      ac.origen === 'evento' && ac.origen_id
        ? admin.from('eventos').select('*').eq('id', ac.origen_id).single()
        : Promise.resolve({ data: null }),
    ])
    const ids = new Set<string>([ac.responsable_id, ac.verificador_id, ...(tareas.data ?? []).map((t) => t.responsable_id),
      ...(hist.data ?? []).map((h) => h.usuario_id), evento.data?.reportado_por].filter(Boolean))
    const { data: personas } = await admin.from('usuarios').select('id, nombre, correo').in('id', [...ids])
    const nombre = (id: string | null) => {
      const p = personas?.find((x) => x.id === id)
      return p ? p.nombre || p.correo : '—'
    }

    const doc = await PDFDocument.create()
    doc.setTitle(`${ac.codigo} · Acción cerrada`)
    doc.setAuthor('AlDía')
    doc.setCreationDate(new Date())
    const h = new Hoja(doc, await doc.embedFont(StandardFonts.Helvetica), await doc.embedFont(StandardFonts.HelveticaBold))

    h.texto(`${org.data?.nombre ?? ''} · ${srv.data?.nombre ?? ''}`, { tam: 9, color: rgb(0.42, 0.48, 0.5) })
    h.texto(`${ac.codigo} · ${ac.titulo}`, { tam: 16, negrita: true })
    h.texto(`Evidencia de acción cerrada · generada el ${fechaHora(new Date().toISOString())}`, { tam: 9, color: rgb(0.42, 0.48, 0.5) })

    h.titulo('Datos')
    h.dato('Tipo', TIPOS[ac.tipo_accion] ?? ac.tipo_accion)
    h.dato('Responsable', nombre(ac.responsable_id))
    h.dato('Estado', ESTADOS[ac.estado])
    h.dato('Rondas', ac.ronda)
    h.dato('Creada', fecha(ac.creado_en))
    h.dato('Cerrada', fecha(ac.cerrada_en))

    h.titulo('Origen')
    if (evento.data) {
      const e = evento.data
      h.dato('Evento', `${e.codigo} · ${e.tipo_evento}`)
      h.dato('Ocurrió', fecha(e.fecha_ocurrencia))
      h.dato('Reportó', nombre(e.reportado_por))
      h.dato('Clasificación', `${e.clasificacion ?? '—'} · gravedad ${GRAVEDADES[e.gravedad as string] ?? '—'}`)
      if (e.ticket) h.dato('Ticket', e.ticket)
    } else h.dato('Origen', ORIGENES[ac.origen] ?? ac.origen)
    h.dato('Descripción', ac.descripcion)
    if (ac.contencion) h.dato('Contención', ac.contencion)

    h.titulo('Análisis')
    h.dato('Método', { cinco_porques: '5 porqués', ishikawa: 'Ishikawa (6M)', libre: 'Libre' }[ac.metodo_analisis as string] ?? '—')
    const an = (ac.analisis ?? {}) as Record<string, unknown>
    if (Array.isArray(an.porques)) {
      ;(an.porques as string[]).filter(Boolean).forEach((p, i) => h.texto(`${i + 1}. ¿Por qué? ${p}`, { sangria: 10 }))
    }
    if (an.ishikawa && typeof an.ishikawa === 'object') {
      for (const [rama, causas] of Object.entries(an.ishikawa as Record<string, string[]>)) {
        const lista = (causas ?? []).filter(Boolean)
        if (lista.length) h.texto(`${RAMAS[rama] ?? rama}: ${lista.join('; ')}`, { sangria: 10 })
      }
    }
    if (typeof an.libre === 'string' && an.libre) h.texto(an.libre, { sangria: 10 })
    h.dato('Causa raíz', ac.causa_raiz)

    h.titulo('Plan')
    for (const t of tareas.data ?? []) {
      h.texto(`• ${t.titulo} (ronda ${t.ronda})`, { negrita: true })
      h.texto(`${nombre(t.responsable_id)} · límite ${fecha(t.fecha_limite)} · ${ESTADOS[t.estado]} ${t.avance}%` +
        (t.fecha_hecha ? ` · hecha el ${fecha(t.fecha_hecha)}` : ''), { sangria: 10, tam: 9 })
    }

    h.titulo('Verificación de eficacia')
    h.dato('Método', ac.metodo_verificacion)
    h.dato('Prevista', fecha(ac.fecha_verificacion))
    h.dato('Verificó', `${nombre(ac.verificador_id)} el ${fecha(ac.verificado_en)}`)
    const ultima = [...(hist.data ?? [])].reverse().find((x) => x.accion === 'verificar')
    if (ultima?.detalle?.comentario) h.dato('Evidencia revisada', ultima.detalle.comentario)

    h.titulo('Historial')
    for (const x of hist.data ?? []) {
      const extra = x.detalle?.comentario ?? x.detalle?.motivo ?? x.detalle?.tarea ?? ''
      const cambio = x.estado_nuevo && x.estado_anterior ? ` (${ESTADOS[x.estado_anterior] ?? x.estado_anterior} → ${ESTADOS[x.estado_nuevo] ?? x.estado_nuevo})` : ''
      h.texto(`${fechaHora(x.fecha)} · ${nombre(x.usuario_id)} · ${PASOS[x.accion] ?? x.accion}${cambio}${extra ? ` · ${extra}` : ''}`, { tam: 8 })
    }

    const bytes = await doc.save()
    const hash = Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', bytes)))
      .map((b) => b.toString(16).padStart(2, '0')).join('')
    const nombreArchivo = `${ac.codigo}-cerrada.pdf`
    const ruta = `${ac.organizacion_id}/acciones/${ac.id}/${nombreArchivo}`

    const subida = await admin.storage.from('adjuntos').upload(ruta, bytes, { contentType: 'application/pdf', upsert: true })
    if (subida.error) return responder({ error: subida.error.message }, 500)
    const { data: adjunto, error } = await admin.schema('app').rpc('registrar_pdf_accion', {
      accion: ac.id, ruta, nombre: nombreArchivo, tamano: bytes.length, hash, generado_por: yo.user.id,
    })
    if (error) return responder({ error: error.message }, 500)
    return responder({ adjunto_id: adjunto, sha256: hash })
  } catch (e) {
    return responder({ error: e instanceof Error ? e.message : String(e) }, 500)
  }
})
