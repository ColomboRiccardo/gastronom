"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Input } from "@/components/ui/input";
import { Checkbox } from "@/components/ui/checkbox";
import { Users, ArrowUpDown, Search } from "lucide-react";
import CustomerDetailModal from "./CustomerDetailModal";
import BulkActionBar from "./BulkActionBar";
import { toast } from "sonner";
import { useLanguage } from "@/context/LanguageContext";
import {
  type AdminCustomerUpdate,
  type CustomerDetail,
  type CustomerStatus,
} from "@/lib/customers/types";

type SortKey = "name-asc" | "name-desc" | "orders-desc" | "orders-asc" | "spent-desc" | "spent-asc" | "last-order-desc" | "last-order-asc";

const fill = (template: string, vars: Record<string, string | number>) =>
  Object.entries(vars).reduce((s, [k, v]) => s.replaceAll(`{${k}}`, String(v)), template);

async function patchCustomers(ids: string[], update: AdminCustomerUpdate) {
  const res = await fetch("/api/admin/customers", {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ ids, update }),
  });
  return res.ok;
}

const AdminCustomersTab = () => {
  const { t } = useLanguage();
  const [customers, setCustomers] = useState<CustomerDetail[]>([]);
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState("all");
  const [sortBy, setSortBy] = useState<SortKey>("name-asc");
  const [search, setSearch] = useState("");
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [selectedCustomer, setSelectedCustomer] = useState<CustomerDetail | null>(null);
  const [modalOpen, setModalOpen] = useState(false);
  const [startInEdit, setStartInEdit] = useState(false);
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/admin/customers");
      const data = await res.json();
      setCustomers(data.customers ?? []);
    } catch {
      toast.error(t("customers.toast_load_failed"));
      setCustomers([]);
    } finally {
      setLoading(false);
    }
  }, [t]);

  useEffect(() => {
    void load();
  }, [load]);

  const results = useMemo(() => {
    let list = [...customers];
    if (statusFilter !== "all") list = list.filter((c) => c.status.toLowerCase() === statusFilter);
    if (search.trim()) {
      const q = search.toLowerCase();
      list = list.filter((c) => c.name.toLowerCase().includes(q) || c.email.toLowerCase().includes(q));
    }
    const [key, dir] = sortBy.split(/-(.+)/) as [string, string];
    list.sort((a, b) => {
      let cmp = 0;
      switch (key) {
        case "name": cmp = a.name.localeCompare(b.name); break;
        case "orders": cmp = a.orders - b.orders; break;
        case "spent": cmp = a.totalSpent - b.totalSpent; break;
        case "last": cmp = a.lastOrder.localeCompare(b.lastOrder); break;
      }
      return dir?.endsWith("desc") ? -cmp : cmp;
    });
    return list;
  }, [customers, statusFilter, sortBy, search]);

  const toggleSelect = (id: string) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const openCustomer = (c: CustomerDetail, edit = false) => {
    setSelectedCustomer(c);
    setStartInEdit(edit);
    setModalOpen(true);
  };

  const applyLocal = (ids: Set<string> | string[], patch: Partial<CustomerDetail>) => {
    const idSet = ids instanceof Set ? ids : new Set(ids);
    setCustomers((prev) => prev.map((c) => (idSet.has(c.id) ? { ...c, ...patch } : c)));
    setSelectedCustomer((prev) => (prev && idSet.has(prev.id) ? { ...prev, ...patch } : prev));
  };

  const bulkStatusChange = async (newStatus: string) => {
    const status = newStatus as CustomerStatus;
    const ids = [...selectedIds];
    setSaving(true);
    const ok = await patchCustomers(ids, { status });
    setSaving(false);
    if (!ok) {
      toast.error(t("customers.toast_save_failed"));
      return;
    }
    applyLocal(selectedIds, { status });
    const statusLabel = status === "Active" ? t("customers.active") : t("customers.inactive");
    toast.success(fill(t("customers.toast_status_set"), { count: ids.length, status: statusLabel }));
    setSelectedIds(new Set());
  };

  const bulkClose = async () => {
    const ids = [...selectedIds];
    setSaving(true);
    const ok = await patchCustomers(ids, { status: "Inactive" });
    setSaving(false);
    if (!ok) {
      toast.error(t("customers.toast_save_failed"));
      return;
    }
    applyLocal(selectedIds, { status: "Inactive" });
    toast.success(fill(t("customers.toast_removed"), { count: ids.length }));
    setSelectedIds(new Set());
  };

  const saveCustomer = async (id: string, update: AdminCustomerUpdate) => {
    setSaving(true);
    const ok = await patchCustomers([id], update);
    setSaving(false);
    if (!ok) {
      toast.error(t("customers.toast_save_failed"));
      return false;
    }
    applyLocal([id], {
      ...(update.name !== undefined ? { name: update.name } : {}),
      ...(update.phone !== undefined ? { phone: update.phone ?? "" } : {}),
      ...(update.address !== undefined ? { address: update.address ?? "" } : {}),
      ...(update.status !== undefined ? { status: update.status } : {}),
    });
    toast.success(t("customers.toast_saved"));
    return true;
  };

  const closeAccount = async (id: string) => {
    setSaving(true);
    const ok = await patchCustomers([id], { status: "Inactive" });
    setSaving(false);
    if (!ok) {
      toast.error(t("customers.toast_save_failed"));
      return;
    }
    applyLocal([id], { status: "Inactive" });
    toast.success(t("customers.toast_account_closed"));
    setModalOpen(false);
  };

  const statusLabel = (status: string) =>
    status === "Active" ? t("customers.active") : t("customers.inactive");

  const allSelected = results.length > 0 && results.every((c) => selectedIds.has(c.id));

  return (
    <>
      <Card className="border-border">
        <CardHeader>
          <div className="flex flex-col gap-4">
            <CardTitle className="font-display text-xl flex items-center gap-2">
              <Users className="w-5 h-5 text-primary" />
              {t("account.customers")}
              <span className="text-sm font-body font-normal text-muted-foreground ml-2">({results.length})</span>
            </CardTitle>
            <div className="flex flex-col sm:flex-row gap-3 flex-wrap">
              <div className="relative flex-1 max-w-xs">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                <Input placeholder={t("customers.search_placeholder")} value={search} onChange={(e) => setSearch(e.target.value)} className="pl-9" />
              </div>
              <Select value={statusFilter} onValueChange={setStatusFilter}>
                <SelectTrigger className="w-[150px]"><SelectValue placeholder={t("customers.status")} /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">{t("orders.all_statuses")}</SelectItem>
                  <SelectItem value="active">{t("customers.active")}</SelectItem>
                  <SelectItem value="inactive">{t("customers.inactive")}</SelectItem>
                </SelectContent>
              </Select>
              <Select value={sortBy} onValueChange={(v) => setSortBy(v as SortKey)}>
                <SelectTrigger className="w-[200px]">
                  <div className="flex items-center gap-2"><ArrowUpDown className="w-3.5 h-3.5" /><SelectValue placeholder={t("orders.sort_by")} /></div>
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="name-asc">{t("customers.sort_name_asc")}</SelectItem>
                  <SelectItem value="name-desc">{t("customers.sort_name_desc")}</SelectItem>
                  <SelectItem value="orders-desc">{t("customers.sort_orders_most")}</SelectItem>
                  <SelectItem value="orders-asc">{t("customers.sort_orders_least")}</SelectItem>
                  <SelectItem value="spent-desc">{t("customers.sort_spent_high")}</SelectItem>
                  <SelectItem value="spent-asc">{t("customers.sort_spent_low")}</SelectItem>
                  <SelectItem value="last-order-desc">{t("customers.sort_last_recent")}</SelectItem>
                  <SelectItem value="last-order-asc">{t("customers.sort_last_oldest")}</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>
        </CardHeader>
        <CardContent>
          <BulkActionBar
            selectedCount={selectedIds.size}
            totalCount={results.length}
            onSelectAll={() => setSelectedIds(new Set(results.map((c) => c.id)))}
            onClearSelection={() => setSelectedIds(new Set())}
            statusAction={{
              label: t("customers.set_status"),
              options: [
                { value: "Active", label: t("customers.active") },
                { value: "Inactive", label: t("customers.inactive") },
              ],
              onSelect: (value) => void bulkStatusChange(value),
            }}
            onBulkDelete={() => void bulkClose()}
            disabled={saving}
          />

          {loading ? (
            <p className="text-sm text-muted-foreground py-8 text-center">{t("common.loading")}</p>
          ) : results.length === 0 ? (
            <div className="text-center py-8 text-muted-foreground">
              <p className="font-medium">{t("customers.no_results")}</p>
              <p className="text-sm mt-1">{t("customers.no_results_hint")}</p>
            </div>
          ) : (
            <>
              <div className="hidden md:block">
                <Table>
                  <TableHeader>
                    <TableRow className="border-border">
                      <TableHead className="w-10">
                        <Checkbox checked={allSelected} onCheckedChange={() => allSelected ? setSelectedIds(new Set()) : setSelectedIds(new Set(results.map((c) => c.id)))} />
                      </TableHead>
                      {[
                        t("customers.customer"),
                        t("customers.email"),
                        t("customers.orders"),
                        t("customers.total_spent"),
                        t("customers.last_order"),
                        t("customers.status"),
                        "",
                      ].map((h, i) => (
                        <TableHead key={h || `col-${i}`} className="font-semibold text-xs uppercase tracking-wider">{h}</TableHead>
                      ))}
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {results.map((c) => (
                      <TableRow key={c.id} className="border-border cursor-pointer hover:bg-secondary/30" onClick={() => openCustomer(c)}>
                        <TableCell onClick={(e) => e.stopPropagation()}>
                          <Checkbox checked={selectedIds.has(c.id)} onCheckedChange={() => toggleSelect(c.id)} />
                        </TableCell>
                        <TableCell className="font-medium">{c.name}</TableCell>
                        <TableCell className="text-muted-foreground text-sm">{c.email}</TableCell>
                        <TableCell>{c.orders}</TableCell>
                        <TableCell className="font-semibold">{c.totalSpentDisplay}</TableCell>
                        <TableCell className="text-muted-foreground">{c.lastOrderDisplay}</TableCell>
                        <TableCell>
                          <Badge variant="outline" className={c.status === "Active" ? "bg-green-100 text-green-800 border-green-200" : "bg-muted text-muted-foreground"}>
                            {statusLabel(c.status)}
                          </Badge>
                        </TableCell>
                        <TableCell>
                          <Button variant="ghost" size="sm" className="text-primary hover:text-primary" onClick={(e) => { e.stopPropagation(); openCustomer(c); }}>{t("orders.view")}</Button>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>

              <div className="md:hidden space-y-4">
                {results.map((c) => (
                  <div key={c.id} className="border border-border rounded-lg p-4 space-y-2">
                    <div className="flex items-start gap-3">
                      <Checkbox checked={selectedIds.has(c.id)} onCheckedChange={() => toggleSelect(c.id)} className="mt-1" />
                      <div className="flex-1 cursor-pointer" onClick={() => openCustomer(c)}>
                        <div className="flex justify-between items-start">
                          <div>
                            <p className="font-medium">{c.name}</p>
                            <p className="text-sm text-muted-foreground">{c.email}</p>
                          </div>
                          <Badge variant="outline" className={c.status === "Active" ? "bg-green-100 text-green-800 border-green-200" : "bg-muted text-muted-foreground"}>
                            {statusLabel(c.status)}
                          </Badge>
                        </div>
                        <div className="flex justify-between text-sm mt-1">
                          <span className="text-muted-foreground">{fill(t("customers.orders_count"), { count: c.orders })}</span>
                          <span className="font-semibold">{c.totalSpentDisplay}</span>
                        </div>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </>
          )}
        </CardContent>
      </Card>

      <CustomerDetailModal
        key={`${selectedCustomer?.id ?? "none"}-${startInEdit ? "edit" : "view"}-${modalOpen ? "open" : "closed"}`}
        customer={selectedCustomer}
        open={modalOpen}
        onOpenChange={(open) => {
          setModalOpen(open);
          if (!open) setStartInEdit(false);
        }}
        startInEdit={startInEdit}
        saving={saving}
        onSaveCustomer={saveCustomer}
        onCloseAccount={(id) => void closeAccount(id)}
      />
    </>
  );
};

export default AdminCustomersTab;
