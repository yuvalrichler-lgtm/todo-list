import { createClient } from "@/lib/supabase/server";
import { TaskWithDetails } from "@/lib/types";
import DashboardCards from "@/components/dashboard/DashboardCards";

export default async function DashboardPage() {
  const supabase = await createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  const { data: tasksData } = await supabase
    .from("tasks")
    .select(
      `
      *,
      projects (id, name, user_id, created_at),
      task_tags (
        tags (id, name, user_id)
      )
    `
    )
    .eq("user_id", user!.id);

  const { data: projectsData } = await supabase
    .from("projects")
    .select("id, name")
    .eq("user_id", user!.id);

  const tasks = (tasksData || []) as TaskWithDetails[];
  const projectNames: Record<string, string> = {};
  (projectsData || []).forEach((p) => {
    projectNames[p.id] = p.name;
  });

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-foreground">דשבורד</h1>
        <p className="text-muted-foreground mt-1">סקירה כללית של המשימות שלך</p>
      </div>

      <DashboardCards tasks={tasks} projectNames={projectNames} />
    </div>
  );
}
