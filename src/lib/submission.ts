import { z } from "zod";
const problemSchema = z.object({
  domain: z.string().trim().min(1, "Please select a domain"),
  problemTitle: z.string().trim().min(5, "Problem title must be at least 5 characters").max(200),
  problemDescription: z.string().trim().min(20, "Problem description must be at least 20 characters").max(2000),
  targetedAudience: z.string().trim().min(10, "Targeted audience must be at least 10 characters").max(500),
  expectedOutcome: z.string().trim().min(20, "Expected outcome must be at least 20 characters").max(1000),
  resources: z.string().max(1000).optional(),
});

export const problemStatementSchema = z.object({
  companyName: z.string().trim().min(2, "Company name must be at least 2 characters").max(100),
  contactName: z.string().trim().min(2, "Contact name must be at least 2 characters").max(100),
  email: z.string().email("Please enter a valid email address").max(255),
  phone: z.string().trim().regex(/^[+]?[0-9]{10,15}$/, "Enter 10 to 15 digits, optionally starting with +"),
  sourceOfInfo: z.string().trim().min(1, "Please select a source of information"),
  sourceOfInfoDetail: z.string().max(200).optional(),
  companyWebsite: z.string().url("Please enter a valid URL").max(255).optional().or(z.literal("")),
  problems: z.array(problemSchema).min(1, "At least one problem statement is required"),
  transactionId: z.string().trim().toUpperCase().min(5, "Please enter a valid transaction ID").max(100),
});

