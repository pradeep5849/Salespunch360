export interface CountryCallingCode {
  code: string;
  name: string;
  dial: string;
  flag: string;
  minDigits: number;
  maxDigits: number;
  placeholder: string;
}

export const INTERNATIONAL_COUNTRIES: readonly CountryCallingCode[] = [
  { code: "IN", name: "India", dial: "+91", flag: "🇮🇳", minDigits: 10, maxDigits: 10, placeholder: "9876543210" },
  { code: "US", name: "United States", dial: "+1", flag: "🇺🇸", minDigits: 10, maxDigits: 10, placeholder: "4155550100" },
  { code: "CA", name: "Canada", dial: "+1", flag: "🇨🇦", minDigits: 10, maxDigits: 10, placeholder: "4165550100" },
  { code: "GB", name: "United Kingdom", dial: "+44", flag: "🇬🇧", minDigits: 10, maxDigits: 10, placeholder: "7700900123" },
  { code: "AE", name: "United Arab Emirates", dial: "+971", flag: "🇦🇪", minDigits: 9, maxDigits: 9, placeholder: "501234567" },
  { code: "SA", name: "Saudi Arabia", dial: "+966", flag: "🇸🇦", minDigits: 9, maxDigits: 9, placeholder: "501234567" },
  { code: "QA", name: "Qatar", dial: "+974", flag: "🇶🇦", minDigits: 8, maxDigits: 8, placeholder: "50123456" },
  { code: "KW", name: "Kuwait", dial: "+965", flag: "🇰🇼", minDigits: 8, maxDigits: 8, placeholder: "50123456" },
  { code: "OM", name: "Oman", dial: "+968", flag: "🇴🇲", minDigits: 8, maxDigits: 8, placeholder: "90123456" },
  { code: "BH", name: "Bahrain", dial: "+973", flag: "🇧🇭", minDigits: 8, maxDigits: 8, placeholder: "36123456" },
  { code: "SG", name: "Singapore", dial: "+65", flag: "🇸🇬", minDigits: 8, maxDigits: 8, placeholder: "81234567" },
  { code: "MY", name: "Malaysia", dial: "+60", flag: "🇲🇾", minDigits: 9, maxDigits: 10, placeholder: "123456789" },
  { code: "AU", name: "Australia", dial: "+61", flag: "🇦🇺", minDigits: 9, maxDigits: 9, placeholder: "412345678" },
  { code: "NZ", name: "New Zealand", dial: "+64", flag: "🇳🇿", minDigits: 8, maxDigits: 10, placeholder: "211234567" },
  { code: "NP", name: "Nepal", dial: "+977", flag: "🇳🇵", minDigits: 10, maxDigits: 10, placeholder: "9841234567" },
  { code: "LK", name: "Sri Lanka", dial: "+94", flag: "🇱🇰", minDigits: 9, maxDigits: 9, placeholder: "712345678" },
  { code: "BD", name: "Bangladesh", dial: "+880", flag: "🇧🇩", minDigits: 10, maxDigits: 10, placeholder: "1712345678" },
  { code: "PK", name: "Pakistan", dial: "+92", flag: "🇵🇰", minDigits: 10, maxDigits: 10, placeholder: "3001234567" },
  { code: "DE", name: "Germany", dial: "+49", flag: "🇩🇪", minDigits: 10, maxDigits: 11, placeholder: "15123456789" },
  { code: "FR", name: "France", dial: "+33", flag: "🇫🇷", minDigits: 9, maxDigits: 9, placeholder: "612345678" },
  { code: "IT", name: "Italy", dial: "+39", flag: "🇮🇹", minDigits: 9, maxDigits: 10, placeholder: "3123456789" },
  { code: "ES", name: "Spain", dial: "+34", flag: "🇪🇸", minDigits: 9, maxDigits: 9, placeholder: "612345678" },
  { code: "NL", name: "Netherlands", dial: "+31", flag: "🇳🇱", minDigits: 9, maxDigits: 9, placeholder: "612345678" },
  { code: "CH", name: "Switzerland", dial: "+41", flag: "🇨🇭", minDigits: 9, maxDigits: 9, placeholder: "781234567" },
  { code: "IE", name: "Ireland", dial: "+353", flag: "🇮🇪", minDigits: 9, maxDigits: 9, placeholder: "851234567" },
  { code: "SE", name: "Sweden", dial: "+46", flag: "🇸🇪", minDigits: 9, maxDigits: 10, placeholder: "701234567" },
  { code: "NO", name: "Norway", dial: "+47", flag: "🇳🇴", minDigits: 8, maxDigits: 8, placeholder: "41234567" },
  { code: "DK", name: "Denmark", dial: "+45", flag: "🇩🇰", minDigits: 8, maxDigits: 8, placeholder: "20123456" },
  { code: "JP", name: "Japan", dial: "+81", flag: "🇯🇵", minDigits: 10, maxDigits: 10, placeholder: "9012345678" },
  { code: "KR", name: "South Korea", dial: "+82", flag: "🇰🇷", minDigits: 9, maxDigits: 10, placeholder: "1012345678" },
  { code: "CN", name: "China", dial: "+86", flag: "🇨🇳", minDigits: 11, maxDigits: 11, placeholder: "13812345678" },
  { code: "HK", name: "Hong Kong", dial: "+852", flag: "🇭🇰", minDigits: 8, maxDigits: 8, placeholder: "51234567" },
  { code: "ID", name: "Indonesia", dial: "+62", flag: "🇮🇩", minDigits: 9, maxDigits: 12, placeholder: "81234567890" },
  { code: "TH", name: "Thailand", dial: "+66", flag: "🇹🇭", minDigits: 9, maxDigits: 9, placeholder: "812345678" },
  { code: "VN", name: "Vietnam", dial: "+84", flag: "🇻🇳", minDigits: 9, maxDigits: 10, placeholder: "912345678" },
  { code: "PH", name: "Philippines", dial: "+63", flag: "🇵🇭", minDigits: 10, maxDigits: 10, placeholder: "9171234567" },
  { code: "ZA", name: "South Africa", dial: "+27", flag: "🇿🇦", minDigits: 9, maxDigits: 9, placeholder: "821234567" },
  { code: "NG", name: "Nigeria", dial: "+234", flag: "🇳🇬", minDigits: 10, maxDigits: 10, placeholder: "8031234567" },
  { code: "KE", name: "Kenya", dial: "+254", flag: "🇰🇪", minDigits: 9, maxDigits: 9, placeholder: "712345678" },
  { code: "EG", name: "Egypt", dial: "+20", flag: "🇪🇬", minDigits: 10, maxDigits: 10, placeholder: "1001234567" },
  { code: "BR", name: "Brazil", dial: "+55", flag: "🇧🇷", minDigits: 10, maxDigits: 11, placeholder: "11912345678" },
  { code: "MX", name: "Mexico", dial: "+52", flag: "🇲🇽", minDigits: 10, maxDigits: 10, placeholder: "5512345678" },
  { code: "IL", name: "Israel", dial: "+972", flag: "🇮🇱", minDigits: 9, maxDigits: 9, placeholder: "501234567" },
  { code: "TR", name: "Turkey", dial: "+90", flag: "🇹🇷", minDigits: 10, maxDigits: 10, placeholder: "5321234567" },
  { code: "PL", name: "Poland", dial: "+48", flag: "🇵🇱", minDigits: 9, maxDigits: 9, placeholder: "501234567" },
  { code: "PT", name: "Portugal", dial: "+351", flag: "🇵🇹", minDigits: 9, maxDigits: 9, placeholder: "912345678" },
];

export const DEFAULT_COUNTRY = INTERNATIONAL_COUNTRIES[0]; // India (+91)

export function findCountryByIso(code: string): CountryCallingCode {
  return INTERNATIONAL_COUNTRIES.find((c) => c.code === code) ?? DEFAULT_COUNTRY;
}

export function splitPhoneByCountry(raw: string): { code: string; local: string } {
  const cleaned = raw.replace(/[^\d+]/g, "");
  if (!cleaned) return { code: DEFAULT_COUNTRY.code, local: "" };
  if (cleaned.startsWith("+")) {
    const match = [...INTERNATIONAL_COUNTRIES]
      .sort((a, b) => b.dial.length - a.dial.length)
      .find((c) => cleaned.startsWith(c.dial));
    if (match) {
      return { code: match.code, local: cleaned.slice(match.dial.length) };
    }
  }
  if (cleaned.startsWith("+91")) {
    return { code: DEFAULT_COUNTRY.code, local: cleaned.slice(3) };
  }
  const local = /^91\d{10}$/.test(cleaned) ? cleaned.slice(2) : cleaned;
  return { code: DEFAULT_COUNTRY.code, local };
}

export function normalizePhoneToE164(countryIso: string, localRaw: string): string {
  const country = findCountryByIso(countryIso);
  const digits = localRaw.replace(/\D/g, "").replace(/^0+/, "");
  if (!digits) return "";
  return `${country.dial}${digits}`;
}

export function validatePhoneForCountry(countryIso: string, localRaw: string): { valid: boolean; e164: string; error?: string } {
  const country = findCountryByIso(countryIso);
  const digits = localRaw.replace(/\D/g, "").replace(/^0+/, "");
  if (!digits) return { valid: false, e164: "", error: "Enter a mobile number." };
  if (digits.length < country.minDigits || digits.length > country.maxDigits) {
    const expected =
      country.minDigits === country.maxDigits
        ? `${country.minDigits} digits`
        : `${country.minDigits}–${country.maxDigits} digits`;
    return { valid: false, e164: "", error: `Enter a valid ${country.name} mobile number (${expected}).` };
  }
  const e164 = `${country.dial}${digits}`;
  if (!/^\+[1-9]\d{6,14}$/.test(e164)) {
    return { valid: false, e164: "", error: "Enter a valid international mobile number." };
  }
  return { valid: true, e164 };
}

export function filterCountries(query: string): readonly CountryCallingCode[] {
  const q = query.trim().toLowerCase();
  if (!q) return INTERNATIONAL_COUNTRIES;
  return INTERNATIONAL_COUNTRIES.filter(
    (c) =>
      c.name.toLowerCase().includes(q) ||
      c.code.toLowerCase().includes(q) ||
      c.dial.includes(q),
  );
}
