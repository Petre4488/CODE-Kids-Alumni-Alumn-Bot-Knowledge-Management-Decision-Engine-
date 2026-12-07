import type { Timeline } from '../../../hooks/useInfiniteTimeline';
import type { TimelineTaskForms } from '../../../hooks/useTimelineTaskForms';
import type { Person, Project, TaskItem } from '../../../lib/pmp-types';

type ExpandedSetter = React.Dispatch<React.SetStateAction<Record<string, boolean>>>;

/** Tot ce au în comun rândurile din Timeline. */
export interface GanttContext {
  timeline: Timeline;
  forms: TimelineTaskForms;
  people: Person[];
  tasks: TaskItem[];
  visibleTasks: TaskItem[];
  personMap: Map<string, Person>;
  projectMap: Map<string, Project>;
  taskMap: Map<string, TaskItem>;
  expandedProjectIds: Record<string, boolean>;
  setExpandedProjectIds: ExpandedSetter;
  expandedTaskIds: Record<string, boolean>;
  setExpandedTaskIds: ExpandedSetter;
  openProjectDrawer: (project: Project) => void;
  onOpenTaskModal: (task: TaskItem) => void;
  onRefresh: () => Promise<void>;
}
