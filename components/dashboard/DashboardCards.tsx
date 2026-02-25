"use client";

import {
  PieChart,
  Pie,
  Cell,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  Legend,
} from "recharts";
import { TaskWithDetails, PRIORITY_LABELS } from "@/lib/types";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  CardDescription,
} from "@/components/ui/card";
import { CheckCircle2, AlertTriangle, Target, BarChart2 } from "lucide-react";

const PRIORITY_CHART_COLORS: Record<string, string> = {
  low: "#94a3b8",
  medium: "#f59e0b",
  high: "#ef4444",
};

const PROJECT_COLORS = [
  "#6366f1",
  "#8b5cf6",
  "#ec4899",
  "#14b8a6",
  "#f97316",
  "#84cc16",
];

interface DashboardCardsProps {
  tasks: TaskWithDetails[];
  projectNames: Record<string, string>;
}

export default function DashboardCards({
  tasks,
  projectNames,
}: DashboardCardsProps) {
  const total = tasks.length;
  const done = tasks.filter((t) => t.status === "done").length;
  const completionPct = total === 0 ? 0 : Math.round((done / total) * 100);

  const now = new Date();
  now.setHours(0, 0, 0, 0);
  const overdue = tasks.filter((t) => {
    if (!t.due_date || t.status === "done") return false;
    return new Date(t.due_date) < now;
  }).length;

  // Priority chart data
  const priorityCounts = tasks.reduce<Record<string, number>>((acc, t) => {
    acc[t.priority] = (acc[t.priority] || 0) + 1;
    return acc;
  }, {});
  const priorityData = Object.entries(priorityCounts).map(([key, value]) => ({
    name: PRIORITY_LABELS[key as keyof typeof PRIORITY_LABELS] || key,
    value,
    key,
  }));

  // Project chart data
  const projectCounts = tasks.reduce<Record<string, number>>((acc, t) => {
    const name = t.project_id
      ? (projectNames[t.project_id] || "פרויקט לא ידוע")
      : "ללא פרויקט";
    acc[name] = (acc[name] || 0) + 1;
    return acc;
  }, {});
  const projectData = Object.entries(projectCounts)
    .map(([name, value]) => ({ name, value }))
    .sort((a, b) => b.value - a.value)
    .slice(0, 8);

  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
      {/* Card 1 – Completion % */}
      <Card className="shadow-sm">
        <CardHeader className="flex flex-row items-center justify-between pb-2">
          <div>
            <CardDescription>אחוז השלמה כולל</CardDescription>
            <CardTitle className="text-4xl font-bold mt-1">
              {completionPct}%
            </CardTitle>
          </div>
          <div className="rounded-full bg-green-100 p-3">
            <CheckCircle2 className="h-6 w-6 text-green-600" />
          </div>
        </CardHeader>
        <CardContent>
          <div className="mt-2">
            <div className="flex justify-between text-xs text-muted-foreground mb-1">
              <span>{done} הושלמו</span>
              <span>{total - done} נותרו</span>
            </div>
            <div className="h-3 rounded-full bg-muted overflow-hidden">
              <div
                className="h-full bg-green-500 rounded-full transition-all duration-700"
                style={{ width: `${completionPct}%` }}
              />
            </div>
            <p className="text-xs text-muted-foreground mt-2">
              סה"כ {total} משימות
            </p>
          </div>
        </CardContent>
      </Card>

      {/* Card 2 – Overdue */}
      <Card className="shadow-sm">
        <CardHeader className="flex flex-row items-center justify-between pb-2">
          <div>
            <CardDescription>משימות באיחור</CardDescription>
            <CardTitle className="text-4xl font-bold mt-1 text-destructive">
              {overdue}
            </CardTitle>
          </div>
          <div
            className={`rounded-full p-3 ${
              overdue > 0 ? "bg-red-100" : "bg-slate-100"
            }`}
          >
            <AlertTriangle
              className={`h-6 w-6 ${
                overdue > 0 ? "text-red-600" : "text-slate-400"
              }`}
            />
          </div>
        </CardHeader>
        <CardContent>
          {overdue === 0 ? (
            <p className="text-sm text-green-600 font-medium">
              מעולה! אין משימות באיחור
            </p>
          ) : (
            <p className="text-sm text-muted-foreground">
              {overdue} משימות עברו את תאריך היעד שלהן
            </p>
          )}
          <p className="text-xs text-muted-foreground mt-1">
            {tasks.filter((t) => t.due_date && t.status !== "done").length}{" "}
            משימות פתוחות עם תאריך יעד
          </p>
        </CardContent>
      </Card>

      {/* Card 3 – Priority Pie */}
      <Card className="shadow-sm">
        <CardHeader>
          <div className="flex items-center gap-2">
            <Target className="h-5 w-5 text-primary" />
            <CardTitle className="text-lg">משימות לפי עדיפות</CardTitle>
          </div>
        </CardHeader>
        <CardContent>
          {priorityData.length === 0 ? (
            <div className="flex items-center justify-center h-48 text-muted-foreground">
              אין נתונים להצגה
            </div>
          ) : (
            <ResponsiveContainer width="100%" height={220}>
              <PieChart>
                <Pie
                  data={priorityData}
                  cx="50%"
                  cy="50%"
                  outerRadius={80}
                  dataKey="value"
                  label={({ cx, cy, midAngle, outerRadius, name, percent }) => {
                    const RADIAN = Math.PI / 180;
                    const radius = outerRadius + 24;
                    const x = cx + radius * Math.cos(-midAngle * RADIAN);
                    const y = cy + radius * Math.sin(-midAngle * RADIAN);
                    return (
                      <text
                        x={x}
                        y={y}
                        fill="#374151"
                        textAnchor={x > cx ? "start" : "end"}
                        dominantBaseline="central"
                        fontSize={12}
                      >
                        {`${name} ${((percent ?? 0) * 100).toFixed(0)}%`}
                      </text>
                    );
                  }}
                >
                  {priorityData.map((entry, index) => (
                    <Cell
                      key={`cell-${index}`}
                      fill={
                        PRIORITY_CHART_COLORS[entry.key] ||
                        PROJECT_COLORS[index % PROJECT_COLORS.length]
                      }
                    />
                  ))}
                </Pie>
                <Tooltip
                  formatter={(value: number | string | undefined) => [`${value ?? 0} משימות`, "כמות"]}
                />
                <Legend />
              </PieChart>
            </ResponsiveContainer>
          )}
        </CardContent>
      </Card>

      {/* Card 4 – Project Bar */}
      <Card className="shadow-sm">
        <CardHeader>
          <div className="flex items-center gap-2">
            <BarChart2 className="h-5 w-5 text-primary" />
            <CardTitle className="text-lg">משימות לפי פרויקט</CardTitle>
          </div>
        </CardHeader>
        <CardContent>
          {projectData.length === 0 ? (
            <div className="flex items-center justify-center h-48 text-muted-foreground">
              אין נתונים להצגה
            </div>
          ) : (
            <ResponsiveContainer width="100%" height={220}>
              <BarChart
                data={projectData}
                layout="vertical"
                margin={{ top: 0, right: 16, left: 8, bottom: 0 }}
              >
                <CartesianGrid strokeDasharray="3 3" horizontal={false} />
                <XAxis
                  type="number"
                  tick={{ fontSize: 11 }}
                  allowDecimals={false}
                />
                <YAxis
                  type="category"
                  dataKey="name"
                  tick={{ fontSize: 11 }}
                  width={90}
                />
                <Tooltip
                  formatter={(value: number | string | undefined) => [`${value ?? 0} משימות`, "כמות"]}
                />
                <Bar dataKey="value" radius={[0, 4, 4, 0]}>
                  {projectData.map((_entry, index) => (
                    <Cell
                      key={`bar-cell-${index}`}
                      fill={PROJECT_COLORS[index % PROJECT_COLORS.length]}
                    />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
