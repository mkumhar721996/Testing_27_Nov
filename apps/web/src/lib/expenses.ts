export const MAX_RECEIPT_BYTES = 10 * 1024 * 1024;

// Mirrors services/api/app/routers/expenses.py; the API repeats every rule.
export const RECEIPT_TYPES = [
  "image/jpeg",
  "image/png",
  "image/gif",
  "image/webp",
  "application/pdf",
] as const;

export type Receipt = { filename: string; content_type: string; size_bytes: number };

export type Expense = {
  id: string;
  organization_id: string;
  owner_sub: string;
  amount: string;
  date: string;
  merchant: string;
  category_id: string;
  category: string;
  notes: string;
  status: "draft" | "submitted" | "approved";
  returned: { by: string | null; on: string | null; reason: string | null } | null;
  receipt: Receipt | null;
  can_edit: boolean;
  is_owner: boolean;
};

export type Category = { id: string; name: string };

export type ExpenseValues = {
  amount: string;
  date: string;
  merchant: string;
  categoryId: string;
  notes?: string;
};

export type ExpenseErrors = Partial<Record<"amount" | "date" | "merchant" | "categoryId", string>>;

export function formatSize(bytes: number): string {
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function validateReceipt(file: { name: string; size: number; type: string }): string | null {
  if (!(RECEIPT_TYPES as readonly string[]).includes(file.type)) {
    return `${file.name} is not an image or a PDF. Attach a JPG, PNG or PDF receipt.`;
  }
  if (file.size > MAX_RECEIPT_BYTES) {
    return `${file.name} is ${formatSize(file.size)}. Receipts can be up to 10 MB. Choose a smaller file.`;
  }
  return null;
}

export function validateExpense(values: ExpenseValues): ExpenseErrors {
  const errors: ExpenseErrors = {};
  const amount = values.amount.trim();
  if (!amount) errors.amount = "Enter the amount.";
  else if (!/^\d+([.,]\d{1,2})?$/.test(amount) || Number(amount.replace(",", ".")) <= 0) {
    errors.amount = "Enter an amount above 0 with at most two decimals, like 23.50.";
  }
  if (!values.date) errors.date = "Choose the date of the expense.";
  if (!values.merchant.trim()) errors.merchant = "Enter the merchant.";
  if (!values.categoryId) errors.categoryId = "Choose a category.";
  return errors;
}

export function formatMoney(amount: string | number, currency: string): string {
  return new Intl.NumberFormat("en-IE", { style: "currency", currency }).format(Number(amount));
}
