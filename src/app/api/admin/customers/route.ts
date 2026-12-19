import { NextResponse } from "next/server";

import { getAuthenticatedUser } from "@/lib/auth/server";
import { fetchAdminCustomers, updateAdminCustomers } from "@/lib/customers/admin";
import { type AdminCustomerUpdate } from "@/lib/customers/types";

async function requireAdmin() {
  const user = await getAuthenticatedUser();
  if (!user || (user.role !== "admin" && user.role !== "manager")) {
    return null;
  }
  return user;
}

export async function GET() {
  const user = await requireAdmin();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const customers = await fetchAdminCustomers();
  return NextResponse.json({ customers });
}

export async function PATCH(request: Request) {
  const user = await requireAdmin();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  let body: { ids?: string[]; update?: AdminCustomerUpdate };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  const ids = (body.ids ?? []).filter((id) => typeof id === "string" && id.length > 0);
  if (ids.length === 0 || !body.update) {
    return NextResponse.json({ error: "ids and update required" }, { status: 400 });
  }

  const result = await updateAdminCustomers(ids, body.update);
  if (!result.ok) {
    return NextResponse.json({ error: result.error ?? "Failed to save" }, { status: 500 });
  }

  return NextResponse.json({ ok: true });
}
