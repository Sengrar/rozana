/**
 * Database types, written by hand from supabase/migrations/ (0001 to 0005)
 * in the same shape that `supabase gen types typescript` produces.
 * Keep in sync with the migrations. Replace with generated output once the
 * Supabase CLI is set up for this project.
 */
export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[];

type MemberRole = "merchant_admin" | "merchant_staff" | "delivery" | "customer";
type SubscriptionStatus =
  "trialing" | "active" | "past_due" | "paused" | "cancelled";
type CouponKind = "percent_off" | "amount_off" | "extra_trial_days";
type CustomerType = "retailer" | "household";
type PriceListKind = "wholesale" | "retail";
type ProductUnit =
  | "piece"
  | "packet"
  | "dozen"
  | "kg"
  | "litre"
  | "crate"
  | "tray"
  | "can"
  | "box"
  | "bag";

export type Database = {
  public: {
    Tables: {
      coupon_redemptions: {
        Row: {
          coupon_id: string;
          id: string;
          redeemed_at: string;
          tenant_id: string;
        };
        Insert: {
          coupon_id: string;
          id?: string;
          redeemed_at?: string;
          tenant_id: string;
        };
        Update: {
          coupon_id?: string;
          id?: string;
          redeemed_at?: string;
          tenant_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "coupon_redemptions_coupon_id_fkey";
            columns: ["coupon_id"];
            isOneToOne: false;
            referencedRelation: "coupons";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "coupon_redemptions_tenant_id_fkey";
            columns: ["tenant_id"];
            isOneToOne: false;
            referencedRelation: "tenants";
            referencedColumns: ["id"];
          },
        ];
      };
      coupons: {
        Row: {
          code: string;
          created_at: string;
          id: string;
          is_active: boolean;
          kind: CouponKind;
          max_redemptions: number | null;
          plan_id: string | null;
          redeemed_count: number;
          valid_from: string;
          valid_until: string | null;
          value: number;
        };
        Insert: {
          code: string;
          created_at?: string;
          id?: string;
          is_active?: boolean;
          kind: CouponKind;
          max_redemptions?: number | null;
          plan_id?: string | null;
          redeemed_count?: number;
          valid_from?: string;
          valid_until?: string | null;
          value: number;
        };
        Update: {
          code?: string;
          created_at?: string;
          id?: string;
          is_active?: boolean;
          kind?: CouponKind;
          max_redemptions?: number | null;
          plan_id?: string | null;
          redeemed_count?: number;
          valid_from?: string;
          valid_until?: string | null;
          value?: number;
        };
        Relationships: [
          {
            foreignKeyName: "coupons_plan_id_fkey";
            columns: ["plan_id"];
            isOneToOne: false;
            referencedRelation: "plans";
            referencedColumns: ["id"];
          },
        ];
      };
      customers: {
        Row: {
          address: string | null;
          created_at: string;
          id: string;
          is_active: boolean;
          name: string;
          phone: string | null;
          price_list_id: string;
          tenant_id: string;
          type: CustomerType;
          updated_at: string;
        };
        Insert: {
          address?: string | null;
          created_at?: string;
          id?: string;
          is_active?: boolean;
          name: string;
          phone?: string | null;
          price_list_id: string;
          tenant_id: string;
          type: CustomerType;
          updated_at?: string;
        };
        Update: {
          address?: string | null;
          created_at?: string;
          id?: string;
          is_active?: boolean;
          name?: string;
          phone?: string | null;
          price_list_id?: string;
          tenant_id?: string;
          type?: CustomerType;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "customers_tenant_id_fkey";
            columns: ["tenant_id"];
            isOneToOne: false;
            referencedRelation: "tenants";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "customers_tenant_id_price_list_id_fkey";
            columns: ["tenant_id", "price_list_id"];
            isOneToOne: false;
            referencedRelation: "price_lists";
            referencedColumns: ["tenant_id", "id"];
          },
        ];
      };
      memberships: {
        Row: {
          created_at: string;
          id: string;
          is_active: boolean;
          role: MemberRole;
          tenant_id: string;
          user_id: string;
        };
        Insert: {
          created_at?: string;
          id?: string;
          is_active?: boolean;
          role: MemberRole;
          tenant_id: string;
          user_id: string;
        };
        Update: {
          created_at?: string;
          id?: string;
          is_active?: boolean;
          role?: MemberRole;
          tenant_id?: string;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "memberships_tenant_id_fkey";
            columns: ["tenant_id"];
            isOneToOne: false;
            referencedRelation: "tenants";
            referencedColumns: ["id"];
          },
        ];
      };
      /**
       * Read-only for the app (see 0005): no Insert or Update is granted, and
       * link_hash and link_made_by cannot be read.
       */
      people: {
        Row: {
          created_at: string;
          email: string | null;
          id: string;
          link_expires_at: string | null;
          link_hash: string | null;
          link_made_by: string | null;
          name: string;
          phone: string | null;
          role: MemberRole;
          tenant_id: string;
          updated_at: string;
          user_id: string | null;
        };
        Insert: {
          created_at?: string;
          email?: string | null;
          id?: string;
          link_expires_at?: string | null;
          link_hash?: string | null;
          link_made_by?: string | null;
          name: string;
          phone?: string | null;
          role: MemberRole;
          tenant_id: string;
          updated_at?: string;
          user_id?: string | null;
        };
        Update: {
          created_at?: string;
          email?: string | null;
          id?: string;
          link_expires_at?: string | null;
          link_hash?: string | null;
          link_made_by?: string | null;
          name?: string;
          phone?: string | null;
          role?: MemberRole;
          tenant_id?: string;
          updated_at?: string;
          user_id?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: "people_tenant_id_fkey";
            columns: ["tenant_id"];
            isOneToOne: false;
            referencedRelation: "tenants";
            referencedColumns: ["id"];
          },
        ];
      };
      plans: {
        Row: {
          code: string;
          created_at: string;
          features: Json;
          id: string;
          is_public: boolean;
          limits: Json;
          name: string;
          price_month_paise: number;
          price_year_paise: number;
          sort_order: number;
        };
        Insert: {
          code: string;
          created_at?: string;
          features?: Json;
          id?: string;
          is_public?: boolean;
          limits?: Json;
          name: string;
          price_month_paise: number;
          price_year_paise: number;
          sort_order?: number;
        };
        Update: {
          code?: string;
          created_at?: string;
          features?: Json;
          id?: string;
          is_public?: boolean;
          limits?: Json;
          name?: string;
          price_month_paise?: number;
          price_year_paise?: number;
          sort_order?: number;
        };
        Relationships: [];
      };
      platform_admins: {
        Row: { created_at: string; user_id: string };
        Insert: { created_at?: string; user_id: string };
        Update: { created_at?: string; user_id?: string };
        Relationships: [];
      };
      price_list_items: {
        Row: {
          created_at: string;
          price_list_id: string;
          product_id: string;
          rate_paise: number | null;
          tenant_id: string;
          updated_at: string;
        };
        Insert: {
          created_at?: string;
          price_list_id: string;
          product_id: string;
          rate_paise?: number | null;
          tenant_id: string;
          updated_at?: string;
        };
        Update: {
          created_at?: string;
          price_list_id?: string;
          product_id?: string;
          rate_paise?: number | null;
          tenant_id?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "price_list_items_product_id_fkey";
            columns: ["product_id"];
            isOneToOne: false;
            referencedRelation: "products";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "price_list_items_tenant_id_price_list_id_fkey";
            columns: ["tenant_id", "price_list_id"];
            isOneToOne: false;
            referencedRelation: "price_lists";
            referencedColumns: ["tenant_id", "id"];
          },
        ];
      };
      price_lists: {
        Row: {
          created_at: string;
          id: string;
          kind: PriceListKind;
          tenant_id: string;
        };
        Insert: {
          created_at?: string;
          id?: string;
          kind: PriceListKind;
          tenant_id: string;
        };
        Update: {
          created_at?: string;
          id?: string;
          kind?: PriceListKind;
          tenant_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "price_lists_tenant_id_fkey";
            columns: ["tenant_id"];
            isOneToOne: false;
            referencedRelation: "tenants";
            referencedColumns: ["id"];
          },
        ];
      };
      products: {
        Row: {
          created_at: string;
          id: string;
          is_active: boolean;
          name_en: string | null;
          name_hi: string | null;
          sort_order: number;
          tenant_id: string;
          unit: ProductUnit;
          updated_at: string;
        };
        Insert: {
          created_at?: string;
          id?: string;
          is_active?: boolean;
          name_en?: string | null;
          name_hi?: string | null;
          sort_order?: number;
          tenant_id: string;
          unit: ProductUnit;
          updated_at?: string;
        };
        Update: {
          created_at?: string;
          id?: string;
          is_active?: boolean;
          name_en?: string | null;
          name_hi?: string | null;
          sort_order?: number;
          tenant_id?: string;
          unit?: ProductUnit;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "products_tenant_id_fkey";
            columns: ["tenant_id"];
            isOneToOne: false;
            referencedRelation: "tenants";
            referencedColumns: ["id"];
          },
        ];
      };
      subscriptions: {
        Row: {
          billing_cycle: string;
          coupon_id: string | null;
          created_at: string;
          current_period_end: string | null;
          id: string;
          notes: string | null;
          plan_id: string;
          status: SubscriptionStatus;
          tenant_id: string;
          trial_ends_at: string | null;
          updated_at: string;
        };
        Insert: {
          billing_cycle?: string;
          coupon_id?: string | null;
          created_at?: string;
          current_period_end?: string | null;
          id?: string;
          notes?: string | null;
          plan_id: string;
          status?: SubscriptionStatus;
          tenant_id: string;
          trial_ends_at?: string | null;
          updated_at?: string;
        };
        Update: {
          billing_cycle?: string;
          coupon_id?: string | null;
          created_at?: string;
          current_period_end?: string | null;
          id?: string;
          notes?: string | null;
          plan_id?: string;
          status?: SubscriptionStatus;
          tenant_id?: string;
          trial_ends_at?: string | null;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "subscriptions_coupon_id_fkey";
            columns: ["coupon_id"];
            isOneToOne: false;
            referencedRelation: "coupons";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "subscriptions_plan_id_fkey";
            columns: ["plan_id"];
            isOneToOne: false;
            referencedRelation: "plans";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "subscriptions_tenant_id_fkey";
            columns: ["tenant_id"];
            isOneToOne: true;
            referencedRelation: "tenants";
            referencedColumns: ["id"];
          },
        ];
      };
      tenants: {
        Row: {
          business_type: string | null;
          created_at: string;
          id: string;
          is_active: boolean;
          name: string;
          phone: string | null;
          settings: Json;
          slug: string;
          theme: Json;
        };
        Insert: {
          business_type?: string | null;
          created_at?: string;
          id?: string;
          is_active?: boolean;
          name: string;
          phone?: string | null;
          settings?: Json;
          slug: string;
          theme?: Json;
        };
        Update: {
          business_type?: string | null;
          created_at?: string;
          id?: string;
          is_active?: boolean;
          name?: string;
          phone?: string | null;
          settings?: Json;
          slug?: string;
          theme?: Json;
        };
        Relationships: [];
      };
    };
    Views: { [_ in never]: never };
    Functions: {
      add_person: {
        Args: {
          p_tenant: string;
          p_name: string;
          p_phone: string | null;
          p_email: string | null;
          p_role: MemberRole;
        };
        Returns: { person_id: string; token: string }[];
      };
      admin_list_members: {
        Args: { p_tenant: string };
        Returns: {
          membership_id: string;
          user_id: string;
          email: string;
          role: MemberRole;
          is_active: boolean;
          created_at: string;
        }[];
      };
      admin_set_member: {
        Args: { p_tenant: string; p_email: string; p_role: MemberRole };
        Returns: string;
      };
      admin_create_tenant: {
        Args: {
          p_slug: string;
          p_name: string;
          p_plan_code?: string;
          p_trial_days?: number;
        };
        Returns: string;
      };
      change_person: {
        Args: {
          p_person: string;
          p_name: string;
          p_phone: string | null;
          p_email: string | null;
          p_role: MemberRole;
        };
        Returns: boolean;
      };
      ensure_price_lists: {
        Args: { p_tenant: string };
        Returns: {
          created_at: string;
          id: string;
          kind: PriceListKind;
          tenant_id: string;
        }[];
      };
      find_people: {
        Args: { p_search: string | null };
        Returns: {
          user_id: string | null;
          login: string | null;
          name: string | null;
          is_super_admin: boolean;
          created_at: string | null;
          last_sign_in_at: string | null;
          shops: Json;
        }[];
      };
      has_tenant_role: {
        Args: { p_tenant: string; p_roles: MemberRole[] };
        Returns: boolean;
      };
      is_platform_admin: { Args: never; Returns: boolean };
      is_tenant_member: { Args: { p_tenant: string }; Returns: boolean };
      join_with_login: { Args: { p_token: string }; Returns: string };
      list_people: {
        Args: { p_tenant: string };
        Returns: {
          id: string;
          name: string;
          phone: string | null;
          email: string | null;
          role: MemberRole;
          status: string;
          login: string | null;
          is_me: boolean;
          can_manage: boolean;
          can_reset: boolean;
          link_expires_at: string | null;
        }[];
      };
      make_person_link: { Args: { p_person: string }; Returns: string };
      read_person_link: {
        Args: { p_token: string };
        Returns: {
          kind: string;
          shop_name: string;
          person_name: string;
          role: MemberRole;
          login: string;
          has_login: boolean;
        }[];
      };
      remove_person: { Args: { p_person: string }; Returns: undefined };
      set_person_active: {
        Args: { p_person: string; p_active: boolean };
        Returns: undefined;
      };
      use_person_link: {
        Args: { p_token: string; p_password: string };
        Returns: string;
      };
      tenant_has_feature: {
        Args: { p_tenant: string; p_feature: string };
        Returns: boolean;
      };
      tenant_by_slug: {
        Args: { p_slug: string };
        Returns: { id: string; slug: string; name: string; theme: Json }[];
      };
    };
    Enums: {
      coupon_kind: CouponKind;
      customer_type: CustomerType;
      member_role: MemberRole;
      price_list_kind: PriceListKind;
      product_unit: ProductUnit;
      subscription_status: SubscriptionStatus;
    };
    CompositeTypes: { [_ in never]: never };
  };
};

type PublicSchema = Database["public"];

export type Tables<T extends keyof PublicSchema["Tables"]> =
  PublicSchema["Tables"][T]["Row"];
export type TablesInsert<T extends keyof PublicSchema["Tables"]> =
  PublicSchema["Tables"][T]["Insert"];
export type TablesUpdate<T extends keyof PublicSchema["Tables"]> =
  PublicSchema["Tables"][T]["Update"];
export type Enums<T extends keyof PublicSchema["Enums"]> =
  PublicSchema["Enums"][T];
