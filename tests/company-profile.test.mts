import test from "node:test";
import assert from "node:assert/strict";
import { validateCompanyProfile } from "../src/lib/companies/profile.ts";

test("accepts and trims a valid company profile", () => {
  const result = validateCompanyProfile({
    name: "  Acme Ltd  ",
    description: "  A sample company ",
    industry: "  Technology "
  });

  assert.equal(result.ok, true);
  if (result.ok) {
    assert.deepEqual(result.value, {
      name: "Acme Ltd",
      description: "A sample company",
      industry: "Technology"
    });
  }
});

test("requires a company name", () => {
  const result = validateCompanyProfile({ name: "   " });
  assert.equal(result.ok, false);
  if (!result.ok) assert.ok(result.errors.name);
});

test("rejects fields beyond the documented limits", () => {
  const result = validateCompanyProfile({
    name: "A".repeat(121),
    description: "D".repeat(2001),
    industry: "I".repeat(101)
  });

  assert.equal(result.ok, false);
  if (!result.ok) {
    assert.ok(result.errors.name);
    assert.ok(result.errors.description);
    assert.ok(result.errors.industry);
  }
});

test("rejects non-object input", () => {
  const result = validateCompanyProfile(null);
  assert.equal(result.ok, false);
});
