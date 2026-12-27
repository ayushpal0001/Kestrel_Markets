import { z } from "zod";

const password = z
  .string()
  .min(10, "Use at least 10 characters")
  .max(128, "Use at most 128 characters")
  .regex(/[A-Za-z]/, "Must contain a letter")
  .regex(/[0-9]/, "Must contain a number");

export const signupSchema = z
  .object({
    name: z.string().trim().min(2, "Enter your name").max(80, "Name is too long"),
    email: z.string().trim().toLowerCase().email("Enter a valid email"),
    password,
    country: z.string().trim().length(2, "Enter a country code").toUpperCase(),
    dateOfBirth: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Use YYYY-MM-DD"),
    acceptTerms: z.literal(true, { errorMap: () => ({ message: "You must accept the terms" }) }),
    age18: z.literal(true, { errorMap: () => ({ message: "You must confirm you are 18 or older" }) }),
    marketingConsent: z.boolean().optional().default(false),
    referralCode: z
      .string()
      .trim()
      .max(32)
      .optional()
      .transform((value) => value?.toUpperCase() || undefined),
  })
  .refine(
    (value) => {
      const dob = new Date(`${value.dateOfBirth}T00:00:00.000Z`);
      const validDate = !Number.isNaN(dob.getTime()) && dob.toISOString().slice(0, 10) === value.dateOfBirth;
      const now = new Date();
      let age = now.getUTCFullYear() - dob.getUTCFullYear();
      const monthDiff = now.getUTCMonth() - dob.getUTCMonth();
      if (monthDiff < 0 || (monthDiff === 0 && now.getUTCDate() < dob.getUTCDate())) age -= 1;
      return age >= 18 && validDate;
    },
    { message: "You must be at least 18 years old", path: ["dateOfBirth"] },
  );

export const loginSchema = z.object({
  email: z.string().trim().toLowerCase().email(),
  password: z.string().min(1).max(128),
});

export const mfaVerifySchema = z.object({
  mfaToken: z.string().min(10),
  code: z.string().trim().regex(/^\d{6}$/, "Enter the 6-digit code"),
});

export const mfaConfirmSchema = z.object({
  code: z.string().trim().regex(/^\d{6}$/, "Enter the 6-digit code"),
});

export const mfaDisableSchema = z.object({
  password: z.string().min(1),
  code: z.string().trim().regex(/^\d{6}$/, "Enter the 6-digit code"),
});

export const verifyEmailSchema = z.object({
  token: z.string().min(10),
});

export const resendVerificationSchema = z.object({
  email: z.string().trim().toLowerCase().email(),
});

export const forgotPasswordSchema = z.object({
  email: z.string().trim().toLowerCase().email(),
});

export const resetPasswordSchema = z.object({
  token: z.string().min(10),
  password,
});

export const profileUpdateSchema = z.object({
  name: z.string().trim().min(2).max(80).optional(),
  phone: z.string().trim().max(32).optional().nullable(),
  locale: z.enum(["en", "ar"]).optional(),
  currency: z.string().trim().length(3).optional(),
});

export const settingsUpdateSchema = z.object({
  theme: z.enum(["dark", "light"]).optional(),
  soundEnabled: z.boolean().optional(),
  oneClickTrade: z.boolean().optional(),
  confirmations: z.boolean().optional(),
  emailNotifications: z.boolean().optional(),
  pushNotifications: z.boolean().optional(),
  depositLimit: z.number().positive().max(1_000_000).nullable().optional(),
  dailyLossLimit: z.number().nonnegative().max(1_000_000).nullable().optional(),
  sessionReminderMin: z.number().int().positive().max(1440).nullable().optional(),
});

export const changePasswordSchema = z.object({
  currentPassword: z.string().min(1),
  newPassword: password,
});