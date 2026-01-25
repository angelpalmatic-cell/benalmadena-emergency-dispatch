
export enum Priority {
  P1 = 'P1 - CRÍTICA',
  P2 = 'P2 - GRAVE',
  P3 = 'P3 - LEVE',
  P4 = 'P4 - INFORMATIVA'
}

export enum IncidentType {
  ROBO = 'ROBO',
  AGRESION = 'AGRESIÓN',
  ALTERCADO = 'ALTERCADO',
  V_GENERO = 'V. GÉNERO',
  INFARTO = 'INFARTO',
  ACCIDENTE = 'ACCIDENTE MÉDICO',
  CAIDA = 'CAÍDA',
  INCONSCIENTE = 'INCONSCIENTE',
  INC_VIVIENDA = 'INCENDIO VIVIENDA',
  INC_FORESTAL = 'INCENDIO FORESTAL',
  RESCATE = 'RESCATE',
  APERTURA = 'APERTURA PUERTA',
  COLISION = 'COLISIÓN',
  ATROPELLO = 'ATROPELLO',
  OTROS = 'OTROS'
}

export enum Department {
  POLICE = 'POLICÍA LOCAL',
  FIRE = 'BOMBEROS',
  CIVIL_PROTECTION = 'PROTECCIÓN CIVIL',
  ALL = 'TODOS'
}

export enum UnitStatus {
  AVAILABLE = 'AVAILABLE',
  BUSY = 'BUSY'
}

export interface IncidentTimelineEntry {
  time: string;
  user: string;
  action: string;
}

export interface Incident {
  id: string;
  type: IncidentType | string;
  location: string;
  coords: [number, number];
  time: string;
  priority: Priority;
  color: string;
  assignedPersonnel: string[];
  description: string;
  phone: string;
  acceptedAt?: string;
  arrivedAt?: string;
  closedAt?: string;
  feedback?: string;
  timeline?: IncidentTimelineEntry[];
}

export interface Personnel {
  id: string;
  name: string;
  role: string;
  indicative: string;
  status: 'AVAILABLE' | 'BUSY' | 'OFF' | 'BREAK' | 'EN_CAMINO' | 'EN_LUGAR' | 'PANIC';
  shift: string;
  avatar: string;
  department: Department;
  username?: string;
  password?: string;
  lastCoords?: [number, number];
  dni?: string;
  email?: string;
  phoneNumber?: string;
}

// Added missing Unit interface required by pages/Units.tsx
export interface Unit {
  id: string;
  name: string;
  dept: Department;
  status: UnitStatus;
  coords: [number, number];
}

export interface ChatMessage {
  id: number;
  time: string;
  msg: string;
  from: string;
  isPanic?: boolean;
}

export type View = 'DASHBOARD' | 'NEW_INCIDENT' | 'UNITS' | 'HISTORY' | 'STAFF' | 'CONFIG';
