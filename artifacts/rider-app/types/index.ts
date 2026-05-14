export type OrderStatus = 'broadcast' | 'accepted' | 'washing' | 'ready_for_rider' | 'assigned' | 'picked_up' | 'delivered' | 'cancelled';
export type KycKind = 'license' | 'id' | 'vehicle' | 'insurance';
export type DocumentStatus = 'pending' | 'approved' | 'rejected';

export interface Profile {
  id: string; full_name: string | null; phone: string | null;
  country: string | null; country_code: string | null; city: string | null;
  area: string | null; currency: string | null; avatar_url: string | null; email: string | null;
}

export interface Rider {
  id: string; vehicle_type: string | null; plate_number: string | null;
  country_code: string | null; city: string | null; area: string | null;
  lat: number | null; lng: number | null; is_online: boolean; rating: number | null;
  bank_code: string | null; bank_account: string | null; bank_name: string | null;
  paystack_subaccount_code: string | null; push_token: string | null;
}

export interface RiderDocument {
  id: string; rider_id: string; kind: KycKind; status: DocumentStatus;
  file_url: string | null; created_at: string;
}

export interface Order {
  id: string; rider_id: string | null; customer_id: string | null; merchant_id: string | null;
  status: OrderStatus; delivery_fee: number | null; rider_payout: number | null;
  distance_km: number | null; eta_minutes: number | null; currency: string | null;
  pickup_address: string | null; pickup_lat: number | null; pickup_lng: number | null;
  merchant_address: string | null; merchant_lat: number | null; merchant_lng: number | null;
  delivered_at: string | null; created_at: string; notes: string | null;
}

export interface OrderItem {
  id: string; order_id: string; service_name: string; quantity: number; price: number;
}

export interface Notification {
  id: string; user_id: string; type: string; title: string;
  body: string | null; data: Record<string, unknown> | null; read: boolean; created_at: string;
}

export interface Message {
  id: string; order_id: string; sender_id: string; body: string; created_at: string;
}

export interface Payout {
  id: string; rider_id: string; amount: number; currency: string; status: string; created_at: string;
}

export interface RiderPayoutAccount {
  id: string; rider_id: string; bank_code: string; account_number: string;
  account_name: string; bank_name: string; is_default: boolean;
  paystack_recipient_code: string | null; created_at: string;
}