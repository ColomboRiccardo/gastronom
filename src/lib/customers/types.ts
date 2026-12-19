export type CustomerStatus = "Active" | "Inactive";

export interface CustomerOrder {
  id: string;
  date: string;
  total: string;
  status: string;
  items: { name: string; qty: number; price: string }[];
}

export interface CustomerDetail {
  id: string;
  name: string;
  email: string;
  orders: number;
  totalSpent: number;
  totalSpentDisplay: string;
  lastOrder: string;
  lastOrderDisplay: string;
  status: CustomerStatus;
  phone: string;
  address: string;
  paymentMethod: string;
  recentOrders: string[];
  orderHistory?: CustomerOrder[];
}

export interface AdminCustomerUpdate {
  name?: string;
  phone?: string | null;
  address?: string | null;
  status?: CustomerStatus;
}
