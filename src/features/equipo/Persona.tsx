import { ArrowLeft, Paperclip, Plus, X } from 'lucide-react'
import { useRef, useState } from 'react'
import { Link, useParams } from 'react-router'
import { toast } from 'sonner'
import { Cargando } from '@/components/aldia/Cargando'
import { ChipEstado } from '@/components/aldia/ChipEstado'
import { EstadoVacio } from '@/components/aldia/EstadoVacio'
import { AccionesFila, Dato, Fila, Seccion } from '@/components/aldia/Ficha'
import { Hero } from '@/components/aldia/Hero'
import { Button } from '@/components/ui/button'
import { useOrganizacion, useSincronizarServicio } from '@/app/organizacion'
import { useBaja, useCompetencias, useEquipos, usePuestoCompetencias, usePuestos } from '@/features/construccion/hooks'
import { abrirArchivo, useServicio } from '@/features/definicion/hooks'
import { t } from '@/i18n'
import { formatoFecha } from '@/lib/fechas'
import { mensajeError } from '@/lib/supabase'
import { CertificacionDialogo, EvaluacionDialogo } from './Dialogos'
import {
  useArchivosCertificaciones, useCertificaciones, useEvaluaciones, useMiembros, useQuitarArchivo, useSubirArchivoCertificacion, useUsuario,
} from './hooks'
import { brecha, modoNivel3, nivelActual, nombreDe, ordenCertificacion } from './reglas'

const alError = { onError: (e: unknown) => toast.error(mensajeError(e)) }
const TONO_BRECHA = { cumple: 'ok', brecha: 'error', sin_evaluar: 'neutro' } as const

export function Persona() {
  const { id = '', uid = '' } = useParams()
  const o = useOrganizacion()
  useSincronizarServicio(id)
  const servicio = useServicio(id)
  const usuario = useUsuario(uid)
  const miembros = useMiembros(id)
  const equipos = useEquipos(id)
  const puestos = usePuestos()
  const competencias = useCompetencias()
  const requeridas = usePuestoCompetencias()
  const evaluaciones = useEvaluaciones(id, uid)
  const certs = useCertificaciones(id, [uid])
  const bajaCert = useBaja('certificaciones_persona')
  const archivos = useArchivosCertificaciones(uid, (certs.data ?? []).map((c) => c.id!).filter(Boolean))
  const quitar = useQuitarArchivo()
  const [dCert, setDCert] = useState<{ abierto: boolean; fila?: { id: string } & Record<string, unknown> }>({ abierto: false })
  const [dEval, setDEval] = useState<{ abierto: boolean; competencia?: string }>({ abierto: false })

  if (servicio.isPending || usuario.isPending || miembros.isPending) return <Cargando />
  const s = servicio.data
  const u = usuario.data
  if (!s || !u) return <EstadoVacio texto={t('persona.no_encontrada')} />

  const propio = o.usuario?.id === uid
  const abierto = modoNivel3(s.estado) === 'editable'
  const gestiona = o.puede('nivel3', 'G', s.id) && abierto
  const editaCerts = (gestiona || propio) && s.estado !== 'finalizado'
  const evalua = gestiona && !propio
  const m = (miembros.data ?? []).find((x) => x.usuario_id === uid && x.activo) ?? (miembros.data ?? []).find((x) => x.usuario_id === uid)
  const puesto = puestos.data?.find((p) => p.id === m?.puesto_id)
  const equipo = equipos.data?.find((e) => e.id === m?.equipo_id)
  const comps = competencias.data ?? []
  const suyas = (requeridas.data ?? []).filter((r) => r.puesto_id === m?.puesto_id)
  const evals = evaluaciones.data ?? []
  const listaCerts = (certs.data ?? []).slice().sort((a, b) => Number(b.activo) - Number(a.activo) || ordenCertificacion(a.estado) - ordenCertificacion(b.estado))
  const opcionesComp = comps.filter((c) => c.activo).map((c) => ({
    valor: c.id, texto: c.nombre, niveles: (c.niveles_descriptos ?? {}) as Record<string, string>,
  }))

  return (
    <>
      <Button asChild variant="ghost" className="mb-2 h-11 -ml-2"><Link to={`/s/${s.id}/equipo`}><ArrowLeft /> {t('persona.volver', { servicio: s.nombre })}</Link></Button>
      <Hero titulo={nombreDe(u)} subtitulo={[puesto?.nombre, s.nombre].filter(Boolean).join(' · ')}
        acciones={m && !m.activo ? <ChipEstado tono="neutro" texto={t('nivel3.miembros.egreso', { fecha: formatoFecha(m.fecha_egreso) })} /> : null} />

      <div className="grid gap-4 lg:grid-cols-2">
        <Seccion titulo={t('persona.datos')}>
          {!m ? <p className="text-sm text-muted-foreground">{t('persona.no_es_miembro')}</p> : (
            <dl className="grid gap-3 sm:grid-cols-2">
              <Dato etiqueta={t('nivel3.miembros.equipo')}>{equipo?.nombre ?? t('nivel3.miembros.sin_equipo')}</Dato>
              <Dato etiqueta={t('nivel3.miembros.puesto')}>{puesto?.nombre ?? t('nivel3.miembros.sin_puesto')}</Dato>
              <Dato etiqueta={t('nivel3.miembros.coordinador')}>{nombreDe(m.coordinador) || t('nivel3.miembros.sin_coordinador')}</Dato>
              <Dato etiqueta={t('nivel3.miembros.ingreso')}>{formatoFecha(m.fecha_ingreso)}</Dato>
              <Dato etiqueta={t('nivel3.miembros.alias')}>{m.alias_herramienta ?? '—'}</Dato>
              <Dato etiqueta={t('persona.correo')}>{u.correo}</Dato>
            </dl>
          )}
        </Seccion>

        <Seccion titulo={t('persona.competencias')} ayuda={puesto ? t('persona.competencias_ayuda', { puesto: puesto.nombre }) : undefined}
          accion={evalua && opcionesComp.length > 0 ? <Button variant="outline" className="h-11" onClick={() => setDEval({ abierto: true })}><Plus /> {t('nivel3.competencias.evaluar')}</Button> : null}>
          {!puesto ? <p className="text-sm text-muted-foreground">{t('persona.sin_puesto')}</p>
            : suyas.length === 0 ? <p className="text-sm text-muted-foreground">{t('nivel2.puestos.sin_competencias')}</p> : (
              <ul className="divide-y">
                {suyas.map((r) => {
                  const c = comps.find((x) => x.id === r.competencia_id)
                  const ultima = nivelActual(evals, r.competencia_id)
                  const b = brecha(r.nivel_requerido, ultima?.nivel_actual)
                  return (
                    <li key={r.id} className="flex flex-wrap items-center justify-between gap-2 py-3">
                      <div className="min-w-0">
                        <p className="flex flex-wrap items-center gap-2 font-semibold">
                          {c?.nombre} {r.critica && <ChipEstado tono="error" texto={t('nivel2.puestos.critica_corta')} />}
                        </p>
                        <p className="text-sm text-muted-foreground">
                          {t('persona.requerido_actual', { req: r.nivel_requerido, act: ultima?.nivel_actual ?? '—' })}
                          {ultima && ` · ${t('persona.evaluado', { fecha: formatoFecha(ultima.fecha) })}`}
                        </p>
                      </div>
                      <div className="flex items-center gap-2">
                        <ChipEstado tono={TONO_BRECHA[b]} texto={t(`persona.brecha.${b}`)} />
                        {evalua && <Button variant="ghost" className="h-11" onClick={() => setDEval({ abierto: true, competencia: r.competencia_id })}>{t('nivel3.competencias.evaluar_corto')}</Button>}
                      </div>
                    </li>
                  )
                })}
              </ul>
            )}
        </Seccion>
      </div>

      <Seccion className="mt-4" titulo={t('persona.certificaciones')} ayuda={t('nivel3.certificaciones.ayuda')}
        accion={editaCerts ? <Button className="h-11 font-semibold" onClick={() => setDCert({ abierto: true })}><Plus /> {t('nivel3.certificaciones.nueva')}</Button> : null}>
        {certs.isPending ? <Cargando /> : listaCerts.length === 0 ? <EstadoVacio texto={t('nivel3.certificaciones.vacio')} /> : (
          <ul className="divide-y">
            {listaCerts.map((c) => (
              <Fila key={c.id} inactiva={!c.activo} acciones={<AccionesFila editable={editaCerts} activo={!!c.activo}
                onEditar={() => setDCert({ abierto: true, fila: { id: c.id!, nombre: c.nombre, emisor: c.emisor, fecha: c.fecha, vence: c.vence } })}
                onActivar={(activo) => bajaCert.mutate({ id: c.id!, activo }, alError)} />}>
                <p className="flex flex-wrap items-center gap-2 font-semibold">
                  {c.nombre} {c.activo && <ChipEstado estado={c.estado ?? ''} texto={t(`nivel3.certificaciones.estados.${c.estado}`)} />}
                  {!c.activo && <ChipEstado tono="neutro" texto={t('servicios.dado_de_baja')} />}
                </p>
                <p className="text-sm text-muted-foreground">
                  {[c.emisor, c.fecha && t('nivel3.certificaciones.obtenida', { fecha: formatoFecha(c.fecha) }),
                    c.vence ? t('nivel3.certificaciones.vence_el', { fecha: formatoFecha(c.vence) }) : t('nivel3.certificaciones.estados.sin_vencimiento'),
                  ].filter(Boolean).join(' · ')}
                </p>
                <div className="mt-2 flex flex-wrap items-center gap-2">
                  {(archivos.data ?? []).filter((a) => a.ref_id === c.id).map((a) => (
                    <span key={a.id} className="inline-flex items-center">
                      <Button variant="outline" size="sm" className="h-9"
                        onClick={() => abrirArchivo(a.ruta_storage).catch((e) => toast.error(mensajeError(e)))}>
                        <Paperclip /> {a.nombre}
                      </Button>
                      {editaCerts && c.activo && (
                        <Button variant="ghost" size="icon" className="size-9" aria-label={t('nivel3.certificaciones.quitar_archivo', { archivo: a.nombre })}
                          onClick={() => quitar.mutate(a.id, { onSuccess: () => toast.success(t('nivel3.certificaciones.archivo_quitado')), ...alError })}>
                          <X />
                        </Button>
                      )}
                    </span>
                  ))}
                  {editaCerts && c.activo && <SubirArchivoCertificacion certificacion={c.id!} />}
                </div>
              </Fila>
            ))}
          </ul>
        )}
      </Seccion>

      {evals.length > 0 && (
        <Seccion className="mt-4" titulo={t('persona.historial_eval')}>
          <ol className="divide-y">
            {evals.map((e) => (
              <li key={e.id} className="py-2 text-sm">
                <span className="font-semibold">{comps.find((c) => c.id === e.competencia_id)?.nombre}</span>
                {' · '}{t('persona.nivel_n', { n: e.nivel_actual, nombre: t(`nivel2.niveles.${e.nivel_actual}`) })}
                <span className="text-muted-foreground"> · {t('persona.por', { persona: nombreDe(e.evaluador), fecha: formatoFecha(e.fecha) })}</span>
                {e.comentario && <p className="text-muted-foreground">«{e.comentario}»</p>}
              </li>
            ))}
          </ol>
        </Seccion>
      )}

      <Seccion className="mt-4" titulo={t('persona.proximamente')}>
        <p className="text-sm text-muted-foreground">{t('persona.proximamente_detalle')}</p>
      </Seccion>

      <CertificacionDialogo servicio={s.id} usuario={uid} abierto={dCert.abierto} fila={dCert.fila} onCerrar={() => setDCert({ abierto: false })} />
      <EvaluacionDialogo servicio={s.id} usuario={uid} abierto={dEval.abierto} competencia={dEval.competencia}
        competencias={opcionesComp} onCerrar={() => setDEval({ abierto: false })} />
    </>
  )
}

function SubirArchivoCertificacion({ certificacion }: { certificacion: string }) {
  const subir = useSubirArchivoCertificacion()
  const input = useRef<HTMLInputElement>(null)
  return (
    <>
      <input ref={input} type="file" className="sr-only" tabIndex={-1} aria-hidden="true" data-certificacion={certificacion}
        accept=".pdf,.png,.jpg,.jpeg"
        onChange={(e) => {
          const archivo = e.target.files?.[0]
          e.target.value = ''
          if (!archivo) return
          if (archivo.size > 20 * 1024 * 1024) { toast.error(t('nivel1.documentos.muy_grande')); return }
          subir.mutate({ certificacion, archivo }, { onSuccess: () => toast.success(t('nivel1.documentos.subido')), ...alError })
        }} />
      <Button variant="ghost" size="sm" className="h-9" disabled={subir.isPending} onClick={() => input.current?.click()}>
        <Plus /> {subir.isPending ? t('comun.cargando') : t('nivel3.certificaciones.adjuntar')}
      </Button>
    </>
  )
}
