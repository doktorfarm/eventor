import type { Timestamp } from 'firebase/firestore';

export type ModuleId =
  | 'researcher-dashboard'
  | 'admin-dashboard'
  | 'calendar'
  | 'profile'
  | 'circles'
  | 'projects-budgets'
  | 'reservations'
  | 'deanery-reports'
  | 'grants'
  | 'research-publications'
  | 'workspace'
  | 'languages-kb'
  | 'podcasts'
  | 'presentations'
  | 'transcription-translate'
  | 'analytics-gamification'
  | 'rodo-center';

export type UserRole = 'student' | 'researcher' | 'admin';

/** What a person said they do when registering. It never grants rights. */
export type UserFunction = 'circle_member' | 'supervisor' | 'stn' | 'independent';

export interface Registration {
  displayName: string;
  faculty: string;
  department: string;
  userFunction: UserFunction;
  circleName: string;
  circleRole?: CircleRole;
  stnRole?: StnRole;
}

/** `/stnMembers/{email}.role`. The chair and deputy approve circles and give out the other functions. */
export type StnRole = 'chair' | 'deputy' | 'secretary' | 'treasurer' | 'board' | 'member';

/** `/stnRequests/{uid}`: a function in STN that a person asks for. Removed once accepted. */
export interface StnRequest {
  userId: string;
  userName: string;
  email: string;
  faculty: string;
  role: StnRole;
  status: 'pending' | 'rejected';
}

/** `chair` is only a declaration: the chair is the owner of an approved circle account. */
export type CircleRole = 'member' | 'vice' | 'secretary' | 'treasurer' | 'chair';

/** `/circleRoles/{uid}`: the role a person asks for. The chair of the circle accepts it. */
export interface CircleRoleRequest {
  userId: string;
  userName: string;
  faculty: string;
  circleName: string;
  role: CircleRole;
  status: 'pending' | 'accepted' | 'rejected';
  /** Set by the chair who decides. */
  circleId: string;
}

export interface UserProfile {
  id: string;
  uid: string;
  displayName: string;
  academicTitle?: string;
  faculty: string;
  department?: string;
  role: UserRole;
  userFunction?: UserFunction;
  circleName?: string;
  xp: number;
  level: number;
  badgesCount: number;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export type ProfileVisibility = 'private' | 'members';
export type ProfileSlot = 'cv' | 'slides1' | 'slides2' | 'slides3';

export interface ProfileRow {
  title: string;
  place: string;
  period: string;
  text: string;
}

/** A PDF. Its bytes are in `/profilePages/{uid}/parts/{slot}-{n}`. */
export interface ProfileFile {
  slot: ProfileSlot;
  name: string;
  size: number;
}

/** `/profilePages/{uid}`: what a person says about themselves. The name and faculty stay in `/users/{uid}`. */
export interface ProfilePage {
  uid: string;
  visibility: ProfileVisibility;
  headline: string;
  about: string;
  photo: string;
  interests: string[];
  skills: string[];
  languages: string[];
  hobbies: string[];
  openTo: ('projects' | 'publications' | 'circle' | 'mentoring' | 'conferences')[];
  education: ProfileRow[];
  experience: ProfileRow[];
  contactEmail: string;
  links: { website: string; linkedin: string; orcid: string; researchgate: string; presentation: string };
  files: ProfileFile[];
}

/** `/stnMembers/{email}`: being on this list gives admin rights. */
export interface StnMember {
  email: string;
  addedBy: string;
  role?: StnRole;
  /** A helper named by the chair or deputy: approves circles, but not their own. */
  approvesCircles?: boolean;
  /** Set when the member signs in for the first time. */
  uid?: string;
  createdAt?: Timestamp;
}

export interface UserPrivatePII {
  uid: string;
  email: string;
  studentIndexNumber?: string;
  universitySystemId?: string;
  rodoConsentProcessing: boolean;
  rodoConsentNotifications: boolean;
  rodoConsentAnalytics: boolean;
  pushEnabled: boolean;
  preferredLanguage: 'pl' | 'en' | 'de' | 'fr' | 'es' | 'uk';
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface ScientificCircle {
  id: string;
  ownerId: string;
  name: string;
  acronym: string;
  faculty: string;
  supervisor: string;
  description: string;
  status: 'pending' | 'active' | 'archived';
  annualBudgetPln: number;
  spentPln: number;
  membersCount: number;
  recruitmentOpen: boolean;
  /** Board members who run the account together with the owner. */
  managerIds?: string[];
  /** Address of the circle's public page: `/kolo/{pageSlug}`. */
  pageSlug?: string;
  pagePublished?: boolean;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface CirclePageContent {
  tagline: string;
  about: string;
  /** Accent colour, one of the `tone0`-`tone5` classes. */
  tone: number;
  /** Pictures are kept in the document as small `data:` addresses. */
  logo: string;
  cover: string;
  highlights: { title: string; text: string }[];
  team: { name: string; role: string }[];
  meeting: string;
  contactEmail: string;
  links: { website: string; facebook: string; instagram: string; linkedin: string };
}

/** `/circlePages/{slug}`: readable without signing in once published and approved. */
export interface CirclePage extends CirclePageContent {
  slug: string;
  circleId: string;
  name: string;
  acronym: string;
  faculty: string;
  supervisor: string;
  recruitmentOpen: boolean;
}

export interface CircleApplication {
  id: string;
  circleId: string;
  applicantId: string;
  applicantName: string;
  faculty: string;
  motivation: string;
  skills: string;
  status: 'pending' | 'approved' | 'rejected';
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface ResearchProject {
  id: string;
  ownerId: string;
  circleId?: string;
  title: string;
  grantProgram: string;
  fundingSource: string;
  currency: 'PLN' | 'EUR';
  totalBudget: number;
  spentBudget: number;
  status: 'planning' | 'active' | 'reporting' | 'completed';
  startDate: string;
  endDate: string;
  summary: string;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface ProjectExpense {
  id: string;
  projectId: string;
  ownerId: string;
  category: 'aparatura' | 'wynagrodzenia' | 'materialy' | 'konferencje' | 'uslugi';
  title: string;
  invoiceNumber: string;
  amount: number;
  status: 'draft' | 'submitted' | 'approved' | 'rejected';
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface ResourceReservation {
  id: string;
  ownerId: string;
  resourceType: 'room' | 'equipment';
  resourceName: string;
  location: string;
  requesterName: string;
  circleName: string;
  date: string;
  startTime: string;
  endTime: string;
  purpose: string;
  status: 'pending' | 'confirmed' | 'cancelled';
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

/** Fields that Publication Workspace can hand over to the new publication form. */
export interface PublicationDraft {
  title: string;
  authors: string;
  journal: string;
}

export interface Publication {
  id: string;
  ownerId: string;
  title: string;
  authors: string;
  journal: string;
  year: number;
  doi?: string;
  type: 'article' | 'conference' | 'monograph' | 'dataset';
  status: 'draft' | 'review' | 'published';
  abstractText: string;
  openAccess: boolean;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface PodcastEpisode {
  id: string;
  ownerId: string;
  title: string;
  hostName: string;
  guestName: string;
  category: string;
  sourceArticleTitle: string;
  scriptText: string;
  scheduledDate: string;
  status: 'planned' | 'scripted' | 'published';
  playsCount: number;
  durationMinutes: number;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface PresentationDeck {
  id: string;
  ownerId: string;
  title: string;
  researchTopic: string;
  targetAudience: string;
  slidesCount: number;
  slidesContent: string;
  coachFeedback: string;
  rehearsalMinutes: number;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface DeaneryReport {
  id: string;
  ownerId: string;
  title: string;
  circleName: string;
  academicYear: string;
  summaryText: string;
  status: 'draft' | 'submitted' | 'approved';
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface PushNotification {
  id: string;
  userId: string;
  title: string;
  body: string;
  category: 'grant' | 'reservation' | 'budget' | 'circle' | 'podcast' | 'system';
  priority: 'normal' | 'high';
  read: boolean;
  createdAt?: Timestamp;
}

export interface PodcastSubscription {
  id: string;
  userId: string;
  channelId: string;
  channelName: string;
  active: boolean;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface AuditLog {
  id: string;
  actorId: string;
  action: string;
  resourceType: string;
  details: string;
  createdAt?: Timestamp;
}

export interface GrantOpportunity {
  id: string;
  title: string;
  agency: string;
  scope: 'Krajowy (Polska)' | 'Unia Europejska' | 'Międzynarodowy';
  discipline: string;
  targetAudience: string;
  maxAmount: string;
  currency: 'PLN' | 'EUR';
  deadline: string;
  eligibility: string;
  summary: string;
  officialUrl: string;
}

export interface AIRecommendation {
  type: string;
  title: string;
  rationale: string;
  actionModule: string;
}
