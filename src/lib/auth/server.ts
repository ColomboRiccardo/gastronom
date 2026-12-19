import { createClient } from "@/lib/supabase/server";

import { type AppUser } from "./types";

export async function getAuthenticatedUser(): Promise<AppUser | null> {
  const supabase = await createClient();
  const {
    data: { user },
    error,
  } = await supabase.auth.getUser();

  if (error || !user) return null;

  const profileResult = await supabase
    .from("profiles")
    .select("name, role, phone, address, status")
    .eq("id", user.id)
    .single();

  let profile: {
    name: string | null;
    role: string | null;
    phone: string | null;
    address: string | null;
    status?: string | null;
  } | null = profileResult.data;
  const profileError = profileResult.error;

  if (profileError && /status/.test(profileError.message)) {
    const fallback = await supabase
      .from("profiles")
      .select("name, role, phone, address")
      .eq("id", user.id)
      .single();
    profile = fallback.data;
  }

  // Closed accounts keep their auth row but are treated as signed out.
  if (profile && "status" in profile && profile.status === "Inactive") {
    await supabase.auth.signOut();
    return null;
  }

  return {
    id: user.id,
    email: user.email ?? "",
    name: profile?.name ?? user.email?.split("@")[0] ?? "",
    role: profile?.role ?? "customer",
    phone: profile?.phone ?? null,
    address: profile?.address ?? null,
  };
}
