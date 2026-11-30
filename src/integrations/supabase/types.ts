export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[];

export type Database = {
  // Allows to automatically instantiate createClient with right options
  // instead of createClient<Database, { PostgrestVersion: 'XX' }>(URL, KEY)
  __InternalSupabase: {
    PostgrestVersion: "14.17";
  };
  public: {
    Tables: {
      artisan_draft_backups: {
        Row: { owner: string; profile_id: string; edited_at: number; draft: Json };
        Insert: { owner: string; profile_id: string; edited_at: number; draft: Json };
        Update: { owner?: string; profile_id?: string; edited_at?: number; draft?: Json };
        Relationships: [];
      };
      exchange_listing_photos: {
        Row: {
          id: string;
          owner: string;
          upload_day: string;
          sha256: string;
          uploaded: boolean;
          cleaned: boolean;
          edit_attempts: number;
          edit_started_at: string | null;
        };
        Insert: {
          id: string;
          owner: string;
          upload_day: string;
          sha256: string;
          uploaded?: boolean;
          cleaned?: boolean;
          edit_attempts?: number;
          edit_started_at?: string | null;
        };
        Update: { uploaded?: boolean; cleaned?: boolean; edit_started_at?: string | null };
        Relationships: [];
      };
      inquiries: {
        Row: {
          agreed_price: string;
          buyer: string;
          buyer_avatar: string;
          buyer_location: string;
          contact: string;
          created_at: string;
          date: string;
          deadline: string;
          deliver_to: string;
          id: string;
          kind: string;
          message: string;
          offer_price: string;
          offers: Json;
          org_name: string;
          product_id: string;
          product_image: string;
          product_price: string;
          product_title: string;
          quantity: string;
          replies: Json | null;
          seller_name: string;
          status: string;
        };
        Insert: {
          agreed_price?: string;
          buyer?: string;
          buyer_avatar?: string;
          buyer_location?: string;
          contact?: string;
          created_at?: string;
          date?: string;
          deadline?: string;
          deliver_to?: string;
          id: string;
          kind?: string;
          message?: string;
          offer_price?: string;
          offers?: Json;
          org_name?: string;
          product_id?: string;
          product_image?: string;
          product_price?: string;
          product_title?: string;
          quantity?: string;
          replies?: Json | null;
          seller_name?: string;
          status?: string;
        };
        Update: {
          agreed_price?: string;
          buyer?: string;
          buyer_avatar?: string;
          buyer_location?: string;
          contact?: string;
          created_at?: string;
          date?: string;
          deadline?: string;
          deliver_to?: string;
          id?: string;
          kind?: string;
          message?: string;
          offer_price?: string;
          offers?: Json;
          org_name?: string;
          product_id?: string;
          product_image?: string;
          product_price?: string;
          product_title?: string;
          quantity?: string;
          replies?: Json | null;
          seller_name?: string;
          status?: string;
        };
        Relationships: [];
      };
      inquiry_keys: {
        Row: {
          inquiry_id: string;
          key_hash: string | null;
          owner: string | null;
        };
        Insert: {
          inquiry_id: string;
          key_hash?: string | null;
          owner?: string | null;
        };
        Update: {
          inquiry_id?: string;
          key_hash?: string | null;
          owner?: string | null;
        };
        Relationships: [];
      };
      product_keys: {
        Row: {
          key_hash: string | null;
          owner: string | null;
          product_id: string;
        };
        Insert: {
          key_hash?: string | null;
          owner?: string | null;
          product_id: string;
        };
        Update: {
          key_hash?: string | null;
          owner?: string | null;
          product_id?: string;
        };
        Relationships: [];
      };
      products: {
        Row: {
          category: string;
          craft: string;
          created_at: string;
          created_at_ms: number;
          description: string;
          id: string;
          image: string;
          keywords: Json;
          material: string;
          price: string;
          seller: Json;
          status: string;
          stock_count: number | null;
          title: string;
        };
        Insert: {
          category?: string;
          craft?: string;
          created_at?: string;
          created_at_ms?: number;
          description?: string;
          id: string;
          image?: string;
          keywords?: Json;
          material?: string;
          price?: string;
          seller?: Json;
          status?: string;
          stock_count?: number | null;
          title?: string;
        };
        Update: {
          category?: string;
          craft?: string;
          created_at?: string;
          created_at_ms?: number;
          description?: string;
          id?: string;
          image?: string;
          keywords?: Json;
          material?: string;
          price?: string;
          seller?: Json;
          status?: string;
          stock_count?: number | null;
          title?: string;
        };
        Relationships: [];
      };
    };
    Views: {
      [_ in never]: never;
    };
    Functions: {
      sync_artisan_draft: {
        Args: { pid: string; revision: number; snapshot: Json };
        Returns: boolean;
      };
      exchange_take_request_slot: {
        Args: { account_id: string; feature: string };
        Returns: boolean;
      };
      exchange_reserve_photo: {
        Args: { account_id: string; photo_id: string; image_hash: string };
        Returns: number;
      };
      exchange_claim_photo_edit: {
        Args: { account_id: string; photo_id: string };
        Returns: string | null;
      };
      exchange_refund_photo_edit: {
        Args: { account_id: string; photo_id: string; claimed_at: string };
        Returns: undefined;
      };
      exchange_take_ai_slot: {
        Args: { account_id: string; feature: string };
        Returns: boolean;
      };
      exchange_public_photo_owner: {
        Args: { photo_url: string };
        Returns: string | null;
      };
      can_see_inquiry: { Args: { iid: string; pid: string }; Returns: boolean };
      delete_product: { Args: { pid: string }; Returns: undefined };
      patch_inquiry: { Args: { iid: string; p: Json }; Returns: undefined };
      accept_exchange_offer: {
        Args: { iid: string; side: string; expected_count: number; expected_price: string };
        Returns: string;
      };
      save_inquiry: { Args: { i: Json }; Returns: undefined };
      save_product: { Args: { p: Json }; Returns: undefined };
      set_product_stock: {
        Args: {
          pid: string;
          expected_status: string;
          expected_count: number | null;
          next_status: string;
          next_count: number | null;
        };
        Returns: undefined;
      };
      reply_to_inquiry: {
        Args: { iid: string; request_id: string; message: string };
        Returns: Json;
      };
      send_exchange_offer: {
        Args: {
          iid: string;
          request_id: string;
          side: string;
          amount: string;
          message: string;
          expected_count: number;
        };
        Returns: Json;
      };
      set_product_status: {
        Args: { pid: string; s: string };
        Returns: undefined;
      };
    };
    Enums: {
      [_ in never]: never;
    };
    CompositeTypes: {
      [_ in never]: never;
    };
  };
};

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">;

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">];

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R;
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] & DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R;
      }
      ? R
      : never
    : never;

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    keyof DefaultSchema["Tables"] | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I;
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I;
      }
      ? I
      : never
    : never;

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    keyof DefaultSchema["Tables"] | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U;
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U;
      }
      ? U
      : never
    : never;

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    keyof DefaultSchema["Enums"] | { schema: keyof DatabaseWithoutInternals },
  EnumName extends (DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never) = never,
> = DefaultSchemaEnumNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
    ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
    : never;

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    keyof DefaultSchema["CompositeTypes"] | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends (PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never) = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never;

export const Constants = {
  public: {
    Enums: {},
  },
} as const;
