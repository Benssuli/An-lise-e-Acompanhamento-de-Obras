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
    PostgrestVersion: "17.1"
  }
  public: {
    Tables: {
      audit_logs: {
        Row: {
          action: string
          actor_id: string | null
          actor_type: string
          entity_id: string | null
          entity_type: string
          id: number
          metadata: NonNullable<Json>
          occurred_at: string
        }
        ComputedFields: never
        Insert: {
          action: string
          actor_id?: string | null
          actor_type: string
          entity_id?: string | null
          entity_type: string
          id?: never
          metadata?: NonNullable<Json>
          occurred_at?: string
        }
        Update: {
          action?: string
          actor_id?: string | null
          actor_type?: string
          entity_id?: string | null
          entity_type?: string
          id?: never
          metadata?: NonNullable<Json>
          occurred_at?: string
        }
        Relationships: []
      }
      bundle_items: {
        Row: {
          bundle_product_id: string
          component_product_id: string
        }
        ComputedFields: never
        Insert: {
          bundle_product_id: string
          component_product_id: string
        }
        Update: {
          bundle_product_id?: string
          component_product_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "bundle_items_bundle_product_id_fkey"
            columns: ["bundle_product_id"]
            isOneToOne: false
            referencedRelation: "products"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "bundle_items_component_product_id_fkey"
            columns: ["component_product_id"]
            isOneToOne: false
            referencedRelation: "products"
            referencedColumns: ["id"]
          },
        ]
      }
      categories: {
        Row: {
          created_at: string
          description: string | null
          id: string
          is_active: boolean
          name: string
          slug: string
          sort_order: number
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          description?: string | null
          id?: string
          is_active?: boolean
          name: string
          slug: string
          sort_order?: number
        }
        Update: {
          created_at?: string
          description?: string | null
          id?: string
          is_active?: boolean
          name?: string
          slug?: string
          sort_order?: number
        }
        Relationships: []
      }
      consent_records: {
        Row: {
          created_at: string
          document: string
          document_version: string
          granted: boolean
          id: number
          source: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          document: string
          document_version: string
          granted: boolean
          id?: never
          source?: string
          user_id: string
        }
        Update: {
          created_at?: string
          document?: string
          document_version?: string
          granted?: boolean
          id?: never
          source?: string
          user_id?: string
        }
        Relationships: []
      }
      coupon_redemptions: {
        Row: {
          coupon_id: string
          created_at: string
          id: string
          order_id: string
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          coupon_id: string
          created_at?: string
          id?: string
          order_id: string
          user_id?: string | null
        }
        Update: {
          coupon_id?: string
          created_at?: string
          id?: string
          order_id?: string
          user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "coupon_redemptions_coupon_id_fkey"
            columns: ["coupon_id"]
            isOneToOne: false
            referencedRelation: "coupons"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "coupon_redemptions_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: true
            referencedRelation: "orders"
            referencedColumns: ["id"]
          },
        ]
      }
      coupons: {
        Row: {
          code: string
          created_at: string
          ends_at: string | null
          id: string
          is_active: boolean
          max_redemptions: number | null
          min_order_cents: number
          per_user_limit: number
          redemptions_count: number
          starts_at: string | null
          type: Database["public"]["Enums"]["coupon_type"]
          value: number
        }
        ComputedFields: never
        Insert: {
          code: string
          created_at?: string
          ends_at?: string | null
          id?: string
          is_active?: boolean
          max_redemptions?: number | null
          min_order_cents?: number
          per_user_limit?: number
          redemptions_count?: number
          starts_at?: string | null
          type: Database["public"]["Enums"]["coupon_type"]
          value: number
        }
        Update: {
          code?: string
          created_at?: string
          ends_at?: string | null
          id?: string
          is_active?: boolean
          max_redemptions?: number | null
          min_order_cents?: number
          per_user_limit?: number
          redemptions_count?: number
          starts_at?: string | null
          type?: Database["public"]["Enums"]["coupon_type"]
          value?: number
        }
        Relationships: []
      }
      download_events: {
        Row: {
          created_at: string
          id: number
          ip_hash: string | null
          product_id: string
          user_agent: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: never
          ip_hash?: string | null
          product_id: string
          user_agent?: string | null
          user_id: string
        }
        Update: {
          created_at?: string
          id?: never
          ip_hash?: string | null
          product_id?: string
          user_agent?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "download_events_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "products"
            referencedColumns: ["id"]
          },
        ]
      }
      lgpd_requests: {
        Row: {
          completed_at: string | null
          id: string
          notes: string | null
          request_type: Database["public"]["Enums"]["lgpd_request_type"]
          requested_at: string
          status: Database["public"]["Enums"]["lgpd_request_status"]
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          completed_at?: string | null
          id?: string
          notes?: string | null
          request_type: Database["public"]["Enums"]["lgpd_request_type"]
          requested_at?: string
          status?: Database["public"]["Enums"]["lgpd_request_status"]
          user_id?: string | null
        }
        Update: {
          completed_at?: string | null
          id?: string
          notes?: string | null
          request_type?: Database["public"]["Enums"]["lgpd_request_type"]
          requested_at?: string
          status?: Database["public"]["Enums"]["lgpd_request_status"]
          user_id?: string | null
        }
        Relationships: []
      }
      order_items: {
        Row: {
          format: Database["public"]["Enums"]["product_format"]
          id: string
          order_id: string
          product_id: string
          product_title: string
          quantity: number
          sku: string
          total_cents: number | null
          unit_price_cents: number
          variant_id: string
        }
        ComputedFields: never
        Insert: {
          format: Database["public"]["Enums"]["product_format"]
          id?: string
          order_id: string
          product_id: string
          product_title: string
          quantity: number
          sku: string
          total_cents?: never
          unit_price_cents: number
          variant_id: string
        }
        Update: {
          format?: Database["public"]["Enums"]["product_format"]
          id?: string
          order_id?: string
          product_id?: string
          product_title?: string
          quantity?: number
          sku?: string
          total_cents?: never
          unit_price_cents?: number
          variant_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "order_items_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: false
            referencedRelation: "orders"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "order_items_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "products"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "order_items_variant_fk"
            columns: ["variant_id", "product_id", "format"]
            isOneToOne: false
            referencedRelation: "product_variants"
            referencedColumns: ["id", "product_id", "format"]
          },
        ]
      }
      orders: {
        Row: {
          anonymized_at: string | null
          billing_tax_id_encrypted: string | null
          coupon_id: string | null
          created_at: string
          currency: string
          customer_email: string | null
          customer_name: string | null
          delivered_at: string | null
          discount_cents: number
          fulfillment_status:
            | Database["public"]["Enums"]["fulfillment_status"]
            | null
          id: string
          idempotency_key: string
          needs_review: boolean
          order_number: number
          paid_at: string | null
          payment_provider: Database["public"]["Enums"]["payment_provider"]
          provider_checkout_id: string | null
          provider_payment_id: string | null
          refunded_at: string | null
          shipped_at: string | null
          shipping_address: Json | null
          shipping_cents: number
          shipping_service: string | null
          status: Database["public"]["Enums"]["order_status"]
          subtotal_cents: number
          total_cents: number
          tracking_code: string | null
          updated_at: string
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          anonymized_at?: string | null
          billing_tax_id_encrypted?: string | null
          coupon_id?: string | null
          created_at?: string
          currency?: string
          customer_email?: string | null
          customer_name?: string | null
          delivered_at?: string | null
          discount_cents?: number
          fulfillment_status?:
            | Database["public"]["Enums"]["fulfillment_status"]
            | null
          id?: string
          idempotency_key: string
          needs_review?: boolean
          order_number?: never
          paid_at?: string | null
          payment_provider: Database["public"]["Enums"]["payment_provider"]
          provider_checkout_id?: string | null
          provider_payment_id?: string | null
          refunded_at?: string | null
          shipped_at?: string | null
          shipping_address?: Json | null
          shipping_cents?: number
          shipping_service?: string | null
          status?: Database["public"]["Enums"]["order_status"]
          subtotal_cents: number
          total_cents: number
          tracking_code?: string | null
          updated_at?: string
          user_id?: string | null
        }
        Update: {
          anonymized_at?: string | null
          billing_tax_id_encrypted?: string | null
          coupon_id?: string | null
          created_at?: string
          currency?: string
          customer_email?: string | null
          customer_name?: string | null
          delivered_at?: string | null
          discount_cents?: number
          fulfillment_status?:
            | Database["public"]["Enums"]["fulfillment_status"]
            | null
          id?: string
          idempotency_key?: string
          needs_review?: boolean
          order_number?: never
          paid_at?: string | null
          payment_provider?: Database["public"]["Enums"]["payment_provider"]
          provider_checkout_id?: string | null
          provider_payment_id?: string | null
          refunded_at?: string | null
          shipped_at?: string | null
          shipping_address?: Json | null
          shipping_cents?: number
          shipping_service?: string | null
          status?: Database["public"]["Enums"]["order_status"]
          subtotal_cents?: number
          total_cents?: number
          tracking_code?: string | null
          updated_at?: string
          user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "orders_coupon_id_fkey"
            columns: ["coupon_id"]
            isOneToOne: false
            referencedRelation: "coupons"
            referencedColumns: ["id"]
          },
        ]
      }
      product_categories: {
        Row: {
          category_id: string
          product_id: string
        }
        ComputedFields: never
        Insert: {
          category_id: string
          product_id: string
        }
        Update: {
          category_id?: string
          product_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "product_categories_category_id_fkey"
            columns: ["category_id"]
            isOneToOne: false
            referencedRelation: "categories"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "product_categories_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "products"
            referencedColumns: ["id"]
          },
        ]
      }
      product_files: {
        Row: {
          file_size_bytes: number | null
          product_id: string
          sha256: string | null
          storage_path: string
          updated_at: string
          uploaded_by: string | null
          version: number
        }
        ComputedFields: never
        Insert: {
          file_size_bytes?: number | null
          product_id: string
          sha256?: string | null
          storage_path: string
          updated_at?: string
          uploaded_by?: string | null
          version?: number
        }
        Update: {
          file_size_bytes?: number | null
          product_id?: string
          sha256?: string | null
          storage_path?: string
          updated_at?: string
          uploaded_by?: string | null
          version?: number
        }
        Relationships: [
          {
            foreignKeyName: "product_files_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: true
            referencedRelation: "products"
            referencedColumns: ["id"]
          },
        ]
      }
      product_variants: {
        Row: {
          compare_at_price_cents: number | null
          created_at: string
          currency: string
          format: Database["public"]["Enums"]["product_format"]
          height_cm: number | null
          id: string
          is_active: boolean
          length_cm: number | null
          price_cents: number
          product_id: string
          sku: string
          stock_quantity: number | null
          updated_at: string
          weight_grams: number | null
          width_cm: number | null
        }
        ComputedFields: never
        Insert: {
          compare_at_price_cents?: number | null
          created_at?: string
          currency?: string
          format: Database["public"]["Enums"]["product_format"]
          height_cm?: number | null
          id?: string
          is_active?: boolean
          length_cm?: number | null
          price_cents: number
          product_id: string
          sku: string
          stock_quantity?: number | null
          updated_at?: string
          weight_grams?: number | null
          width_cm?: number | null
        }
        Update: {
          compare_at_price_cents?: number | null
          created_at?: string
          currency?: string
          format?: Database["public"]["Enums"]["product_format"]
          height_cm?: number | null
          id?: string
          is_active?: boolean
          length_cm?: number | null
          price_cents?: number
          product_id?: string
          sku?: string
          stock_quantity?: number | null
          updated_at?: string
          weight_grams?: number | null
          width_cm?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "product_variants_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "products"
            referencedColumns: ["id"]
          },
        ]
      }
      products: {
        Row: {
          age_max: number | null
          age_min: number | null
          cover_path: string | null
          created_at: string
          description: string | null
          difficulty: Database["public"]["Enums"]["difficulty_level"] | null
          id: string
          is_active: boolean
          kind: Database["public"]["Enums"]["product_kind"]
          page_count: number | null
          paper_size: Database["public"]["Enums"]["paper_size"]
          preview_paths: string[]
          search_vector: unknown
          seo_description: string | null
          seo_title: string | null
          slug: string
          theme: string | null
          title: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          age_max?: number | null
          age_min?: number | null
          cover_path?: string | null
          created_at?: string
          description?: string | null
          difficulty?: Database["public"]["Enums"]["difficulty_level"] | null
          id?: string
          is_active?: boolean
          kind?: Database["public"]["Enums"]["product_kind"]
          page_count?: number | null
          paper_size?: Database["public"]["Enums"]["paper_size"]
          preview_paths?: string[]
          search_vector?: never
          seo_description?: string | null
          seo_title?: string | null
          slug: string
          theme?: string | null
          title: string
          updated_at?: string
        }
        Update: {
          age_max?: number | null
          age_min?: number | null
          cover_path?: string | null
          created_at?: string
          description?: string | null
          difficulty?: Database["public"]["Enums"]["difficulty_level"] | null
          id?: string
          is_active?: boolean
          kind?: Database["public"]["Enums"]["product_kind"]
          page_count?: number | null
          paper_size?: Database["public"]["Enums"]["paper_size"]
          preview_paths?: string[]
          search_vector?: never
          seo_description?: string | null
          seo_title?: string | null
          slug?: string
          theme?: string | null
          title?: string
          updated_at?: string
        }
        Relationships: []
      }
      profiles: {
        Row: {
          anonymized_at: string | null
          created_at: string
          full_name: string | null
          id: string
          lgpd_consent_at: string | null
          marketing_opt_in: boolean
          phone: string | null
          privacy_version: string | null
          tax_id_encrypted: string | null
          tax_id_last4: string | null
          terms_version: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          anonymized_at?: string | null
          created_at?: string
          full_name?: string | null
          id: string
          lgpd_consent_at?: string | null
          marketing_opt_in?: boolean
          phone?: string | null
          privacy_version?: string | null
          tax_id_encrypted?: string | null
          tax_id_last4?: string | null
          terms_version?: string | null
          updated_at?: string
        }
        Update: {
          anonymized_at?: string | null
          created_at?: string
          full_name?: string | null
          id?: string
          lgpd_consent_at?: string | null
          marketing_opt_in?: boolean
          phone?: string | null
          privacy_version?: string | null
          tax_id_encrypted?: string | null
          tax_id_last4?: string | null
          terms_version?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      user_library: {
        Row: {
          download_count: number
          granted_at: string
          id: string
          last_downloaded_at: string | null
          order_id: string | null
          product_id: string
          revoked_at: string | null
          revoked_reason: string | null
          source: Database["public"]["Enums"]["library_source"]
          user_id: string
        }
        ComputedFields: never
        Insert: {
          download_count?: number
          granted_at?: string
          id?: string
          last_downloaded_at?: string | null
          order_id?: string | null
          product_id: string
          revoked_at?: string | null
          revoked_reason?: string | null
          source?: Database["public"]["Enums"]["library_source"]
          user_id: string
        }
        Update: {
          download_count?: number
          granted_at?: string
          id?: string
          last_downloaded_at?: string | null
          order_id?: string | null
          product_id?: string
          revoked_at?: string | null
          revoked_reason?: string | null
          source?: Database["public"]["Enums"]["library_source"]
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "user_library_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: false
            referencedRelation: "orders"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "user_library_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "products"
            referencedColumns: ["id"]
          },
        ]
      }
      user_roles: {
        Row: {
          granted_at: string
          granted_by: string | null
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        ComputedFields: never
        Insert: {
          granted_at?: string
          granted_by?: string | null
          role?: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        Update: {
          granted_at?: string
          granted_by?: string | null
          role?: Database["public"]["Enums"]["app_role"]
          user_id?: string
        }
        Relationships: []
      }
      webhook_events: {
        Row: {
          event_id: string
          event_type: string
          id: number
          payload: NonNullable<Json>
          processed_at: string | null
          processing_error: string | null
          provider: Database["public"]["Enums"]["payment_provider"]
          received_at: string
        }
        ComputedFields: never
        Insert: {
          event_id: string
          event_type: string
          id?: never
          payload: NonNullable<Json>
          processed_at?: string | null
          processing_error?: string | null
          provider: Database["public"]["Enums"]["payment_provider"]
          received_at?: string
        }
        Update: {
          event_id?: string
          event_type?: string
          id?: never
          payload?: NonNullable<Json>
          processed_at?: string | null
          processing_error?: string | null
          provider?: Database["public"]["Enums"]["payment_provider"]
          received_at?: string
        }
        Relationships: []
      }
    }
    Views: {
      admin_product_sales: {
        Row: {
          format: Database["public"]["Enums"]["product_format"] | null
          product_id: string | null
          product_title: string | null
          revenue_cents: number | null
          units: number | null
        }
        ComputedFields: never
        Relationships: [
          {
            foreignKeyName: "order_items_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "products"
            referencedColumns: ["id"]
          },
        ]
      }
      admin_sales_daily: {
        Row: {
          day: string | null
          discount_cents: number | null
          orders: number | null
          shipping_cents: number | null
          subtotal_cents: number | null
          total_cents: number | null
        }
        ComputedFields: never
        Relationships: []
      }
    }
    Functions: {
      accept_legal_terms: {
        Args: {
          p_marketing?: boolean
          p_privacy_version: string
          p_source?: string
          p_terms_version: string
        }
        Returns: undefined
      }
      anonymize_user_data: { Args: { p_user_id: string }; Returns: undefined }
      export_my_data: { Args: Record<PropertyKey, never>; Returns: Json }
      fulfill_paid_order: {
        Args: {
          p_amount_cents: number
          p_currency?: string
          p_order_id: string
          p_provider: Database["public"]["Enums"]["payment_provider"]
          p_provider_payment_id: string
        }
        Returns: string
      }
      register_download: {
        Args: {
          p_ip_hash?: string
          p_product_id: string
          p_user_agent?: string
          p_user_id: string
        }
        Returns: {
          status: string
          storage_path: string
        }[]
      }
      revoke_order_access: {
        Args: {
          p_order_id: string
          p_reason?: string
          p_status: Database["public"]["Enums"]["order_status"]
        }
        Returns: number
      }
    }
    Enums: {
      app_role: "customer" | "admin"
      coupon_type: "percent" | "fixed"
      difficulty_level: "facil" | "medio" | "dificil"
      fulfillment_status:
        | "unfulfilled"
        | "processing"
        | "shipped"
        | "delivered"
        | "returned"
      lgpd_request_status: "pending" | "processing" | "completed" | "rejected"
      lgpd_request_type: "export" | "delete"
      library_source: "purchase" | "admin_grant"
      order_status:
        | "pending"
        | "paid"
        | "failed"
        | "cancelled"
        | "refunded"
        | "chargeback"
      paper_size: "A4" | "Letter"
      payment_provider: "stripe" | "mercadopago"
      product_format: "digital" | "physical"
      product_kind: "single" | "bundle"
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
    Enums: {
      app_role: ["customer", "admin"],
      coupon_type: ["percent", "fixed"],
      difficulty_level: ["facil", "medio", "dificil"],
      fulfillment_status: [
        "unfulfilled",
        "processing",
        "shipped",
        "delivered",
        "returned",
      ],
      lgpd_request_status: ["pending", "processing", "completed", "rejected"],
      lgpd_request_type: ["export", "delete"],
      library_source: ["purchase", "admin_grant"],
      order_status: [
        "pending",
        "paid",
        "failed",
        "cancelled",
        "refunded",
        "chargeback",
      ],
      paper_size: ["A4", "Letter"],
      payment_provider: ["stripe", "mercadopago"],
      product_format: ["digital", "physical"],
      product_kind: ["single", "bundle"],
    },
  },
} as const
