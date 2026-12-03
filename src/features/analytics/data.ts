// Dummy data – replace with real aggregates from MongoDB later.
export const STATS = [
  { label: "Revenue (30d)", value: "₹1,84,500", delta: 12.4, icon: "revenue" },
  { label: "Orders", value: "128", delta: 8.1, icon: "orders" },
  { label: "Tailor bookings", value: "54", delta: -3.2, icon: "bookings" },
  { label: "Site visitors", value: "6,420", delta: 18.9, icon: "visitors" },
] as const;

export const REVENUE = [
  { month: "Jan", revenue: 82000, orders: 48 },
  { month: "Feb", revenue: 91000, orders: 55 },
  { month: "Mar", revenue: 118000, orders: 71 },
  { month: "Apr", revenue: 99000, orders: 60 },
  { month: "May", revenue: 87000, orders: 52 },
  { month: "Jun", revenue: 76000, orders: 44 },
  { month: "Jul", revenue: 94000, orders: 58 },
  { month: "Aug", revenue: 112000, orders: 67 },
  { month: "Sep", revenue: 134000, orders: 80 },
  { month: "Oct", revenue: 198000, orders: 121 },
  { month: "Nov", revenue: 176000, orders: 109 },
  { month: "Dec", revenue: 184500, orders: 128 },
];

export const BOOKINGS_BY_SERVICE = [
  { service: "Stitching", count: 22 },
  { service: "Alteration", count: 15 },
  { service: "Custom design", count: 11 },
  { service: "Blouse/Dupatta", count: 6 },
];

export const CATEGORY_SALES = [
  { name: "Anarkali", value: 34 },
  { name: "Patiala", value: 24 },
  { name: "Straight", value: 20 },
  { name: "Sharara", value: 14 },
  { name: "Other", value: 8 },
];

export const TOP_SUITS = [
  { name: "Maroon Anarkali Set", sold: 42 },
  { name: "Mustard Patiala Suit", sold: 35 },
  { name: "Green Chanderi Straight", sold: 28 },
  { name: "Pink Sharara Set", sold: 21 },
  { name: "Cotton Printed Kurta Set", sold: 17 },
];

export const RECENT_BOOKINGS = [
  { name: "Priya Sharma", service: "Stitching", date: "05 Dec", status: "Confirmed" },
  { name: "Neha Verma", service: "Alteration", date: "06 Dec", status: "Pending" },
  { name: "Anjali Gupta", service: "Custom design", date: "07 Dec", status: "Confirmed" },
  { name: "Sunita Devi", service: "Blouse/Dupatta", date: "08 Dec", status: "Pending" },
  { name: "Kavita Singh", service: "Stitching", date: "09 Dec", status: "Completed" },
];
