"use client";

import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { toast } from "sonner";
import { createClient } from "@/lib/supabase/client";
import { Project, Tag } from "@/lib/types";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { X } from "lucide-react";

const taskSchema = z.object({
  title: z.string().min(1, "כותרת נדרשת"),
  description: z.string().optional(),
  status: z.enum(["backlog", "in_progress", "done"]),
  priority: z.enum(["low", "medium", "high"]),
  project_id: z.string().optional(),
  due_date: z.string().optional(),
});

type TaskFormData = z.infer<typeof taskSchema>;

interface AddTaskModalProps {
  open: boolean;
  onClose: () => void;
  onSuccess: () => void;
  projects: Project[];
  tags: Tag[];
  userId: string;
}

export default function AddTaskModal({
  open,
  onClose,
  onSuccess,
  projects,
  tags,
  userId,
}: AddTaskModalProps) {
  const [loading, setLoading] = useState(false);
  const [selectedTags, setSelectedTags] = useState<string[]>([]);

  const {
    register,
    handleSubmit,
    setValue,
    reset,
    formState: { errors },
  } = useForm<TaskFormData>({
    resolver: zodResolver(taskSchema),
    defaultValues: {
      status: "backlog",
      priority: "medium",
    },
  });

  const handleClose = () => {
    reset();
    setSelectedTags([]);
    onClose();
  };

  const toggleTag = (tagId: string) => {
    setSelectedTags((prev) =>
      prev.includes(tagId) ? prev.filter((t) => t !== tagId) : [...prev, tagId]
    );
  };

  const onSubmit = async (data: TaskFormData) => {
    setLoading(true);
    const supabase = createClient();

    const taskPayload = {
      user_id: userId,
      title: data.title,
      description: data.description || null,
      status: data.status,
      priority: data.priority,
      project_id: data.project_id && data.project_id !== "none" ? data.project_id : null,
      due_date: data.due_date || null,
      completed_at:
        data.status === "done" ? new Date().toISOString() : null,
    };

    const { data: newTask, error } = await supabase
      .from("tasks")
      .insert(taskPayload)
      .select()
      .single();

    if (error) {
      toast.error("שגיאה ביצירת המשימה");
      setLoading(false);
      return;
    }

    if (selectedTags.length > 0) {
      const tagInserts = selectedTags.map((tagId) => ({
        task_id: newTask.id,
        tag_id: tagId,
      }));
      await supabase.from("task_tags").insert(tagInserts);
    }

    toast.success("המשימה נוצרה בהצלחה!");
    handleClose();
    onSuccess();
    setLoading(false);
  };

  return (
    <Dialog open={open} onOpenChange={handleClose}>
      <DialogContent className="max-w-lg max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>הוספת משימה חדשה</DialogTitle>
        </DialogHeader>

        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4 pt-2">
          <div className="space-y-2">
            <Label htmlFor="title">כותרת *</Label>
            <Input
              id="title"
              placeholder="הזן כותרת למשימה"
              {...register("title")}
            />
            {errors.title && (
              <p className="text-sm text-destructive">{errors.title.message}</p>
            )}
          </div>

          <div className="space-y-2">
            <Label htmlFor="description">תיאור</Label>
            <Textarea
              id="description"
              placeholder="תיאור אופציונלי..."
              rows={3}
              {...register("description")}
            />
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label>סטטוס</Label>
              <Select
                defaultValue="backlog"
                onValueChange={(val) =>
                  setValue("status", val as "backlog" | "in_progress" | "done")
                }
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="backlog">בהמתנה</SelectItem>
                  <SelectItem value="in_progress">בביצוע</SelectItem>
                  <SelectItem value="done">הושלם</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-2">
              <Label>עדיפות</Label>
              <Select
                defaultValue="medium"
                onValueChange={(val) =>
                  setValue("priority", val as "low" | "medium" | "high")
                }
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="low">נמוכה</SelectItem>
                  <SelectItem value="medium">בינונית</SelectItem>
                  <SelectItem value="high">גבוהה</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>

          <div className="space-y-2">
            <Label>פרויקט</Label>
            <Select onValueChange={(val) => setValue("project_id", val)}>
              <SelectTrigger>
                <SelectValue placeholder="ללא פרויקט" />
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
          </div>

          <div className="space-y-2">
            <Label htmlFor="due_date">תאריך יעד</Label>
            <Input id="due_date" type="date" {...register("due_date")} />
          </div>

          {tags.length > 0 && (
            <div className="space-y-2">
              <Label>תגיות</Label>
              <div className="flex flex-wrap gap-2">
                {tags.map((tag) => (
                  <button
                    key={tag.id}
                    type="button"
                    onClick={() => toggleTag(tag.id)}
                    className="focus:outline-none"
                  >
                    <Badge
                      variant={
                        selectedTags.includes(tag.id) ? "default" : "outline"
                      }
                      className="cursor-pointer"
                    >
                      {tag.name}
                      {selectedTags.includes(tag.id) && (
                        <X className="h-3 w-3 mr-1" />
                      )}
                    </Badge>
                  </button>
                ))}
              </div>
            </div>
          )}

          <div className="flex gap-3 pt-2">
            <Button type="submit" disabled={loading} className="flex-1">
              {loading ? "שומר..." : "הוסף משימה"}
            </Button>
            <Button
              type="button"
              variant="outline"
              onClick={handleClose}
              disabled={loading}
            >
              ביטול
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
