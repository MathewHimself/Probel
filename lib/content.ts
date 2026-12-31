import skillsJson from '@/data/skills.json';
import tasksJson from '@/data/tasks.json';

export type Skill = { id: string; name: string; requires: string[]; keywords: string[] };
export type Criterion = { id: string; title: string; required: boolean };
export type Task = { skillId: string; title: string; hours: number; brief: string; criteria: Criterion[] };

export const SKILLS: Skill[] = skillsJson;
export const SKILL_IDS = SKILLS.map((s) => s.id);
export const TASKS: Task[] = tasksJson;
export const skillById = (id: string) => SKILLS.find((s) => s.id === id);
export const taskFor = (skillId: string) => TASKS.find((t) => t.skillId === skillId);
