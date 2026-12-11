-- Campus Market v2: orders, price offers, verified reviews, notifications, account deletion.
-- Run this ONCE in the Supabase SQL Editor (New query > paste > Run).
-- It adds to the existing database; it does not delete any data.

-- ---------------------------------------------------------------------------
-- PRICE OFFERS (a special kind of chat message)
-- ---------------------------------------------------------------------------
alter table public.messages
  add column kind text not null default 'text' check (kind in ('text', 'offer')),
  add column offer_amount numeric(10, 2) check (offer_amount is null or offer_amount >= 0),
  add column offer_status text check (offer_status in ('pending', 'accepted', 'declined'));

-- The database, not the app, decides an offer's starting state,
-- so nobody can send themselves an "accepted" offer.
create or replace function public.prepare_message()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.kind = 'offer' then
    if new.offer_amount is null then
      raise exception 'An offer needs an amount';
    end if;
    if not exists (
      select 1 from public.conversations c
      where c.id = new.conversation_id and c.buyer_id = new.sender_id
    ) then
      raise exception 'Only the buyer can make an offer';
    end if;
    new.offer_status := 'pending';
  else
    new.offer_amount := null;
    new.offer_status := null;
  end if;
  return new;
end;
$$;

create trigger before_message_insert
  before insert on public.messages
  for each row execute function public.prepare_message();

-- Only the seller can answer an offer, and only once.
create or replace function public.respond_offer(p_message uuid, p_accept boolean)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_seller uuid;
begin
  select c.seller_id into v_seller
  from public.messages m
  join public.conversations c on c.id = m.conversation_id
  where m.id = p_message and m.kind = 'offer' and m.offer_status = 'pending';

  if v_seller is null then
    raise exception 'This offer is no longer open';
  end if;
  if v_seller <> auth.uid() then
    raise exception 'Only the seller can answer an offer';
  end if;

  update public.messages
  set offer_status = case when p_accept then 'accepted' else 'declined' end
  where id = p_message;
end;
$$;

revoke execute on function public.respond_offer(uuid, boolean) from public, anon;
grant execute on function public.respond_offer(uuid, boolean) to authenticated;

-- Show "Offer: 120" in the conversation list instead of the message text.
create or replace function public.handle_new_message()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  update public.conversations
  set last_message = left(
        case when new.kind = 'offer' then 'Offer: ' || new.offer_amount::text else new.body end,
        120),
      last_message_at = new.created_at
  where id = new.conversation_id;
  return new;
end;
$$;

-- ---------------------------------------------------------------------------
-- NOTIFICATIONS (the in-app bell)
-- ---------------------------------------------------------------------------
create table public.notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  title text not null,
  body text not null default '',
  link text,
  read_at timestamptz,
  created_at timestamptz not null default now()
);

create index notifications_user_idx on public.notifications (user_id, created_at desc);

alter table public.notifications enable row level security;

create policy "Users read their own notifications"
  on public.notifications for select to authenticated
  using (user_id = (select auth.uid()));

create policy "Users mark their own notifications as read"
  on public.notifications for update to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

create policy "Users delete their own notifications"
  on public.notifications for delete to authenticated
  using (user_id = (select auth.uid()));

-- Rows are only ever created by the database triggers below.
revoke update on public.notifications from authenticated, anon;
grant update (read_at) on public.notifications to authenticated;

-- ---------------------------------------------------------------------------
-- ORDERS
-- ---------------------------------------------------------------------------
create table public.orders (
  id uuid primary key default gen_random_uuid(),
  listing_id uuid not null references public.listings (id) on delete cascade,
  buyer_id uuid not null references public.profiles (id) on delete cascade,
  seller_id uuid not null references public.profiles (id) on delete cascade,
  amount numeric(10, 2) not null check (amount >= 0),
  payment_method text not null check (payment_method in ('cash', 'card')),
  payment_status text not null default 'unpaid' check (payment_status in ('unpaid', 'paid')),
  status text not null default 'pending'
    check (status in ('pending', 'accepted', 'declined', 'cancelled', 'completed')),
  meetup_note text not null default '' check (char_length(meetup_note) <= 300),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index orders_buyer_idx on public.orders (buyer_id, created_at desc);
create index orders_seller_idx on public.orders (seller_id, created_at desc);

-- A buyer can have only one open order per item.
create unique index orders_one_open_per_buyer
  on public.orders (listing_id, buyer_id)
  where status in ('pending', 'accepted');

alter table public.orders enable row level security;

-- Reading is allowed for the two people involved. There are deliberately no
-- insert/update policies: orders change only through the two functions below,
-- so the price and the allowed steps are enforced by the database.
create policy "Buyer and seller see their orders"
  on public.orders for select to authenticated
  using ((select auth.uid()) in (buyer_id, seller_id));

create or replace function public.create_order(p_listing uuid, p_method text, p_note text)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_listing public.listings;
  v_amount numeric(10, 2);
  v_order uuid;
begin
  if auth.uid() is null then
    raise exception 'You must be signed in';
  end if;

  select * into v_listing from public.listings where id = p_listing and status = 'active';
  if not found then
    raise exception 'This item is no longer available';
  end if;
  if v_listing.seller_id = auth.uid() then
    raise exception 'You cannot buy your own item';
  end if;
  if p_method <> 'cash' then
    raise exception 'Card payments are not available yet';
  end if;

  -- Use the latest offer the seller accepted, otherwise the listed price.
  select m.offer_amount into v_amount
  from public.messages m
  join public.conversations c on c.id = m.conversation_id
  where c.listing_id = p_listing
    and c.buyer_id = auth.uid()
    and m.kind = 'offer'
    and m.offer_status = 'accepted'
  order by m.created_at desc
  limit 1;

  v_amount := coalesce(v_amount, v_listing.price);

  begin
    insert into public.orders (listing_id, buyer_id, seller_id, amount, payment_method, meetup_note)
    values (p_listing, auth.uid(), v_listing.seller_id, v_amount, p_method, left(coalesce(p_note, ''), 300))
    returning id into v_order;
  exception when unique_violation then
    raise exception 'You already have an open order for this item';
  end;

  return v_order;
end;
$$;

revoke execute on function public.create_order(uuid, text, text) from public, anon;
grant execute on function public.create_order(uuid, text, text) to authenticated;

-- Allowed steps:
--   seller: pending -> accepted | declined,  accepted -> cancelled
--   buyer:  pending -> cancelled,  accepted -> cancelled | completed
create or replace function public.update_order_status(p_order uuid, p_status text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_order public.orders;
  v_is_buyer boolean;
  v_is_seller boolean;
  v_allowed boolean := false;
begin
  select * into v_order from public.orders where id = p_order for update;
  if not found then
    raise exception 'Order not found';
  end if;

  v_is_buyer := v_order.buyer_id = auth.uid();
  v_is_seller := v_order.seller_id = auth.uid();
  if not (v_is_buyer or v_is_seller) then
    raise exception 'Order not found';
  end if;

  if v_is_seller and v_order.status = 'pending' and p_status in ('accepted', 'declined') then
    v_allowed := true;
  elsif v_is_seller and v_order.status = 'accepted' and p_status = 'cancelled' then
    v_allowed := true;
  elsif v_is_buyer and v_order.status = 'pending' and p_status = 'cancelled' then
    v_allowed := true;
  elsif v_is_buyer and v_order.status = 'accepted' and p_status in ('cancelled', 'completed') then
    v_allowed := true;
  end if;

  if not v_allowed then
    raise exception 'This order cannot be changed to "%" right now', p_status;
  end if;

  update public.orders
  set status = p_status,
      payment_status = case when p_status = 'completed' then 'paid' else payment_status end,
      updated_at = now()
  where id = p_order;

  -- Handing the item over sells it and closes everyone else's requests.
  if p_status = 'completed' then
    update public.listings set status = 'sold' where id = v_order.listing_id;
    update public.orders
    set status = 'declined', updated_at = now()
    where listing_id = v_order.listing_id
      and id <> p_order
      and status in ('pending', 'accepted');
  end if;
end;
$$;

revoke execute on function public.update_order_status(uuid, text) from public, anon;
grant execute on function public.update_order_status(uuid, text) to authenticated;

-- Tell the other person whenever an order is created or changes.
create or replace function public.notify_order_change()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_item text;
  v_recipient uuid;
  v_title text;
begin
  select coalesce(title, 'your item') into v_item from public.listings where id = new.listing_id;

  if tg_op = 'INSERT' then
    v_recipient := new.seller_id;
    v_title := 'New order request';
  elsif new.status is distinct from old.status then
    v_recipient := case when auth.uid() = new.buyer_id then new.seller_id else new.buyer_id end;
    v_title := case new.status
      when 'accepted' then 'Order accepted'
      when 'declined' then 'Order declined'
      when 'cancelled' then 'Order cancelled'
      when 'completed' then 'Order completed'
      else 'Order updated'
    end;
  else
    return new;
  end if;

  insert into public.notifications (user_id, title, body, link)
  values (v_recipient, v_title, coalesce(v_item, 'your item'), '/order/' || new.id::text);
  return new;
end;
$$;

create trigger on_order_change
  after insert or update on public.orders
  for each row execute function public.notify_order_change();

-- Price-drop alerts for everyone who saved the item.
create or replace function public.notify_price_drop()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.status = 'active' and new.price < old.price then
    insert into public.notifications (user_id, title, body, link)
    select f.user_id,
           'Price drop',
           new.title || ' is now ' || new.price::text,
           '/listing/' || new.id::text
    from public.favorites f
    where f.listing_id = new.id and f.user_id <> new.seller_id;
  end if;
  return new;
end;
$$;

create trigger on_listing_price_change
  after update of price on public.listings
  for each row execute function public.notify_price_drop();

-- ---------------------------------------------------------------------------
-- REVIEWS: only after a completed order
-- ---------------------------------------------------------------------------
drop policy if exists "Buyers review sellers they talked to" on public.reviews;

create policy "Buyers review after a completed order"
  on public.reviews for insert to authenticated
  with check (
    reviewer_id = (select auth.uid())
    and exists (
      select 1 from public.orders o
      where o.listing_id = reviews.listing_id
        and o.buyer_id = (select auth.uid())
        and o.seller_id = reviews.seller_id
        and o.status = 'completed'
    )
  );

-- ---------------------------------------------------------------------------
-- ACCOUNT DELETION (required by the app stores)
-- Removes the user and, through cascading deletes, their listings, chats and orders.
-- ---------------------------------------------------------------------------
create or replace function public.delete_my_account()
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if auth.uid() is null then
    raise exception 'You must be signed in';
  end if;
  delete from auth.users where id = auth.uid();
end;
$$;

revoke execute on function public.delete_my_account() from public, anon;
grant execute on function public.delete_my_account() to authenticated;

-- ---------------------------------------------------------------------------
-- LIVE UPDATES
-- ---------------------------------------------------------------------------
alter publication supabase_realtime add table public.orders;
alter publication supabase_realtime add table public.notifications;
