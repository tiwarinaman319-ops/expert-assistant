"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Plus, CheckCircle2, CalendarClock, FileText, Sparkles } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { buttonVariants } from "@/components/ui/button";
import { apiFetch } from "@/lib/api";
import type { CalendarEvent, Note, Task } from "@/app/types/workspace";

export default function DashboardPage() {
  const [tasks, setTasks] = useState<Task[]>([]);
  const [notes, setNotes] = useState<Note[]>([]);
  const [events, setEvents] = useState<CalendarEvent[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    Promise.allSettled([
      apiFetch<Task[]>("/api/tasks"),
      apiFetch<Note[]>("/api/notes"),
      apiFetch<CalendarEvent[]>("/api/events"),
    ]).then(([tRes, nRes, eRes]) => {
      if (tRes.status === "fulfilled") setTasks(tRes.value);
      if (nRes.status === "fulfilled") setNotes(nRes.value);
      if (eRes.status === "fulfilled") setEvents(eRes.value);
      setLoading(false);
    });
  }, []);

  const pendingTasks = tasks.filter((t) => t.status !== "done");
  const recentNotes = [...notes]
    .sort((a, b) => b.updated_at.localeCompare(a.updated_at))
    .slice(0, 3);
  const upcomingEvents = [...events]
    .filter((event) => new Date(event.starts_at).getTime() >= Date.now())
    .sort((a, b) => a.starts_at.localeCompare(b.starts_at))
    .slice(0, 3);

  const formatEventDate = (value: string) =>
    new Intl.DateTimeFormat("en", {
      month: "short",
      day: "numeric",
      hour: "numeric",
      minute: "2-digit",
    }).format(new Date(value));

  return (
    <div className="space-y-6">
      <section className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 rounded-2xl border bg-white p-6">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Welcome to Expert Assistant</h1>
          <p className="text-sm text-slate-600 mt-1">
            Today&apos;s overview: {pendingTasks.length} open tasks · {events.length} upcoming events · {notes.length} notes
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link
            href="/tasks"
            className={buttonVariants({
              size: "sm",
              className: "bg-blue-600 text-white hover:bg-blue-700 hover:text-white",
            })}
          >
            <Plus className="h-4 w-4 mr-1" /> New Task
          </Link>
          <Link
            href="/chat"
            className={buttonVariants({
              variant: "outline",
              size: "sm",
              className:
                "border-blue-200 !bg-white !text-blue-700 hover:!bg-blue-50 hover:!text-blue-800 dark:!bg-white dark:!text-blue-700 dark:hover:!bg-blue-50 dark:hover:!text-blue-800",
            })}
          >
            <Sparkles className="h-4 w-4 mr-1" /> Ask AI
          </Link>
        </div>
      </section>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium">Open Tasks</CardTitle>
            <CheckCircle2 className="h-4 w-4 text-blue-600" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{loading ? "—" : pendingTasks.length}</div>
            <p className="text-xs text-slate-500 mt-1">Synced from FastAPI + MongoDB</p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium">Upcoming Events</CardTitle>
            <CalendarClock className="h-4 w-4 text-emerald-600" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{loading ? "—" : events.length}</div>
            <p className="text-xs text-slate-500 mt-1">Deadlines &amp; sessions</p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium">Recent Notes</CardTitle>
            <FileText className="h-4 w-4 text-amber-600" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{loading ? "—" : notes.length}</div>
            <p className="text-xs text-slate-500 mt-1">Ready for Day 2 RAG indexing</p>
          </CardContent>
        </Card>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium">Most Recent Notes</CardTitle>
            <FileText className="h-4 w-4 text-amber-600" aria-hidden="true" />
          </CardHeader>
          <CardContent>
            {loading ? (
              <p className="text-sm text-slate-500">Loading recent notes...</p>
            ) : recentNotes.length === 0 ? (
              <p className="text-sm text-slate-500">No notes yet. Create one to get started.</p>
            ) : (
              <ul className="divide-y divide-slate-100">
                {recentNotes.map((note) => (
                  <li key={note.id} className="py-3 first:pt-0 last:pb-0">
                    <p className="font-medium text-slate-900">{note.title}</p>
                    <p className="mt-1 line-clamp-2 text-sm text-slate-500">
                      {note.content}
                    </p>
                    {note.tags.length > 0 && (
                      <p className="mt-2 text-xs text-slate-500">
                        {note.tags.join(" · ")}
                      </p>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium">Next Upcoming Events</CardTitle>
            <CalendarClock className="h-4 w-4 text-emerald-600" aria-hidden="true" />
          </CardHeader>
          <CardContent>
            {loading ? (
              <p className="text-sm text-slate-500">Loading upcoming events...</p>
            ) : upcomingEvents.length === 0 ? (
              <p className="text-sm text-slate-500">No upcoming events scheduled.</p>
            ) : (
              <ul className="divide-y divide-slate-100">
                {upcomingEvents.map((event) => (
                  <li key={event.id} className="py-3 first:pt-0 last:pb-0">
                    <p className="font-medium text-slate-900">{event.title}</p>
                    <p className="mt-1 text-sm text-slate-500">
                      {formatEventDate(event.starts_at)}
                    </p>
                    {event.location && (
                      <p className="mt-1 text-xs text-slate-500">{event.location}</p>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
} 