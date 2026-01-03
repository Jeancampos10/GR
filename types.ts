
export type MealType = 'Café da Manhã' | 'Almoço' | 'Janta';

export interface MenuItem {
  id: string;
  dayOfWeek: string;
  breakfastOptions: string[];
  lunchOptions: string[];
  dinnerOptions: string[];
}

export interface Worker {
  id: string;
  name: string;
  registration: string; // Matrícula
  role?: string;
}

export interface AdminUser {
  email: string;
  password?: string;
  name?: string;
}

export interface Order {
  id: string;
  workerName: string;
  workerRegistration: string;
  workerRole?: string; // Função
  date: string; // ISO String
  mealType: MealType;
  mealOptionSelected: string; 
  timestamp: string;
}

export enum ViewMode {
  WORKER = 'WORKER',
  ADMIN = 'ADMIN'
}

export const DAYS_OF_WEEK = [
  'Segunda-feira',
  'Terça-feira',
  'Quarta-feira',
  'Quinta-feira',
  'Sexta-feira',
  'Sábado',
  'Domingo'
];
