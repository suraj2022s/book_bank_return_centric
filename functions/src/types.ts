
export type LoanStatus = "issued" | "returned";

export interface Loan {
  id?: string;
  student_email: string;
  student_name: string;
  book_title: string;
  book_code: string;
  copy_uid: string;
  issued_at: string;
  due_at: string;
  status: LoanStatus;
  returned_at?: string | null;
  student_key?: string;
}

export interface EmailJob {
  to: string;
  name: string;
  subject: string;
  body: string;
  mode: "per_copy" | "per_student";
  related_copy_uids: string[];
  idempotencyKey?: string;
  created_by: string;
  sent_at?: string;
}
