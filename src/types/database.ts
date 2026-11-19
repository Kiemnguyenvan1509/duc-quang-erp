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
  public: {
    Tables: {
      app_settings: {
        Row: {
          key: string
          note: string | null
          updated_at: string
          value: Json
        }
        Insert: {
          key: string
          note?: string | null
          updated_at?: string
          value: Json
        }
        Update: {
          key?: string
          note?: string | null
          updated_at?: string
          value?: Json
        }
        Relationships: []
      }
      audit_logs: {
        Row: {
          actor_id: string | null
          created_at: string
          id: number
          new_data: Json | null
          old_data: Json | null
          operation: string
          record_id: string | null
          table_name: string
        }
        Insert: {
          actor_id?: string | null
          created_at?: string
          id?: never
          new_data?: Json | null
          old_data?: Json | null
          operation: string
          record_id?: string | null
          table_name: string
        }
        Update: {
          actor_id?: string | null
          created_at?: string
          id?: never
          new_data?: Json | null
          old_data?: Json | null
          operation?: string
          record_id?: string | null
          table_name?: string
        }
        Relationships: []
      }
      care_activities: {
        Row: {
          content: string
          created_at: string
          created_by: string
          customer_id: string
          id: string
          next_follow_up_at: string | null
          occurred_at: string
          opportunity_id: string | null
          type: Database["public"]["Enums"]["activity_type"]
        }
        Insert: {
          content: string
          created_at?: string
          created_by?: string
          customer_id: string
          id?: string
          next_follow_up_at?: string | null
          occurred_at?: string
          opportunity_id?: string | null
          type?: Database["public"]["Enums"]["activity_type"]
        }
        Update: {
          content?: string
          created_at?: string
          created_by?: string
          customer_id?: string
          id?: string
          next_follow_up_at?: string | null
          occurred_at?: string
          opportunity_id?: string | null
          type?: Database["public"]["Enums"]["activity_type"]
        }
        Relationships: [
          {
            foreignKeyName: "care_activities_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "care_activities_customer_id_fkey"
            columns: ["customer_id"]
            isOneToOne: false
            referencedRelation: "customers"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "care_activities_opportunity_fk"
            columns: ["opportunity_id"]
            isOneToOne: false
            referencedRelation: "opportunities"
            referencedColumns: ["id"]
          },
        ]
      }
      contract_payment_terms: {
        Row: {
          amount: number
          condition_note: string | null
          contract_id: string
          due_date: string | null
          id: string
          name: string
          percent: number | null
          seq: number
        }
        Insert: {
          amount: number
          condition_note?: string | null
          contract_id: string
          due_date?: string | null
          id?: string
          name: string
          percent?: number | null
          seq: number
        }
        Update: {
          amount?: number
          condition_note?: string | null
          contract_id?: string
          due_date?: string | null
          id?: string
          name?: string
          percent?: number | null
          seq?: number
        }
        Relationships: [
          {
            foreignKeyName: "contract_payment_terms_contract_id_fkey"
            columns: ["contract_id"]
            isOneToOne: false
            referencedRelation: "contracts"
            referencedColumns: ["id"]
          },
        ]
      }
      contracts: {
        Row: {
          approval_note: string | null
          approved_at: string | null
          approved_by: string | null
          code: string
          contract_type: Database["public"]["Enums"]["contract_type"]
          created_at: string
          created_by: string | null
          customer_id: string
          deleted_at: string | null
          department_id: string | null
          end_date: string | null
          handed_over_at: string | null
          id: string
          maintenance_interval_months: number | null
          note: string | null
          opportunity_id: string | null
          owner_id: string | null
          quotation_id: string | null
          signed_date: string | null
          start_date: string | null
          status: Database["public"]["Enums"]["contract_status"]
          title: string
          updated_at: string
          value: number
          vat_rate: number
        }
        Insert: {
          approval_note?: string | null
          approved_at?: string | null
          approved_by?: string | null
          code?: string
          contract_type: Database["public"]["Enums"]["contract_type"]
          created_at?: string
          created_by?: string | null
          customer_id: string
          deleted_at?: string | null
          department_id?: string | null
          end_date?: string | null
          handed_over_at?: string | null
          id?: string
          maintenance_interval_months?: number | null
          note?: string | null
          opportunity_id?: string | null
          owner_id?: string | null
          quotation_id?: string | null
          signed_date?: string | null
          start_date?: string | null
          status?: Database["public"]["Enums"]["contract_status"]
          title: string
          updated_at?: string
          value?: number
          vat_rate?: number
        }
        Update: {
          approval_note?: string | null
          approved_at?: string | null
          approved_by?: string | null
          code?: string
          contract_type?: Database["public"]["Enums"]["contract_type"]
          created_at?: string
          created_by?: string | null
          customer_id?: string
          deleted_at?: string | null
          department_id?: string | null
          end_date?: string | null
          handed_over_at?: string | null
          id?: string
          maintenance_interval_months?: number | null
          note?: string | null
          opportunity_id?: string | null
          owner_id?: string | null
          quotation_id?: string | null
          signed_date?: string | null
          start_date?: string | null
          status?: Database["public"]["Enums"]["contract_status"]
          title?: string
          updated_at?: string
          value?: number
          vat_rate?: number
        }
        Relationships: [
          {
            foreignKeyName: "contracts_approved_by_fkey"
            columns: ["approved_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "contracts_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "contracts_customer_id_fkey"
            columns: ["customer_id"]
            isOneToOne: false
            referencedRelation: "customers"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "contracts_department_id_fkey"
            columns: ["department_id"]
            isOneToOne: false
            referencedRelation: "departments"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "contracts_opportunity_id_fkey"
            columns: ["opportunity_id"]
            isOneToOne: false
            referencedRelation: "opportunities"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "contracts_owner_id_fkey"
            columns: ["owner_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "contracts_quotation_id_fkey"
            columns: ["quotation_id"]
            isOneToOne: false
            referencedRelation: "quotations"
            referencedColumns: ["id"]
          },
        ]
      }
      customer_assignments: {
        Row: {
          assigned_at: string
          assigned_by: string | null
          customer_id: string
          from_user: string | null
          id: number
          reason: string | null
          to_user: string | null
        }
        Insert: {
          assigned_at?: string
          assigned_by?: string | null
          customer_id: string
          from_user?: string | null
          id?: never
          reason?: string | null
          to_user?: string | null
        }
        Update: {
          assigned_at?: string
          assigned_by?: string | null
          customer_id?: string
          from_user?: string | null
          id?: never
          reason?: string | null
          to_user?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "customer_assignments_assigned_by_fkey"
            columns: ["assigned_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "customer_assignments_customer_id_fkey"
            columns: ["customer_id"]
            isOneToOne: false
            referencedRelation: "customers"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "customer_assignments_from_user_fkey"
            columns: ["from_user"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "customer_assignments_to_user_fkey"
            columns: ["to_user"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      customers: {
        Row: {
          address: string | null
          assigned_at: string | null
          code: string
          contact_name: string | null
          contact_title: string | null
          created_at: string
          created_by: string | null
          deleted_at: string | null
          department_id: string | null
          email: string | null
          id: string
          kind: Database["public"]["Enums"]["customer_kind"]
          last_activity_at: string | null
          name: string
          need_note: string | null
          next_follow_up_at: string | null
          owner_id: string | null
          phone: string
          phone_normalized: string | null
          source: Database["public"]["Enums"]["customer_source"]
          source_note: string | null
          tax_code: string | null
          updated_at: string
        }
        Insert: {
          address?: string | null
          assigned_at?: string | null
          code?: string
          contact_name?: string | null
          contact_title?: string | null
          created_at?: string
          created_by?: string | null
          deleted_at?: string | null
          department_id?: string | null
          email?: string | null
          id?: string
          kind?: Database["public"]["Enums"]["customer_kind"]
          last_activity_at?: string | null
          name: string
          need_note?: string | null
          next_follow_up_at?: string | null
          owner_id?: string | null
          phone: string
          phone_normalized?: string | null
          source?: Database["public"]["Enums"]["customer_source"]
          source_note?: string | null
          tax_code?: string | null
          updated_at?: string
        }
        Update: {
          address?: string | null
          assigned_at?: string | null
          code?: string
          contact_name?: string | null
          contact_title?: string | null
          created_at?: string
          created_by?: string | null
          deleted_at?: string | null
          department_id?: string | null
          email?: string | null
          id?: string
          kind?: Database["public"]["Enums"]["customer_kind"]
          last_activity_at?: string | null
          name?: string
          need_note?: string | null
          next_follow_up_at?: string | null
          owner_id?: string | null
          phone?: string
          phone_normalized?: string | null
          source?: Database["public"]["Enums"]["customer_source"]
          source_note?: string | null
          tax_code?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "customers_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "customers_department_id_fkey"
            columns: ["department_id"]
            isOneToOne: false
            referencedRelation: "departments"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "customers_owner_id_fkey"
            columns: ["owner_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      departments: {
        Row: {
          code: string
          created_at: string
          id: string
          name: string
        }
        Insert: {
          code: string
          created_at?: string
          id?: string
          name: string
        }
        Update: {
          code?: string
          created_at?: string
          id?: string
          name?: string
        }
        Relationships: []
      }
      elevators: {
        Row: {
          brand: string | null
          capacity_kg: number | null
          code: string
          created_at: string
          created_by: string | null
          customer_id: string
          deleted_at: string | null
          elevator_kind: string | null
          floors: number | null
          handover_date: string | null
          id: string
          location: string | null
          maintenance_contract_id: string | null
          model: string | null
          note: string | null
          origin: Database["public"]["Enums"]["elevator_origin"]
          original_installer: string | null
          project_id: string | null
          public_token: string
          serial_no: string | null
          speed_mps: number | null
          status: Database["public"]["Enums"]["elevator_status"]
          technician_id: string | null
          updated_at: string
          warranty_until: string | null
        }
        Insert: {
          brand?: string | null
          capacity_kg?: number | null
          code?: string
          created_at?: string
          created_by?: string | null
          customer_id: string
          deleted_at?: string | null
          elevator_kind?: string | null
          floors?: number | null
          handover_date?: string | null
          id?: string
          location?: string | null
          maintenance_contract_id?: string | null
          model?: string | null
          note?: string | null
          origin?: Database["public"]["Enums"]["elevator_origin"]
          original_installer?: string | null
          project_id?: string | null
          public_token?: string
          serial_no?: string | null
          speed_mps?: number | null
          status?: Database["public"]["Enums"]["elevator_status"]
          technician_id?: string | null
          updated_at?: string
          warranty_until?: string | null
        }
        Update: {
          brand?: string | null
          capacity_kg?: number | null
          code?: string
          created_at?: string
          created_by?: string | null
          customer_id?: string
          deleted_at?: string | null
          elevator_kind?: string | null
          floors?: number | null
          handover_date?: string | null
          id?: string
          location?: string | null
          maintenance_contract_id?: string | null
          model?: string | null
          note?: string | null
          origin?: Database["public"]["Enums"]["elevator_origin"]
          original_installer?: string | null
          project_id?: string | null
          public_token?: string
          serial_no?: string | null
          speed_mps?: number | null
          status?: Database["public"]["Enums"]["elevator_status"]
          technician_id?: string | null
          updated_at?: string
          warranty_until?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "elevators_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "elevators_customer_id_fkey"
            columns: ["customer_id"]
            isOneToOne: false
            referencedRelation: "customers"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "elevators_maintenance_contract_id_fkey"
            columns: ["maintenance_contract_id"]
            isOneToOne: false
            referencedRelation: "contracts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "elevators_project_id_fkey"
            columns: ["project_id"]
            isOneToOne: false
            referencedRelation: "projects"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "elevators_technician_id_fkey"
            columns: ["technician_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      incidents: {
        Row: {
          code: string
          created_at: string
          created_by: string | null
          customer_id: string | null
          deleted_at: string | null
          description: string
          elevator_id: string
          id: string
          proposal: string | null
          reported_at: string
          reporter_name: string | null
          reporter_phone: string | null
          resolved_at: string | null
          severity: Database["public"]["Enums"]["incident_severity"]
          source: string
          status: Database["public"]["Enums"]["incident_status"]
          updated_at: string
          work_order_id: string | null
        }
        Insert: {
          code?: string
          created_at?: string
          created_by?: string | null
          customer_id?: string | null
          deleted_at?: string | null
          description: string
          elevator_id: string
          id?: string
          proposal?: string | null
          reported_at?: string
          reporter_name?: string | null
          reporter_phone?: string | null
          resolved_at?: string | null
          severity?: Database["public"]["Enums"]["incident_severity"]
          source?: string
          status?: Database["public"]["Enums"]["incident_status"]
          updated_at?: string
          work_order_id?: string | null
        }
        Update: {
          code?: string
          created_at?: string
          created_by?: string | null
          customer_id?: string | null
          deleted_at?: string | null
          description?: string
          elevator_id?: string
          id?: string
          proposal?: string | null
          reported_at?: string
          reporter_name?: string | null
          reporter_phone?: string | null
          resolved_at?: string | null
          severity?: Database["public"]["Enums"]["incident_severity"]
          source?: string
          status?: Database["public"]["Enums"]["incident_status"]
          updated_at?: string
          work_order_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "incidents_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "incidents_customer_id_fkey"
            columns: ["customer_id"]
            isOneToOne: false
            referencedRelation: "customers"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "incidents_elevator_id_fkey"
            columns: ["elevator_id"]
            isOneToOne: false
            referencedRelation: "elevators"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "incidents_work_order_id_fkey"
            columns: ["work_order_id"]
            isOneToOne: false
            referencedRelation: "work_orders"
            referencedColumns: ["id"]
          },
        ]
      }
      items: {
        Row: {
          category: string | null
          code: string
          created_at: string
          created_by: string | null
          deleted_at: string | null
          id: string
          location: string | null
          min_stock: number
          name: string
          note: string | null
          on_hand: number
          spec: string | null
          unit: string
          unit_cost: number
          updated_at: string
        }
        Insert: {
          category?: string | null
          code?: string
          created_at?: string
          created_by?: string | null
          deleted_at?: string | null
          id?: string
          location?: string | null
          min_stock?: number
          name: string
          note?: string | null
          on_hand?: number
          spec?: string | null
          unit?: string
          unit_cost?: number
          updated_at?: string
        }
        Update: {
          category?: string | null
          code?: string
          created_at?: string
          created_by?: string | null
          deleted_at?: string | null
          id?: string
          location?: string | null
          min_stock?: number
          name?: string
          note?: string | null
          on_hand?: number
          spec?: string | null
          unit?: string
          unit_cost?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "items_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      notifications: {
        Row: {
          body: string | null
          created_at: string
          dedupe_key: string | null
          id: number
          kind: string
          link: string | null
          read_at: string | null
          title: string
          user_id: string
        }
        Insert: {
          body?: string | null
          created_at?: string
          dedupe_key?: string | null
          id?: never
          kind: string
          link?: string | null
          read_at?: string | null
          title: string
          user_id: string
        }
        Update: {
          body?: string | null
          created_at?: string
          dedupe_key?: string | null
          id?: never
          kind?: string
          link?: string | null
          read_at?: string | null
          title?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "notifications_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      opportunities: {
        Row: {
          closed_at: string | null
          code: string
          created_at: string
          created_by: string | null
          customer_id: string
          deleted_at: string | null
          department_id: string | null
          elevator_count: number
          expected_value: number
          id: string
          lost_reason: string | null
          next_action_at: string | null
          next_action_note: string | null
          owner_id: string | null
          stage: Database["public"]["Enums"]["opportunity_stage"]
          title: string
          updated_at: string
        }
        Insert: {
          closed_at?: string | null
          code?: string
          created_at?: string
          created_by?: string | null
          customer_id: string
          deleted_at?: string | null
          department_id?: string | null
          elevator_count?: number
          expected_value?: number
          id?: string
          lost_reason?: string | null
          next_action_at?: string | null
          next_action_note?: string | null
          owner_id?: string | null
          stage?: Database["public"]["Enums"]["opportunity_stage"]
          title: string
          updated_at?: string
        }
        Update: {
          closed_at?: string | null
          code?: string
          created_at?: string
          created_by?: string | null
          customer_id?: string
          deleted_at?: string | null
          department_id?: string | null
          elevator_count?: number
          expected_value?: number
          id?: string
          lost_reason?: string | null
          next_action_at?: string | null
          next_action_note?: string | null
          owner_id?: string | null
          stage?: Database["public"]["Enums"]["opportunity_stage"]
          title?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "opportunities_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "opportunities_customer_id_fkey"
            columns: ["customer_id"]
            isOneToOne: false
            referencedRelation: "customers"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "opportunities_department_id_fkey"
            columns: ["department_id"]
            isOneToOne: false
            referencedRelation: "departments"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "opportunities_owner_id_fkey"
            columns: ["owner_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      payables: {
        Row: {
          amount: number
          code: string
          created_at: string
          created_by: string | null
          deleted_at: string | null
          description: string
          due_date: string | null
          id: string
          invoice_no: string | null
          note: string | null
          paid_amount: number
          status: Database["public"]["Enums"]["debt_status"]
          supplier_id: string
          updated_at: string
        }
        Insert: {
          amount: number
          code?: string
          created_at?: string
          created_by?: string | null
          deleted_at?: string | null
          description: string
          due_date?: string | null
          id?: string
          invoice_no?: string | null
          note?: string | null
          paid_amount?: number
          status?: Database["public"]["Enums"]["debt_status"]
          supplier_id: string
          updated_at?: string
        }
        Update: {
          amount?: number
          code?: string
          created_at?: string
          created_by?: string | null
          deleted_at?: string | null
          description?: string
          due_date?: string | null
          id?: string
          invoice_no?: string | null
          note?: string | null
          paid_amount?: number
          status?: Database["public"]["Enums"]["debt_status"]
          supplier_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "payables_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "payables_supplier_id_fkey"
            columns: ["supplier_id"]
            isOneToOne: false
            referencedRelation: "suppliers"
            referencedColumns: ["id"]
          },
        ]
      }
      payments: {
        Row: {
          amount: number
          cancel_reason: string | null
          category: Database["public"]["Enums"]["expense_category"]
          code: string
          confirmed_at: string | null
          confirmed_by: string | null
          created_at: string
          created_by: string | null
          id: string
          method: Database["public"]["Enums"]["payment_method"]
          note: string | null
          paid_date: string
          payable_id: string | null
          payee_name: string | null
          reconciled_at: string | null
          reconciled_by: string | null
          reference: string | null
          status: Database["public"]["Enums"]["voucher_status"]
          supplier_id: string | null
          updated_at: string
        }
        Insert: {
          amount: number
          cancel_reason?: string | null
          category?: Database["public"]["Enums"]["expense_category"]
          code?: string
          confirmed_at?: string | null
          confirmed_by?: string | null
          created_at?: string
          created_by?: string | null
          id?: string
          method?: Database["public"]["Enums"]["payment_method"]
          note?: string | null
          paid_date?: string
          payable_id?: string | null
          payee_name?: string | null
          reconciled_at?: string | null
          reconciled_by?: string | null
          reference?: string | null
          status?: Database["public"]["Enums"]["voucher_status"]
          supplier_id?: string | null
          updated_at?: string
        }
        Update: {
          amount?: number
          cancel_reason?: string | null
          category?: Database["public"]["Enums"]["expense_category"]
          code?: string
          confirmed_at?: string | null
          confirmed_by?: string | null
          created_at?: string
          created_by?: string | null
          id?: string
          method?: Database["public"]["Enums"]["payment_method"]
          note?: string | null
          paid_date?: string
          payable_id?: string | null
          payee_name?: string | null
          reconciled_at?: string | null
          reconciled_by?: string | null
          reference?: string | null
          status?: Database["public"]["Enums"]["voucher_status"]
          supplier_id?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "payments_confirmed_by_fkey"
            columns: ["confirmed_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "payments_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "payments_payable_id_fkey"
            columns: ["payable_id"]
            isOneToOne: false
            referencedRelation: "payables"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "payments_reconciled_by_fkey"
            columns: ["reconciled_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "payments_supplier_id_fkey"
            columns: ["supplier_id"]
            isOneToOne: false
            referencedRelation: "suppliers"
            referencedColumns: ["id"]
          },
        ]
      }
      profiles: {
        Row: {
          created_at: string
          department_id: string | null
          email: string | null
          full_name: string
          id: string
          phone: string | null
          position: string | null
          status: Database["public"]["Enums"]["user_status"]
          updated_at: string
          username: string | null
        }
        Insert: {
          created_at?: string
          department_id?: string | null
          email?: string | null
          full_name?: string
          id: string
          phone?: string | null
          position?: string | null
          status?: Database["public"]["Enums"]["user_status"]
          updated_at?: string
          username?: string | null
        }
        Update: {
          created_at?: string
          department_id?: string | null
          email?: string | null
          full_name?: string
          id?: string
          phone?: string | null
          position?: string | null
          status?: Database["public"]["Enums"]["user_status"]
          updated_at?: string
          username?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "profiles_department_id_fkey"
            columns: ["department_id"]
            isOneToOne: false
            referencedRelation: "departments"
            referencedColumns: ["id"]
          },
        ]
      }
      projects: {
        Row: {
          address: string | null
          code: string
          contract_id: string | null
          created_at: string
          created_by: string | null
          customer_id: string
          deleted_at: string | null
          elevator_count: number
          expected_handover: string | null
          handover_date: string | null
          id: string
          name: string
          note: string | null
          progress: number
          sale_owner_id: string | null
          start_date: string | null
          status: Database["public"]["Enums"]["project_status"]
          technical_lead_id: string | null
          updated_at: string
        }
        Insert: {
          address?: string | null
          code?: string
          contract_id?: string | null
          created_at?: string
          created_by?: string | null
          customer_id: string
          deleted_at?: string | null
          elevator_count?: number
          expected_handover?: string | null
          handover_date?: string | null
          id?: string
          name: string
          note?: string | null
          progress?: number
          sale_owner_id?: string | null
          start_date?: string | null
          status?: Database["public"]["Enums"]["project_status"]
          technical_lead_id?: string | null
          updated_at?: string
        }
        Update: {
          address?: string | null
          code?: string
          contract_id?: string | null
          created_at?: string
          created_by?: string | null
          customer_id?: string
          deleted_at?: string | null
          elevator_count?: number
          expected_handover?: string | null
          handover_date?: string | null
          id?: string
          name?: string
          note?: string | null
          progress?: number
          sale_owner_id?: string | null
          start_date?: string | null
          status?: Database["public"]["Enums"]["project_status"]
          technical_lead_id?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "projects_contract_id_fkey"
            columns: ["contract_id"]
            isOneToOne: false
            referencedRelation: "contracts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "projects_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "projects_customer_id_fkey"
            columns: ["customer_id"]
            isOneToOne: false
            referencedRelation: "customers"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "projects_sale_owner_id_fkey"
            columns: ["sale_owner_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "projects_technical_lead_id_fkey"
            columns: ["technical_lead_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      quotation_items: {
        Row: {
          amount: number | null
          description: string
          id: string
          quantity: number
          quotation_id: string
          sort_order: number
          unit: string
          unit_price: number
        }
        Insert: {
          amount?: number | null
          description: string
          id?: string
          quantity?: number
          quotation_id: string
          sort_order?: number
          unit?: string
          unit_price?: number
        }
        Update: {
          amount?: number | null
          description?: string
          id?: string
          quantity?: number
          quotation_id?: string
          sort_order?: number
          unit?: string
          unit_price?: number
        }
        Relationships: [
          {
            foreignKeyName: "quotation_items_quotation_id_fkey"
            columns: ["quotation_id"]
            isOneToOne: false
            referencedRelation: "quotations"
            referencedColumns: ["id"]
          },
        ]
      }
      quotations: {
        Row: {
          approval_note: string | null
          approved_at: string | null
          approved_by: string | null
          code: string
          created_at: string
          created_by: string | null
          customer_id: string
          deleted_at: string | null
          department_id: string | null
          discount: number
          id: string
          note: string | null
          opportunity_id: string | null
          owner_id: string | null
          sent_at: string | null
          status: Database["public"]["Enums"]["quotation_status"]
          subtotal: number
          title: string
          total: number
          updated_at: string
          valid_until: string | null
          vat_rate: number
        }
        Insert: {
          approval_note?: string | null
          approved_at?: string | null
          approved_by?: string | null
          code?: string
          created_at?: string
          created_by?: string | null
          customer_id: string
          deleted_at?: string | null
          department_id?: string | null
          discount?: number
          id?: string
          note?: string | null
          opportunity_id?: string | null
          owner_id?: string | null
          sent_at?: string | null
          status?: Database["public"]["Enums"]["quotation_status"]
          subtotal?: number
          title: string
          total?: number
          updated_at?: string
          valid_until?: string | null
          vat_rate?: number
        }
        Update: {
          approval_note?: string | null
          approved_at?: string | null
          approved_by?: string | null
          code?: string
          created_at?: string
          created_by?: string | null
          customer_id?: string
          deleted_at?: string | null
          department_id?: string | null
          discount?: number
          id?: string
          note?: string | null
          opportunity_id?: string | null
          owner_id?: string | null
          sent_at?: string | null
          status?: Database["public"]["Enums"]["quotation_status"]
          subtotal?: number
          title?: string
          total?: number
          updated_at?: string
          valid_until?: string | null
          vat_rate?: number
        }
        Relationships: [
          {
            foreignKeyName: "quotations_approved_by_fkey"
            columns: ["approved_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "quotations_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "quotations_customer_id_fkey"
            columns: ["customer_id"]
            isOneToOne: false
            referencedRelation: "customers"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "quotations_department_id_fkey"
            columns: ["department_id"]
            isOneToOne: false
            referencedRelation: "departments"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "quotations_opportunity_id_fkey"
            columns: ["opportunity_id"]
            isOneToOne: false
            referencedRelation: "opportunities"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "quotations_owner_id_fkey"
            columns: ["owner_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      receipts: {
        Row: {
          amount: number
          cancel_reason: string | null
          code: string
          confirmed_at: string | null
          confirmed_by: string | null
          created_at: string
          created_by: string | null
          customer_id: string | null
          id: string
          method: Database["public"]["Enums"]["payment_method"]
          note: string | null
          payer_name: string | null
          receivable_id: string | null
          received_date: string
          reconciled_at: string | null
          reconciled_by: string | null
          reference: string | null
          status: Database["public"]["Enums"]["voucher_status"]
          updated_at: string
        }
        Insert: {
          amount: number
          cancel_reason?: string | null
          code?: string
          confirmed_at?: string | null
          confirmed_by?: string | null
          created_at?: string
          created_by?: string | null
          customer_id?: string | null
          id?: string
          method?: Database["public"]["Enums"]["payment_method"]
          note?: string | null
          payer_name?: string | null
          receivable_id?: string | null
          received_date?: string
          reconciled_at?: string | null
          reconciled_by?: string | null
          reference?: string | null
          status?: Database["public"]["Enums"]["voucher_status"]
          updated_at?: string
        }
        Update: {
          amount?: number
          cancel_reason?: string | null
          code?: string
          confirmed_at?: string | null
          confirmed_by?: string | null
          created_at?: string
          created_by?: string | null
          customer_id?: string | null
          id?: string
          method?: Database["public"]["Enums"]["payment_method"]
          note?: string | null
          payer_name?: string | null
          receivable_id?: string | null
          received_date?: string
          reconciled_at?: string | null
          reconciled_by?: string | null
          reference?: string | null
          status?: Database["public"]["Enums"]["voucher_status"]
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "receipts_confirmed_by_fkey"
            columns: ["confirmed_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "receipts_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "receipts_customer_id_fkey"
            columns: ["customer_id"]
            isOneToOne: false
            referencedRelation: "customers"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "receipts_receivable_id_fkey"
            columns: ["receivable_id"]
            isOneToOne: false
            referencedRelation: "receivables"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "receipts_reconciled_by_fkey"
            columns: ["reconciled_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      receivables: {
        Row: {
          amount: number
          code: string
          collector_id: string | null
          contract_id: string | null
          created_at: string
          created_by: string | null
          customer_id: string
          deleted_at: string | null
          description: string
          due_date: string | null
          id: string
          note: string | null
          paid_amount: number
          payment_term_id: string | null
          quotation_id: string | null
          source: Database["public"]["Enums"]["receivable_source"]
          status: Database["public"]["Enums"]["debt_status"]
          updated_at: string
          work_order_id: string | null
        }
        Insert: {
          amount: number
          code?: string
          collector_id?: string | null
          contract_id?: string | null
          created_at?: string
          created_by?: string | null
          customer_id: string
          deleted_at?: string | null
          description: string
          due_date?: string | null
          id?: string
          note?: string | null
          paid_amount?: number
          payment_term_id?: string | null
          quotation_id?: string | null
          source: Database["public"]["Enums"]["receivable_source"]
          status?: Database["public"]["Enums"]["debt_status"]
          updated_at?: string
          work_order_id?: string | null
        }
        Update: {
          amount?: number
          code?: string
          collector_id?: string | null
          contract_id?: string | null
          created_at?: string
          created_by?: string | null
          customer_id?: string
          deleted_at?: string | null
          description?: string
          due_date?: string | null
          id?: string
          note?: string | null
          paid_amount?: number
          payment_term_id?: string | null
          quotation_id?: string | null
          source?: Database["public"]["Enums"]["receivable_source"]
          status?: Database["public"]["Enums"]["debt_status"]
          updated_at?: string
          work_order_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "receivables_collector_id_fkey"
            columns: ["collector_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "receivables_contract_id_fkey"
            columns: ["contract_id"]
            isOneToOne: false
            referencedRelation: "contracts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "receivables_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "receivables_customer_id_fkey"
            columns: ["customer_id"]
            isOneToOne: false
            referencedRelation: "customers"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "receivables_payment_term_id_fkey"
            columns: ["payment_term_id"]
            isOneToOne: true
            referencedRelation: "contract_payment_terms"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "receivables_quotation_id_fkey"
            columns: ["quotation_id"]
            isOneToOne: false
            referencedRelation: "quotations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "receivables_work_order_id_fkey"
            columns: ["work_order_id"]
            isOneToOne: true
            referencedRelation: "work_orders"
            referencedColumns: ["id"]
          },
        ]
      }
      role_permissions: {
        Row: {
          action: Database["public"]["Enums"]["app_action"]
          module: Database["public"]["Enums"]["app_module"]
          role_code: string
          scope: Database["public"]["Enums"]["data_scope"]
        }
        Insert: {
          action: Database["public"]["Enums"]["app_action"]
          module: Database["public"]["Enums"]["app_module"]
          role_code: string
          scope?: Database["public"]["Enums"]["data_scope"]
        }
        Update: {
          action?: Database["public"]["Enums"]["app_action"]
          module?: Database["public"]["Enums"]["app_module"]
          role_code?: string
          scope?: Database["public"]["Enums"]["data_scope"]
        }
        Relationships: [
          {
            foreignKeyName: "role_permissions_role_code_fkey"
            columns: ["role_code"]
            isOneToOne: false
            referencedRelation: "roles"
            referencedColumns: ["code"]
          },
        ]
      }
      roles: {
        Row: {
          code: string
          description: string | null
          name: string
          sort_order: number
        }
        Insert: {
          code: string
          description?: string | null
          name: string
          sort_order?: number
        }
        Update: {
          code?: string
          description?: string | null
          name?: string
          sort_order?: number
        }
        Relationships: []
      }
      sales_targets: {
        Row: {
          month: string
          target_amount: number
          user_id: string
        }
        Insert: {
          month: string
          target_amount: number
          user_id: string
        }
        Update: {
          month?: string
          target_amount?: number
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "sales_targets_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      stock_movements: {
        Row: {
          balance_after: number
          created_by: string | null
          delta: number
          id: number
          item_id: string
          line_id: string | null
          moved_at: string
          voucher_id: string
        }
        Insert: {
          balance_after: number
          created_by?: string | null
          delta: number
          id?: never
          item_id: string
          line_id?: string | null
          moved_at?: string
          voucher_id: string
        }
        Update: {
          balance_after?: number
          created_by?: string | null
          delta?: number
          id?: never
          item_id?: string
          line_id?: string | null
          moved_at?: string
          voucher_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "stock_movements_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "stock_movements_item_id_fkey"
            columns: ["item_id"]
            isOneToOne: false
            referencedRelation: "items"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "stock_movements_line_id_fkey"
            columns: ["line_id"]
            isOneToOne: false
            referencedRelation: "stock_voucher_lines"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "stock_movements_voucher_id_fkey"
            columns: ["voucher_id"]
            isOneToOne: false
            referencedRelation: "stock_vouchers"
            referencedColumns: ["id"]
          },
        ]
      }
      stock_voucher_lines: {
        Row: {
          created_at: string
          id: string
          item_id: string
          note: string | null
          quantity: number
          system_qty: number | null
          unit_cost: number | null
          voucher_id: string
          wo_material_id: string | null
        }
        Insert: {
          created_at?: string
          id?: string
          item_id: string
          note?: string | null
          quantity: number
          system_qty?: number | null
          unit_cost?: number | null
          voucher_id: string
          wo_material_id?: string | null
        }
        Update: {
          created_at?: string
          id?: string
          item_id?: string
          note?: string | null
          quantity?: number
          system_qty?: number | null
          unit_cost?: number | null
          voucher_id?: string
          wo_material_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "stock_voucher_lines_item_id_fkey"
            columns: ["item_id"]
            isOneToOne: false
            referencedRelation: "items"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "stock_voucher_lines_voucher_id_fkey"
            columns: ["voucher_id"]
            isOneToOne: false
            referencedRelation: "stock_vouchers"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "stock_voucher_lines_wo_material_id_fkey"
            columns: ["wo_material_id"]
            isOneToOne: false
            referencedRelation: "work_order_materials"
            referencedColumns: ["id"]
          },
        ]
      }
      stock_vouchers: {
        Row: {
          approval_note: string | null
          approved_at: string | null
          approved_by: string | null
          code: string
          created_at: string
          created_by: string | null
          deleted_at: string | null
          id: string
          kind: Database["public"]["Enums"]["stock_voucher_kind"]
          note: string | null
          reason: string | null
          requested_by: string | null
          status: Database["public"]["Enums"]["stock_voucher_status"]
          submitted_at: string | null
          supplier_id: string | null
          updated_at: string
          voucher_date: string
          work_order_id: string | null
        }
        Insert: {
          approval_note?: string | null
          approved_at?: string | null
          approved_by?: string | null
          code?: string
          created_at?: string
          created_by?: string | null
          deleted_at?: string | null
          id?: string
          kind: Database["public"]["Enums"]["stock_voucher_kind"]
          note?: string | null
          reason?: string | null
          requested_by?: string | null
          status?: Database["public"]["Enums"]["stock_voucher_status"]
          submitted_at?: string | null
          supplier_id?: string | null
          updated_at?: string
          voucher_date?: string
          work_order_id?: string | null
        }
        Update: {
          approval_note?: string | null
          approved_at?: string | null
          approved_by?: string | null
          code?: string
          created_at?: string
          created_by?: string | null
          deleted_at?: string | null
          id?: string
          kind?: Database["public"]["Enums"]["stock_voucher_kind"]
          note?: string | null
          reason?: string | null
          requested_by?: string | null
          status?: Database["public"]["Enums"]["stock_voucher_status"]
          submitted_at?: string | null
          supplier_id?: string | null
          updated_at?: string
          voucher_date?: string
          work_order_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "stock_vouchers_approved_by_fkey"
            columns: ["approved_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "stock_vouchers_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "stock_vouchers_requested_by_fkey"
            columns: ["requested_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "stock_vouchers_supplier_id_fkey"
            columns: ["supplier_id"]
            isOneToOne: false
            referencedRelation: "suppliers"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "stock_vouchers_work_order_id_fkey"
            columns: ["work_order_id"]
            isOneToOne: false
            referencedRelation: "work_orders"
            referencedColumns: ["id"]
          },
        ]
      }
      suppliers: {
        Row: {
          address: string | null
          bank_info: string | null
          code: string
          created_at: string
          created_by: string | null
          deleted_at: string | null
          email: string | null
          id: string
          name: string
          note: string | null
          phone: string | null
          tax_code: string | null
          updated_at: string
        }
        Insert: {
          address?: string | null
          bank_info?: string | null
          code?: string
          created_at?: string
          created_by?: string | null
          deleted_at?: string | null
          email?: string | null
          id?: string
          name: string
          note?: string | null
          phone?: string | null
          tax_code?: string | null
          updated_at?: string
        }
        Update: {
          address?: string | null
          bank_info?: string | null
          code?: string
          created_at?: string
          created_by?: string | null
          deleted_at?: string | null
          email?: string | null
          id?: string
          name?: string
          note?: string | null
          phone?: string | null
          tax_code?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "suppliers_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      user_roles: {
        Row: {
          granted_at: string
          granted_by: string | null
          role_code: string
          user_id: string
        }
        Insert: {
          granted_at?: string
          granted_by?: string | null
          role_code: string
          user_id: string
        }
        Update: {
          granted_at?: string
          granted_by?: string | null
          role_code?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "user_roles_granted_by_fkey"
            columns: ["granted_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "user_roles_role_code_fkey"
            columns: ["role_code"]
            isOneToOne: false
            referencedRelation: "roles"
            referencedColumns: ["code"]
          },
          {
            foreignKeyName: "user_roles_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      work_order_materials: {
        Row: {
          created_at: string
          created_by: string | null
          id: string
          item_id: string | null
          material_name: string
          note: string | null
          quantity: number
          unit: string
          work_order_id: string
        }
        Insert: {
          created_at?: string
          created_by?: string | null
          id?: string
          item_id?: string | null
          material_name: string
          note?: string | null
          quantity: number
          unit?: string
          work_order_id: string
        }
        Update: {
          created_at?: string
          created_by?: string | null
          id?: string
          item_id?: string | null
          material_name?: string
          note?: string | null
          quantity?: number
          unit?: string
          work_order_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "work_order_materials_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "work_order_materials_item_id_fkey"
            columns: ["item_id"]
            isOneToOne: false
            referencedRelation: "items"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "work_order_materials_work_order_id_fkey"
            columns: ["work_order_id"]
            isOneToOne: false
            referencedRelation: "work_orders"
            referencedColumns: ["id"]
          },
        ]
      }
      work_order_photos: {
        Row: {
          caption: string | null
          created_at: string
          id: string
          storage_path: string
          uploaded_by: string | null
          work_order_id: string
        }
        Insert: {
          caption?: string | null
          created_at?: string
          id?: string
          storage_path: string
          uploaded_by?: string | null
          work_order_id: string
        }
        Update: {
          caption?: string | null
          created_at?: string
          id?: string
          storage_path?: string
          uploaded_by?: string | null
          work_order_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "work_order_photos_uploaded_by_fkey"
            columns: ["uploaded_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "work_order_photos_work_order_id_fkey"
            columns: ["work_order_id"]
            isOneToOne: false
            referencedRelation: "work_orders"
            referencedColumns: ["id"]
          },
        ]
      }
      work_orders: {
        Row: {
          approval_note: string | null
          approved_at: string | null
          approved_by: string | null
          assigned_at: string | null
          assigned_by: string | null
          code: string
          completed_at: string | null
          contract_id: string | null
          created_at: string
          created_by: string | null
          customer_id: string | null
          customer_signoff: string | null
          deleted_at: string | null
          description: string | null
          elevator_condition:
            | Database["public"]["Enums"]["elevator_status"]
            | null
          elevator_id: string
          id: string
          incident_id: string | null
          planned_date: string
          priority: Database["public"]["Enums"]["work_priority"]
          quotation_id: string | null
          result_note: string | null
          started_at: string | null
          status: Database["public"]["Enums"]["work_order_status"]
          technician_id: string | null
          title: string
          type: Database["public"]["Enums"]["work_order_type"]
          updated_at: string
        }
        Insert: {
          approval_note?: string | null
          approved_at?: string | null
          approved_by?: string | null
          assigned_at?: string | null
          assigned_by?: string | null
          code?: string
          completed_at?: string | null
          contract_id?: string | null
          created_at?: string
          created_by?: string | null
          customer_id?: string | null
          customer_signoff?: string | null
          deleted_at?: string | null
          description?: string | null
          elevator_condition?:
            | Database["public"]["Enums"]["elevator_status"]
            | null
          elevator_id: string
          id?: string
          incident_id?: string | null
          planned_date: string
          priority?: Database["public"]["Enums"]["work_priority"]
          quotation_id?: string | null
          result_note?: string | null
          started_at?: string | null
          status?: Database["public"]["Enums"]["work_order_status"]
          technician_id?: string | null
          title: string
          type: Database["public"]["Enums"]["work_order_type"]
          updated_at?: string
        }
        Update: {
          approval_note?: string | null
          approved_at?: string | null
          approved_by?: string | null
          assigned_at?: string | null
          assigned_by?: string | null
          code?: string
          completed_at?: string | null
          contract_id?: string | null
          created_at?: string
          created_by?: string | null
          customer_id?: string | null
          customer_signoff?: string | null
          deleted_at?: string | null
          description?: string | null
          elevator_condition?:
            | Database["public"]["Enums"]["elevator_status"]
            | null
          elevator_id?: string
          id?: string
          incident_id?: string | null
          planned_date?: string
          priority?: Database["public"]["Enums"]["work_priority"]
          quotation_id?: string | null
          result_note?: string | null
          started_at?: string | null
          status?: Database["public"]["Enums"]["work_order_status"]
          technician_id?: string | null
          title?: string
          type?: Database["public"]["Enums"]["work_order_type"]
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "work_orders_approved_by_fkey"
            columns: ["approved_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "work_orders_assigned_by_fkey"
            columns: ["assigned_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "work_orders_contract_id_fkey"
            columns: ["contract_id"]
            isOneToOne: false
            referencedRelation: "contracts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "work_orders_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "work_orders_customer_id_fkey"
            columns: ["customer_id"]
            isOneToOne: false
            referencedRelation: "customers"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "work_orders_elevator_id_fkey"
            columns: ["elevator_id"]
            isOneToOne: false
            referencedRelation: "elevators"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "work_orders_incident_id_fkey"
            columns: ["incident_id"]
            isOneToOne: false
            referencedRelation: "incidents"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "work_orders_quotation_id_fkey"
            columns: ["quotation_id"]
            isOneToOne: false
            referencedRelation: "quotations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "work_orders_technician_id_fkey"
            columns: ["technician_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      admin_create_user: {
        Args: {
          p_department?: string
          p_email: string
          p_full_name: string
          p_password: string
          p_phone?: string
          p_position?: string
          p_roles?: string[]
        }
        Returns: string
      }
      admin_set_password: {
        Args: { p_password: string; p_user: string }
        Returns: undefined
      }
      admin_set_roles: {
        Args: { p_roles: string[]; p_user: string }
        Returns: undefined
      }
      admin_set_status: {
        Args: {
          p_status: Database["public"]["Enums"]["user_status"]
          p_user: string
        }
        Returns: undefined
      }
      apply_stock_voucher: { Args: { p_id: string }; Returns: undefined }
      approve_contract: {
        Args: { p_approve: boolean; p_id: string; p_note?: string }
        Returns: undefined
      }
      approve_quotation: {
        Args: { p_approve: boolean; p_id: string; p_note?: string }
        Returns: undefined
      }
      assign_customer: {
        Args: { p_customer: string; p_reason?: string; p_to: string }
        Returns: undefined
      }
      auto_assign_customer: { Args: { p_customer: string }; Returns: string }
      can_access: {
        Args: {
          p_action: Database["public"]["Enums"]["app_action"]
          p_assignee_id?: string
          p_department?: string
          p_module: Database["public"]["Enums"]["app_module"]
          p_owner_id?: string
        }
        Returns: boolean
      }
      can_assign_work: { Args: never; Returns: boolean }
      can_edit_work_order: { Args: { p_id: string }; Returns: boolean }
      can_see_customer: { Args: { p_customer: string }; Returns: boolean }
      can_see_work_order: { Args: { p_id: string }; Returns: boolean }
      create_receivable_from_term: { Args: { p_term: string }; Returns: number }
      current_department_id: { Args: never; Returns: string }
      customer_department: { Args: { p_customer: string }; Returns: string }
      customer_owner: { Args: { p_customer: string }; Returns: string }
      dashboard_stats: {
        Args: { p_department?: string; p_from: string; p_to: string }
        Returns: Json
      }
      enable_audit: { Args: { p_table: unknown }; Returns: undefined }
      find_customer_by_phone: {
        Args: { p_phone: string }
        Returns: {
          code: string
          id: string
          is_visible: boolean
          name: string
          owner_name: string
        }[]
      }
      generate_maintenance_orders: {
        Args: { p_contract: string; p_elevator?: string }
        Returns: number
      }
      generate_receivables: {
        Args: { p_contract?: string; p_term?: string }
        Returns: number
      }
      grant_perms: {
        Args: {
          p_actions: Database["public"]["Enums"]["app_action"][]
          p_module: Database["public"]["Enums"]["app_module"]
          p_role: string
          p_scope: Database["public"]["Enums"]["data_scope"]
        }
        Returns: undefined
      }
      handover_contract: { Args: { p_id: string }; Returns: string }
      has_permission: {
        Args: {
          p_action: Database["public"]["Enums"]["app_action"]
          p_module: Database["public"]["Enums"]["app_module"]
        }
        Returns: boolean
      }
      is_assigned_elevator: { Args: { p_elevator: string }; Returns: boolean }
      is_assigned_to_customer: {
        Args: { p_customer: string }
        Returns: boolean
      }
      is_stock_context: { Args: never; Returns: boolean }
      is_system_context: { Args: never; Returns: boolean }
      mark_notifications_read: { Args: { p_id?: number }; Returns: undefined }
      my_permissions: {
        Args: never
        Returns: {
          action: Database["public"]["Enums"]["app_action"]
          module: Database["public"]["Enums"]["app_module"]
          scope: Database["public"]["Enums"]["data_scope"]
        }[]
      }
      new_public_token: { Args: never; Returns: string }
      notify: {
        Args: {
          p_body: string
          p_dedupe?: string
          p_kind: string
          p_link: string
          p_title: string
          p_user: string
        }
        Returns: undefined
      }
      notify_role: {
        Args: {
          p_body: string
          p_dedupe?: string
          p_kind: string
          p_link: string
          p_role: string
          p_title: string
        }
        Returns: undefined
      }
      permission_scope: {
        Args: {
          p_action: Database["public"]["Enums"]["app_action"]
          p_module: Database["public"]["Enums"]["app_module"]
        }
        Returns: Database["public"]["Enums"]["data_scope"]
      }
      public_elevator_info: { Args: { p_token: string }; Returns: Json }
      public_report_incident: {
        Args: {
          p_description: string
          p_reporter_name?: string
          p_reporter_phone?: string
          p_severity: Database["public"]["Enums"]["incident_severity"]
          p_token: string
        }
        Returns: string
      }
      quotation_recalc: { Args: { p_id: string }; Returns: undefined }
      recalc_payable: { Args: { p_id: string }; Returns: undefined }
      recalc_receivable: { Args: { p_id: string }; Returns: undefined }
      regenerate_elevator_qr: { Args: { p_id: string }; Returns: string }
      request_issue_from_work_order: { Args: { p_wo: string }; Returns: string }
      require_manage: { Args: never; Returns: undefined }
      run_daily_jobs: { Args: never; Returns: Json }
      scope_rank: {
        Args: { s: Database["public"]["Enums"]["data_scope"] }
        Returns: number
      }
      setting_int: {
        Args: { p_default: number; p_key: string }
        Returns: number
      }
      soft_delete: {
        Args: { p_id: string; p_restore?: boolean; p_table: string }
        Returns: undefined
      }
      stock_voucher_action: {
        Args: { p_action: string; p_id: string; p_note?: string }
        Returns: undefined
      }
      users_with_role: { Args: { p_role: string }; Returns: string[] }
      vn_today: { Args: never; Returns: string }
    }
    Enums: {
      activity_type:
        | "call"
        | "meeting"
        | "survey"
        | "email"
        | "message"
        | "note"
      app_action:
        | "VIEW"
        | "CREATE"
        | "UPDATE"
        | "DELETE"
        | "APPROVE"
        | "ASSIGN"
        | "EXPORT"
        | "CONFIRM_PAYMENT"
        | "MANAGE"
      app_module:
        | "dashboard"
        | "customers"
        | "sales"
        | "projects"
        | "elevators"
        | "maintenance"
        | "dispatch"
        | "finance"
        | "warehouse"
        | "system"
      contract_status:
        | "draft"
        | "pending_approval"
        | "approved"
        | "rejected"
        | "active"
        | "completed"
        | "cancelled"
      contract_type: "installation" | "maintenance" | "repair" | "parts"
      customer_kind: "company" | "individual"
      customer_source: "new" | "returning" | "referral" | "external"
      data_scope: "OWN" | "ASSIGNED" | "DEPARTMENT" | "ALL" | "CUSTOM"
      debt_status: "unpaid" | "partial" | "paid" | "cancelled"
      elevator_origin: "ducquang" | "takeover" | "repair_only"
      elevator_status: "operating" | "faulty" | "stopped" | "decommissioned"
      expense_category:
        | "supplier"
        | "materials"
        | "salary"
        | "operating"
        | "other"
      incident_severity: "normal" | "urgent" | "trapped"
      incident_status: "open" | "in_progress" | "resolved" | "cancelled"
      opportunity_stage:
        | "received"
        | "consulting"
        | "need_recorded"
        | "survey_scheduled"
        | "quoted"
        | "negotiating"
        | "won"
        | "handed_over"
        | "lost"
      payment_method: "cash" | "bank_transfer" | "other"
      project_status:
        | "planning"
        | "installing"
        | "testing"
        | "handed_over"
        | "on_hold"
        | "cancelled"
      quotation_status:
        | "draft"
        | "pending_approval"
        | "approved"
        | "rejected"
        | "sent"
        | "accepted"
        | "declined"
        | "cancelled"
      receivable_source:
        | "installation_term"
        | "maintenance_term"
        | "repair_quotation"
        | "parts_order"
        | "other"
      stock_voucher_kind: "receipt" | "issue" | "adjustment"
      stock_voucher_status:
        | "draft"
        | "pending_approval"
        | "approved"
        | "rejected"
        | "cancelled"
      user_status: "active" | "locked"
      voucher_status: "draft" | "confirmed" | "cancelled"
      work_order_status:
        | "new"
        | "assigned"
        | "in_progress"
        | "completed"
        | "approved"
        | "cancelled"
      work_order_type:
        | "maintenance"
        | "repair_in_contract"
        | "repair_paid"
        | "part_replacement"
        | "emergency"
      work_priority: "low" | "normal" | "high" | "urgent"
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
      activity_type: ["call", "meeting", "survey", "email", "message", "note"],
      app_action: [
        "VIEW",
        "CREATE",
        "UPDATE",
        "DELETE",
        "APPROVE",
        "ASSIGN",
        "EXPORT",
        "CONFIRM_PAYMENT",
        "MANAGE",
      ],
      app_module: [
        "dashboard",
        "customers",
        "sales",
        "projects",
        "elevators",
        "maintenance",
        "dispatch",
        "finance",
        "warehouse",
        "system",
      ],
      contract_status: [
        "draft",
        "pending_approval",
        "approved",
        "rejected",
        "active",
        "completed",
        "cancelled",
      ],
      contract_type: ["installation", "maintenance", "repair", "parts"],
      customer_kind: ["company", "individual"],
      customer_source: ["new", "returning", "referral", "external"],
      data_scope: ["OWN", "ASSIGNED", "DEPARTMENT", "ALL", "CUSTOM"],
      debt_status: ["unpaid", "partial", "paid", "cancelled"],
      elevator_origin: ["ducquang", "takeover", "repair_only"],
      elevator_status: ["operating", "faulty", "stopped", "decommissioned"],
      expense_category: [
        "supplier",
        "materials",
        "salary",
        "operating",
        "other",
      ],
      incident_severity: ["normal", "urgent", "trapped"],
      incident_status: ["open", "in_progress", "resolved", "cancelled"],
      opportunity_stage: [
        "received",
        "consulting",
        "need_recorded",
        "survey_scheduled",
        "quoted",
        "negotiating",
        "won",
        "handed_over",
        "lost",
      ],
      payment_method: ["cash", "bank_transfer", "other"],
      project_status: [
        "planning",
        "installing",
        "testing",
        "handed_over",
        "on_hold",
        "cancelled",
      ],
      quotation_status: [
        "draft",
        "pending_approval",
        "approved",
        "rejected",
        "sent",
        "accepted",
        "declined",
        "cancelled",
      ],
      receivable_source: [
        "installation_term",
        "maintenance_term",
        "repair_quotation",
        "parts_order",
        "other",
      ],
      stock_voucher_kind: ["receipt", "issue", "adjustment"],
      stock_voucher_status: [
        "draft",
        "pending_approval",
        "approved",
        "rejected",
        "cancelled",
      ],
      user_status: ["active", "locked"],
      voucher_status: ["draft", "confirmed", "cancelled"],
      work_order_status: [
        "new",
        "assigned",
        "in_progress",
        "completed",
        "approved",
        "cancelled",
      ],
      work_order_type: [
        "maintenance",
        "repair_in_contract",
        "repair_paid",
        "part_replacement",
        "emergency",
      ],
      work_priority: ["low", "normal", "high", "urgent"],
    },
  },
} as const
