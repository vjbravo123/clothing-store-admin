"use client";
import {
  Area, AreaChart, Bar, BarChart, CartesianGrid, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis,
} from "recharts";
import { ArrowDownRight, ArrowUpRight, CalendarCheck, IndianRupee, ShoppingBag, Users } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { BOOKINGS_BY_SERVICE, CATEGORY_SALES, RECENT_BOOKINGS, REVENUE, STATS, TOP_SUITS } from "./data";

const ICONS = { revenue: IndianRupee, orders: ShoppingBag, bookings: CalendarCheck, visitors: Users };
const PIE_COLORS = ["#9f1239", "#f59e0b", "#be185d", "#d97706", "#9ca3af"];
const PIE_DATA = CATEGORY_SALES.map((c, i) => ({ ...c, fill: PIE_COLORS[i % PIE_COLORS.length] }));
const STATUS_STYLE: Record<string, string> = {
  Confirmed: "bg-emerald-100 text-emerald-700",
  Pending: "bg-amber-100 text-amber-700",
  Completed: "bg-sky-100 text-sky-700",
};
const inr = (n: number) => `₹${n.toLocaleString("en-IN")}`;

export default function AnalyticsDashboard() {
  const maxSold = Math.max(...TOP_SUITS.map((s) => s.sold));

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-rose-900 sm:text-3xl">Analytics</h1>
        <p className="text-sm text-muted-foreground">Overview of your store. Showing sample data for now.</p>
      </div>

      {/* Stat cards */}
      <div className="grid grid-cols-1 gap-3 min-[360px]:grid-cols-2 sm:gap-4 xl:grid-cols-4">
        {STATS.map((s) => {
          const Icon = ICONS[s.icon];
          const up = s.delta >= 0;
          return (
            <Card key={s.label} className="min-w-0 py-0">
              <CardContent className="p-3.5 sm:p-5">
                <div className="flex items-start justify-between gap-2">
                  <span className="text-xs font-medium text-muted-foreground sm:text-sm">{s.label}</span>
                  <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-rose-100 text-rose-800 sm:h-8 sm:w-8"><Icon className="h-3.5 w-3.5 sm:h-4 sm:w-4" /></span>
                </div>
                <p className="mt-2 truncate text-lg font-bold sm:text-2xl">{s.value}</p>
                <p className={`mt-1 flex flex-wrap items-center gap-x-1 text-xs font-medium ${up ? "text-emerald-600" : "text-red-600"}`}>
                  <span className="inline-flex items-center">
                    {up ? <ArrowUpRight className="h-3.5 w-3.5 shrink-0" /> : <ArrowDownRight className="h-3.5 w-3.5 shrink-0" />}
                    {Math.abs(s.delta)}%
                  </span>
                  <span className="font-normal text-muted-foreground">vs last month</span>
                </p>
              </CardContent>
            </Card>
          );
        })}
      </div>

      {/* Revenue + categories */}
      <div className="grid gap-4 lg:grid-cols-3">
        <Card className="min-w-0 lg:col-span-2">
          <CardHeader>
            <CardTitle>Revenue</CardTitle>
            <CardDescription>Monthly revenue this year</CardDescription>
          </CardHeader>
          <CardContent className="h-56 px-2 sm:h-72 sm:px-4">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={REVENUE} margin={{ left: 0, right: 8, top: 8, bottom: 0 }}>
                <defs>
                  <linearGradient id="rev" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#9f1239" stopOpacity={0.35} />
                    <stop offset="95%" stopColor="#9f1239" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e5e7eb" />
                <XAxis dataKey="month" tickLine={false} axisLine={false} fontSize={11} minTickGap={16} />
                <YAxis width={38} tickLine={false} axisLine={false} fontSize={11} tickFormatter={(v) => `${v / 1000}k`} />
                <Tooltip formatter={(v) => inr(Number(v))} contentStyle={{ borderRadius: 12, border: "1px solid #e5e7eb" }} />
                <Area type="monotone" dataKey="revenue" stroke="#9f1239" strokeWidth={2.5} fill="url(#rev)" />
              </AreaChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>

        <Card className="min-w-0">
          <CardHeader>
            <CardTitle>Sales by category</CardTitle>
            <CardDescription>Share of orders (%)</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="h-44">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie data={PIE_DATA} dataKey="value" nameKey="name" innerRadius={45} outerRadius={72} paddingAngle={3} />
                  <Tooltip formatter={(v) => `${v}%`} />
                </PieChart>
              </ResponsiveContainer>
            </div>
            <ul className="mt-2 grid grid-cols-1 gap-x-4 gap-y-1.5 text-sm min-[360px]:grid-cols-2">
              {CATEGORY_SALES.map((c, i) => (
                <li key={c.name} className="flex min-w-0 items-center gap-2">
                  <span className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ background: PIE_COLORS[i % PIE_COLORS.length] }} />
                  <span className="truncate">{c.name}</span>
                  <span className="ml-auto shrink-0 tabular-nums text-muted-foreground">{c.value}%</span>
                </li>
              ))}
            </ul>
          </CardContent>
        </Card>
      </div>

      {/* Bookings chart + top suits */}
      <div className="grid gap-4 lg:grid-cols-2">
        <Card className="min-w-0">
          <CardHeader>
            <CardTitle>Tailor bookings by service</CardTitle>
            <CardDescription>Last 30 days</CardDescription>
          </CardHeader>
          <CardContent className="h-56 px-2 sm:h-60 sm:px-4">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={BOOKINGS_BY_SERVICE} layout="vertical" margin={{ left: 0, right: 12, top: 4, bottom: 4 }}>
                <CartesianGrid strokeDasharray="3 3" horizontal={false} stroke="#e5e7eb" />
                <XAxis type="number" hide />
                <YAxis type="category" dataKey="service" width={92} tickLine={false} axisLine={false} fontSize={11} />
                <Tooltip cursor={{ fill: "rgba(245,158,11,0.1)" }} />
                <Bar dataKey="count" fill="#f59e0b" radius={[0, 8, 8, 0]} barSize={22} />
              </BarChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>

        <Card className="min-w-0">
          <CardHeader>
            <CardTitle>Top selling suits</CardTitle>
            <CardDescription>Units sold this month</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            {TOP_SUITS.map((s) => (
              <div key={s.name}>
                <div className="mb-1 flex items-center justify-between gap-2 text-sm">
                  <span className="truncate font-medium">{s.name}</span>
                  <span className="shrink-0 tabular-nums text-muted-foreground">{s.sold}</span>
                </div>
                <div className="h-2 rounded-full bg-rose-100">
                  <div className="h-2 rounded-full bg-rose-800" style={{ width: `${(s.sold / maxSold) * 100}%` }} />
                </div>
              </div>
            ))}
          </CardContent>
        </Card>
      </div>

      {/* Recent bookings */}
      <Card className="min-w-0">
        <CardHeader>
          <CardTitle>Recent bookings</CardTitle>
          <CardDescription>Latest tailor appointments</CardDescription>
        </CardHeader>
        <CardContent className="divide-y">
          {RECENT_BOOKINGS.map((b) => (
            <div key={b.name} className="flex items-center justify-between gap-3 py-3.5">
              <div className="min-w-0">
                <p className="truncate font-medium">{b.name}</p>
                <p className="truncate text-sm text-muted-foreground">{b.service} · {b.date}</p>
              </div>
              <Badge variant="secondary" className={`shrink-0 ${STATUS_STYLE[b.status]}`}>{b.status}</Badge>
            </div>
          ))}
        </CardContent>
      </Card>
    </div>
  );
}
