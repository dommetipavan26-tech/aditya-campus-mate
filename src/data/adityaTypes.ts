export type DayCode = "Mon" | "Tue" | "Wed" | "Thu" | "Fri" | "Sat";

export interface PeriodTiming {
  period: number;
  start: string; // "09:30 AM"
  end: string;   // "10:20 AM"
  startMin: number;
  endMin: number;
}

export interface TimetableSlot {
  day: DayCode;
  period: number;
  abbr: string;
  courseCode: string;
  courseName: string;
  faculty: string;
  building: string;
  room: string;
  isLab: boolean;
}

export interface AttendanceCourse {
  slNo: number;
  key: string;
  code: string;
  abbr: string;
  name: string;
  faculty: string;
  facultyId: string;
  held: number;
  attended: number;
  percent: number;
  isLab: boolean;
  unposted: number;
  upcomingRemaining: number;
  history: { date: string; status: "P" | "A" | "OD" | "Unposted"; topic?: string }[];
}

export interface InternalAssessment {
  title: string; // "IE-I", "IE-2", "L.A", "D.D", "L.T", "CIE"
  scored: number | null;
  max: number;
  weightage: number;
  weightedScored: number | null;
  status: "Posted" | "Pending" | "Absent";
}

export interface MarksCourse {
  semesterId: string;
  code: string;
  abbr: string;
  name: string;
  isLab: boolean;
  assessments: InternalAssessment[];
}

export interface GradeCourse {
  sNo: number;
  semesterName: string;
  code: string;
  name: string;
  grade: "S" | "A" | "B" | "C" | "D" | "E" | "F" | "P";
  gradePoint: number;
  actualCredits: number;
  obtainedCredits: number;
  status: "Pass" | "Fail";
  examMonthYear: string;
}

export interface SemesterGradeSummary {
  semesterId: string;
  semesterName: string;
  sgpa: number;
  creditsEarned: number;
  creditsRegistered: number;
  passed: number;
  failed: number;
  courses: GradeCourse[];
}

export interface ExamPaper {
  key: string;
  examType: "IE-I" | "IE-II" | "Sem End" | "Lab External";
  semesterName: string;
  code: string;
  name: string;
  date: string | null; // YYYY-MM-DD
  session: "FN" | "AN";
  time: string;
  reporting: string;
  venue: string;
  seat: string;
}

export interface HallTicketRecord {
  id: string;
  programTitle: string; // e.g. "B.Tech - IV Semester Regular, APRIL- 2027"
  studentName: string;
  rollNo: string;
  branch: string;
  center: string;
  available: boolean;
  papers: {
    sNo: number;
    code: string;
    name: string;
    date: string;
    time: string;
    signatureSlot: string;
  }[];
}

export interface LessonTopic {
  unit: string;
  slNo: number;
  topic: string;
  plannedDate: string;
  completedDate: string | null;
  status: "Completed" | "Ongoing" | "Upcoming";
}

export interface SyllabusCourse {
  code: string;
  abbr: string;
  name: string;
  credits: number;
  faculty: string;
  room: string;
  regulation: string;
  downloadUrl: string;
  units: { title: string; summary: string }[];
  lessonPlan: LessonTopic[];
}

export interface CalendarEvent {
  date: string; // YYYY-MM-DD
  endDate?: string;
  kind: "start" | "end" | "holiday" | "exam" | "lab_exam" | "event";
  title: string;
}

export interface OutingItem {
  id: string;
  kind: "General" | "Weekend" | "Vacation";
  place: string;
  purpose: string;
  outTime: string;
  inTime: string;
  status: "Pending" | "Approved" | "Rejected";
}

export interface BacklogItem {
  code: string;
  name: string;
  semester: string;
  status: string;
}

export interface StudentProfileData {
  name: string;
  rollNo: string;
  admissionNo: string;
  course: string;
  branch: string;
  semester: string;
  regulation: string;
  batch: string;
  dob: string;
  gender: string;
  seatType: string;
  entranceType: string;
  transportHalt: string;
  apaarId: string;
  collegeEmail: string;
  joiningDate: string;
  cgpa: number;
  creditsEarned: number;
  totalCreditsRegistered: number;
  /** Portal bio-data photo, embedded by the sync as a base64 data URL. */
  photoDataUrl?: string;
}

export interface ChangeEntry {
  id: string;
  kind: "attendance" | "marks" | "timetable" | "exams" | "grades" | "calendar" | "syllabus";
  title: string;
  courseCode: string;
  before: string;
  after: string;
  at: string;
  urgent: boolean;
  seen: boolean;
}

export interface FlowLogEntry {
  id: string;
  endpoint: string;
  source: "PageMethod" | "WebForms" | "LocalCache" | "TestingSandbox" | "ChromeExtension";
  statusCode: number;
  durationMs: number;
  at: string;
  summary: string;
}

export interface AdityaPortalSnapshot {
  id: "midsem" | "day1";
  label: string;
  description: string;
  activeSemester: string;
  semesters: { id: string; label: string }[];
  profile: StudentProfileData;
  periodTimings: PeriodTiming[];
  timetable: TimetableSlot[];
  attendance: AttendanceCourse[];
  marksBySemester: Record<string, MarksCourse[]>;
  gradeSemesters: SemesterGradeSummary[];
  examScheduleBlocked401: boolean;
  exams: ExamPaper[];
  hallTickets: HallTicketRecord[];
  courses: SyllabusCourse[];
  calendarRange: { start: string; end: string };
  calendarEvents: CalendarEvent[];
  backlogs: BacklogItem[];
  outings: OutingItem[];
  changes: ChangeEntry[];
  flows: FlowLogEntry[];
}
