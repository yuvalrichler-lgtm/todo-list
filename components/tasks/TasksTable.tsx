"use client";

import { useState, useCallback, useEffect } from "react";
import { useRouter } from "next/navigation";
import {
  useReactTable,
  getCoreRowModel,
  getSortedRowModel,
  getFilteredRowModel,
  getPaginationRowModel,
  flexRender,
  type ColumnDef,
  type SortingState,
  type ColumnFiltersState,
} from "@tanstack/react-table";
import { toast } from "sonner";
import { format } from "date-fns";
import { he } from "date-fns/locale";
import {
  ChevronUp,
  ChevronDown,
  ChevronsUpDown,
  Plus,
  Trash2,
  ChevronLeft,
  ChevronRight,
  X,
} from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import {
  TaskWithDetails,
  Project,
  Tag,
  TaskStatus,
  TaskPriority,
  STATUS_LABELS,
  PRIORITY_LABELS,
} from "@/lib/types";
import AddTaskModal from "./AddTaskModal";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

const STATUS_COLORS: Record<TaskStatus, string> = {
  backlog: "bg-slate-100 text-slate-700 border-slate-200",
  in_progress: "bg-blue-100 text-blue-700 border-blue-200",
  done: "bg-green-100 text-green-700 border-green-200",
};

const PRIORITY_COLORS: Record<TaskPriority, string> = {
  low: "bg-gray-100 text-gray-600 border-gray-200",
  medium: "bg-yellow-100 text-yellow-700 border-yellow-200",
  high: "bg-red-100 text-red-700 border-red-200",
};

// ── Inline editable title cell ──────────────────────────────────────────────

function EditableCell({
  value,
  onSave,
}: {
  value: string;
  onSave: (val: string) => Promise<void>;
}) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(value);

  if (!editing) {
    return (
      <span
        className="block w-full cursor-pointer truncate hover:bg-accent/50 rounded px-1 py-0.5 min-w-[140px]"
        onClick={() => setEditing(true)}
        title={value}
      >
        {value || (
          <span className="text-muted-foreground italic text-xs">
            לחץ לעריכה
          </span>
        )}
      </span>
    );
  }

  return (
    <input
      autoFocus
      className="w-full rounded border border-ring px-2 py-1 text-sm outline-none focus:ring-2 focus:ring-ring min-w-[140px]"
      value={draft}
      onChange={(e) => setDraft(e.target.value)}
      onBlur={async () => {
        setEditing(false);
        if (draft.trim() && draft !== value) await onSave(draft);
      }}
      onKeyDown={async (e) => {
        if (e.key === "Enter") {
          e.currentTarget.blur();
        }
        if (e.key === "Escape") {
          setDraft(value);
          setEditing(false);
        }
      }}
    />
  );
}

// ── Tag adder popover ────────────────────────────────────────────────────────

function TagAdder({
  availableTags,
  onAdd,
}: {
  availableTags: Tag[];
  onAdd: (tagId: string) => void;
}) {
  const [open, setOpen] = useState(false);

  if (availableTags.length === 0) return null;

  if (!open) {
    return (
      <button
        onClick={() => setOpen(true)}
        className="inline-flex items-center rounded-full border border-dashed px-2 py-0.5 text-xs text-muted-foreground hover:border-primary hover:text-primary transition-colors"
      >
        + תגית
      </button>
    );
  }

  return (
    <div className="relative">
      <div className="absolute top-6 right-0 z-10 rounded-md border bg-popover p-1 shadow-md min-w-[120px]">
        {availableTags.map((tag) => (
          <button
            key={tag.id}
            className="w-full rounded px-2 py-1 text-right text-xs hover:bg-accent block"
            onClick={() => {
              onAdd(tag.id);
              setOpen(false);
            }}
          >
            {tag.name}
          </button>
        ))}
        <button
          className="w-full rounded px-2 py-1 text-right text-xs text-muted-foreground hover:bg-accent block"
          onClick={() => setOpen(false)}
        >
          ביטול
        </button>
      </div>
    </div>
  );
}

// ── Main component ───────────────────────────────────────────────────────────

interface TasksTableProps {
  initialTasks: TaskWithDetails[];
  projects: Project[];
  tags: Tag[];
  userId: string;
}

export default function TasksTable({
  initialTasks,
  projects,
  tags,
  userId,
}: TasksTableProps) {
  const router = useRouter();
  const [tasks, setTasks] = useState<TaskWithDetails[]>(initialTasks);
  const [sorting, setSorting] = useState<SortingState>([]);
  const [columnFilters, setColumnFilters] = useState<ColumnFiltersState>([]);
  const [globalFilter, setGlobalFilter] = useState("");
  const [addModalOpen, setAddModalOpen] = useState(false);

  const supabase = createClient();

  // Sync server data after router.refresh()
  useEffect(() => {
    setTasks(initialTasks);
  }, [initialTasks]);

  // ── Supabase helpers ────────────────────────────────────────────────────────

  const updateTask = useCallback(
    async (id: string, updates: Record<string, unknown>) => {
      const { error } = await supabase
        .from("tasks")
        .update(updates)
        .eq("id", id);
      if (error) {
        toast.error("שגיאה בעדכון המשימה");
        return false;
      }
      return true;
    },
    [supabase]
  );

  const handleStatusChange = useCallback(
    async (id: string, status: TaskStatus) => {
      const completed_at = status === "done" ? new Date().toISOString() : null;
      const ok = await updateTask(id, { status, completed_at });
      if (ok) {
        setTasks((prev) =>
          prev.map((t) => (t.id === id ? { ...t, status, completed_at } : t))
        );
        toast.success("סטטוס עודכן");
      }
    },
    [updateTask]
  );

  const handlePriorityChange = useCallback(
    async (id: string, priority: TaskPriority) => {
      const ok = await updateTask(id, { priority });
      if (ok) {
        setTasks((prev) =>
          prev.map((t) => (t.id === id ? { ...t, priority } : t))
        );
        toast.success("עדיפות עודכנה");
      }
    },
    [updateTask]
  );

  const handleProjectChange = useCallback(
    async (id: string, projectId: string) => {
      const project_id = projectId === "none" ? null : projectId;
      const projectObj = projects.find((p) => p.id === project_id) || null;
      const ok = await updateTask(id, { project_id });
      if (ok) {
        setTasks((prev) =>
          prev.map((t) =>
            t.id === id ? { ...t, project_id, projects: projectObj } : t
          )
        );
        toast.success("פרויקט עודכן");
      }
    },
    [updateTask, projects]
  );

  const handleTitleSave = useCallback(
    async (id: string, title: string) => {
      const ok = await updateTask(id, { title });
      if (ok) {
        setTasks((prev) =>
          prev.map((t) => (t.id === id ? { ...t, title } : t))
        );
        toast.success("כותרת עודכנה");
      }
    },
    [updateTask]
  );

  const handleDueDateChange = useCallback(
    async (id: string, due_date: string) => {
      const val = due_date || null;
      const ok = await updateTask(id, { due_date: val });
      if (ok) {
        setTasks((prev) =>
          prev.map((t) => (t.id === id ? { ...t, due_date: val } : t))
        );
        toast.success("תאריך יעד עודכן");
      }
    },
    [updateTask]
  );

  const handleDeleteTask = useCallback(
    async (id: string) => {
      if (!window.confirm("האם אתה בטוח שברצונך למחוק משימה זו?")) return;
      const { error } = await supabase.from("tasks").delete().eq("id", id);
      if (error) {
        toast.error("שגיאה במחיקת המשימה");
        return;
      }
      setTasks((prev) => prev.filter((t) => t.id !== id));
      toast.success("המשימה נמחקה");
    },
    [supabase]
  );

  const handleTagToggle = useCallback(
    async (
      taskId: string,
      tagId: string,
      currentTags: { tags: Tag }[]
    ) => {
      const hasTag = currentTags.some((tt) => tt.tags.id === tagId);
      if (hasTag) {
        const { error } = await supabase
          .from("task_tags")
          .delete()
          .eq("task_id", taskId)
          .eq("tag_id", tagId);
        if (!error) {
          setTasks((prev) =>
            prev.map((t) =>
              t.id === taskId
                ? {
                    ...t,
                    task_tags: t.task_tags.filter(
                      (tt) => tt.tags.id !== tagId
                    ),
                  }
                : t
            )
          );
        }
      } else {
        const { error } = await supabase
          .from("task_tags")
          .insert({ task_id: taskId, tag_id: tagId });
        if (!error) {
          const tag = tags.find((tg) => tg.id === tagId);
          if (tag) {
            setTasks((prev) =>
              prev.map((t) =>
                t.id === taskId
                  ? { ...t, task_tags: [...t.task_tags, { tags: tag }] }
                  : t
              )
            );
          }
        }
      }
    },
    [supabase, tags]
  );

  // ── Column definitions ──────────────────────────────────────────────────────

  const columns: ColumnDef<TaskWithDetails>[] = [
    {
      accessorKey: "title",
      header: "כותרת",
      enableSorting: true,
      cell: ({ row }) => (
        <EditableCell
          value={row.original.title}
          onSave={(val) => handleTitleSave(row.original.id, val)}
        />
      ),
    },
    {
      accessorKey: "project_id",
      header: "פרויקט",
      enableSorting: false,
      cell: ({ row }) => (
        <Select
          value={row.original.project_id || "none"}
          onValueChange={(val) => handleProjectChange(row.original.id, val)}
        >
          <SelectTrigger className="h-8 text-xs border-0 bg-transparent hover:bg-accent/50 focus:ring-0 w-32 gap-1">
            <SelectValue>
              <span className={row.original.projects ? "" : "text-muted-foreground"}>
                {row.original.projects?.name || "ללא פרויקט"}
              </span>
            </SelectValue>
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="none">ללא פרויקט</SelectItem>
            {projects.map((p) => (
              <SelectItem key={p.id} value={p.id}>
                {p.name}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      ),
      filterFn: (row, _id, value) => {
        if (!value || value === "all") return true;
        return row.original.project_id === value;
      },
    },
    {
      accessorKey: "status",
      header: "סטטוס",
      enableSorting: true,
      cell: ({ row }) => (
        <Select
          value={row.original.status}
          onValueChange={(val) =>
            handleStatusChange(row.original.id, val as TaskStatus)
          }
        >
          <SelectTrigger
            className={`h-8 text-xs w-28 border font-medium rounded-full ${STATUS_COLORS[row.original.status]}`}
          >
            <SelectValue>{STATUS_LABELS[row.original.status]}</SelectValue>
          </SelectTrigger>
          <SelectContent>
            {(Object.keys(STATUS_LABELS) as TaskStatus[]).map((s) => (
              <SelectItem key={s} value={s}>
                {STATUS_LABELS[s]}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      ),
      filterFn: (row, _id, value) => {
        if (!value || value === "all") return true;
        return row.original.status === value;
      },
    },
    {
      accessorKey: "priority",
      header: "עדיפות",
      enableSorting: true,
      cell: ({ row }) => (
        <Select
          value={row.original.priority}
          onValueChange={(val) =>
            handlePriorityChange(row.original.id, val as TaskPriority)
          }
        >
          <SelectTrigger
            className={`h-8 text-xs w-24 border font-medium rounded-full ${PRIORITY_COLORS[row.original.priority]}`}
          >
            <SelectValue>{PRIORITY_LABELS[row.original.priority]}</SelectValue>
          </SelectTrigger>
          <SelectContent>
            {(Object.keys(PRIORITY_LABELS) as TaskPriority[]).map((p) => (
              <SelectItem key={p} value={p}>
                {PRIORITY_LABELS[p]}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      ),
      filterFn: (row, _id, value) => {
        if (!value || value === "all") return true;
        return row.original.priority === value;
      },
    },
    {
      accessorKey: "due_date",
      header: "תאריך יעד",
      enableSorting: true,
      cell: ({ row }) => (
        <input
          type="date"
          value={row.original.due_date || ""}
          className="text-xs border rounded px-2 py-1 bg-transparent hover:bg-accent/50 focus:outline-none focus:ring-1 focus:ring-ring w-36"
          onChange={(e) =>
            handleDueDateChange(row.original.id, e.target.value)
          }
        />
      ),
    },
    {
      accessorKey: "task_tags",
      header: "תגיות",
      enableSorting: false,
      cell: ({ row }) => {
        const taskTags = row.original.task_tags || [];
        const unusedTags = tags.filter(
          (t) => !taskTags.some((tt) => tt.tags.id === t.id)
        );
        return (
          <div className="flex flex-wrap gap-1 max-w-[220px] items-center">
            {taskTags.map((tt) => (
              <button
                key={tt.tags.id}
                onClick={() =>
                  handleTagToggle(row.original.id, tt.tags.id, taskTags)
                }
                title="לחץ להסרת תגית"
              >
                <Badge
                  variant="secondary"
                  className="text-xs cursor-pointer hover:bg-destructive/20 flex items-center gap-0.5"
                >
                  {tt.tags.name}
                  <X className="h-2.5 w-2.5" />
                </Badge>
              </button>
            ))}
            <TagAdder
              availableTags={unusedTags}
              onAdd={(tagId) =>
                handleTagToggle(row.original.id, tagId, taskTags)
              }
            />
          </div>
        );
      },
    },
    {
      accessorKey: "created_at",
      header: "נוצר",
      enableSorting: true,
      cell: ({ getValue }) => {
        const val = getValue() as string;
        return (
          <span className="text-xs text-muted-foreground whitespace-nowrap">
            {format(new Date(val), "dd/MM/yyyy", { locale: he })}
          </span>
        );
      },
    },
    {
      id: "actions",
      header: "פעולות",
      enableSorting: false,
      cell: ({ row }) => (
        <Button
          variant="ghost"
          size="icon"
          className="h-8 w-8 text-muted-foreground hover:text-destructive hover:bg-destructive/10"
          onClick={() => handleDeleteTask(row.original.id)}
        >
          <Trash2 className="h-4 w-4" />
        </Button>
      ),
    },
  ];

  // ── Table instance ──────────────────────────────────────────────────────────

  const table = useReactTable({
    data: tasks,
    columns,
    state: { sorting, columnFilters, globalFilter },
    onSortingChange: setSorting,
    onColumnFiltersChange: setColumnFilters,
    onGlobalFilterChange: setGlobalFilter,
    getCoreRowModel: getCoreRowModel(),
    getSortedRowModel: getSortedRowModel(),
    getFilteredRowModel: getFilteredRowModel(),
    getPaginationRowModel: getPaginationRowModel(),
    initialState: { pagination: { pageSize: 10 } },
    globalFilterFn: (row, _colId, filterValue) =>
      row.original.title.toLowerCase().includes(filterValue.toLowerCase()),
  });

  // ── Render ──────────────────────────────────────────────────────────────────

  return (
    <div className="space-y-4">
      {/* Toolbar */}
      <div className="flex flex-wrap items-center gap-3">
        <Input
          placeholder="חיפוש לפי כותרת..."
          value={globalFilter}
          onChange={(e) => setGlobalFilter(e.target.value)}
          className="max-w-xs"
        />

        <Select
          value={
            (table.getColumn("status")?.getFilterValue() as string) || "all"
          }
          onValueChange={(val) =>
            table
              .getColumn("status")
              ?.setFilterValue(val === "all" ? "" : val)
          }
        >
          <SelectTrigger className="w-36">
            <SelectValue placeholder="כל הסטטוסים" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">כל הסטטוסים</SelectItem>
            <SelectItem value="backlog">בהמתנה</SelectItem>
            <SelectItem value="in_progress">בביצוע</SelectItem>
            <SelectItem value="done">הושלם</SelectItem>
          </SelectContent>
        </Select>

        <Select
          value={
            (table.getColumn("priority")?.getFilterValue() as string) || "all"
          }
          onValueChange={(val) =>
            table
              .getColumn("priority")
              ?.setFilterValue(val === "all" ? "" : val)
          }
        >
          <SelectTrigger className="w-32">
            <SelectValue placeholder="כל העדיפויות" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">כל העדיפויות</SelectItem>
            <SelectItem value="low">נמוכה</SelectItem>
            <SelectItem value="medium">בינונית</SelectItem>
            <SelectItem value="high">גבוהה</SelectItem>
          </SelectContent>
        </Select>

        <Button
          onClick={() => setAddModalOpen(true)}
          className="mr-auto flex items-center gap-2"
        >
          <Plus className="h-4 w-4" />
          הוסף משימה
        </Button>
      </div>

      {/* Table */}
      <div className="rounded-lg border bg-card overflow-hidden shadow-sm">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="border-b bg-muted/50">
              {table.getHeaderGroups().map((headerGroup) => (
                <tr key={headerGroup.id}>
                  {headerGroup.headers.map((header) => (
                    <th
                      key={header.id}
                      className="px-4 py-3 text-right font-semibold text-muted-foreground whitespace-nowrap"
                    >
                      {header.isPlaceholder ? null : (
                        <div
                          className={
                            header.column.getCanSort()
                              ? "flex items-center gap-1 cursor-pointer select-none hover:text-foreground"
                              : "flex items-center gap-1"
                          }
                          onClick={header.column.getToggleSortingHandler()}
                        >
                          {flexRender(
                            header.column.columnDef.header,
                            header.getContext()
                          )}
                          {header.column.getCanSort() && (
                            <span>
                              {header.column.getIsSorted() === "asc" ? (
                                <ChevronUp className="h-3 w-3" />
                              ) : header.column.getIsSorted() === "desc" ? (
                                <ChevronDown className="h-3 w-3" />
                              ) : (
                                <ChevronsUpDown className="h-3 w-3 opacity-40" />
                              )}
                            </span>
                          )}
                        </div>
                      )}
                    </th>
                  ))}
                </tr>
              ))}
            </thead>
            <tbody>
              {table.getRowModel().rows.length === 0 ? (
                <tr>
                  <td
                    colSpan={columns.length}
                    className="py-16 text-center text-muted-foreground"
                  >
                    <div className="flex flex-col items-center gap-3">
                      <span className="text-4xl">📋</span>
                      <p className="text-base">אין משימות להצגה</p>
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => setAddModalOpen(true)}
                      >
                        הוסף משימה ראשונה
                      </Button>
                    </div>
                  </td>
                </tr>
              ) : (
                table.getRowModel().rows.map((row, idx) => (
                  <tr
                    key={row.id}
                    className={`border-b transition-colors hover:bg-muted/30 ${
                      idx % 2 !== 0 ? "bg-muted/10" : ""
                    }`}
                  >
                    {row.getVisibleCells().map((cell) => (
                      <td key={cell.id} className="px-4 py-2.5">
                        {flexRender(
                          cell.column.columnDef.cell,
                          cell.getContext()
                        )}
                      </td>
                    ))}
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Pagination */}
      <div className="flex items-center justify-between text-sm text-muted-foreground">
        <span>
          מציג {table.getFilteredRowModel().rows.length} מתוך {tasks.length}{" "}
          משימות
        </span>
        <div className="flex items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={() => table.previousPage()}
            disabled={!table.getCanPreviousPage()}
            className="gap-1"
          >
            <ChevronRight className="h-4 w-4" />
            הקודם
          </Button>
          <span className="text-xs px-2">
            עמוד {table.getState().pagination.pageIndex + 1} מתוך{" "}
            {Math.max(1, table.getPageCount())}
          </span>
          <Button
            variant="outline"
            size="sm"
            onClick={() => table.nextPage()}
            disabled={!table.getCanNextPage()}
            className="gap-1"
          >
            הבא
            <ChevronLeft className="h-4 w-4" />
          </Button>
        </div>
      </div>

      {/* Add Task Modal */}
      <AddTaskModal
        open={addModalOpen}
        onClose={() => setAddModalOpen(false)}
        onSuccess={() => {
          router.refresh();
        }}
        projects={projects}
        tags={tags}
        userId={userId}
      />
    </div>
  );
}
