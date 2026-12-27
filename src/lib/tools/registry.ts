import type { ComponentType } from 'react';
import { TOOLS, type ToolKey } from '../i18nTools';
import type { Lang } from '../i18n';

export type ToolGroup = 'study' | 'today' | 'money' | 'commute' | 'career' | 'wellbeing' | 'utility';
export interface Tool { id: string; group: ToolGroup; title: ToolKey; sub: ToolKey; load: () => Promise<{ default: ComponentType }> }
export const GROUPS: ToolGroup[] = ['study', 'today', 'money', 'commute', 'career', 'wellbeing', 'utility'];

const tool = (id: string, group: ToolGroup, k: string, load: Tool['load']): Tool => ({ id, group, title: `${k}_title` as ToolKey, sub: `${k}_sub` as ToolKey, load });

export const TOOL_LIST: Tool[] = [
  tool('attendance', 'study', 'att', () => import('../../tools/AttendanceTool')),
  tool('marks', 'study', 'mk', () => import('../../tools/MarksTool')),
  tool('gpa', 'study', 'gpa', () => import('../../tools/GpaTool')),
  tool('exams', 'study', 'ex', () => import('../../tools/ExamsTool')),
  tool('syllabus', 'study', 'sy', () => import('../../tools/SyllabusTool')),
  tool('revision', 'study', 'rv', () => import('../../tools/RevisionTool')),
  tool('cards', 'study', 'fc', () => import('../../tools/CardsTool')),
  tool('due', 'today', 'du', () => import('../../tools/DueTool')),
  tool('today', 'today', 'td', () => import('../../tools/TodayTool')),
  tool('budget', 'money', 'bg', () => import('../../tools/BudgetTool')),
  tool('split', 'money', 'sp', () => import('../../tools/SplitTool')),
  tool('bus', 'commute', 'bus', () => import('../../tools/BusTool')),
  tool('help', 'wellbeing', 'hl', () => import('../../tools/HelpTool')),
  tool('jobs', 'career', 'jb', () => import('../../tools/JobsTool')),
  tool('resume', 'career', 'rs', () => import('../../tools/ResumeTool')),
  tool('fees', 'money', 'fe', () => import('../../tools/FeesTool')),
  tool('eligibility', 'career', 'el', () => import('../../tools/EligibilityTool')),
  tool('points', 'study', 'pt', () => import('../../tools/PointsTool')),
  tool('safewalk', 'commute', 'sw', () => import('../../tools/SafeWalkTool')),
  tool('newcomer', 'today', 'nc', () => import('../../tools/NewcomerTool')),
  tool('data', 'utility', 'dt', () => import('../../tools/DataTool')),
  tool('todo', 'today', 'tdo', () => import('../../tools/TodoTool')),
  tool('focus', 'study', 'fo', () => import('../../tools/FocusTool')),
  tool('study-plan', 'study', 'pl', () => import('../../tools/StudyPlanTool')),
  tool('backlogs', 'study', 'bl', () => import('../../tools/BacklogTool')),
  tool('library', 'study', 'lb', () => import('../../tools/LibraryTool')),
  tool('notes', 'study', 'nt', () => import('../../tools/NotesTool')),
  tool('contacts', 'wellbeing', 'ct', () => import('../../tools/ContactsTool')),
  tool('habits', 'wellbeing', 'hb', () => import('../../tools/HabitsTool')),
  tool('calm', 'wellbeing', 'cm', () => import('../../tools/CalmTool')),
  tool('picker', 'utility', 'pk', () => import('../../tools/PickTool')),
  tool('words', 'utility', 'wc', () => import('../../tools/WordsTool')),
  tool('qr', 'utility', 'qr', () => import('../../tools/QrTool')),
  tool('timer', 'utility', 'tm', () => import('../../tools/TimerTool')),
  tool('report', 'today', 'rp', () => import('../../tools/ReportTool')),
  tool('minutes', 'utility', 'mn', () => import('../../tools/MinutesTool')),
  tool('planner', 'utility', 'ep', () => import('../../tools/PlannerTool')),
  tool('interview', 'career', 'iv', () => import('../../tools/InterviewTool')),
  tool('drill', 'career', 'dr', () => import('../../tools/DrillTool')),
  tool('portfolio', 'career', 'pf', () => import('../../tools/PortfolioTool')),
  tool('places', 'commute', 'pc', () => import('../../tools/PlacesTool')),
  tool('lent', 'money', 'ow', () => import('../../tools/OweTool')),
  tool('convert', 'utility', 'cv', () => import('../../tools/ConvertTool')),
  tool('semester', 'study', 'sm', () => import('../../tools/SemesterTool')),
];

/** Search over title and line in the current language; pinned tools first, both in list order. */
export function sortTools(pins: string[], q: string, lang: Lang): Tool[] {
  const at = lang === 'hi' ? 1 : lang === 'kn' ? 2 : 0;
  const n = q.trim().toLocaleLowerCase();
  const hit = TOOL_LIST.filter((t) => !n || `${TOOLS[t.title][at]} ${TOOLS[t.sub][at]}`.toLocaleLowerCase().includes(n));
  return [...hit.filter((t) => pins.includes(t.id)), ...hit.filter((t) => !pins.includes(t.id))];
}
