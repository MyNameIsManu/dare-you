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
    PostgrestVersion: "14.18"
  }
  graphql_public: {
    Tables: {
      [_ in never]: never
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      graphql: {
        Args: {
          extensions?: Json
          operationName?: string
          query?: string
          variables?: Json
        }
        Returns: Json
      }
    }
    Enums: {
      [_ in never]: never
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
  public: {
    Tables: {
      admin_emails: {
        Row: {
          email: string
        }
        Insert: {
          email: string
        }
        Update: {
          email?: string
        }
        Relationships: []
      }
      dare_comments: {
        Row: {
          author_id: string
          body: string
          created_at: string
          dare_id: number
          deleted_at: string | null
          id: number
          parent_id: number | null
        }
        Insert: {
          author_id?: string
          body: string
          created_at?: string
          dare_id: number
          deleted_at?: string | null
          id?: never
          parent_id?: number | null
        }
        Update: {
          author_id?: string
          body?: string
          created_at?: string
          dare_id?: number
          deleted_at?: string | null
          id?: never
          parent_id?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "dare_comments_author_id_fkey"
            columns: ["author_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "dare_comments_dare_id_fkey"
            columns: ["dare_id"]
            isOneToOne: false
            referencedRelation: "dares"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "dare_comments_dare_id_parent_id_fkey"
            columns: ["dare_id", "parent_id"]
            isOneToOne: false
            referencedRelation: "dare_comments"
            referencedColumns: ["dare_id", "id"]
          },
        ]
      }
      dare_reactions: {
        Row: {
          comment_id: number | null
          created_at: string
          dare_id: number
          emoji: string
          id: number
          user_id: string
        }
        Insert: {
          comment_id?: number | null
          created_at?: string
          dare_id: number
          emoji: string
          id?: never
          user_id?: string
        }
        Update: {
          comment_id?: number | null
          created_at?: string
          dare_id?: number
          emoji?: string
          id?: never
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "dare_reactions_dare_id_comment_id_fkey"
            columns: ["dare_id", "comment_id"]
            isOneToOne: false
            referencedRelation: "dare_comments"
            referencedColumns: ["dare_id", "id"]
          },
          {
            foreignKeyName: "dare_reactions_dare_id_fkey"
            columns: ["dare_id"]
            isOneToOne: false
            referencedRelation: "dares"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "dare_reactions_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      dare_updates: {
        Row: {
          author_id: string
          content: string
          created_at: string
          dare_id: number
          id: number
          image_path: string | null
        }
        Insert: {
          author_id: string
          content: string
          created_at?: string
          dare_id: number
          id?: never
          image_path?: string | null
        }
        Update: {
          author_id?: string
          content?: string
          created_at?: string
          dare_id?: number
          id?: never
          image_path?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "dare_updates_author_id_fkey"
            columns: ["author_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "dare_updates_dare_id_fkey"
            columns: ["dare_id"]
            isOneToOne: false
            referencedRelation: "dares"
            referencedColumns: ["id"]
          },
        ]
      }
      dares: {
        Row: {
          accepted_at: string | null
          assignee_id: string
          completed_at: string | null
          created_at: string
          creator_id: string
          deadline: string
          description: string | null
          id: number
          proof_path: string | null
          proof_submitted_at: string | null
          status: string
          title: string
          visibility: string
        }
        Insert: {
          accepted_at?: string | null
          assignee_id: string
          completed_at?: string | null
          created_at?: string
          creator_id: string
          deadline: string
          description?: string | null
          id?: never
          proof_path?: string | null
          proof_submitted_at?: string | null
          status?: string
          title: string
          visibility?: string
        }
        Update: {
          accepted_at?: string | null
          assignee_id?: string
          completed_at?: string | null
          created_at?: string
          creator_id?: string
          deadline?: string
          description?: string | null
          id?: never
          proof_path?: string | null
          proof_submitted_at?: string | null
          status?: string
          title?: string
          visibility?: string
        }
        Relationships: [
          {
            foreignKeyName: "dares_assignee_id_fkey"
            columns: ["assignee_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "dares_creator_id_fkey"
            columns: ["creator_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      friendships: {
        Row: {
          addressee_id: string
          created_at: string
          id: number
          requester_id: string
          status: string
        }
        Insert: {
          addressee_id: string
          created_at?: string
          id?: never
          requester_id: string
          status?: string
        }
        Update: {
          addressee_id?: string
          created_at?: string
          id?: never
          requester_id?: string
          status?: string
        }
        Relationships: [
          {
            foreignKeyName: "friendships_addressee_id_fkey"
            columns: ["addressee_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "friendships_requester_id_fkey"
            columns: ["requester_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      profiles: {
        Row: {
          avatar_url: string | null
          created_at: string
          display_name: string | null
          id: string
          username: string | null
        }
        Insert: {
          avatar_url?: string | null
          created_at?: string
          display_name?: string | null
          id: string
          username?: string | null
        }
        Update: {
          avatar_url?: string | null
          created_at?: string
          display_name?: string | null
          id?: string
          username?: string | null
        }
        Relationships: []
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      are_friends: { Args: { a: string; b: string }; Returns: boolean }
      can_comment_on_dare: {
        Args: { target_dare_id: number }
        Returns: boolean
      }
      delete_dare_comment: {
        Args: { target_comment_id: number }
        Returns: undefined
      }
      fail_overdue_dares: { Args: never; Returns: undefined }
      is_admin: { Args: never; Returns: boolean }
      is_admin_account: {
        Args: { target_profile_id: string }
        Returns: boolean
      }
      is_username_available: { Args: { name: string }; Returns: boolean }
      next_dare_allowed_at: { Args: never; Returns: string }
      respond_to_dare: {
        Args: { accept: boolean; target_dare_id: number }
        Returns: string
      }
      review_dare_proof: {
        Args: { approve: boolean; target_dare_id: number }
        Returns: string
      }
      set_dare_reaction: {
        Args: {
          new_emoji: string | null
          target_comment_id: number | null
          target_dare_id: number
        }
        Returns: undefined
      }
      send_friend_request: {
        Args: { target_username: string }
        Returns: string
      }
      submit_dare_proof: {
        Args: { image_path: string; target_dare_id: number }
        Returns: string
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
  graphql_public: {
    Enums: {},
  },
  public: {
    Enums: {},
  },
} as const
