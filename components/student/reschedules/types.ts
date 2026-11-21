export type RescheduleBox = "incoming" | "sent";

export type RescheduleItem = {
  id: string;
  sessionId: string;
  proposedStart: string;
  proposedEnd: string;
  reason: string | null;
  createdAt: string;
  proposedByName: string | null;
  /** The other person: the Academic Mate for a student, the student for an Academic Mate. */
  counterpartName: string;
  counterpartImage: string | null;
  counterpartRole: "STUDENT" | "ACADEMIC_MATE";
  session: {
    status: string;
    scheduledStart: string;
    scheduledEnd: string;
    meetingLocation: string;
    arrangementType: "ONE_TIME" | "RECURRING";
    courseCode: string;
    courseName: string;
  };
};

export type RescheduleResponse = {
  box?: RescheduleBox;
  incomingCount?: number;
  sentCount?: number;
  page?: number;
  hasMore?: boolean;
  proposals?: RescheduleItem[];
  error?: string;
};
