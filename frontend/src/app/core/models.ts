export type Role = 'ADMIN' | 'RECRUITER' | 'STUDENT';

export const ROLE_LABELS: Record<Role, string> = {
  ADMIN: 'Administrateur',
  RECRUITER: 'Recruteur',
  STUDENT: 'Étudiant',
};

export interface UserInfo {
  id: number;
  email: string;
  firstName: string;
  lastName: string;
  role: Role;
  enabled: boolean;
  companyId: number | null;
  companyName: string | null;
  school: string | null;
  fieldOfStudy: string | null;
  createdAt: string;
}

export type UserUpdatePayload = Pick<
  UserInfo, 'firstName' | 'lastName' | 'role' | 'companyId' | 'school' | 'fieldOfStudy'
>;

export interface UserCreatePayload extends UserUpdatePayload {
  email: string;
  password: string;
}

export interface AuthResponse {
  token: string;
  tokenType: string;
  expiresInMinutes: number;
  user: UserInfo;
}

export interface RegisterPayload {
  firstName: string;
  lastName: string;
  email: string;
  password: string;
  school: string;
  fieldOfStudy: string;
}

export interface DashboardData {
  role: Role;
  indicators: { key: string; label: string; value: number }[];
  applicationsByStatus: DashboardPoint[];
  applicationsPerMonth: DashboardPoint[];
  topOffers: DashboardPoint[];
}

export interface DashboardPoint {
  label: string;
  value: number;
}

export interface Page<T> {
  content: T[];
  page: number;
  size: number;
  totalElements: number;
  totalPages: number;
  first: boolean;
  last: boolean;
}

export type OfferType = 'PFE' | 'SUMMER_INTERNSHIP' | 'OBSERVATION_INTERNSHIP';
export type OfferStatus = 'DRAFT' | 'PUBLISHED' | 'CLOSED';

export const OFFER_TYPE_LABELS: Record<OfferType, string> = {
  PFE: 'PFE',
  SUMMER_INTERNSHIP: "Stage d'été",
  OBSERVATION_INTERNSHIP: "Stage d'observation",
};

export const OFFER_STATUS_LABELS: Record<OfferStatus, string> = {
  DRAFT: 'Brouillon',
  PUBLISHED: 'Publiée',
  CLOSED: 'Clôturée',
};

export interface Offer {
  id: number;
  title: string;
  description: string;
  city: string;
  type: OfferType;
  durationMonths: number;
  requiredSkills: string | null;
  positions: number;
  deadline: string;
  status: OfferStatus;
  companyId: number;
  companyName: string;
  createdAt: string;
}

export interface OfferPayload {
  title: string;
  description: string;
  city: string;
  type: OfferType;
  durationMonths: number;
  requiredSkills: string | null;
  positions: number;
  deadline: string;
  companyId: number | null;
}

export interface Company {
  id: number;
  name: string;
  sector: string | null;
  city: string | null;
  website: string | null;
  description: string | null;
}

export type CompanyPayload = Omit<Company, 'id'>;

export type ApplicationStatus =
  | 'SUBMITTED'
  | 'IN_REVIEW'
  | 'INTERVIEW'
  | 'ACCEPTED'
  | 'REJECTED'
  | 'WITHDRAWN';

export const APPLICATION_STATUS_LABELS: Record<ApplicationStatus, string> = {
  SUBMITTED: 'Déposée',
  IN_REVIEW: "En cours d'étude",
  INTERVIEW: 'Entretien',
  ACCEPTED: 'Acceptée',
  REJECTED: 'Refusée',
  WITHDRAWN: 'Retirée',
};

export interface Application {
  id: number;
  offerId: number;
  offerTitle: string;
  companyName: string;
  studentId: number;
  studentName: string;
  studentEmail: string;
  status: ApplicationStatus;
  coverLetter: string | null;
  hasCv: boolean;
  aiScore: number | null;
  aiSummary: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface ApplicationHistoryEntry {
  id: number;
  fromStatus: ApplicationStatus | null;
  toStatus: ApplicationStatus;
  actorName: string;
  date: string;
  comment: string | null;
}

export interface UserNotification {
  id: number;
  message: string;
  read: boolean;
  link: string | null;
  createdAt: string;
}
