// Bangladeshi mobile numbers, typed any common way:
//   01724498430 · 01724-498430 · +8801724498430 · 8801724498430 · 008801724498430
//   and the same with Bangla digits (০১৭২৪৪৯৮৪৩০, +৮৮০…).
// Everything is saved as 01XXXXXXXXX (11 digits, operators 013–019). Anything else is refused.
// The FEMIS Bridge plugin applies the same rules on the server (femis_clean_phone).

const BN = "০১২৩৪৫৬৭৮৯";

/** Bangla digits to English digits; everything else untouched. */
export const toEnglishDigits = (v: string) => v.replace(/[০-৯]/g, (d) => String(BN.indexOf(d)));

/** What the customer sees in the box while typing: English digits, their own spaces/dashes kept. */
export const phoneInputValue = (v: string) => toEnglishDigits(v).replace(/[^0-9+\s-]/g, "");

/** The stored form, 01XXXXXXXXX, or the cleaned text when it cannot be a BD mobile number. */
export function normalizePhone(v: string): string {
  let s = toEnglishDigits(v).replace(/[^0-9+]/g, "");
  if (s.startsWith("00880")) s = "+" + s.slice(2);
  if (s.startsWith("+880")) s = "0" + s.slice(4);
  else if (s.startsWith("880") && s.length === 13) s = "0" + s.slice(3);
  return s;
}

export const isBdMobile = (v: string) => /^01[3-9]\d{8}$/.test(normalizePhone(v));

export const PHONE_ERROR = "সঠিক বাংলাদেশি মোবাইল নাম্বার দিন (যেমন 01712345678)।";
