export type UserRole =
  | 'participant'
  | 'exhibitor'
  | 'rep'
  | 'exhibition_user'
  | 'finance'
  | 'superadmin';

export interface Province {
  id: string;
  name: string;
}

export interface ExhibitionPermissions {
  canCreate: boolean;
  canView: boolean;
  canEdit: boolean;
  canDelete: boolean;
  canDeactivate: boolean;
}

export interface User {
  id: string;
  phone: string;
  name: string;
  family?: string;
  title?: string;
  password?: string;
  roles: UserRole[];
  ownerId?: string;
  provinceId?: string;
  city?: string;
  companyName?: string;
  ceoName?: string;
  website?: string;
  email?: string;
  instagram?: string;
  telegram?: string;
  linkedin?: string;
  avatarUrl?: string;
  qrCode: string;
  isProfileComplete: boolean;
  optOutVisitInviteSms?: boolean;
  exhibitionPermissions?: ExhibitionPermissions;
  status: 'active' | 'inactive';
  deactivatedAt?: string;
  requiresPasswordReset?: boolean;
  passwordResetToken?: string;
  passwordResetSentAt?: string;
  createdAt: string;
}

export interface PhysicalCard {
  id: string;
  qrCode: string;
  isRegistered: boolean;
  registeredUserId?: string;
}

export type EventStatus = 'not_started' | 'started' | 'draft';

export interface Event {
  id: string;
  title: string;
  editionNumber: number;
  startDate: string; // ISO
  endDate: string; // ISO
  provinceId: string;
  manualAddress: string;
  description: string;
  status: EventStatus;
  creatorUserId: string;
  createdAt: string;
}

export interface Hall {
  id: string;
  eventId: string;
  name: string;
  activities: string[];
  status: 'active' | 'inactive';
}

export interface BoothLeaseRecord {
  id: string;
  boothId: string;
  contractNumber?: string;
  companyName: string;
  brandName?: string;
  ceoName: string; // نام مدیر
  managerPhone: string; // شماره تلفن مدیر
  startDate: string; // از کی
  endDate: string; // تا کی
  eventName?: string;
  editionNumber?: number;
  area?: number;
  status: 'active' | 'completed' | 'terminated';
  assignedAt?: string;
}

export interface Booth {
  id: string;
  hallId: string;
  eventId: string;
  name: string;
  brandName: string;
  area: number;
  ownerPhone: string;
  ownerCompany: string;
  ownerCeoName?: string;
  ownerTelephone?: string;
  ownerFax?: string;
  ownerEmail?: string;
  ownerWebsite?: string;
  ownerAddress?: string;
  ownerNationalId?: string;
  ownerEconomicCode?: string;
  ownerRegistrationNumber?: string;
  ownerActivityField?: string;
  status: 'active' | 'inactive';
  rentalStartDate: string;
  rentalEndDate: string;
  leaseHistory?: BoothLeaseRecord[];
}

export interface Workspace {
  id: string;
  ownerId: string;
  provinceId: string;
  title: string;
  description: string;
  status: 'active' | 'inactive';
  createdAt: string;
}

export interface Representative {
  id: string;
  ownerId: string; // Exhibitor who assigned this rep
  userId: string; // User ID
  name: string;
  phone: string;
  assignedWorkspaceIds: string[];
  assignedBoothIds: string[];
  canViewDashboard: boolean;
  dashboardScope: 'self' | 'all';
  status: 'active' | 'inactive';
  hasRecordedData: boolean;
  createdAt: string;
}

export type BadgeType = 'hot' | 'warm' | 'cold';

export type FollowupStatus =
  | 'none'
  | 'followed_up'
  | 'in_dialogue'
  | 'meeting'
  | 'lost'
  | 'cancelled';

export interface ScanHistoryItem {
  date: string;
  eventOrWorkspaceTitle: string;
  repName: string;
}

export interface Lead {
  id: string;
  participantUserId: string;
  ownerExhibitorId: string;
  collectedByUserId: string;
  collectedByName: string;
  boothId?: string;
  workspaceId?: string;
  eventId?: string;
  leadName: string;
  leadPhone: string;
  provinceId?: string;
  city?: string;
  badge: BadgeType;
  badgeUpdatedAt: string;
  followupStatus: FollowupStatus;
  followupStatusUpdatedAt: string;
  notes: string;
  createdAt: string;
  scanHistory: ScanHistoryItem[];
  isDuplicate: boolean;
  isLocked: boolean;
}

export type FollowupTimeUnit = 'hour' | 'day';

export interface FollowupSettings {
  exhibitorId: string;
  hotValue?: number;
  hotUnit?: FollowupTimeUnit;
  warmValue?: number;
  warmUnit?: FollowupTimeUnit;
  coldValue?: number;
  coldUnit?: FollowupTimeUnit;
  hotHours?: number;
  warmHours?: number;
  coldHours?: number;
  isAlertEnabled: boolean;
}

export interface ProPackage {
  id: string;
  leadsCount: number;
  price: number;
  title: string;
  isSample: boolean;
  hasCustomSms?: boolean;
}

export interface PackagePurchase {
  id: string;
  exhibitorId: string;
  packageId: string;
  leadsCount: number;
  amount: number;
  status: 'success' | 'failed';
  date: string;
  gateway: string;
  referenceCode?: string;
}

export interface SmsPanelSettings {
  exhibitorId: string;
  isWelcomeEnabled: boolean;
  isVisitInviteEnabled?: boolean;
  isPanelConnected: boolean;
  panelProvider?: string;
  apiKey?: string;
  senderLine?: string;
}

export interface SmsTemplate {
  id: string;
  type: 'welcome' | 'reminder' | 'invite' | 'custom';
  text: string;
  title: string;
  isActive?: boolean;
  createdAt?: string;
  updatedAt?: string;
}

export interface SmsLog {
  id: string;
  phone: string;
  text: string;
  sender: string;
  date: string;
  type: 'otp' | 'welcome' | 'reminder' | 'manual' | 'reset_password' | 'invite';
  eventId?: string;
  eventName?: string;
  exhibitorId?: string;
  exhibitorName?: string;
  status?: 'delivered' | 'failed';
}

export interface EventInviteSmsConfig {
  eventId: string;
  isGlobalActive: boolean;
  boothRules?: Record<string, { enabled: boolean; targetHallId?: string; templateId?: string }>;
}

export interface EventAttendee {
  id: string;
  eventId: string;
  eventName: string;
  participantUserId: string;
  participantName: string;
  participantPhone: string;
  qrCode: string;
  currentHallId?: string;
  currentHallName?: string;
  entryTime: string;
  source: 'onsite_scan' | 'onsite_register' | 'exhibitor_scan';
}

export interface OfflineQueueItem {
  id: string;
  type: 'create_lead' | 'register_participant' | 'update_badge' | 'update_status' | 'update_notes';
  payload: Record<string, unknown>;
  timestamp: number;
  status: 'pending' | 'synced' | 'failed';
}

export interface LoginAttempt {
  phone: string;
  otpFailures: number;
  passwordFailures: number;
  otpLockedUntil?: number;
  passwordLockedUntil?: number;
  lastOtpSentAt?: number;
}
