export type CompanyProfile = {
  id: string;
  name: string;
  description: string | null;
  industry: string | null;
  createdAt: string;
  updatedAt: string;
};

export type CompanyProfileInput = {
  name: string;
  description?: string;
  industry?: string;
};

export type CompanyProfileFieldErrors = Partial<
  Record<keyof CompanyProfileInput, string>
>;

export type CompanyProfileValidation =
  | { ok: true; value: Required<CompanyProfileInput> }
  | { ok: false; errors: CompanyProfileFieldErrors };

const MAX_NAME_LENGTH = 120;
const MAX_DESCRIPTION_LENGTH = 2000;
const MAX_INDUSTRY_LENGTH = 100;

/**
 * Validate and normalize user-editable company profile fields.
 * This is input validation only; authorization and tenant checks belong
 * in the server-side request handler.
 */
export function validateCompanyProfile(
  input: unknown
): CompanyProfileValidation {
  if (typeof input !== "object" || input === null || Array.isArray(input)) {
    return { ok: false, errors: { name: "Enter a company name." } };
  }

  const record = input as Record<string, unknown>;
  const name = typeof record.name === "string" ? record.name.trim() : "";
  const description =
    typeof record.description === "string" ? record.description.trim() : "";
  const industry =
    typeof record.industry === "string" ? record.industry.trim() : "";

  const errors: CompanyProfileFieldErrors = {};

  if (!name) errors.name = "Company name is required.";
  else if (name.length > MAX_NAME_LENGTH) {
    errors.name = `Company name must be ${MAX_NAME_LENGTH} characters or fewer.`;
  }

  if (description.length > MAX_DESCRIPTION_LENGTH) {
    errors.description = `Description must be ${MAX_DESCRIPTION_LENGTH} characters or fewer.`;
  }

  if (industry.length > MAX_INDUSTRY_LENGTH) {
    errors.industry = `Industry must be ${MAX_INDUSTRY_LENGTH} characters or fewer.`;
  }

  if (Object.keys(errors).length > 0) return { ok: false, errors };

  return {
    ok: true,
    value: {
      name,
      description,
      industry
    }
  };
}
