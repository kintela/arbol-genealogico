
export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[]

export type Database = {
  
  "public": {
          Tables: {
            "arboles": {
                  Row: {
                    "creado_en": string,"id": string,"nombre": string,"propietario_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "creado_en"?: string,"id"?: string,"nombre": string,"propietario_id": string
                  }
                  Update: {
                    "creado_en"?: string,"id"?: string,"nombre"?: string,"propietario_id"?: string
                  }
                  Relationships: [
                    
                  ]
                },"filiaciones": {
                  Row: {
                    "arbol_id": string,"creada_en": string,"hijo_id": string,"progenitor_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "arbol_id": string,"creada_en"?: string,"hijo_id": string,"progenitor_id": string
                  }
                  Update: {
                    "arbol_id"?: string,"creada_en"?: string,"hijo_id"?: string,"progenitor_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "filiaciones_arbol_id_fkey"
      columns: ["arbol_id"]
isOneToOne: false
      referencedRelation: "arboles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "filiaciones_arbol_id_hijo_id_fkey"
      columns: ["arbol_id","hijo_id"]
isOneToOne: false
      referencedRelation: "personas"
      referencedColumns: ["arbol_id","id"]
    },{
      foreignKeyName: "filiaciones_arbol_id_progenitor_id_fkey"
      columns: ["arbol_id","progenitor_id"]
isOneToOne: false
      referencedRelation: "personas"
      referencedColumns: ["arbol_id","id"]
    }
                  ]
                },"miembros": {
                  Row: {
                    "arbol_id": string,"rol": string,"usuario_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "arbol_id": string,"rol": string,"usuario_id": string
                  }
                  Update: {
                    "arbol_id"?: string,"rol"?: string,"usuario_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "miembros_arbol_id_fkey"
      columns: ["arbol_id"]
isOneToOne: false
      referencedRelation: "arboles"
      referencedColumns: ["id"]
    }
                  ]
                },"parejas": {
                  Row: {
                    "arbol_id": string,"creada_en": string,"fin": string | null,"id": string,"inicio": string | null,"persona_a_id": string,"persona_b_id": string,"tipo": string
                  }
                  ComputedFields: never
                  Insert: {
                    "arbol_id": string,"creada_en"?: string,"fin"?: string | null,"id"?: string,"inicio"?: string | null,"persona_a_id": string,"persona_b_id": string,"tipo": string
                  }
                  Update: {
                    "arbol_id"?: string,"creada_en"?: string,"fin"?: string | null,"id"?: string,"inicio"?: string | null,"persona_a_id"?: string,"persona_b_id"?: string,"tipo"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "parejas_arbol_id_fkey"
      columns: ["arbol_id"]
isOneToOne: false
      referencedRelation: "arboles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "parejas_arbol_id_persona_a_id_fkey"
      columns: ["arbol_id","persona_a_id"]
isOneToOne: false
      referencedRelation: "personas"
      referencedColumns: ["arbol_id","id"]
    },{
      foreignKeyName: "parejas_arbol_id_persona_b_id_fkey"
      columns: ["arbol_id","persona_b_id"]
isOneToOne: false
      referencedRelation: "personas"
      referencedColumns: ["arbol_id","id"]
    }
                  ]
                },"personas": {
                  Row: {
                    "apellidos": string,"arbol_id": string,"creada_en": string,"defuncion": string | null,"id": string,"nacimiento": string | null,"nombre": string
                  }
                  ComputedFields: never
                  Insert: {
                    "apellidos"?: string,"arbol_id": string,"creada_en"?: string,"defuncion"?: string | null,"id"?: string,"nacimiento"?: string | null,"nombre": string
                  }
                  Update: {
                    "apellidos"?: string,"arbol_id"?: string,"creada_en"?: string,"defuncion"?: string | null,"id"?: string,"nacimiento"?: string | null,"nombre"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "personas_arbol_id_fkey"
      columns: ["arbol_id"]
isOneToOne: false
      referencedRelation: "arboles"
      referencedColumns: ["id"]
    }
                  ]
                }
          }
          Views: {
            [_ in never]: never
          }
          Functions: {
            "con_enlace_vigente":
{ Args: { "email": string }; Returns: boolean
                           },
"crear_arbol":
{ Args: { "nombre": string }; Returns: string
                           },
"enlace_vigente":
{ Args: { "codigo": string }; Returns: boolean
                           },
"estado_para_enlace":
{ Args: { "email": string }; Returns: string
                           },
"limite_arboles_propios":
{ Args: Record<PropertyKey, never>; Returns: number
                           },
"mi_cuenta_completa":
{ Args: Record<PropertyKey, never>; Returns: boolean
                           },
"tipo_de_enlace":
{ Args: { "codigo": string }; Returns: string
                           }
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
  "public": {
          Enums: {
            
          }
        }
} as const
