import { createClient } from "@/lib/supabase/server";
import { TaskWithDetails } from "@/lib/types";
import TasksTable from "@/components/tasks/TasksTable";

export default async function TasksPage() {
  const supabase = await createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  // Fetch tasks with related data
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
    .eq("user_id", user!.id)
    .order("created_at", { ascending: false });

  // Fetch projects
  const { data: projectsData } = await supabase
    .from("projects")
    .select("*")
    .eq("user_id", user!.id)
    .order("name");

  // Fetch tags
  const { data: tagsData } = await supabase
    .from("tags")
    .select("*")
    .eq("user_id", user!.id)
    .order("name");

  const tasks = (tasksData || []) as TaskWithDetails[];
  const projects = projectsData || [];
  const tags = tagsData || [];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-foreground">המשימות שלי</h1>
        <p className="text-muted-foreground mt-1">
          נהל את כל המשימות שלך במקום אחד
        </p>
      </div>

      <TasksTable
        initialTasks={tasks}
        projects={projects}
        tags={tags}
        userId={user!.id}
      />
    </div>
  );
}
