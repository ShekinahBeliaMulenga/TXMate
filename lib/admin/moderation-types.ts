export const REASON_MIN = 5;
export const REASON_MAX = 500;
export const REVIEW_PAGE_SIZE = 25;
export const REVIEW_STUDENT_PAGE_SIZE = 10;

export type ReviewRow = {
  id: string;
  rating: number;
  comment: string | null;
  createdAt: string;
  reviewer: string;
  reviewerId: string;
  mate: string;
  mateId: string;
  course: string;
  university: string;
  hidden: boolean;
  hiddenReason: string | null;
};
export type ReviewPage = { items: ReviewRow[]; page: number; pageCount: number; total: number };

/** One student with every review they wrote (within the current filters) and the mates those reviews were about. */
export type StudentReviewGroup = {
  studentId: string;
  student: string;
  reviewCount: number;
  hiddenCount: number;
  averageRating: number;
  lastReviewedAt: string;
  mates: Array<{ id: string; name: string; count: number }>;
  reviews: ReviewRow[];
};
/** `total` is the number of students; `reviewTotal` the number of reviews across them. */
export type StudentReviewPage = { groups: StudentReviewGroup[]; page: number; pageCount: number; total: number; reviewTotal: number };

export type ConversationView = {
  messagingEnabled: boolean;
  messages: Array<{ id: string; sender: string; body: string; createdAt: string }>;
  /** True when older messages exist beyond the 200 shown. */
  more: boolean;
};
