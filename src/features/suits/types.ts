export type AdminSuit = {
  _id: string;
  name: string;
  category: string;
  fabric?: string;
  description?: string;
  image?: string;
  images?: string[];
  sizes?: string[];
  colors?: string[];
  mrp?: number;
  price: number;
  discountPrice?: number;
  inStock?: boolean;
  featured?: boolean;
  updatedAt?: string;
};

export const inr = (n: number) => `₹${n.toLocaleString("en-IN")}`;
export const percentOff = (price: number, discount?: number) =>
  discount && discount < price ? Math.round((1 - discount / price) * 100) : 0;
