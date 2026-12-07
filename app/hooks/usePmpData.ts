'use client';

import { useEffect, useState } from 'react';
import type { OutlookCalendarEvent } from '../lib/outlook-graph';
import {
  AppNotification,
  EventItem,
  GeneralNote,
  PartnerItem,
  Person,
  PostItNote,
  Project,
  ProjectNote,
  ResourceItem,
  TaskItem,
} from '../lib/pmp-types';

/** Datele live din CRM/PM + calendarul Outlook, încărcate împreună. */
export function usePmpData() {
  // Date live din Supabase PMP & CRM
  const [people, setPeople] = useState<Person[]>([]);
  const [projects, setProjects] = useState<Project[]>([]);
  const [tasks, setTasks] = useState<TaskItem[]>([]);
  const [resources, setResources] = useState<ResourceItem[]>([]);
  const [events, setEvents] = useState<EventItem[]>([]);
  const [partners, setPartners] = useState<PartnerItem[]>([]);
  const [projectNotes, setProjectNotes] = useState<ProjectNote[]>([]);
  const [generalNotes, setGeneralNotes] = useState<GeneralNote[]>([]);
  const [postItNotes, setPostItNotes] = useState<PostItNote[]>([]);
  const [notifications, setNotifications] = useState<AppNotification[]>([]);
  const [outlookConnected, setOutlookConnected] = useState(false);
  const [outlookEvents, setOutlookEvents] = useState<OutlookCalendarEvent[]>([]);

  async function loadPmpData() {
    try {
      const [pmpRes, outlookRes] = await Promise.all([
        fetch('/api/pmp'),
        fetch('/api/outlook/events'),
      ]);

      if (pmpRes.ok) {
        const data = await pmpRes.json();
        setPeople(data.people || []);
        setProjects(data.projects || []);
        setTasks(data.tasks || []);
        setResources(data.resources || []);
        setEvents(data.events || []);
        setPartners(data.partners || []);
        setProjectNotes(data.projectNotes || []);
        setGeneralNotes(data.generalNotes || []);
        setPostItNotes(data.postItNotes || []);
        setNotifications(data.notifications || []);
      }

      if (outlookRes.ok) {
        const oData = await outlookRes.json();
        setOutlookConnected(Boolean(oData.connected));
        setOutlookEvents(oData.events || []);
      }
    } catch {
      // Ignorăm erorile tranzitorii de rețea
    }
  }

  useEffect(() => {
    loadPmpData();

    function onMessage(e: MessageEvent) {
      if (e.origin === window.location.origin && e.data?.type === 'OUTLOOK_AUTH_DONE') {
        loadPmpData();
      }
    }

    window.addEventListener('message', onMessage);
    return () => window.removeEventListener('message', onMessage);
  }, []);

  return {
    people,
    projects,
    tasks,
    resources,
    events,
    partners,
    projectNotes,
    generalNotes,
    postItNotes,
    notifications,
    outlookConnected,
    outlookEvents,
    loadPmpData,
  };
}
