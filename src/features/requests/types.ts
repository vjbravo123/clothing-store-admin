export type RequestStatus = "pending" | "approved" | "rejected";

export type AdminPurchaseRequest = {
  _id: string;
  suitName: string;
  suitCategory?: string;
  suitImage?: string;
  option?: string;
  listedPrice: number;
  customerName: string;
  customerPhone: string;
  customerNote?: string;
  status: RequestStatus;
  finalPrice?: number;
  adminSeen?: boolean;
  reviewedAt?: string;
  whatsappStatus?: "none" | "sent" | "failed";
  whatsappError?: string;
  createdAt: string;
};

export type RequestCounts = Record<RequestStatus, number>;
