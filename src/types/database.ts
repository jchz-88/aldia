
export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[]

export type Database = {
  
  "app": {
          Tables: {
            [_ in never]: never
          }
          Views: {
            [_ in never]: never
          }
          Functions: {
            "accion_transicion":
{ Args: { "accion": string,"datos"?: Json,"paso": string }; Returns: string
                           },
"aceptar_invitacion":
{ Args: { "token": string }; Returns: string
                           },
"adjunto_permitido":
{ Args: { "entidad": string,"modulo": string,"org": string,"ref": string,"servicio": string,"verbo": string }; Returns: boolean
                           },
"aprobadores":
{ Args: { "modulo": string,"org": string,"servicio": string }; Returns: string[]
                           },
"asignar":
{ Args: { "desde"?: string,"equipo"?: string,"hasta"?: string,"org": string,"perfil": string,"servicio"?: string,"usuario": string }; Returns: string
                           },
"avisar_accion":
{ Args: { "accion": string,"comentario": string,"destinatario": string,"tipo": string }; Returns: undefined
                           },
"capa_perfil":
{ Args: { "perfil": string }; Returns: number
                           },
"checklist_accion":
{ Args: { "accion": string }; Returns: Json
                           },
"checklist_n2":
{ Args: { "servicio": string }; Returns: Json
                           },
"checklist_n3":
{ Args: { "servicio": string }; Returns: Json
                           },
"comparte_organizacion":
{ Args: { "otro": string }; Returns: boolean
                           },
"completar_plantilla":
{ Args: { "datos": Json,"texto": string }; Returns: string
                           },
"con_perfil":
{ Args: { "org": string,"perfil": string,"servicio": string }; Returns: string[]
                           },
"crear_organizacion":
{ Args: { "admin_id"?: string,"cuit"?: string,"nombre": string }; Returns: string
                           },
"despachar_correos":
{ Args: Record<PropertyKey, never>; Returns: boolean
                           },
"documento_es_adenda":
{ Args: { "documento": string }; Returns: boolean
                           },
"dotacion_servicio":
{ Args: { "servicio": string }; Returns: {
              "exigida": number,"faltante": number,"organizacion_id": string,"puesto_id": string,"puesto_nombre": string,"real": number,"servicio_id": string,"turno_id": string,"turno_nombre": string
            }[]
                           },
"dotacion_visible":
{ Args: { "servicio": string }; Returns: Record<string, unknown>[]
                           },
"equipos_visibles":
{ Args: { "servicio": string }; Returns: string[]
                           },
"es_dia_habil":
{ Args: { "fecha": string,"org": string }; Returns: boolean
                           },
"es_miembro":
{ Args: { "org": string }; Returns: boolean
                           },
"es_miembro_de":
{ Args: { "org": string,"usuario": string }; Returns: boolean
                           },
"es_operador":
{ Args: Record<PropertyKey, never>; Returns: boolean
                           },
"estado_certificacion":
{ Args: { "org": string,"vence": string }; Returns: string
                           },
"evento_transicion":
{ Args: { "accion": string,"datos"?: Json,"evento": string }; Returns: string
                           },
"exigir_checklist":
{ Args: { "lista": Json,"titulo": string }; Returns: undefined
                           },
"generar_indicador":
{ Args: { "ans_id": string }; Returns: string
                           },
"gestiona_persona":
{ Args: { "org": string,"usuario": string }; Returns: boolean
                           },
"gestores_acciones":
{ Args: { "org": string,"servicio": string }; Returns: string[]
                           },
"hash_token":
{ Args: { "token": string }; Returns: string
                           },
"invitar":
{ Args: { "correo": string,"desde"?: string,"equipo"?: string,"hasta"?: string,"org": string,"perfil": string,"servicio"?: string }; Returns: {
              "invitacion_id": string,"token": string
            }[]
                           },
"lleva_accion":
{ Args: { "org": string,"responsable": string,"servicio": string }; Returns: boolean
                           },
"marcar_correo":
{ Args: { "destino": string,"detalle"?: string,"estado": string,"notificacion": string }; Returns: undefined
                           },
"marcar_notificaciones_leidas":
{ Args: Record<PropertyKey, never>; Returns: number
                           },
"mis_asignaciones":
{ Args: Record<PropertyKey, never>; Returns: Database["public"]['Tables']["asignaciones"]['Row'][]
                          SetofOptions: {
        from: "*"
        to: "asignaciones"
        isOneToOne: false
        isSetofReturn: true
      } },
"mis_pendientes":
{ Args: Record<PropertyKey, never>; Returns: {
              "codigo": string,"destino": string,"fecha": string,"ref_id": string,"servicio": string,"servicio_id": string,"tipo": string,"titulo": string,"verbo": string
            }[]
                           },
"modulos":
{ Args: Record<PropertyKey, never>; Returns: (string)[]
                           },
"motivo_acciones_bloqueado":
{ Args: { "servicio": string }; Returns: string
                           },
"motivo_nivel2_bloqueado":
{ Args: { "servicio": string }; Returns: string
                           },
"motivo_nivel3_bloqueado":
{ Args: { "servicio": string }; Returns: string
                           },
"nombre_estado_accion":
{ Args: { "estado": string }; Returns: string
                           },
"nombre_estado_servicio":
{ Args: { "estado": string }; Returns: string
                           },
"nombre_perfil":
{ Args: { "perfil": string }; Returns: string
                           },
"nombre_usuario":
{ Args: { "usuario": string }; Returns: string
                           },
"notificar":
{ Args: { "datos"?: Json,"destino"?: string,"org": string,"ref_id"?: string,"tipo": string,"usuario": string }; Returns: string
                           },
"nuevo_token":
{ Args: Record<PropertyKey, never>; Returns: string
                           },
"pantalla_inicio":
{ Args: Record<PropertyKey, never>; Returns: string
                           },
"parametro_num":
{ Args: { "clave": string,"org": string,"servicio": string }; Returns: number
                           },
"parametro_texto":
{ Args: { "clave": string,"org": string,"servicio": string }; Returns: string
                           },
"perfiles":
{ Args: Record<PropertyKey, never>; Returns: (string)[]
                           },
"perfiles_lo_propio":
{ Args: Record<PropertyKey, never>; Returns: (string)[]
                           },
"personas_servicio":
{ Args: { "servicio": string }; Returns: {
              "id": string,"nombre": string
            }[]
                           },
"pms_servicio":
{ Args: { "org": string,"servicio": string }; Returns: string[]
                           },
"puede":
{ Args: { "modulo": string,"org": string,"servicio": string,"verbo": string }; Returns: boolean
                           },
"puede_asignar":
{ Args: { "equipo": string,"org": string,"perfil": string,"servicio": string }; Returns: boolean
                           },
"puede_en_algun_servicio":
{ Args: { "modulo": string,"org": string,"verbo": string }; Returns: boolean
                           },
"puede_verificar":
{ Args: { "accion": string,"usuario"?: string }; Returns: boolean
                           },
"regenerar_invitacion":
{ Args: { "invitacion": string }; Returns: string
                           },
"registrar_historial":
{ Args: { "accion": string,"detalle"?: Json,"entidad": string,"estado_anterior"?: string,"estado_nuevo"?: string,"modulo": string,"org": string,"ref_id": string,"servicio": string }; Returns: undefined
                           },
"registrar_pdf_accion":
{ Args: { "accion": string,"generado_por": string,"hash": string,"nombre": string,"ruta": string,"tamano": number }; Returns: string
                           },
"resolver_enlace":
{ Args: { "entidad": string,"id": string }; Returns: string
                           },
"revisar_certificaciones":
{ Args: Record<PropertyKey, never>; Returns: number
                           },
"revisar_dotacion":
{ Args: Record<PropertyKey, never>; Returns: number
                           },
"revisar_vencimientos_acciones":
{ Args: Record<PropertyKey, never>; Returns: number
                           },
"revision_diaria":
{ Args: Record<PropertyKey, never>; Returns: Json
                           },
"revocar_asignacion":
{ Args: { "asignacion": string,"motivo"?: string }; Returns: undefined
                           },
"revocar_invitacion":
{ Args: { "invitacion": string }; Returns: undefined
                           },
"servicio_transicion":
{ Args: { "accion": string,"comentario"?: string,"servicio": string }; Returns: string
                           },
"servicios_visibles":
{ Args: Record<PropertyKey, never>; Returns: string[]
                           },
"siguiente_codigo":
{ Args: { "org": string,"prefijo": string }; Returns: string
                           },
"tarea_accion_actualizar":
{ Args: { "avance_nuevo"?: number,"comentario"?: string,"estado_nuevo"?: string,"tarea": string }; Returns: undefined
                           },
"tarea_transicion":
{ Args: { "comentario"?: string,"estado_nuevo": string,"tarea": string }; Returns: undefined
                           },
"tengo_tarea_en":
{ Args: { "accion": string }; Returns: boolean
                           },
"tomar_correos":
{ Args: { "limite"?: number }; Returns: {
              "asunto": string,"correo": string,"correo_prueba": string,"destino": string,"id": string,"nombre": string,"organizacion_id": string,"texto": string
            }[]
                           },
"ve_accion":
{ Args: { "accion": string,"org": string,"responsable": string,"servicio": string }; Returns: boolean
                           },
"ve_acciones":
{ Args: { "org": string,"servicio": string }; Returns: boolean
                           },
"ve_historial":
{ Args: { "entidad": string,"modulo": string,"org": string,"ref": string,"servicio": string }; Returns: boolean
                           },
"ve_nivel3":
{ Args: { "equipo": string,"org": string,"servicio": string }; Returns: boolean
                           },
"ve_persona":
{ Args: { "org": string,"usuario": string }; Returns: boolean
                           },
"vencimientos":
{ Args: Record<PropertyKey, never>; Returns: Json
                           },
"ver_invitacion":
{ Args: { "token": string }; Returns: {
              "correo": string,"organizacion": string,"perfil": string,"vigente": boolean
            }[]
                           },
"verbo_cubre":
{ Args: { "pedido": string,"tenido": string }; Returns: boolean
                           },
"ya_avisado":
{ Args: { "desde": string,"ref_id": string,"tipo": string,"usuario": string }; Returns: boolean
                           }
          }
          Enums: {
            [_ in never]: never
          }
          CompositeTypes: {
            [_ in never]: never
          }
        },"graphql_public": {
          Tables: {
            [_ in never]: never
          }
          Views: {
            [_ in never]: never
          }
          Functions: {
            "graphql":
{ Args: { "extensions"?: Json,"operationName"?: string,"query"?: string,"variables"?: Json }; Returns: Json
                           }
          }
          Enums: {
            [_ in never]: never
          }
          CompositeTypes: {
            [_ in never]: never
          }
        },"public": {
          Tables: {
            "acciones": {
                  Row: {
                    "activo": boolean,"actualizado_en": string,"analisis": NonNullable<Json>,"causa_raiz": string | null,"cerrada_en": string | null,"codigo": string,"contencion": string | null,"creado_en": string,"creado_por": string | null,"descripcion": string,"eficaz": boolean | null,"estado": string,"fecha_plan": string | null,"fecha_verificacion": string | null,"id": string,"metodo_analisis": string | null,"metodo_verificacion": string | null,"motivo_cancelacion": string | null,"organizacion_id": string,"origen": string,"origen_id": string | null,"pdf_adjunto_id": string | null,"responsable_id": string | null,"ronda": number,"servicio_id": string,"tipo_accion": string,"titulo": string,"verificado_en": string | null,"verificador_id": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "activo"?: boolean,"actualizado_en"?: string,"analisis"?: NonNullable<Json>,"causa_raiz"?: string | null,"cerrada_en"?: string | null,"codigo"?: string,"contencion"?: string | null,"creado_en"?: string,"creado_por"?: string | null,"descripcion": string,"eficaz"?: boolean | null,"estado"?: string,"fecha_plan"?: string | null,"fecha_verificacion"?: string | null,"id"?: string,"metodo_analisis"?: string | null,"metodo_verificacion"?: string | null,"motivo_cancelacion"?: string | null,"organizacion_id": string,"origen"?: string,"origen_id"?: string | null,"pdf_adjunto_id"?: string | null,"responsable_id"?: string | null,"ronda"?: number,"servicio_id": string,"tipo_accion"?: string,"titulo": string,"verificado_en"?: string | null,"verificador_id"?: string | null
                  }
                  Update: {
                    "activo"?: boolean,"actualizado_en"?: string,"analisis"?: NonNullable<Json>,"causa_raiz"?: string | null,"cerrada_en"?: string | null,"codigo"?: string,"contencion"?: string | null,"creado_en"?: string,"creado_por"?: string | null,"descripcion"?: string,"eficaz"?: boolean | null,"estado"?: string,"fecha_plan"?: string | null,"fecha_verificacion"?: string | null,"id"?: string,"metodo_analisis"?: string | null,"metodo_verificacion"?: string | null,"motivo_cancelacion"?: string | null,"organizacion_id"?: string,"origen"?: string,"origen_id"?: string | null,"pdf_adjunto_id"?: string | null,"responsable_id"?: string | null,"ronda"?: number,"servicio_id"?: string,"tipo_accion"?: string,"titulo"?: string,"verificado_en"?: string | null,"verificador_id"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "acciones_creado_por_fkey"
      columns: ["creado_por"]
isOneToOne: false
      referencedRelation: "usuarios"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "acciones_pdf_adjunto_id_fkey"
      columns: ["pdf_adjunto_id"]
isOneToOne: false
      referencedRelation: "adjuntos"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "acciones_responsable_id_fkey"
      columns: ["responsable_id"]
isOneToOne: false
      referencedRelation: "usuarios"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "acciones_servicio_id_organizacion_id_fkey"
      columns: ["servicio_id","organizacion_id"]
isOneToOne: false
      referencedRelation: "servicios"
      referencedColumns: ["id","organizacion_id"]
    },{
      foreignKeyName: "acciones_verificador_id_fkey"
      columns: ["verificador_id"]
isOneToOne: false
      referencedRelation: "usuarios"
      referencedColumns: ["id"]
    }
                  ]
                },"adjuntos": {
                  Row: {
                    "activo": boolean,"creado_en": string,"entidad": string,"id": string,"modulo": string,"nombre": string,"organizacion_id": string,"ref_id": string,"ruta_storage": string,"servicio_id": string | null,"subido_por": string | null,"tamano": number | null,"tipo_mime": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "activo"?: boolean,"creado_en"?: string,"entidad": string,"id"?: string,"modulo": string,"nombre": string,"organizacion_id": string,"ref_id": string,"ruta_storage": string,"servicio_id"?: string | null,"subido_por"?: string | null,"tamano"?: number | null,"tipo_mime"?: string | null
                  }
                  Update: {
                    "activo"?: boolean,"creado_en"?: string,"entidad"?: string,"id"?: string,"modulo"?: string,"nombre"?: string,"organizacion_id"?: string,"ref_id"?: string,"ruta_storage"?: string,"servicio_id"?: string | null,"subido_por"?: string | null,"tamano"?: number | null,"tipo_mime"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "adjuntos_organizacion_id_fkey"
      columns: ["organizacion_id"]
isOneToOne: false
      referencedRelation: "organizaciones"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "adjuntos_servicio_id_organizacion_id_fkey"
      columns: ["servicio_id","organizacion_id"]
isOneToOne: false
      referencedRelation: "servicios"
      referencedColumns: ["id","organizacion_id"]
    },{
      foreignKeyName: "adjuntos_subido_por_fkey"
      columns: ["subido_por"]
isOneToOne: false
      referencedRelation: "usuarios"
      referencedColumns: ["id"]
    }
                  ]
                },"ans": {
                  Row: {
                    "activo": boolean,"actualizado_en": string,"codigo": string,"congelado": boolean,"creado_en": string,"creado_por": string | null,"id": string,"meta": number,"metrica": string,"nombre": string,"obligacion_id": string,"organizacion_id": string,"prioridad": string | null,"regla_penalidad": string | null,"sentido": string,"servicio_id": string,"unidad": string,"ventana": string
                  }
                  ComputedFields: never
                  Insert: {
                    "activo"?: boolean,"actualizado_en"?: string,"codigo"?: string,"congelado"?: boolean,"creado_en"?: string,"creado_por"?: string | null,"id"?: string,"meta": number,"metrica": string,"nombre": string,"obligacion_id": string,"organizacion_id": string,"prioridad"?: string | null,"regla_penalidad"?: string | null,"sentido": string,"servicio_id": string,"unidad": string,"ventana"?: string
                  }
                  Update: {
                    "activo"?: boolean,"actualizado_en"?: string,"codigo"?: string,"congelado"?: boolean,"creado_en"?: string,"creado_por"?: string | null,"id"?: string,"meta"?: number,"metrica"?: string,"nombre"?: string,"obligacion_id"?: string,"organizacion_id"?: string,"prioridad"?: string | null,"regla_penalidad"?: string | null,"sentido"?: string,"servicio_id"?: string,"unidad"?: string,"ventana"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "ans_creado_por_fkey"
      columns: ["creado_por"]
isOneToOne: false
      referencedRelation: "usuarios"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "ans_obligacion_id_servicio_id_organizacion_id_fkey"
      columns: ["obligacion_id","servicio_id","organizacion_id"]
isOneToOne: false
      referencedRelation: "obligaciones"
      referencedColumns: ["id","servicio_id","organizacion_id"]
    }
                  ]
                },"aprobaciones": {
                  Row: {
                    "comentario": string | null,"comentario_solicitud": string | null,"compuerta": string,"id": string,"organizacion_id": string,"resuelto_en": string | null,"resuelto_por": string | null,"resultado": string,"servicio_id": string,"solicitado_en": string,"solicitado_por": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "comentario"?: string | null,"comentario_solicitud"?: string | null,"compuerta": string,"id"?: string,"organizacion_id": string,"resuelto_en"?: string | null,"resuelto_por"?: string | null,"resultado"?: string,"servicio_id": string,"solicitado_en"?: string,"solicitado_por"?: string | null
                  }
                  Update: {
                    "comentario"?: string | null,"comentario_solicitud"?: string | null,"compuerta"?: string,"id"?: string,"organizacion_id"?: string,"resuelto_en"?: string | null,"resuelto_por"?: string | null,"resultado"?: string,"servicio_id"?: string,"solicitado_en"?: string,"solicitado_por"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "aprobaciones_resuelto_por_fkey"
      columns: ["resuelto_por"]
isOneToOne: false
      referencedRelation: "usuarios"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "aprobaciones_servicio_id_organizacion_id_fkey"
      columns: ["servicio_id","organizacion_id"]
isOneToOne: false
      referencedRelation: "servicios"
      referencedColumns: ["id","organizacion_id"]
    },{
      foreignKeyName: "aprobaciones_solicitado_por_fkey"
      columns: ["solicitado_por"]
isOneToOne: false
      referencedRelation: "usuarios"
      referencedColumns: ["id"]
    }
                  ]
                },"asignaciones": {
                  Row: {
                    "activo": boolean,"actualizado_en": string,"creado_en": string,"creado_por": string | null,"desde": string,"equipo_id": string | null,"hasta": string | null,"id": string,"organizacion_id": string,"perfil": string,"servicio_id": string | null,"usuario_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "activo"?: boolean,"actualizado_en"?: string,"creado_en"?: string,"creado_por"?: string | null,"desde"?: string,"equipo_id"?: string | null,"hasta"?: string | null,"id"?: string,"organizacion_id": string,"perfil": string,"servicio_id"?: string | null,"usuario_id": string
                  }
                  Update: {
                    "activo"?: boolean,"actualizado_en"?: string,"creado_en"?: string,"creado_por"?: string | null,"desde"?: string,"equipo_id"?: string | null,"hasta"?: string | null,"id"?: string,"organizacion_id"?: string,"perfil"?: string,"servicio_id"?: string | null,"usuario_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "asignaciones_creado_por_fkey"
      columns: ["creado_por"]
isOneToOne: false
      referencedRelation: "usuarios"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "asignaciones_equipo_id_servicio_id_fkey"
      columns: ["equipo_id","servicio_id"]
isOneToOne: false
      referencedRelation: "equipos"
      referencedColumns: ["id","servicio_id"]
    },{
      foreignKeyName: "asignaciones_organizacion_id_fkey"
      columns: ["organizacion_id"]
isOneToOne: false
      referencedRelation: "organizaciones"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "asignaciones_servicio_id_organizacion_id_fkey"
      columns: ["servicio_id","organizacion_id"]
isOneToOne: false
      referencedRelation: "servicios"
      referencedColumns: ["id","organizacion_id"]
    },{
      foreignKeyName: "asignaciones_usuario_id_fkey"
      columns: ["usuario_id"]
isOneToOne: false
      referencedRelation: "usuarios"
      referencedColumns: ["id"]
    }
                  ]
                },"catalogo_servicios": {
                  Row: {
                    "activo": boolean,"actualizado_en": string,"canal": string | null,"creado_en": string,"creado_por": string | null,"descripcion": string | null,"horario": string | null,"id": string,"nombre": string,"organizacion_id": string,"servicio_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "activo"?: boolean,"actualizado_en"?: string,"canal"?: string | null,"creado_en"?: string,"creado_por"?: string | null,"descripcion"?: string | null,"horario"?: string | null,"id"?: string,"nombre": string,"organizacion_id": string,"servicio_id": string
                  }
                  Update: {
                    "activo"?: boolean,"actualizado_en"?: string,"canal"?: string | null,"creado_en"?: string,"creado_por"?: string | null,"descripcion"?: string | null,"horario"?: string | null,"id"?: string,"nombre"?: string,"organizacion_id"?: string,"servicio_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "catalogo_servicios_creado_por_fkey"
      columns: ["creado_por"]
isOneToOne: false
      referencedRelation: "usuarios"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "catalogo_servicios_servicio_id_organizacion_id_fkey"
      columns: ["servicio_id","organizacion_id"]
isOneToOne: false
      referencedRelation: "servicios"
      referencedColumns: ["id","organizacion_id"]
    }
                  ]
                },"catalogos": {
                  Row: {
                    "activo": boolean,"actualizado_en": string,"catalogo": string,"color": string | null,"creado_en": string,"creado_por": string | null,"icono": string | null,"id": string,"orden": number,"organizacion_id": string | null,"valor": string
                  }
                  ComputedFields: never
                  Insert: {
                    "activo"?: boolean,"actualizado_en"?: string,"catalogo": string,"color"?: string | null,"creado_en"?: string,"creado_por"?: string | null,"icono"?: string | null,"id"?: string,"orden"?: number,"organizacion_id"?: string | null,"valor": string
                  }
                  Update: {
                    "activo"?: boolean,"actualizado_en"?: string,"catalogo"?: string,"color"?: string | null,"creado_en"?: string,"creado_por"?: string | null,"icono"?: string | null,"id"?: string,"orden"?: number,"organizacion_id"?: string | null,"valor"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "catalogos_creado_por_fkey"
      columns: ["creado_por"]
isOneToOne: false
      referencedRelation: "usuarios"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "catalogos_organizacion_id_fkey"
      columns: ["organizacion_id"]
isOneToOne: false
      referencedRelation: "organizaciones"
      referencedColumns: ["id"]
    }
                  ]
                },"certificaciones_persona": {
                  Row: {
                    "activo": boolean,"actualizado_en": string,"creado_en": string,"creado_por": string | null,"emisor": string | null,"fecha": string | null,"id": string,"nombre": string,"organizacion_id": string,"usuario_id": string,"vence": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "activo"?: boolean,"actualizado_en"?: string,"creado_en"?: string,"creado_por"?: string | null,"emisor"?: string | null,"fecha"?: string | null,"id"?: string,"nombre": string,"organizacion_id": string,"usuario_id": string,"vence"?: string | null
                  }
                  Update: {
                    "activo"?: boolean,"actualizado_en"?: string,"creado_en"?: string,"creado_por"?: string | null,"emisor"?: string | null,"fecha"?: string | null,"id"?: string,"nombre"?: string,"organizacion_id"?: string,"usuario_id"?: string,"vence"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "certificaciones_persona_creado_por_fkey"
      columns: ["creado_por"]
isOneToOne: false
      referencedRelation: "usuarios"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "certificaciones_persona_organizacion_id_fkey"
      columns: ["organizacion_id"]
isOneToOne: false
      referencedRelation: "organizaciones"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "certificaciones_persona_usuario_id_fkey"
      columns: ["usuario_id"]
isOneToOne: false
      referencedRelation: "usuarios"
      referencedColumns: ["id"]
    }
                  ]
                },"competencias": {
                  Row: {
                    "activo": boolean,"actualizado_en": string,"categoria": string | null,"creado_en": string,"creado_por": string | null,"id": string,"niveles_descriptos": NonNullable<Json>,"nombre": string,"organizacion_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "activo"?: boolean,"actualizado_en"?: string,"categoria"?: string | null,"creado_en"?: string,"creado_por"?: string | null,"id"?: string,"niveles_descriptos"?: NonNullable<Json>,"nombre": string,"organizacion_id": string
                  }
                  Update: {
                    "activo"?: boolean,"actualizado_en"?: string,"categoria"?: string | null,"creado_en"?: string,"creado_por"?: string | null,"id"?: string,"niveles_descriptos"?: NonNullable<Json>,"nombre"?: string,"organizacion_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "competencias_creado_por_fkey"
      columns: ["creado_por"]
isOneToOne: false
      referencedRelation: "usuarios"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "competencias_organizacion_id_fkey"
      columns: ["organizacion_id"]
isOneToOne: false
      referencedRelation: "organizaciones"
      referencedColumns: ["id"]
    }
                  ]
                },"config_cambios": {
                  Row: {
                    "campo": string,"fecha": string,"id": number,"organizacion_id": string,"ref_id": string,"tabla": string,"usuario_id": string | null,"valor_anterior": Json | null,"valor_nuevo": Json | null
                  }
                  ComputedFields: never
                  Insert: {
                    "campo": string,"fecha"?: string,"id"?: never,"organizacion_id": string,"ref_id": string,"tabla": string,"usuario_id"?: string | null,"valor_anterior"?: Json | null,"valor_nuevo"?: Json | null
                  }
                  Update: {
                    "campo"?: string,"fecha"?: string,"id"?: never,"organizacion_id"?: string,"ref_id"?: string,"tabla"?: string,"usuario_id"?: string | null,"valor_anterior"?: Json | null,"valor_nuevo"?: Json | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "config_cambios_organizacion_id_fkey"
      columns: ["organizacion_id"]
isOneToOne: false
      referencedRelation: "organizaciones"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "config_cambios_usuario_id_fkey"
      columns: ["usuario_id"]
isOneToOne: false
      referencedRelation: "usuarios"
      referencedColumns: ["id"]
    }
                  ]
                },"contadores": {
                  Row: {
                    "organizacion_id": string,"prefijo": string,"ultimo": number
                  }
                  ComputedFields: never
                  Insert: {
                    "organizacion_id": string,"prefijo": string,"ultimo"?: number
                  }
                  Update: {
                    "organizacion_id"?: string,"prefijo"?: string,"ultimo"?: number
                  }
                  Relationships: [
                    {
      foreignKeyName: "contadores_organizacion_id_fkey"
      columns: ["organizacion_id"]
isOneToOne: false
      referencedRelation: "organizaciones"
      referencedColumns: ["id"]
    }
                  ]
                },"documentos_contractuales": {
                  Row: {
                    "activo": boolean,"actualizado_en": string,"congelado": boolean,"creado_en": string,"creado_por": string | null,"descripcion": string | null,"fecha": string | null,"id": string,"numero": string | null,"organizacion_id": string,"servicio_id": string,"tipo_doc": string,"titulo": string,"version": string | null,"vigencia_desde": string | null,"vigencia_hasta": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "activo"?: boolean,"actualizado_en"?: string,"congelado"?: boolean,"creado_en"?: string,"creado_por"?: string | null,"descripcion"?: string | null,"fecha"?: string | null,"id"?: string,"numero"?: string | null,"organizacion_id": string,"servicio_id": string,"tipo_doc": string,"titulo": string,"version"?: string | null,"vigencia_desde"?: string | null,"vigencia_hasta"?: string | null
                  }
                  Update: {
                    "activo"?: boolean,"actualizado_en"?: string,"congelado"?: boolean,"creado_en"?: string,"creado_por"?: string | null,"descripcion"?: string | null,"fecha"?: string | null,"id"?: string,"numero"?: string | null,"organizacion_id"?: string,"servicio_id"?: string,"tipo_doc"?: string,"titulo"?: string,"version"?: string | null,"vigencia_desde"?: string | null,"vigencia_hasta"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "documentos_contractuales_creado_por_fkey"
      columns: ["creado_por"]
isOneToOne: false
      referencedRelation: "usuarios"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "documentos_contractuales_servicio_id_organizacion_id_fkey"
      columns: ["servicio_id","organizacion_id"]
isOneToOne: false
      referencedRelation: "servicios"
      referencedColumns: ["id","organizacion_id"]
    }
                  ]
                },"equipos": {
                  Row: {
                    "activo": boolean,"actualizado_en": string,"creado_en": string,"creado_por": string | null,"id": string,"lider_id": string | null,"nombre": string,"organizacion_id": string,"servicio_id": string,"turno_id": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "activo"?: boolean,"actualizado_en"?: string,"creado_en"?: string,"creado_por"?: string | null,"id"?: string,"lider_id"?: string | null,"nombre": string,"organizacion_id": string,"servicio_id": string,"turno_id"?: string | null
                  }
                  Update: {
                    "activo"?: boolean,"actualizado_en"?: string,"creado_en"?: string,"creado_por"?: string | null,"id"?: string,"lider_id"?: string | null,"nombre"?: string,"organizacion_id"?: string,"servicio_id"?: string,"turno_id"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "equipos_creado_por_fkey"
      columns: ["creado_por"]
isOneToOne: false
      referencedRelation: "usuarios"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "equipos_lider_id_fkey"
      columns: ["lider_id"]
isOneToOne: false
      referencedRelation: "usuarios"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "equipos_servicio_id_organizacion_id_fkey"
      columns: ["servicio_id","organizacion_id"]
isOneToOne: false
      referencedRelation: "servicios"
      referencedColumns: ["id","organizacion_id"]
    },{
      foreignKeyName: "equipos_turno_id_servicio_id_fkey"
      columns: ["turno_id","servicio_id"]
isOneToOne: false
      referencedRelation: "turnos"
      referencedColumns: ["id","servicio_id"]
    }
                  ]
                },"eval_competencias": {
                  Row: {
                    "comentario": string | null,"competencia_id": string,"creado_en": string,"evaluador_id": string | null,"fecha": string,"id": string,"nivel_actual": number,"organizacion_id": string,"usuario_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "comentario"?: string | null,"competencia_id": string,"creado_en"?: string,"evaluador_id"?: string | null,"fecha"?: string,"id"?: string,"nivel_actual": number,"organizacion_id": string,"usuario_id": string
                  }
                  Update: {
                    "comentario"?: string | null,"competencia_id"?: string,"creado_en"?: string,"evaluador_id"?: string | null,"fecha"?: string,"id"?: string,"nivel_actual"?: number,"organizacion_id"?: string,"usuario_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "eval_competencias_competencia_id_organizacion_id_fkey"
      columns: ["competencia_id","organizacion_id"]
isOneToOne: false
      referencedRelation: "competencias"
      referencedColumns: ["id","organizacion_id"]
    },{
      foreignKeyName: "eval_competencias_evaluador_id_fkey"
      columns: ["evaluador_id"]
isOneToOne: false
      referencedRelation: "usuarios"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "eval_competencias_usuario_id_fkey"
      columns: ["usuario_id"]
isOneToOne: false
      referencedRelation: "usuarios"
      referencedColumns: ["id"]
    }
                  ]
                },"eventos": {
                  Row: {
                    "accion_id": string | null,"activo": boolean,"actualizado_en": string,"clasificacion": string | null,"clasificado_en": string | null,"clasificado_por": string | null,"codigo": string,"contencion": string | null,"creado_en": string,"creado_por": string | null,"descripcion": string,"estado": string,"fecha_ocurrencia": string,"gravedad": string | null,"id": string,"motivo_cierre": string | null,"organizacion_id": string,"reportado_por": string | null,"requiere_accion": boolean | null,"servicio_id": string,"ticket": string | null,"tipo_evento": string
                  }
                  ComputedFields: never
                  Insert: {
                    "accion_id"?: string | null,"activo"?: boolean,"actualizado_en"?: string,"clasificacion"?: string | null,"clasificado_en"?: string | null,"clasificado_por"?: string | null,"codigo"?: string,"contencion"?: string | null,"creado_en"?: string,"creado_por"?: string | null,"descripcion": string,"estado"?: string,"fecha_ocurrencia"?: string,"gravedad"?: string | null,"id"?: string,"motivo_cierre"?: string | null,"organizacion_id": string,"reportado_por"?: string | null,"requiere_accion"?: boolean | null,"servicio_id": string,"ticket"?: string | null,"tipo_evento": string
                  }
                  Update: {
                    "accion_id"?: string | null,"activo"?: boolean,"actualizado_en"?: string,"clasificacion"?: string | null,"clasificado_en"?: string | null,"clasificado_por"?: string | null,"codigo"?: string,"contencion"?: string | null,"creado_en"?: string,"creado_por"?: string | null,"descripcion"?: string,"estado"?: string,"fecha_ocurrencia"?: string,"gravedad"?: string | null,"id"?: string,"motivo_cierre"?: string | null,"organizacion_id"?: string,"reportado_por"?: string | null,"requiere_accion"?: boolean | null,"servicio_id"?: string,"ticket"?: string | null,"tipo_evento"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "eventos_accion_id_organizacion_id_fkey"
      columns: ["accion_id","organizacion_id"]
isOneToOne: false
      referencedRelation: "acciones"
      referencedColumns: ["id","organizacion_id"]
    },{
      foreignKeyName: "eventos_accion_id_organizacion_id_fkey"
      columns: ["accion_id","organizacion_id"]
isOneToOne: false
      referencedRelation: "v_acciones"
      referencedColumns: ["id","organizacion_id"]
    },{
      foreignKeyName: "eventos_clasificado_por_fkey"
      columns: ["clasificado_por"]
isOneToOne: false
      referencedRelation: "usuarios"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "eventos_creado_por_fkey"
      columns: ["creado_por"]
isOneToOne: false
      referencedRelation: "usuarios"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "eventos_reportado_por_fkey"
      columns: ["reportado_por"]
isOneToOne: false
      referencedRelation: "usuarios"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "eventos_servicio_id_organizacion_id_fkey"
      columns: ["servicio_id","organizacion_id"]
isOneToOne: false
      referencedRelation: "servicios"
      referencedColumns: ["id","organizacion_id"]
    }
                  ]
                },"evidencias_requisito": {
                  Row: {
                    "activo": boolean,"actualizado_en": string,"creado_en": string,"creado_por": string | null,"entidad": string,"id": string,"organizacion_id": string,"ref_id": string,"requisito_id": string,"servicio_id": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "activo"?: boolean,"actualizado_en"?: string,"creado_en"?: string,"creado_por"?: string | null,"entidad": string,"id"?: string,"organizacion_id": string,"ref_id": string,"requisito_id": string,"servicio_id"?: string | null
                  }
                  Update: {
                    "activo"?: boolean,"actualizado_en"?: string,"creado_en"?: string,"creado_por"?: string | null,"entidad"?: string,"id"?: string,"organizacion_id"?: string,"ref_id"?: string,"requisito_id"?: string,"servicio_id"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "evidencias_requisito_creado_por_fkey"
      columns: ["creado_por"]
isOneToOne: false
      referencedRelation: "usuarios"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "evidencias_requisito_organizacion_id_fkey"
      columns: ["organizacion_id"]
isOneToOne: false
      referencedRelation: "organizaciones"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "evidencias_requisito_requisito_id_fkey"
      columns: ["requisito_id"]
isOneToOne: false
      referencedRelation: "requisitos"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "evidencias_requisito_servicio_id_organizacion_id_fkey"
      columns: ["servicio_id","organizacion_id"]
isOneToOne: false
      referencedRelation: "servicios"
      referencedColumns: ["id","organizacion_id"]
    }
                  ]
                },"feriados": {
                  Row: {
                    "activo": boolean,"actualizado_en": string,"creado_en": string,"creado_por": string | null,"fecha": string,"id": string,"nombre": string,"organizacion_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "activo"?: boolean,"actualizado_en"?: string,"creado_en"?: string,"creado_por"?: string | null,"fecha": string,"id"?: string,"nombre": string,"organizacion_id": string
                  }
                  Update: {
                    "activo"?: boolean,"actualizado_en"?: string,"creado_en"?: string,"creado_por"?: string | null,"fecha"?: string,"id"?: string,"nombre"?: string,"organizacion_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "feriados_creado_por_fkey"
      columns: ["creado_por"]
isOneToOne: false
      referencedRelation: "usuarios"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "feriados_organizacion_id_fkey"
      columns: ["organizacion_id"]
isOneToOne: false
      referencedRelation: "organizaciones"
      referencedColumns: ["id"]
    }
                  ]
                },"historial": {
                  Row: {
                    "accion": string,"detalle": NonNullable<Json>,"entidad": string,"estado_anterior": string | null,"estado_nuevo": string | null,"fecha": string,"id": number,"modulo": string,"organizacion_id": string,"ref_id": string,"servicio_id": string | null,"usuario_id": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "accion": string,"detalle"?: NonNullable<Json>,"entidad": string,"estado_anterior"?: string | null,"estado_nuevo"?: string | null,"fecha"?: string,"id"?: never,"modulo": string,"organizacion_id": string,"ref_id": string,"servicio_id"?: string | null,"usuario_id"?: string | null
                  }
                  Update: {
                    "accion"?: string,"detalle"?: NonNullable<Json>,"entidad"?: string,"estado_anterior"?: string | null,"estado_nuevo"?: string | null,"fecha"?: string,"id"?: never,"modulo"?: string,"organizacion_id"?: string,"ref_id"?: string,"servicio_id"?: string | null,"usuario_id"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "historial_organizacion_id_fkey"
      columns: ["organizacion_id"]
isOneToOne: false
      referencedRelation: "organizaciones"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "historial_usuario_id_fkey"
      columns: ["usuario_id"]
isOneToOne: false
      referencedRelation: "usuarios"
      referencedColumns: ["id"]
    }
                  ]
                },"indicadores": {
                  Row: {
                    "activo": boolean,"actualizado_en": string,"ans_id": string | null,"codigo": string,"creado_en": string,"creado_por": string | null,"formula": string | null,"frecuencia": string | null,"fuente": string,"id": string,"meta": number | null,"nombre": string,"organizacion_id": string,"responsable_id": string | null,"sentido": string | null,"servicio_id": string,"umbral_alerta": number | null,"unidad": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "activo"?: boolean,"actualizado_en"?: string,"ans_id"?: string | null,"codigo"?: string,"creado_en"?: string,"creado_por"?: string | null,"formula"?: string | null,"frecuencia"?: string | null,"fuente"?: string,"id"?: string,"meta"?: number | null,"nombre": string,"organizacion_id": string,"responsable_id"?: string | null,"sentido"?: string | null,"servicio_id": string,"umbral_alerta"?: number | null,"unidad"?: string | null
                  }
                  Update: {
                    "activo"?: boolean,"actualizado_en"?: string,"ans_id"?: string | null,"codigo"?: string,"creado_en"?: string,"creado_por"?: string | null,"formula"?: string | null,"frecuencia"?: string | null,"fuente"?: string,"id"?: string,"meta"?: number | null,"nombre"?: string,"organizacion_id"?: string,"responsable_id"?: string | null,"sentido"?: string | null,"servicio_id"?: string,"umbral_alerta"?: number | null,"unidad"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "indicadores_ans_id_servicio_id_organizacion_id_fkey"
      columns: ["ans_id","servicio_id","organizacion_id"]
isOneToOne: false
      referencedRelation: "ans"
      referencedColumns: ["id","servicio_id","organizacion_id"]
    },{
      foreignKeyName: "indicadores_creado_por_fkey"
      columns: ["creado_por"]
isOneToOne: false
      referencedRelation: "usuarios"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "indicadores_responsable_id_fkey"
      columns: ["responsable_id"]
isOneToOne: false
      referencedRelation: "usuarios"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "indicadores_servicio_id_organizacion_id_fkey"
      columns: ["servicio_id","organizacion_id"]
isOneToOne: false
      referencedRelation: "servicios"
      referencedColumns: ["id","organizacion_id"]
    }
                  ]
                },"invitaciones": {
                  Row: {
                    "aceptada_en": string | null,"aceptada_por": string | null,"activo": boolean,"actualizado_en": string,"correo": string,"creado_en": string,"desde": string,"equipo_id": string | null,"estado": string,"hasta": string | null,"id": string,"invitado_por": string | null,"organizacion_id": string,"perfil": string,"servicio_id": string | null,"token_hash": string,"vence_en": string
                  }
                  ComputedFields: never
                  Insert: {
                    "aceptada_en"?: string | null,"aceptada_por"?: string | null,"activo"?: boolean,"actualizado_en"?: string,"correo": string,"creado_en"?: string,"desde"?: string,"equipo_id"?: string | null,"estado"?: string,"hasta"?: string | null,"id"?: string,"invitado_por"?: string | null,"organizacion_id": string,"perfil": string,"servicio_id"?: string | null,"token_hash": string,"vence_en"?: string
                  }
                  Update: {
                    "aceptada_en"?: string | null,"aceptada_por"?: string | null,"activo"?: boolean,"actualizado_en"?: string,"correo"?: string,"creado_en"?: string,"desde"?: string,"equipo_id"?: string | null,"estado"?: string,"hasta"?: string | null,"id"?: string,"invitado_por"?: string | null,"organizacion_id"?: string,"perfil"?: string,"servicio_id"?: string | null,"token_hash"?: string,"vence_en"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "invitaciones_aceptada_por_fkey"
      columns: ["aceptada_por"]
isOneToOne: false
      referencedRelation: "usuarios"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "invitaciones_equipo_id_servicio_id_fkey"
      columns: ["equipo_id","servicio_id"]
isOneToOne: false
      referencedRelation: "equipos"
      referencedColumns: ["id","servicio_id"]
    },{
      foreignKeyName: "invitaciones_invitado_por_fkey"
      columns: ["invitado_por"]
isOneToOne: false
      referencedRelation: "usuarios"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "invitaciones_organizacion_id_fkey"
      columns: ["organizacion_id"]
isOneToOne: false
      referencedRelation: "organizaciones"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "invitaciones_servicio_id_organizacion_id_fkey"
      columns: ["servicio_id","organizacion_id"]
isOneToOne: false
      referencedRelation: "servicios"
      referencedColumns: ["id","organizacion_id"]
    }
                  ]
                },"membresias": {
                  Row: {
                    "activo": boolean,"actualizado_en": string,"creado_en": string,"creado_por": string | null,"id": string,"organizacion_id": string,"usuario_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "activo"?: boolean,"actualizado_en"?: string,"creado_en"?: string,"creado_por"?: string | null,"id"?: string,"organizacion_id": string,"usuario_id": string
                  }
                  Update: {
                    "activo"?: boolean,"actualizado_en"?: string,"creado_en"?: string,"creado_por"?: string | null,"id"?: string,"organizacion_id"?: string,"usuario_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "membresias_creado_por_fkey"
      columns: ["creado_por"]
isOneToOne: false
      referencedRelation: "usuarios"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "membresias_organizacion_id_fkey"
      columns: ["organizacion_id"]
isOneToOne: false
      referencedRelation: "organizaciones"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "membresias_usuario_id_fkey"
      columns: ["usuario_id"]
isOneToOne: false
      referencedRelation: "usuarios"
      referencedColumns: ["id"]
    }
                  ]
                },"miembros": {
                  Row: {
                    "activo": boolean,"actualizado_en": string,"alias_herramienta": string | null,"coordinador_id": string | null,"creado_en": string,"creado_por": string | null,"equipo_id": string | null,"fecha_egreso": string | null,"fecha_ingreso": string,"id": string,"organizacion_id": string,"puesto_id": string | null,"servicio_id": string,"usuario_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "activo"?: boolean,"actualizado_en"?: string,"alias_herramienta"?: string | null,"coordinador_id"?: string | null,"creado_en"?: string,"creado_por"?: string | null,"equipo_id"?: string | null,"fecha_egreso"?: string | null,"fecha_ingreso"?: string,"id"?: string,"organizacion_id": string,"puesto_id"?: string | null,"servicio_id": string,"usuario_id": string
                  }
                  Update: {
                    "activo"?: boolean,"actualizado_en"?: string,"alias_herramienta"?: string | null,"coordinador_id"?: string | null,"creado_en"?: string,"creado_por"?: string | null,"equipo_id"?: string | null,"fecha_egreso"?: string | null,"fecha_ingreso"?: string,"id"?: string,"organizacion_id"?: string,"puesto_id"?: string | null,"servicio_id"?: string,"usuario_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "miembros_coordinador_id_fkey"
      columns: ["coordinador_id"]
isOneToOne: false
      referencedRelation: "usuarios"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "miembros_creado_por_fkey"
      columns: ["creado_por"]
isOneToOne: false
      referencedRelation: "usuarios"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "miembros_equipo_id_servicio_id_fkey"
      columns: ["equipo_id","servicio_id"]
isOneToOne: false
      referencedRelation: "equipos"
      referencedColumns: ["id","servicio_id"]
    },{
      foreignKeyName: "miembros_puesto_id_organizacion_id_fkey"
      columns: ["puesto_id","organizacion_id"]
isOneToOne: false
      referencedRelation: "puestos"
      referencedColumns: ["id","organizacion_id"]
    },{
      foreignKeyName: "miembros_servicio_id_organizacion_id_fkey"
      columns: ["servicio_id","organizacion_id"]
isOneToOne: false
      referencedRelation: "servicios"
      referencedColumns: ["id","organizacion_id"]
    },{
      foreignKeyName: "miembros_usuario_id_fkey"
      columns: ["usuario_id"]
isOneToOne: false
      referencedRelation: "usuarios"
      referencedColumns: ["id"]
    }
                  ]
                },"normas": {
                  Row: {
                    "activa": boolean,"actualizado_en": string,"codigo": string,"creado_en": string,"id": string,"nombre": string,"version": string
                  }
                  ComputedFields: never
                  Insert: {
                    "activa"?: boolean,"actualizado_en"?: string,"codigo": string,"creado_en"?: string,"id"?: string,"nombre": string,"version": string
                  }
                  Update: {
                    "activa"?: boolean,"actualizado_en"?: string,"codigo"?: string,"creado_en"?: string,"id"?: string,"nombre"?: string,"version"?: string
                  }
                  Relationships: [
                    
                  ]
                },"notificaciones": {
                  Row: {
                    "asunto": string,"canales": (string)[],"correo_destino": string | null,"correo_detalle": string | null,"correo_en": string | null,"correo_estado": string | null,"correo_intentos": number,"creado_en": string,"destino": string | null,"enviado_correo": boolean,"id": string,"leida": boolean,"leida_en": string | null,"organizacion_id": string,"ref_id": string | null,"texto": string,"tipo": string,"usuario_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "asunto": string,"canales"?: (string)[],"correo_destino"?: string | null,"correo_detalle"?: string | null,"correo_en"?: string | null,"correo_estado"?: string | null,"correo_intentos"?: number,"creado_en"?: string,"destino"?: string | null,"enviado_correo"?: boolean,"id"?: string,"leida"?: boolean,"leida_en"?: string | null,"organizacion_id": string,"ref_id"?: string | null,"texto": string,"tipo": string,"usuario_id": string
                  }
                  Update: {
                    "asunto"?: string,"canales"?: (string)[],"correo_destino"?: string | null,"correo_detalle"?: string | null,"correo_en"?: string | null,"correo_estado"?: string | null,"correo_intentos"?: number,"creado_en"?: string,"destino"?: string | null,"enviado_correo"?: boolean,"id"?: string,"leida"?: boolean,"leida_en"?: string | null,"organizacion_id"?: string,"ref_id"?: string | null,"texto"?: string,"tipo"?: string,"usuario_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "notificaciones_organizacion_id_fkey"
      columns: ["organizacion_id"]
isOneToOne: false
      referencedRelation: "organizaciones"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "notificaciones_usuario_id_fkey"
      columns: ["usuario_id"]
isOneToOne: false
      referencedRelation: "usuarios"
      referencedColumns: ["id"]
    }
                  ]
                },"obligaciones": {
                  Row: {
                    "activo": boolean,"actualizado_en": string,"codigo": string,"congelado": boolean,"creado_en": string,"creado_por": string | null,"descripcion": string,"documento_id": string | null,"frecuencia": string | null,"id": string,"organizacion_id": string,"referencia": string | null,"responsable_id": string | null,"servicio_id": string,"tipo_obligacion": string,"vigencia_desde": string | null,"vigencia_hasta": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "activo"?: boolean,"actualizado_en"?: string,"codigo"?: string,"congelado"?: boolean,"creado_en"?: string,"creado_por"?: string | null,"descripcion": string,"documento_id"?: string | null,"frecuencia"?: string | null,"id"?: string,"organizacion_id": string,"referencia"?: string | null,"responsable_id"?: string | null,"servicio_id": string,"tipo_obligacion": string,"vigencia_desde"?: string | null,"vigencia_hasta"?: string | null
                  }
                  Update: {
                    "activo"?: boolean,"actualizado_en"?: string,"codigo"?: string,"congelado"?: boolean,"creado_en"?: string,"creado_por"?: string | null,"descripcion"?: string,"documento_id"?: string | null,"frecuencia"?: string | null,"id"?: string,"organizacion_id"?: string,"referencia"?: string | null,"responsable_id"?: string | null,"servicio_id"?: string,"tipo_obligacion"?: string,"vigencia_desde"?: string | null,"vigencia_hasta"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "obligaciones_creado_por_fkey"
      columns: ["creado_por"]
isOneToOne: false
      referencedRelation: "usuarios"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "obligaciones_documento_id_servicio_id_organizacion_id_fkey"
      columns: ["documento_id","servicio_id","organizacion_id"]
isOneToOne: false
      referencedRelation: "documentos_contractuales"
      referencedColumns: ["id","servicio_id","organizacion_id"]
    },{
      foreignKeyName: "obligaciones_responsable_id_fkey"
      columns: ["responsable_id"]
isOneToOne: false
      referencedRelation: "usuarios"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "obligaciones_servicio_id_organizacion_id_fkey"
      columns: ["servicio_id","organizacion_id"]
isOneToOne: false
      referencedRelation: "servicios"
      referencedColumns: ["id","organizacion_id"]
    }
                  ]
                },"operadores_plataforma": {
                  Row: {
                    "activo": boolean,"creado_en": string,"usuario_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "activo"?: boolean,"creado_en"?: string,"usuario_id": string
                  }
                  Update: {
                    "activo"?: boolean,"creado_en"?: string,"usuario_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "operadores_plataforma_usuario_id_fkey"
      columns: ["usuario_id"]
isOneToOne: true
      referencedRelation: "usuarios"
      referencedColumns: ["id"]
    }
                  ]
                },"organizaciones": {
                  Row: {
                    "activo": boolean,"actualizado_en": string,"creado_en": string,"creado_por": string | null,"cuit": string | null,"id": string,"logo_url": string | null,"nombre": string,"plan": string,"zona_horaria": string
                  }
                  ComputedFields: never
                  Insert: {
                    "activo"?: boolean,"actualizado_en"?: string,"creado_en"?: string,"creado_por"?: string | null,"cuit"?: string | null,"id"?: string,"logo_url"?: string | null,"nombre": string,"plan"?: string,"zona_horaria"?: string
                  }
                  Update: {
                    "activo"?: boolean,"actualizado_en"?: string,"creado_en"?: string,"creado_por"?: string | null,"cuit"?: string | null,"id"?: string,"logo_url"?: string | null,"nombre"?: string,"plan"?: string,"zona_horaria"?: string
                  }
                  Relationships: [
                    
                  ]
                },"parametros": {
                  Row: {
                    "activo": boolean,"actualizado_en": string,"clave": string,"creado_en": string,"creado_por": string | null,"descripcion": string | null,"id": string,"organizacion_id": string | null,"servicio_id": string | null,"valor_num": number | null,"valor_texto": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "activo"?: boolean,"actualizado_en"?: string,"clave": string,"creado_en"?: string,"creado_por"?: string | null,"descripcion"?: string | null,"id"?: string,"organizacion_id"?: string | null,"servicio_id"?: string | null,"valor_num"?: number | null,"valor_texto"?: string | null
                  }
                  Update: {
                    "activo"?: boolean,"actualizado_en"?: string,"clave"?: string,"creado_en"?: string,"creado_por"?: string | null,"descripcion"?: string | null,"id"?: string,"organizacion_id"?: string | null,"servicio_id"?: string | null,"valor_num"?: number | null,"valor_texto"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "parametros_creado_por_fkey"
      columns: ["creado_por"]
isOneToOne: false
      referencedRelation: "usuarios"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "parametros_organizacion_id_fkey"
      columns: ["organizacion_id"]
isOneToOne: false
      referencedRelation: "organizaciones"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "parametros_servicio_id_organizacion_id_fkey"
      columns: ["servicio_id","organizacion_id"]
isOneToOne: false
      referencedRelation: "servicios"
      referencedColumns: ["id","organizacion_id"]
    }
                  ]
                },"perfil_permisos": {
                  Row: {
                    "activo": boolean,"actualizado_en": string,"creado_en": string,"id": string,"modulo": string,"organizacion_id": string | null,"perfil": string,"verbo": string
                  }
                  ComputedFields: never
                  Insert: {
                    "activo"?: boolean,"actualizado_en"?: string,"creado_en"?: string,"id"?: string,"modulo": string,"organizacion_id"?: string | null,"perfil": string,"verbo": string
                  }
                  Update: {
                    "activo"?: boolean,"actualizado_en"?: string,"creado_en"?: string,"id"?: string,"modulo"?: string,"organizacion_id"?: string | null,"perfil"?: string,"verbo"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "perfil_permisos_organizacion_id_fkey"
      columns: ["organizacion_id"]
isOneToOne: false
      referencedRelation: "organizaciones"
      referencedColumns: ["id"]
    }
                  ]
                },"plan_transicion": {
                  Row: {
                    "activo": boolean,"actualizado_en": string,"codigo": string,"creado_en": string,"creado_por": string | null,"descripcion": string | null,"estado": string,"fecha_limite": string | null,"id": string,"organizacion_id": string,"responsable_id": string | null,"servicio_id": string,"titulo": string
                  }
                  ComputedFields: never
                  Insert: {
                    "activo"?: boolean,"actualizado_en"?: string,"codigo"?: string,"creado_en"?: string,"creado_por"?: string | null,"descripcion"?: string | null,"estado"?: string,"fecha_limite"?: string | null,"id"?: string,"organizacion_id": string,"responsable_id"?: string | null,"servicio_id": string,"titulo": string
                  }
                  Update: {
                    "activo"?: boolean,"actualizado_en"?: string,"codigo"?: string,"creado_en"?: string,"creado_por"?: string | null,"descripcion"?: string | null,"estado"?: string,"fecha_limite"?: string | null,"id"?: string,"organizacion_id"?: string,"responsable_id"?: string | null,"servicio_id"?: string,"titulo"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "plan_transicion_creado_por_fkey"
      columns: ["creado_por"]
isOneToOne: false
      referencedRelation: "usuarios"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "plan_transicion_responsable_id_fkey"
      columns: ["responsable_id"]
isOneToOne: false
      referencedRelation: "usuarios"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "plan_transicion_servicio_id_organizacion_id_fkey"
      columns: ["servicio_id","organizacion_id"]
isOneToOne: false
      referencedRelation: "servicios"
      referencedColumns: ["id","organizacion_id"]
    }
                  ]
                },"plantillas_aviso": {
                  Row: {
                    "activo": boolean,"actualizado_en": string,"asunto": string,"canales": (string)[],"creado_en": string,"cuerpo": string,"dias_antes": number | null,"id": string,"organizacion_id": string | null,"tipo": string
                  }
                  ComputedFields: never
                  Insert: {
                    "activo"?: boolean,"actualizado_en"?: string,"asunto": string,"canales"?: (string)[],"creado_en"?: string,"cuerpo": string,"dias_antes"?: number | null,"id"?: string,"organizacion_id"?: string | null,"tipo": string
                  }
                  Update: {
                    "activo"?: boolean,"actualizado_en"?: string,"asunto"?: string,"canales"?: (string)[],"creado_en"?: string,"cuerpo"?: string,"dias_antes"?: number | null,"id"?: string,"organizacion_id"?: string | null,"tipo"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "plantillas_aviso_organizacion_id_fkey"
      columns: ["organizacion_id"]
isOneToOne: false
      referencedRelation: "organizaciones"
      referencedColumns: ["id"]
    }
                  ]
                },"puesto_competencias": {
                  Row: {
                    "activo": boolean,"actualizado_en": string,"competencia_id": string,"creado_en": string,"creado_por": string | null,"critica": boolean,"id": string,"nivel_requerido": number,"organizacion_id": string,"puesto_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "activo"?: boolean,"actualizado_en"?: string,"competencia_id": string,"creado_en"?: string,"creado_por"?: string | null,"critica"?: boolean,"id"?: string,"nivel_requerido": number,"organizacion_id": string,"puesto_id": string
                  }
                  Update: {
                    "activo"?: boolean,"actualizado_en"?: string,"competencia_id"?: string,"creado_en"?: string,"creado_por"?: string | null,"critica"?: boolean,"id"?: string,"nivel_requerido"?: number,"organizacion_id"?: string,"puesto_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "puesto_competencias_competencia_id_organizacion_id_fkey"
      columns: ["competencia_id","organizacion_id"]
isOneToOne: false
      referencedRelation: "competencias"
      referencedColumns: ["id","organizacion_id"]
    },{
      foreignKeyName: "puesto_competencias_creado_por_fkey"
      columns: ["creado_por"]
isOneToOne: false
      referencedRelation: "usuarios"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "puesto_competencias_puesto_id_organizacion_id_fkey"
      columns: ["puesto_id","organizacion_id"]
isOneToOne: false
      referencedRelation: "puestos"
      referencedColumns: ["id","organizacion_id"]
    }
                  ]
                },"puestos": {
                  Row: {
                    "activo": boolean,"actualizado_en": string,"creado_en": string,"creado_por": string | null,"id": string,"mision": string | null,"nombre": string,"organizacion_id": string,"responsabilidades": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "activo"?: boolean,"actualizado_en"?: string,"creado_en"?: string,"creado_por"?: string | null,"id"?: string,"mision"?: string | null,"nombre": string,"organizacion_id": string,"responsabilidades"?: string | null
                  }
                  Update: {
                    "activo"?: boolean,"actualizado_en"?: string,"creado_en"?: string,"creado_por"?: string | null,"id"?: string,"mision"?: string | null,"nombre"?: string,"organizacion_id"?: string,"responsabilidades"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "puestos_creado_por_fkey"
      columns: ["creado_por"]
isOneToOne: false
      referencedRelation: "usuarios"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "puestos_organizacion_id_fkey"
      columns: ["organizacion_id"]
isOneToOne: false
      referencedRelation: "organizaciones"
      referencedColumns: ["id"]
    }
                  ]
                },"requisito_aplicabilidad": {
                  Row: {
                    "activo": boolean,"actualizado_en": string,"aplica": boolean,"creado_en": string,"creado_por": string | null,"id": string,"justificacion": string | null,"organizacion_id": string,"requisito_id": string,"servicio_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "activo"?: boolean,"actualizado_en"?: string,"aplica"?: boolean,"creado_en"?: string,"creado_por"?: string | null,"id"?: string,"justificacion"?: string | null,"organizacion_id": string,"requisito_id": string,"servicio_id": string
                  }
                  Update: {
                    "activo"?: boolean,"actualizado_en"?: string,"aplica"?: boolean,"creado_en"?: string,"creado_por"?: string | null,"id"?: string,"justificacion"?: string | null,"organizacion_id"?: string,"requisito_id"?: string,"servicio_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "requisito_aplicabilidad_creado_por_fkey"
      columns: ["creado_por"]
isOneToOne: false
      referencedRelation: "usuarios"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "requisito_aplicabilidad_requisito_id_fkey"
      columns: ["requisito_id"]
isOneToOne: false
      referencedRelation: "requisitos"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "requisito_aplicabilidad_servicio_id_organizacion_id_fkey"
      columns: ["servicio_id","organizacion_id"]
isOneToOne: false
      referencedRelation: "servicios"
      referencedColumns: ["id","organizacion_id"]
    }
                  ]
                },"requisitos": {
                  Row: {
                    "activo": boolean,"actualizado_en": string,"clausula": string,"creado_en": string,"evidencia_esperada": string | null,"id": string,"norma_id": string,"orden": number,"resumen": string,"titulo": string
                  }
                  ComputedFields: never
                  Insert: {
                    "activo"?: boolean,"actualizado_en"?: string,"clausula": string,"creado_en"?: string,"evidencia_esperada"?: string | null,"id"?: string,"norma_id": string,"orden": number,"resumen": string,"titulo": string
                  }
                  Update: {
                    "activo"?: boolean,"actualizado_en"?: string,"clausula"?: string,"creado_en"?: string,"evidencia_esperada"?: string | null,"id"?: string,"norma_id"?: string,"orden"?: number,"resumen"?: string,"titulo"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "requisitos_norma_id_fkey"
      columns: ["norma_id"]
isOneToOne: false
      referencedRelation: "normas"
      referencedColumns: ["id"]
    }
                  ]
                },"requisitos_dotacion": {
                  Row: {
                    "activo": boolean,"actualizado_en": string,"cantidad": number,"certificacion_exigida": string | null,"congelado": boolean,"creado_en": string,"creado_por": string | null,"id": string,"obligacion_id": string,"organizacion_id": string,"puesto_id": string | null,"puesto_nombre": string,"servicio_id": string,"turno": string | null,"turno_id": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "activo"?: boolean,"actualizado_en"?: string,"cantidad": number,"certificacion_exigida"?: string | null,"congelado"?: boolean,"creado_en"?: string,"creado_por"?: string | null,"id"?: string,"obligacion_id": string,"organizacion_id": string,"puesto_id"?: string | null,"puesto_nombre": string,"servicio_id": string,"turno"?: string | null,"turno_id"?: string | null
                  }
                  Update: {
                    "activo"?: boolean,"actualizado_en"?: string,"cantidad"?: number,"certificacion_exigida"?: string | null,"congelado"?: boolean,"creado_en"?: string,"creado_por"?: string | null,"id"?: string,"obligacion_id"?: string,"organizacion_id"?: string,"puesto_id"?: string | null,"puesto_nombre"?: string,"servicio_id"?: string,"turno"?: string | null,"turno_id"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "requisitos_dotacion_creado_por_fkey"
      columns: ["creado_por"]
isOneToOne: false
      referencedRelation: "usuarios"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "requisitos_dotacion_obligacion_id_servicio_id_organizacion_fkey"
      columns: ["obligacion_id","servicio_id","organizacion_id"]
isOneToOne: false
      referencedRelation: "obligaciones"
      referencedColumns: ["id","servicio_id","organizacion_id"]
    },{
      foreignKeyName: "requisitos_dotacion_puesto_id_organizacion_id_fkey"
      columns: ["puesto_id","organizacion_id"]
isOneToOne: false
      referencedRelation: "puestos"
      referencedColumns: ["id","organizacion_id"]
    },{
      foreignKeyName: "requisitos_dotacion_turno_id_servicio_id_fkey"
      columns: ["turno_id","servicio_id"]
isOneToOne: false
      referencedRelation: "turnos"
      referencedColumns: ["id","servicio_id"]
    }
                  ]
                },"servicio_normas": {
                  Row: {
                    "activo": boolean,"actualizado_en": string,"creado_en": string,"creado_por": string | null,"id": string,"norma_id": string,"organizacion_id": string,"servicio_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "activo"?: boolean,"actualizado_en"?: string,"creado_en"?: string,"creado_por"?: string | null,"id"?: string,"norma_id": string,"organizacion_id": string,"servicio_id": string
                  }
                  Update: {
                    "activo"?: boolean,"actualizado_en"?: string,"creado_en"?: string,"creado_por"?: string | null,"id"?: string,"norma_id"?: string,"organizacion_id"?: string,"servicio_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "servicio_normas_creado_por_fkey"
      columns: ["creado_por"]
isOneToOne: false
      referencedRelation: "usuarios"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "servicio_normas_norma_id_fkey"
      columns: ["norma_id"]
isOneToOne: false
      referencedRelation: "normas"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "servicio_normas_servicio_id_organizacion_id_fkey"
      columns: ["servicio_id","organizacion_id"]
isOneToOne: false
      referencedRelation: "servicios"
      referencedColumns: ["id","organizacion_id"]
    }
                  ]
                },"servicios": {
                  Row: {
                    "activo": boolean,"actualizado_en": string,"cliente_area": string | null,"cliente_nombre": string,"codigo": string,"creado_en": string,"creado_por": string | null,"estado": string,"fecha_fin": string | null,"fecha_inicio": string | null,"id": string,"nombre": string,"organizacion_id": string,"pm_id": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "activo"?: boolean,"actualizado_en"?: string,"cliente_area"?: string | null,"cliente_nombre": string,"codigo"?: string,"creado_en"?: string,"creado_por"?: string | null,"estado"?: string,"fecha_fin"?: string | null,"fecha_inicio"?: string | null,"id"?: string,"nombre": string,"organizacion_id": string,"pm_id"?: string | null
                  }
                  Update: {
                    "activo"?: boolean,"actualizado_en"?: string,"cliente_area"?: string | null,"cliente_nombre"?: string,"codigo"?: string,"creado_en"?: string,"creado_por"?: string | null,"estado"?: string,"fecha_fin"?: string | null,"fecha_inicio"?: string | null,"id"?: string,"nombre"?: string,"organizacion_id"?: string,"pm_id"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "servicios_creado_por_fkey"
      columns: ["creado_por"]
isOneToOne: false
      referencedRelation: "usuarios"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "servicios_organizacion_id_fkey"
      columns: ["organizacion_id"]
isOneToOne: false
      referencedRelation: "organizaciones"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "servicios_pm_id_fkey"
      columns: ["pm_id"]
isOneToOne: false
      referencedRelation: "usuarios"
      referencedColumns: ["id"]
    }
                  ]
                },"tareas": {
                  Row: {
                    "accion_id": string,"activo": boolean,"actualizado_en": string,"avance": number,"creado_en": string,"creado_por": string | null,"descripcion": string | null,"estado": string,"fecha_hecha": string | null,"fecha_limite": string | null,"id": string,"organizacion_id": string,"responsable_id": string | null,"ronda": number,"servicio_id": string,"titulo": string
                  }
                  ComputedFields: never
                  Insert: {
                    "accion_id": string,"activo"?: boolean,"actualizado_en"?: string,"avance"?: number,"creado_en"?: string,"creado_por"?: string | null,"descripcion"?: string | null,"estado"?: string,"fecha_hecha"?: string | null,"fecha_limite"?: string | null,"id"?: string,"organizacion_id": string,"responsable_id"?: string | null,"ronda"?: number,"servicio_id": string,"titulo": string
                  }
                  Update: {
                    "accion_id"?: string,"activo"?: boolean,"actualizado_en"?: string,"avance"?: number,"creado_en"?: string,"creado_por"?: string | null,"descripcion"?: string | null,"estado"?: string,"fecha_hecha"?: string | null,"fecha_limite"?: string | null,"id"?: string,"organizacion_id"?: string,"responsable_id"?: string | null,"ronda"?: number,"servicio_id"?: string,"titulo"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "tareas_accion_id_organizacion_id_fkey"
      columns: ["accion_id","organizacion_id"]
isOneToOne: false
      referencedRelation: "acciones"
      referencedColumns: ["id","organizacion_id"]
    },{
      foreignKeyName: "tareas_accion_id_organizacion_id_fkey"
      columns: ["accion_id","organizacion_id"]
isOneToOne: false
      referencedRelation: "v_acciones"
      referencedColumns: ["id","organizacion_id"]
    },{
      foreignKeyName: "tareas_creado_por_fkey"
      columns: ["creado_por"]
isOneToOne: false
      referencedRelation: "usuarios"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "tareas_responsable_id_fkey"
      columns: ["responsable_id"]
isOneToOne: false
      referencedRelation: "usuarios"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "tareas_servicio_id_organizacion_id_fkey"
      columns: ["servicio_id","organizacion_id"]
isOneToOne: false
      referencedRelation: "servicios"
      referencedColumns: ["id","organizacion_id"]
    }
                  ]
                },"turnos": {
                  Row: {
                    "activo": boolean,"actualizado_en": string,"creado_en": string,"creado_por": string | null,"dias": (number)[],"hora_desde": string,"hora_hasta": string,"id": string,"nombre": string,"organizacion_id": string,"servicio_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "activo"?: boolean,"actualizado_en"?: string,"creado_en"?: string,"creado_por"?: string | null,"dias": (number)[],"hora_desde": string,"hora_hasta": string,"id"?: string,"nombre": string,"organizacion_id": string,"servicio_id": string
                  }
                  Update: {
                    "activo"?: boolean,"actualizado_en"?: string,"creado_en"?: string,"creado_por"?: string | null,"dias"?: (number)[],"hora_desde"?: string,"hora_hasta"?: string,"id"?: string,"nombre"?: string,"organizacion_id"?: string,"servicio_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "turnos_creado_por_fkey"
      columns: ["creado_por"]
isOneToOne: false
      referencedRelation: "usuarios"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "turnos_servicio_id_organizacion_id_fkey"
      columns: ["servicio_id","organizacion_id"]
isOneToOne: false
      referencedRelation: "servicios"
      referencedColumns: ["id","organizacion_id"]
    }
                  ]
                },"usuarios": {
                  Row: {
                    "activo": boolean,"actualizado_en": string,"avatar_url": string | null,"correo": string,"creado_en": string,"id": string,"nombre": string,"telefono": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "activo"?: boolean,"actualizado_en"?: string,"avatar_url"?: string | null,"correo": string,"creado_en"?: string,"id": string,"nombre"?: string,"telefono"?: string | null
                  }
                  Update: {
                    "activo"?: boolean,"actualizado_en"?: string,"avatar_url"?: string | null,"correo"?: string,"creado_en"?: string,"id"?: string,"nombre"?: string,"telefono"?: string | null
                  }
                  Relationships: [
                    
                  ]
                }
          }
          Views: {
            "v_acciones": {
                  Row: {
                    "activo": boolean,"actualizado_en": string,"analisis": NonNullable<Json>,"avance": number | null,"causa_raiz": string | null,"cerrada_en": string | null,"codigo": string,"contencion": string | null,"creado_en": string,"creado_por": string | null,"descripcion": string,"eficaz": boolean | null,"estado": string,"fecha_plan": string | null,"fecha_verificacion": string | null,"id": string,"metodo_analisis": string | null,"metodo_verificacion": string | null,"motivo_cancelacion": string | null,"organizacion_id": string,"origen": string,"origen_id": string | null,"pdf_adjunto_id": string | null,"proximo_vencimiento": string | null,"responsable_id": string | null,"responsable_nombre": string | null,"ronda": number,"servicio_id": string,"tareas_hechas": number | null,"tareas_total": number | null,"tipo_accion": string,"titulo": string,"vencida": boolean | null,"verificado_en": string | null,"verificador_id": string | null,"verificador_nombre": string | null
                  }
                  ComputedFields: never
                  Relationships: [
                    {
      foreignKeyName: "acciones_creado_por_fkey"
      columns: ["creado_por"]
isOneToOne: false
      referencedRelation: "usuarios"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "acciones_pdf_adjunto_id_fkey"
      columns: ["pdf_adjunto_id"]
isOneToOne: false
      referencedRelation: "adjuntos"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "acciones_responsable_id_fkey"
      columns: ["responsable_id"]
isOneToOne: false
      referencedRelation: "usuarios"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "acciones_servicio_id_organizacion_id_fkey"
      columns: ["servicio_id","organizacion_id"]
isOneToOne: false
      referencedRelation: "servicios"
      referencedColumns: ["id","organizacion_id"]
    },{
      foreignKeyName: "acciones_verificador_id_fkey"
      columns: ["verificador_id"]
isOneToOne: false
      referencedRelation: "usuarios"
      referencedColumns: ["id"]
    }
                  ]
                },"v_certificaciones": {
                  Row: {
                    "activo": boolean,"actualizado_en": string,"creado_en": string,"creado_por": string | null,"emisor": string | null,"estado": string | null,"fecha": string | null,"id": string,"nombre": string,"organizacion_id": string,"usuario_id": string,"vence": string | null
                  }
                  ComputedFields: never
                  Insert: {
                           "activo"?: boolean | null,"actualizado_en"?: string | null,"creado_en"?: string | null,"creado_por"?: string | null,"emisor"?: string | null,"estado"?: never,"fecha"?: string | null,"id"?: string | null,"nombre"?: string | null,"organizacion_id"?: string | null,"usuario_id"?: string | null,"vence"?: string | null
                         }
                        Update: {
                           "activo"?: boolean | null,"actualizado_en"?: string | null,"creado_en"?: string | null,"creado_por"?: string | null,"emisor"?: string | null,"estado"?: never,"fecha"?: string | null,"id"?: string | null,"nombre"?: string | null,"organizacion_id"?: string | null,"usuario_id"?: string | null,"vence"?: string | null
                         }
                        Relationships: [
                    {
      foreignKeyName: "certificaciones_persona_creado_por_fkey"
      columns: ["creado_por"]
isOneToOne: false
      referencedRelation: "usuarios"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "certificaciones_persona_organizacion_id_fkey"
      columns: ["organizacion_id"]
isOneToOne: false
      referencedRelation: "organizaciones"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "certificaciones_persona_usuario_id_fkey"
      columns: ["usuario_id"]
isOneToOne: false
      referencedRelation: "usuarios"
      referencedColumns: ["id"]
    }
                  ]
                },"v_dotacion": {
                  Row: {
                    "exigida": number | null,"faltante": number | null,"organizacion_id": string | null,"puesto_id": string | null,"puesto_nombre": string | null,"real": number | null,"servicio_id": string | null,"turno_id": string | null,"turno_nombre": string | null
                  }
                  ComputedFields: never
                  Relationships: [
                    
                  ]
                },"v_tareas": {
                  Row: {
                    "accion_id": string,"activo": boolean,"actualizado_en": string,"avance": number,"creado_en": string,"creado_por": string | null,"descripcion": string | null,"estado": string,"fecha_hecha": string | null,"fecha_limite": string | null,"id": string,"organizacion_id": string,"responsable_id": string | null,"responsable_nombre": string | null,"ronda": number,"servicio_id": string,"titulo": string,"vencida": boolean | null
                  }
                  ComputedFields: never
                  Insert: {
                           "accion_id"?: string | null,"activo"?: boolean | null,"actualizado_en"?: string | null,"avance"?: number | null,"creado_en"?: string | null,"creado_por"?: string | null,"descripcion"?: string | null,"estado"?: string | null,"fecha_hecha"?: string | null,"fecha_limite"?: string | null,"id"?: string | null,"organizacion_id"?: string | null,"responsable_id"?: string | null,"responsable_nombre"?: never,"ronda"?: number | null,"servicio_id"?: string | null,"titulo"?: string | null,"vencida"?: never
                         }
                        Update: {
                           "accion_id"?: string | null,"activo"?: boolean | null,"actualizado_en"?: string | null,"avance"?: number | null,"creado_en"?: string | null,"creado_por"?: string | null,"descripcion"?: string | null,"estado"?: string | null,"fecha_hecha"?: string | null,"fecha_limite"?: string | null,"id"?: string | null,"organizacion_id"?: string | null,"responsable_id"?: string | null,"responsable_nombre"?: never,"ronda"?: number | null,"servicio_id"?: string | null,"titulo"?: string | null,"vencida"?: never
                         }
                        Relationships: [
                    {
      foreignKeyName: "tareas_accion_id_organizacion_id_fkey"
      columns: ["accion_id","organizacion_id"]
isOneToOne: false
      referencedRelation: "acciones"
      referencedColumns: ["id","organizacion_id"]
    },{
      foreignKeyName: "tareas_accion_id_organizacion_id_fkey"
      columns: ["accion_id","organizacion_id"]
isOneToOne: false
      referencedRelation: "v_acciones"
      referencedColumns: ["id","organizacion_id"]
    },{
      foreignKeyName: "tareas_creado_por_fkey"
      columns: ["creado_por"]
isOneToOne: false
      referencedRelation: "usuarios"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "tareas_responsable_id_fkey"
      columns: ["responsable_id"]
isOneToOne: false
      referencedRelation: "usuarios"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "tareas_servicio_id_organizacion_id_fkey"
      columns: ["servicio_id","organizacion_id"]
isOneToOne: false
      referencedRelation: "servicios"
      referencedColumns: ["id","organizacion_id"]
    }
                  ]
                }
          }
          Functions: {
            [_ in never]: never
          }
          Enums: {
            [_ in never]: never
          }
          CompositeTypes: {
            [_ in never]: never
          }
        }
}

type DatabaseWithoutInternals = Omit<Database, '__InternalSupabase'>

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
  ? (DefaultSchema["Tables"] & DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
      Row: infer R
    }
    ? R
    : never
  : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
  ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
      Insert: infer I
    }
    ? I
    : never
  : never

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
  ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
      Update: infer U
    }
    ? U
    : never
  : never

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    | keyof DefaultSchema["Enums"]
    | { schema: keyof DatabaseWithoutInternals },
  EnumName extends DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never = never
> = DefaultSchemaEnumNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
  ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
  : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never = never
> = PublicCompositeTypeNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
  ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
  : never

export const Constants = {
  "app": {
          Enums: {
            
          }
        },"graphql_public": {
          Enums: {
            
          }
        },"public": {
          Enums: {
            
          }
        }
} as const
