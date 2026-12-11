export type Profile = {
  id: string;
  full_name: string;
  campus: string;
  avatar_url: string | null;
  is_admin: boolean;
  created_at: string;
};

export type ListingStatus = 'active' | 'sold' | 'removed';

export type ListingImage = { storage_path: string; position: number };

export type Listing = {
  id: string;
  seller_id: string;
  title: string;
  description: string;
  price: number;
  category: string;
  condition: string;
  status: ListingStatus;
  created_at: string;
  listing_images: ListingImage[];
  seller: Pick<Profile, 'id' | 'full_name' | 'campus'> | null;
};

export type Conversation = {
  id: string;
  listing_id: string;
  buyer_id: string;
  seller_id: string;
  last_message: string | null;
  last_message_at: string;
  listing: { id: string; title: string; price: number; status: ListingStatus } | null;
  buyer: Pick<Profile, 'id' | 'full_name'> | null;
  seller: Pick<Profile, 'id' | 'full_name'> | null;
};

export type OfferStatus = 'pending' | 'accepted' | 'declined';

export type Message = {
  id: string;
  conversation_id: string;
  sender_id: string;
  body: string;
  created_at: string;
  read_at: string | null;
  kind: 'text' | 'offer';
  offer_amount: number | null;
  offer_status: OfferStatus | null;
};

export type OrderStatus = 'pending' | 'accepted' | 'declined' | 'cancelled' | 'completed';
export type PaymentMethod = 'cash' | 'card';

export type Order = {
  id: string;
  listing_id: string;
  buyer_id: string;
  seller_id: string;
  amount: number;
  payment_method: PaymentMethod;
  payment_status: 'unpaid' | 'paid';
  status: OrderStatus;
  meetup_note: string;
  created_at: string;
  updated_at: string;
  listing: {
    id: string;
    title: string;
    price: number;
    status: ListingStatus;
    listing_images: ListingImage[];
  } | null;
  buyer: Pick<Profile, 'id' | 'full_name'> | null;
  seller: Pick<Profile, 'id' | 'full_name'> | null;
};

export type Review = {
  id: string;
  reviewer_id: string;
  seller_id: string;
  listing_id: string;
  rating: number;
  comment: string;
  created_at: string;
  reviewer: Pick<Profile, 'id' | 'full_name'> | null;
};

export type AppNotification = {
  id: string;
  user_id: string;
  title: string;
  body: string;
  link: string | null;
  read_at: string | null;
  created_at: string;
};
