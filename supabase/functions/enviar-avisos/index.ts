// Edge Function enviar-avisos (PLAN §9, D-030).
// La llama pg_cron (app.despachar_correos) con el encabezado x-aldia-secreto cuando hay correos
// pendientes. Toma un lote con app.tomar_correos, envía cada uno con Resend y lo marca con
// app.marcar_correo.
//   · Modo prueba: si la organización tiene parametros.correo_prueba, todo va a esa casilla con
//     una línea que dice a quién iba.
//   · Sin RESEND_API_KEY (local) no sale nada: el correo queda «simulado» con su destino.
// Variables: AVISOS_SECRETO (obligatoria), RESEND_API_KEY, AVISOS_REMITENTE, APP_URL.
import { createClient } from 'npm:@supabase/supabase-js@2'

type Correo = {
  id: string
  organizacion_id: string
  asunto: string
  texto: string
  destino: string | null
  nombre: string
  correo: string
  correo_prueba: string | null
}

const escapar = (s: string) =>
  s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')

export function armarCorreo(c: Correo, appUrl: string) {
  const enlace = c.destino ? `${appUrl.replace(/\/$/, '')}${c.destino}` : appUrl
  const prueba = c.correo_prueba
    ? `Modo prueba: este aviso iba para ${c.nombre} <${c.correo}>.`
    : null
  const texto = [prueba, c.texto, '', `Abrilo en AlDía: ${enlace}`].filter((x) => x !== null).join('\n')
  const html = `<!doctype html><html lang="es"><body style="font-family:Figtree,Arial,sans-serif;color:#1f2a30;background:#f4f6f7;padding:24px">
<div style="max-width:560px;margin:auto;background:#fff;border-radius:12px;padding:24px">
${prueba ? `<p style="background:#fff4e5;border-radius:8px;padding:8px 12px;font-size:13px">${escapar(prueba)}</p>` : ''}
<h1 style="font-size:18px;margin:0 0 12px">${escapar(c.asunto)}</h1>
<p style="font-size:15px;line-height:1.5">${escapar(c.texto)}</p>
<p style="margin-top:24px"><a href="${escapar(enlace)}" style="background:#0f5c63;color:#fff;padding:10px 16px;border-radius:8px;text-decoration:none">Abrir en AlDía</a></p>
<p style="font-size:12px;color:#6b7a80;margin-top:24px">Te llega porque usás AlDía. Los avisos se configuran desde la organización.</p>
</div></body></html>`
  return { para: c.correo_prueba ?? c.correo, asunto: c.asunto, texto, html }
}

Deno.serve(async (req) => {
  const secreto = Deno.env.get('AVISOS_SECRETO')
  if (!secreto || req.headers.get('x-aldia-secreto') !== secreto) {
    return new Response('No autorizado', { status: 401 })
  }
  const admin = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, {
    auth: { persistSession: false },
  })
  const resendKey = Deno.env.get('RESEND_API_KEY')
  const remitente = Deno.env.get('AVISOS_REMITENTE') ?? 'AlDía <onboarding@resend.dev>'
  const appUrl = Deno.env.get('APP_URL') ?? 'http://localhost:5173'

  const { data, error } = await admin.schema('app').rpc('tomar_correos', { limite: 50 })
  if (error) return Response.json({ error: error.message }, { status: 500 })

  const resultado = { enviados: 0, simulados: 0, errores: 0 }
  for (const c of (data ?? []) as Correo[]) {
    const m = armarCorreo(c, appUrl)
    let estado = 'simulado'
    let detalle: string | null = null
    if (resendKey) {
      const r = await fetch('https://api.resend.com/emails', {
        method: 'POST',
        headers: { Authorization: `Bearer ${resendKey}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ from: remitente, to: [m.para], subject: m.asunto, text: m.texto, html: m.html }),
      })
      if (r.ok) {
        estado = 'enviado'
        detalle = ((await r.json()) as { id?: string }).id ?? null
      } else {
        estado = 'error'
        detalle = `${r.status}: ${(await r.text()).slice(0, 300)}`
      }
    }
    // Un error queda pendiente para reintentar (hasta 5 veces, cada 5 minutos).
    await admin.schema('app').rpc('marcar_correo', {
      notificacion: c.id,
      estado: estado === 'error' ? 'pendiente' : estado,
      destino: m.para,
      detalle,
    })
    if (estado === 'enviado') resultado.enviados++
    else if (estado === 'simulado') resultado.simulados++
    else resultado.errores++
  }
  return Response.json(resultado)
})
