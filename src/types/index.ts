import { Timestamp } from "firebase/firestore";

export type UserRole = "admin" | "coach" | "student";
export type CourseCategory = "pilates" | "strength" | "pt" | "kids" | "postnatal" | "bungee" | "yoga";
export type ClassStatus = "scheduled" | "confirmed" | "cancelled" | "completed";
export type BookingStatus = "booked" | "waitlist" | "attended" | "absent" | "leave_taken" | "cancelled";

export interface User {
  id: string;
  role: UserRole;
  studioId: string;
  name: string;
  nameEn?: string;
  wechatName?: string;
  phone?: string;
  email?: string;
  avatarUrl?: string;
  language: "zh" | "en";
  membershipStatus?: "active" | "paused" | "inactive";
  notes?: string;
  needsFollowUp?: boolean;
  joinedAt?: Timestamp;
  specialty?: string[];
  bio?: string;
  creditBalances?: Record<string, number>;
  createdAt: Timestamp;
  updatedAt: Timestamp;
}

export interface CourseType {
  id: string;
  studioId: string;
  nameZh: string;
  nameEn: string;
  category: CourseCategory;
  defaultDuration: number;
  defaultCapacity: number;
  minToOpen: number;
  difficulty: 1 | 2 | 3 | 4 | 5;
  defaultRoom: string;
  coverImageUrl: string;
  creditCost: number;
  description?: string;
  isActive: boolean;
  sortOrder: number;
}

export interface ClassSession {
  id: string;
  studioId: string;
  courseTypeId: string;
  coachId: string;
  startTime: Timestamp;
  endTime: Timestamp;
  date: string;
  weekKey: string;
  nameZh: string;
  nameEn: string;
  category: CourseCategory;
  difficulty: number;
  capacity: number;
  minToOpen: number;
  room: string;
  coverImageUrl: string;
  status: ClassStatus;
  bookedCount: number;
  waitlistCount: number;
  attendanceMarked: boolean;
  recurringId?: string;
  isRecurring: boolean;
  notes?: string;
  reminderSent: boolean;
  reminderSentAt?: Timestamp;
  createdAt: Timestamp;
  updatedAt: Timestamp;
  createdBy: string;
}

export interface Booking {
  id: string;
  userId: string;
  userName: string;
  userPhone?: string;
  status: BookingStatus;
  bookedAt: Timestamp;
  cancelledAt?: Timestamp;
  attendanceMarkedAt?: Timestamp;
  attendanceMarkedBy?: string;
  creditDeducted: boolean;
  creditTxId?: string;
  notes?: string;
}

export type CreditTxType = 'purchase' | 'deduct' | 'refund' | 'expire' | 'adjust';

export interface CreditTransaction {
  id: string;
  studioId: string;
  userId: string;
  type: CreditTxType;
  category: CourseCategory;
  amount: number;
  balanceAfter: number;
  expiresAt?: Timestamp;
  notes?: string;
  createdAt: Timestamp;
  createdBy: string;
}
