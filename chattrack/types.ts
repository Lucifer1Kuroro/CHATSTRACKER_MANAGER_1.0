
export interface Model {
  id: string;
  name: string;
  percentage: number;
  color: string;
}

export interface Shift {
  id: string;
  modelId: string;
  modelName: string;
  amount: number;
  netAmount: number;
  note: string;
  rating: number; // 1 to 5
  date: string;
  isPaid: boolean;
}

export interface Statistics {
  totalGross: number;
  totalNet: number;
  totalShifts: number;
  averageRating: number;
}
