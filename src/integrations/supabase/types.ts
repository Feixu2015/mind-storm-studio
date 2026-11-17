export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export type Database = {
  // Allows to automatically instantiate createClient with right options
  // instead of createClient<Database, { PostgrestVersion: 'XX' }>(URL, KEY)
  __InternalSupabase: {
    PostgrestVersion: "14.17"
  }
  public: {
    Tables: {
      blueprint_conversations: {
        Row: {
          blueprint_id: string
          conversation_id: string
          created_at: string
          id: string
        }
        Insert: {
          blueprint_id: string
          conversation_id: string
          created_at?: string
          id?: string
        }
        Update: {
          blueprint_id?: string
          conversation_id?: string
          created_at?: string
          id?: string
        }
        Relationships: [
          {
            foreignKeyName: "blueprint_conversations_blueprint_id_fkey"
            columns: ["blueprint_id"]
            isOneToOne: false
            referencedRelation: "blueprints"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "blueprint_conversations_conversation_id_fkey"
            columns: ["conversation_id"]
            isOneToOne: false
            referencedRelation: "conversations"
            referencedColumns: ["id"]
          },
        ]
      }
      blueprint_sources: {
        Row: {
          blueprint_id: string
          conversation_id: string
          created_at: string
          id: string
          node_id: string | null
        }
        Insert: {
          blueprint_id: string
          conversation_id: string
          created_at?: string
          id?: string
          node_id?: string | null
        }
        Update: {
          blueprint_id?: string
          conversation_id?: string
          created_at?: string
          id?: string
          node_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "blueprint_sources_blueprint_id_fkey"
            columns: ["blueprint_id"]
            isOneToOne: false
            referencedRelation: "blueprints"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "blueprint_sources_conversation_id_fkey"
            columns: ["conversation_id"]
            isOneToOne: false
            referencedRelation: "conversations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "blueprint_sources_node_id_fkey"
            columns: ["node_id"]
            isOneToOne: false
            referencedRelation: "conversation_nodes"
            referencedColumns: ["id"]
          },
        ]
      }
      blueprint_tasks: {
        Row: {
          auto_advance: boolean
          blueprint_id: string
          completed_at: string | null
          created_at: string
          depends_on: string | null
          description: string
          id: string
          output: string
          phase: string
          sort_order: number
          status: string
          title: string
        }
        Insert: {
          auto_advance?: boolean
          blueprint_id: string
          completed_at?: string | null
          created_at?: string
          depends_on?: string | null
          description?: string
          id?: string
          output?: string
          phase?: string
          sort_order?: number
          status?: string
          title?: string
        }
        Update: {
          auto_advance?: boolean
          blueprint_id?: string
          completed_at?: string | null
          created_at?: string
          depends_on?: string | null
          description?: string
          id?: string
          output?: string
          phase?: string
          sort_order?: number
          status?: string
          title?: string
        }
        Relationships: [
          {
            foreignKeyName: "blueprint_tasks_blueprint_id_fkey"
            columns: ["blueprint_id"]
            isOneToOne: false
            referencedRelation: "blueprints"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "blueprint_tasks_depends_on_fkey"
            columns: ["depends_on"]
            isOneToOne: false
            referencedRelation: "blueprint_tasks"
            referencedColumns: ["id"]
          },
        ]
      }
      blueprints: {
        Row: {
          action_guide: string
          ai_review_broad: string
          ai_review_local: string
          ai_summary: string
          concepts: string
          created_at: string
          external_conditions: string
          id: string
          intent: string
          internal_conditions: string
          result_evaluation: string
          significance: string
          status: string
          title: string
          updated_at: string
        }
        Insert: {
          action_guide?: string
          ai_review_broad?: string
          ai_review_local?: string
          ai_summary?: string
          concepts?: string
          created_at?: string
          external_conditions?: string
          id?: string
          intent?: string
          internal_conditions?: string
          result_evaluation?: string
          significance?: string
          status?: string
          title?: string
          updated_at?: string
        }
        Update: {
          action_guide?: string
          ai_review_broad?: string
          ai_review_local?: string
          ai_summary?: string
          concepts?: string
          created_at?: string
          external_conditions?: string
          id?: string
          intent?: string
          internal_conditions?: string
          result_evaluation?: string
          significance?: string
          status?: string
          title?: string
          updated_at?: string
        }
        Relationships: []
      }
      conversation_insights: {
        Row: {
          conversation_id: string
          created_at: string
          error: string
          hexagon: Json
          id: string
          recommendation: Json
          related: Json
          status: string
          summary: string
          updated_at: string
        }
        Insert: {
          conversation_id: string
          created_at?: string
          error?: string
          hexagon?: Json
          id?: string
          recommendation?: Json
          related?: Json
          status?: string
          summary?: string
          updated_at?: string
        }
        Update: {
          conversation_id?: string
          created_at?: string
          error?: string
          hexagon?: Json
          id?: string
          recommendation?: Json
          related?: Json
          status?: string
          summary?: string
          updated_at?: string
        }
        Relationships: []
      }
      conversation_nodes: {
        Row: {
          compressed_context: string | null
          context_compressed_at: string | null
          conversation_id: string
          created_at: string
          deleted_at: string | null
          id: string
          original_message_count: number | null
          parent_node_id: string | null
          title: string
          updated_at: string | null
        }
        Insert: {
          compressed_context?: string | null
          context_compressed_at?: string | null
          conversation_id: string
          created_at?: string
          deleted_at?: string | null
          id?: string
          original_message_count?: number | null
          parent_node_id?: string | null
          title?: string
          updated_at?: string | null
        }
        Update: {
          compressed_context?: string | null
          context_compressed_at?: string | null
          conversation_id?: string
          created_at?: string
          deleted_at?: string | null
          id?: string
          original_message_count?: number | null
          parent_node_id?: string | null
          title?: string
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "conversation_nodes_conversation_id_fkey"
            columns: ["conversation_id"]
            isOneToOne: false
            referencedRelation: "conversations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "conversation_nodes_parent_node_id_fkey"
            columns: ["parent_node_id"]
            isOneToOne: false
            referencedRelation: "conversation_nodes"
            referencedColumns: ["id"]
          },
        ]
      }
      conversation_topics: {
        Row: {
          conversation_id: string
          created_at: string
          id: string
          topic_id: string
        }
        Insert: {
          conversation_id: string
          created_at?: string
          id?: string
          topic_id: string
        }
        Update: {
          conversation_id?: string
          created_at?: string
          id?: string
          topic_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "conversation_topics_conversation_id_fkey"
            columns: ["conversation_id"]
            isOneToOne: false
            referencedRelation: "conversations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "conversation_topics_topic_id_fkey"
            columns: ["topic_id"]
            isOneToOne: false
            referencedRelation: "knowledge_topics"
            referencedColumns: ["id"]
          },
        ]
      }
      conversations: {
        Row: {
          created_at: string
          deleted_at: string | null
          id: string
          system_prompt_template_id: string | null
          title: string
          updated_at: string
        }
        Insert: {
          created_at?: string
          deleted_at?: string | null
          id?: string
          system_prompt_template_id?: string | null
          title?: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          deleted_at?: string | null
          id?: string
          system_prompt_template_id?: string | null
          title?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "conversations_system_prompt_template_id_fkey"
            columns: ["system_prompt_template_id"]
            isOneToOne: false
            referencedRelation: "system_prompt_templates"
            referencedColumns: ["id"]
          },
        ]
      }
      hexagon_dimension_config: {
        Row: {
          created_at: string
          dimensions: Json
          id: string
          is_singleton: boolean
          updated_at: string
        }
        Insert: {
          created_at?: string
          dimensions?: Json
          id?: string
          is_singleton?: boolean
          updated_at?: string
        }
        Update: {
          created_at?: string
          dimensions?: Json
          id?: string
          is_singleton?: boolean
          updated_at?: string
        }
        Relationships: []
      }
      knowledge_topics: {
        Row: {
          color: string
          created_at: string
          id: string
          label: string
          weight: number
        }
        Insert: {
          color?: string
          created_at?: string
          id?: string
          label: string
          weight?: number
        }
        Update: {
          color?: string
          created_at?: string
          id?: string
          label?: string
          weight?: number
        }
        Relationships: []
      }
      message_branches: {
        Row: {
          branch_node_id: string
          created_at: string
          id: string
          message_id: string
        }
        Insert: {
          branch_node_id: string
          created_at?: string
          id?: string
          message_id: string
        }
        Update: {
          branch_node_id?: string
          created_at?: string
          id?: string
          message_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "message_branches_branch_node_id_fkey"
            columns: ["branch_node_id"]
            isOneToOne: false
            referencedRelation: "conversation_nodes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "message_branches_message_id_fkey"
            columns: ["message_id"]
            isOneToOne: false
            referencedRelation: "messages"
            referencedColumns: ["id"]
          },
        ]
      }
      messages: {
        Row: {
          content: string
          created_at: string
          id: string
          node_id: string
          role: string
          sort_order: number
        }
        Insert: {
          content?: string
          created_at?: string
          id?: string
          node_id: string
          role: string
          sort_order?: number
        }
        Update: {
          content?: string
          created_at?: string
          id?: string
          node_id?: string
          role?: string
          sort_order?: number
        }
        Relationships: [
          {
            foreignKeyName: "messages_node_id_fkey"
            columns: ["node_id"]
            isOneToOne: false
            referencedRelation: "conversation_nodes"
            referencedColumns: ["id"]
          },
        ]
      }
      review_dimension_presets: {
        Row: {
          created_at: string
          description: string
          icon: string
          id: string
          is_builtin: boolean
          preset_key: string
          prompt_template: string
          sort_order: number
          title: string
          updated_at: string
        }
        Insert: {
          created_at?: string
          description?: string
          icon?: string
          id?: string
          is_builtin?: boolean
          preset_key: string
          prompt_template?: string
          sort_order?: number
          title: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          description?: string
          icon?: string
          id?: string
          is_builtin?: boolean
          preset_key?: string
          prompt_template?: string
          sort_order?: number
          title?: string
          updated_at?: string
        }
        Relationships: []
      }
      review_dimensions: {
        Row: {
          created_at: string
          description: string
          generated_html: string
          id: string
          preset_key: string | null
          prompt: string
          review_id: string
          sort_order: number
          status: string
          title: string
          updated_at: string
        }
        Insert: {
          created_at?: string
          description?: string
          generated_html?: string
          id?: string
          preset_key?: string | null
          prompt?: string
          review_id: string
          sort_order?: number
          status?: string
          title?: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          description?: string
          generated_html?: string
          id?: string
          preset_key?: string | null
          prompt?: string
          review_id?: string
          sort_order?: number
          status?: string
          title?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "review_dimensions_review_id_fkey"
            columns: ["review_id"]
            isOneToOne: false
            referencedRelation: "reviews"
            referencedColumns: ["id"]
          },
        ]
      }
      review_sources: {
        Row: {
          conversation_id: string
          created_at: string
          excerpt: string
          id: string
          node_id: string | null
          review_id: string
        }
        Insert: {
          conversation_id: string
          created_at?: string
          excerpt?: string
          id?: string
          node_id?: string | null
          review_id: string
        }
        Update: {
          conversation_id?: string
          created_at?: string
          excerpt?: string
          id?: string
          node_id?: string | null
          review_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "review_sources_review_id_fkey"
            columns: ["review_id"]
            isOneToOne: false
            referencedRelation: "reviews"
            referencedColumns: ["id"]
          },
        ]
      }
      reviews: {
        Row: {
          created_at: string
          deleted_at: string | null
          id: string
          notes: string
          status: string
          target_question: string
          title: string
          updated_at: string
        }
        Insert: {
          created_at?: string
          deleted_at?: string | null
          id?: string
          notes?: string
          status?: string
          target_question?: string
          title?: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          deleted_at?: string | null
          id?: string
          notes?: string
          status?: string
          target_question?: string
          title?: string
          updated_at?: string
        }
        Relationships: []
      }
      system_prompt_templates: {
        Row: {
          content: string
          created_at: string
          description: string
          id: string
          is_active: boolean
          is_global: boolean
          title: string
          updated_at: string
        }
        Insert: {
          content?: string
          created_at?: string
          description?: string
          id?: string
          is_active?: boolean
          is_global?: boolean
          title?: string
          updated_at?: string
        }
        Update: {
          content?: string
          created_at?: string
          description?: string
          id?: string
          is_active?: boolean
          is_global?: boolean
          title?: string
          updated_at?: string
        }
        Relationships: []
      }
      users: {
        Row: {
          created_at: string
          email: string | null
          id: string
          password_hash: string
          role: string
          updated_at: string
          username: string
        }
        Insert: {
          created_at?: string
          email?: string | null
          id?: string
          password_hash: string
          role?: string
          updated_at?: string
          username: string
        }
        Update: {
          created_at?: string
          email?: string | null
          id?: string
          password_hash?: string
          role?: string
          updated_at?: string
          username?: string
        }
        Relationships: []
      }
    }
    Views: {
      [_ in never]: never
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

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] &
        DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] &
        DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R
      }
      ? R
      : never
    : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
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
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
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
  EnumName extends (DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never) = never,
> = DefaultSchemaEnumNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
    ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
    : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends (PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never) = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never

export const Constants = {
  public: {
    Enums: {},
  },
} as const
