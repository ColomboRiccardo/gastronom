import { createClient } from "@/lib/supabase/server";
import { formatDate } from "@/lib/i18n/format";
import {
  type AdminCustomerUpdate,
  type CustomerDetail,
  type CustomerOrder,
  type CustomerStatus,
} from "./types";

const EUR = new Intl.NumberFormat("en-IE", { style: "currency", currency: "EUR" });

function asStatus(value: string | null | undefined): CustomerStatus {
  return value === "Inactive" ? "Inactive" : "Active";
}

function money(value: number): string {
  return EUR.format(value);
}

interface ProfileRow {
  id: string;
  name: string | null;
  email: string | null;
  phone: string | null;
  address: string | null;
  status?: string | null;
  role: string | null;
}

interface OrderRow {
  id: number;
  user_id: string;
  total: number;
  status: string;
  created_at: string;
  payment_method: string | null;
  order_items: { product_name: string; qty: number; unit_price: number }[] | null;
}

function mapOrder(row: OrderRow): CustomerOrder {
  return {
    id: `ORD-${row.id}`,
    date: formatDate(row.created_at),
    total: money(Number(row.total)),
    status: row.status,
    items: (row.order_items || []).map((item) => ({
      name: item.product_name,
      qty: item.qty,
      price: money(Number(item.unit_price)),
    })),
  };
}

function buildCustomer(profile: ProfileRow, orders: OrderRow[]): CustomerDetail {
  const sorted = [...orders].sort((a, b) => b.created_at.localeCompare(a.created_at));
  const counted = sorted.filter((order) => order.status !== "Cancelled");
  const totalSpent = counted.reduce((sum, order) => sum + Number(order.total), 0);
  const last = sorted[0];
  const history = sorted.map(mapOrder);

  return {
    id: profile.id,
    name: profile.name?.trim() || profile.email?.split("@")[0] || "Customer",
    email: profile.email ?? "",
    orders: counted.length,
    totalSpent,
    totalSpentDisplay: money(totalSpent),
    lastOrder: last?.created_at ?? "",
    lastOrderDisplay: last ? formatDate(last.created_at) : "—",
    status: asStatus(profile.status),
    phone: profile.phone ?? "",
    address: profile.address ?? "",
    paymentMethod: last?.payment_method || "—",
    recentOrders: history.slice(0, 3).map((order) => order.id),
    orderHistory: history,
  };
}

export async function fetchAdminCustomers(): Promise<CustomerDetail[]> {
  const supabase = await createClient();

  const first = await supabase
    .from("profiles")
    .select("id, name, email, phone, address, status, role")
    .eq("role", "customer")
    .order("name", { ascending: true });

  let rows: ProfileRow[] = (first.data || []) as ProfileRow[];
  let error = first.error;

  // Migration 019 adds profiles.status; until it runs, treat everyone as Active.
  if (error && /status/.test(error.message)) {
    console.warn("profiles.status missing, run migration 019");
    const fallback = await supabase
      .from("profiles")
      .select("id, name, email, phone, address, role")
      .eq("role", "customer")
      .order("name", { ascending: true });
    rows = (fallback.data || []) as ProfileRow[];
    error = fallback.error;
  }

  if (error) {
    console.error("Failed to fetch customers:", error.message);
    return [];
  }
  if (rows.length === 0) return [];

  const { data: orders, error: ordersError } = await supabase
    .from("orders")
    .select("id, user_id, total, status, created_at, payment_method, order_items ( product_name, qty, unit_price )")
    .in(
      "user_id",
      rows.map((row) => row.id),
    );

  if (ordersError) {
    console.error("Failed to fetch customer orders:", ordersError.message);
  }

  const byUser = new Map<string, OrderRow[]>();
  for (const order of (orders || []) as OrderRow[]) {
    const list = byUser.get(order.user_id) ?? [];
    list.push(order);
    byUser.set(order.user_id, list);
  }

  return rows.map((profile) => buildCustomer(profile, byUser.get(profile.id) ?? []));
}

export async function updateAdminCustomers(
  ids: string[],
  update: AdminCustomerUpdate,
): Promise<{ ok: boolean; error?: string }> {
  if (ids.length === 0) {
    return { ok: false, error: "No customers selected" };
  }

  const patch: Record<string, string | null> = {};
  if (update.name !== undefined) {
    const name = update.name.trim();
    if (!name) return { ok: false, error: "Name is required" };
    patch.name = name;
  }
  if (update.phone !== undefined) patch.phone = update.phone?.trim() || null;
  if (update.address !== undefined) patch.address = update.address?.trim() || null;
  if (update.status !== undefined) {
    if (update.status !== "Active" && update.status !== "Inactive") {
      return { ok: false, error: "Invalid status" };
    }
    patch.status = update.status;
  }

  if (Object.keys(patch).length === 0) {
    return { ok: false, error: "Nothing to update" };
  }

  const supabase = await createClient();
  const { error } = await supabase
    .from("profiles")
    .update(patch)
    .in("id", ids)
    .eq("role", "customer");

  if (error) {
    console.error("Failed to update customers:", error.message);
    return { ok: false, error: error.message };
  }

  return { ok: true };
}
