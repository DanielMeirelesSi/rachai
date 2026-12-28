export interface Member {
  id: number;
  name: string;
  pix: string | null;
}

export interface Share {
  memberId: number;
  cents: number;
}

export interface Expense {
  id: number;
  title: string;
  cents: number;
  paidBy: number;
  custom: boolean;
  shares: Share[];
}

export interface Payment {
  id: number;
  from: number;
  to: number;
  cents: number;
}

export interface RoomState {
  code: string;
  name: string;
  version: number;
  me: number;
  members: Member[];
  expenses: Expense[];
  payments: Payment[];
}

export interface RoomPreview {
  name: string;
  members: string[];
}

export interface Session {
  code: string;
  token: string;
}

export interface ExpenseInput {
  title: string;
  cents: number;
  paidBy: number;
  custom: boolean;
  shares: Share[];
}
