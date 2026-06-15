import React, { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useQuery } from 'react-query';
import { Navigate } from 'react-router-dom';
import { useUser } from '../../../../shared/hooks/use-site';
import { useUserDetails } from '../../../../shared/hooks/use-user-details';
import { useApi } from '../../../../shared/hooks/use-api';
import { CrowdsourcingTask } from '../../../../../gateway/tasks/crowdsourcing-task';
import { parseUrn } from '../../../../../utility/parse-urn';
import { HrefLink } from '../../../../shared/utility/href-link';
import { Navbar } from '../../components/navbar/Navbar';
import { citizenScienceConfig } from '../../citizen-science-config';
import './user-dashboard.css';

const collectiesSlug = citizenScienceConfig.collectiesSlug;

const CHART_COLORS = { draft: '#f0b429', done: '#4aad52' };

// ── SVG donut chart ────────────────────────────────────────────────
function polar(cx: number, cy: number, r: number, angle: number) {
  return { x: cx + r * Math.cos(angle), y: cy + r * Math.sin(angle) };
}

function slicePath(cx: number, cy: number, r1: number, r2: number, a0: number, a1: number): string {
  const p1 = polar(cx, cy, r2, a0);
  const p2 = polar(cx, cy, r2, a1);
  const p3 = polar(cx, cy, r1, a1);
  const p4 = polar(cx, cy, r1, a0);
  const large = a1 - a0 > Math.PI ? 1 : 0;
  return `M${p1.x} ${p1.y} A${r2} ${r2} 0 ${large} 1 ${p2.x} ${p2.y} L${p3.x} ${p3.y} A${r1} ${r1} 0 ${large} 0 ${p4.x} ${p4.y}Z`;
}

interface ChartSegment { value: number; color: string; name: string }

function DonutChart({ segments }: { segments: ChartSegment[] }) {
  const total = segments.reduce((s, seg) => s + seg.value, 0);
  if (total === 0) return null;
  const cx = 100, cy = 100, r1 = 52, r2 = 88, gap = 0.04;
  let angle = -Math.PI / 2;
  return (
    <svg viewBox="0 0 200 200" className="ud-donut" aria-hidden="true">
      {segments.filter(s => s.value > 0).map((seg, i) => {
        const sweep = (seg.value / total) * 2 * Math.PI;
        const a0 = angle + gap / 2;
        const a1 = angle + sweep - gap / 2;
        angle += sweep;
        return (
          <path key={i} d={slicePath(cx, cy, r1, r2, a0, a1)} fill={seg.color} className="ud-donut-slice">
            <title>{seg.name}: {seg.value}</title>
          </path>
        );
      })}
    </svg>
  );
}
// ──────────────────────────────────────────────────────────────────

function getStatusBadge(status: number): { label: string; cls: string } {
  if (status === 3) return { label: 'my_tasks_status_done', cls: 'ud-badge--done' };
  if (status === 2 || status === 5) return { label: 'my_tasks_status_review', cls: 'ud-badge--review' };
  if (status === -1) return { label: 'my_tasks_status_rejected', cls: 'ud-badge--rejected' };
  return { label: 'my_tasks_status_draft', cls: 'ud-badge--draft' };
}

function buildTaskLink(task: CrowdsourcingTask, projectSlug: string | undefined): string {
  if (!projectSlug || !task.subject) return `/tasks/${task.id}`;
  const parsedSubject = parseUrn(task.subject);
  if (!parsedSubject) return `/tasks/${task.id}`;
  if (parsedSubject.type === 'manifest') {
    return `/${collectiesSlug}/${projectSlug}/manifests/${parsedSubject.id}/annotate`;
  }
  if (parsedSubject.type === 'canvas' && task.subject_parent) {
    const parsedParent = parseUrn(task.subject_parent);
    if (parsedParent && parsedParent.type === 'manifest') {
      return `/${collectiesSlug}/${projectSlug}/manifests/${parsedParent.id}/c/${parsedSubject.id}/annotate`;
    }
  }
  return `/tasks/${task.id}`;
}

interface TaskTableProps {
  tasks: CrowdsourcingTask[];
  userName: string;
  projectMap: Record<string, string>;
  t: (key: string) => string;
}

function TaskTable({ tasks, userName, projectMap, t }: TaskTableProps) {
  return (
    <div className="ud-table-wrap">
      <table className="ud-table">
        <thead>
          <tr>
            <th>{t('my_tasks_col_task')}</th>
            <th>{t('my_tasks_col_project')}</th>
            <th>{t('my_tasks_col_status')}</th>
          </tr>
        </thead>
        <tbody>
          {tasks.map(task => {
            const projectSlug = task.root_task ? projectMap[String(task.root_task)] : undefined;
            const href = buildTaskLink(task, projectSlug);
            const badge = getStatusBadge(task.status);
            const prefix = userName + ': ';
            const displayName = task.name?.startsWith(prefix) ? task.name.slice(prefix.length) : task.name;
            return (
              <tr key={task.id}>
                <td>
                  <HrefLink href={href} className="ud-task-link">
                    {displayName}
                  </HrefLink>
                </td>
                <td className="ud-project-cell">{projectSlug ?? '—'}</td>
                <td>
                  <span className={`ud-badge ${badge.cls}`}>{t(badge.label)}</span>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

export const UserDashboard: React.FC = () => {
  const { t } = useTranslation('citizen-science');
  const user = useUser();
  const details = useUserDetails();
  const api = useApi();
  const [activeTab, setActiveTab] = useState<'saved' | 'done'>('saved');

  const { data: tasksData, status: tasksStatus } = useQuery(
    ['my-tasks', { userId: details?.user.id }],
    () => api.getTasks<CrowdsourcingTask>(0, {
      type: 'crowdsourcing-task',
      all_tasks: true,
      assignee: `urn:madoc:user:${details!.user.id}`,
      per_page: 100,
      sort_by: 'newest',
      detail: true,
    }),
    { enabled: !!details }
  );

  const { data: projectsData } = useQuery(
    ['site-projects-dashboard'],
    () => api.getSiteProjects(),
    { enabled: !!user }
  );

  const { data: siteTotalData } = useQuery(
    ['site-tasks-total'],
    () => api.getTasks(0, { type: 'crowdsourcing-task', all_tasks: true, per_page: 1, status: 3 }),
    { enabled: !!user }
  );

  const projectMap = useMemo<Record<string, string>>(() => {
    if (!projectsData?.projects) return {};
    const map: Record<string, string> = {};
    for (const p of projectsData.projects) {
      if (p.task_id) map[String(p.task_id)] = p.slug;
    }
    return map;
  }, [projectsData]);

  if (!user) return <Navigate to="/login" />;

  const tasks: CrowdsourcingTask[] = tasksData?.tasks ?? [];

  console.log('[UserDashboard] raw tasks count:', tasks.length);
  console.log('[UserDashboard] task ids:', tasks.map(t => t.id));
  console.log('[UserDashboard] task statuses:', tasks.map(t => ({ id: t.id, name: t.name, status: t.status })));
  console.log('[UserDashboard] siteTotalData:', siteTotalData?.pagination);

  const seen = new Set<string>();
  const uniqueTasks = tasks.filter(t => {
    const id = t.id ?? '';
    if (seen.has(id)) return false;
    seen.add(id);
    return true;
  });
  const s = (t: CrowdsourcingTask) => t.status as number;
  const savedTasks = uniqueTasks.filter(t => t.status === 0 || t.status === 1);
  const doneTasks = uniqueTasks.filter(t => s(t) === 2 || s(t) === 3 || s(t) === 5);
  const doneCount = doneTasks.length;
  const userDoneCount = uniqueTasks.filter(t => s(t) === 3).length;
  const projectCount = new Set(uniqueTasks.filter(t => t.root_task).map(t => String(t.root_task))).size;
  const siteTotal = siteTotalData?.pagination?.totalResults ?? 0;
  const percentage = siteTotal > 0 ? ((userDoneCount / siteTotal) * 100).toFixed(2) : null;
  const isLoading = tasksStatus === 'loading';

  const chartSegments: ChartSegment[] = [
    { name: t('my_tasks_status_draft'), value: savedTasks.length, color: CHART_COLORS.draft },
    { name: t('my_tasks_status_done'), value: doneCount, color: CHART_COLORS.done },
  ];

  return (
    <>
      <Navbar />
      <div className="ud-page">
        <h1>{t('my_tasks_title')}</h1>

        <div className="ud-content">
          <div className="ud-table-section">
            <div className="ud-tabs">
              <button
                className={`ud-tab-btn${activeTab === 'saved' ? ' ud-tab-btn--active' : ''}`}
                onClick={() => setActiveTab('saved')}
              >
                {t('my_tasks_tab_saved')}
              </button>
              <button
                className={`ud-tab-btn${activeTab === 'done' ? ' ud-tab-btn--active' : ''}`}
                onClick={() => setActiveTab('done')}
              >
                {t('my_tasks_tab_done')}
              </button>
            </div>

            {isLoading ? (
              <div className="ud-loading">{t('my_tasks_loading')}</div>
            ) : activeTab === 'saved' ? (
              savedTasks.length === 0 ? (
                <div className="ud-empty">{t('my_tasks_empty')}</div>
              ) : (
                <TaskTable tasks={savedTasks} userName={user.name} projectMap={projectMap} t={t} />
              )
            ) : (
              doneTasks.length === 0 ? (
                <div className="ud-empty">{t('my_tasks_empty_done')}</div>
              ) : (
                <TaskTable tasks={doneTasks} userName={user.name} projectMap={projectMap} t={t} />
              )
            )}
          </div>

          <div className="ud-stats-section">
            <div className="ud-stats-card">
              <div className="ud-chart-wrap">
                <DonutChart segments={chartSegments} />
                <div className="ud-chart-legend">
                  {chartSegments.filter(s => s.value > 0).map(s => (
                    <div key={s.name} className="ud-legend-item">
                      <span className="ud-legend-dot" style={{ background: s.color }} />
                      <span>{s.name}: {s.value}</span>
                    </div>
                  ))}
                </div>
              </div>

              <div className="ud-stat-numbers">
                <div className="ud-stat-item">
                  <span className="ud-stat-number">{tasks.length}</span>
                  <span className="ud-stat-label">{t('my_tasks_total')}</span>
                </div>
                <div className="ud-stat-item">
                  <span className="ud-stat-number">{doneCount}</span>
                  <span className="ud-stat-label">{t('my_tasks_completed')}</span>
                </div>
                <div className="ud-stat-item">
                  <span className="ud-stat-number">{projectCount}</span>
                  <span className="ud-stat-label">{t('my_tasks_projects')}</span>
                </div>
              </div>
            </div>

            {projectCount > 0 && (
              <div className="ud-participation-text">
                {t('my_tasks_participated', { count: projectCount })}
                {percentage !== null && (
                  <span> · {t('my_tasks_percentage', { pct: percentage })}</span>
                )}
              </div>
            )}
          </div>
        </div>
      </div>
    </>
  );
};
