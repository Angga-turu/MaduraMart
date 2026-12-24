import { CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { formatMoney, type CurrencyCode } from "../../lib/currency";

type Point = { day: string; sales: number };

export function SalesChart({ data, currency }: { data: Point[]; currency: CurrencyCode }) {
  return (
    <div className="chart-wrap">
      <ResponsiveContainer width="100%" height="100%">
        <LineChart data={data} margin={{ top: 12, right: 12, left: -16, bottom: 0 }}>
          <CartesianGrid stroke="#EDF1F5" strokeDasharray="4 4" vertical={false}/>
          <XAxis dataKey="day" axisLine={false} tickLine={false} tick={{ fill: "#8995A5", fontSize: 12 }} dy={10}/>
          <YAxis axisLine={false} tickLine={false} tick={{ fill: "#8995A5", fontSize: 11 }} tickFormatter={(v: number) => `${(v / 1000000).toFixed(1)}jt`}/>
          <Tooltip formatter={(value) => formatMoney(Number(value), currency)} contentStyle={{ border: "1px solid #E8EDF2", borderRadius: 12, boxShadow: "0 8px 24px rgba(20,36,58,.08)" }}/>
          <Line type="monotone" dataKey="sales" stroke="#16A36A" strokeWidth={3} dot={{ r: 4, fill: "#FFFFFF", stroke: "#16A36A", strokeWidth: 2 }} activeDot={{ r: 6 }}/>
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}