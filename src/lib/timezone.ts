import { resolveLeadCountry, type TargetCountryCode } from "./offer-country";

const US_STATE_TZ: Record<string, string> = {
  // Eastern
  CT: "America/New_York",
  DC: "America/New_York",
  DE: "America/New_York",
  FL: "America/New_York",
  GA: "America/New_York",
  IN: "America/Indiana/Indianapolis",
  KY: "America/New_York",
  MA: "America/New_York",
  MD: "America/New_York",
  ME: "America/New_York",
  MI: "America/Detroit",
  NC: "America/New_York",
  NH: "America/New_York",
  NJ: "America/New_York",
  NY: "America/New_York",
  OH: "America/New_York",
  PA: "America/New_York",
  RI: "America/New_York",
  SC: "America/New_York",
  VA: "America/New_York",
  VT: "America/New_York",
  WV: "America/New_York",
  // Central
  AL: "America/Chicago",
  AR: "America/Chicago",
  IA: "America/Chicago",
  IL: "America/Chicago",
  KS: "America/Chicago",
  LA: "America/Chicago",
  MN: "America/Chicago",
  MO: "America/Chicago",
  MS: "America/Chicago",
  ND: "America/Chicago",
  NE: "America/Chicago",
  OK: "America/Chicago",
  SD: "America/Chicago",
  TN: "America/Chicago",
  TX: "America/Chicago",
  WI: "America/Chicago",
  // Mountain
  AZ: "America/Phoenix",
  CO: "America/Denver",
  ID: "America/Boise",
  MT: "America/Denver",
  NM: "America/Denver",
  UT: "America/Denver",
  WY: "America/Denver",
  // Pacific
  CA: "America/Los_Angeles",
  NV: "America/Los_Angeles",
  OR: "America/Los_Angeles",
  WA: "America/Los_Angeles",
  // Alaska & Hawaii
  AK: "America/Anchorage",
  HI: "Pacific/Honolulu",
};

const CA_PROVINCE_TZ: Record<string, string> = {
  ON: "America/Toronto",
  QC: "America/Toronto",
  BC: "America/Vancouver",
  AB: "America/Edmonton",
  MB: "America/Winnipeg",
  SK: "America/Regina",
  NS: "America/Halifax",
  NB: "America/Halifax",
  PE: "America/Halifax",
  NL: "America/St_Johns",
};

const AU_STATE_TZ: Record<string, string> = {
  NSW: "Australia/Sydney",
  VIC: "Australia/Melbourne",
  QLD: "Australia/Brisbane",
  WA: "Australia/Perth",
  SA: "Australia/Adelaide",
  ACT: "Australia/Sydney",
  TAS: "Australia/Hobart",
};

export interface LeadLocalTimeInfo {
  timeZone: string;
  formattedTime: string; // e.g. "10:15 AM"
  dayShort: string; // e.g. "Mon"
  hour24: number;
  minute: number;
  isWeekend: boolean;
  isPrimeBusinessHours: boolean; // Mon–Fri 8:30 AM – 5:30 PM client local time
  statusLabel: "Prime" | "Off-Hours" | "Weekend";
}

export function resolveLeadTimeZone(
  city?: string | null,
  targetCountry?: TargetCountryCode | string | null
): string {
  const country = resolveLeadCountry(targetCountry, city);
  const rawCity = (city ?? "").trim();
  const lower = rawCity.toLowerCase();

  if (country.code === "gb") return "Europe/London";
  if (country.code === "ae") return "Asia/Dubai";

  if (country.code === "ca") {
    const provMatch = rawCity.match(/,\s*([A-Za-z]{2})\b/);
    if (provMatch && CA_PROVINCE_TZ[provMatch[1].toUpperCase()]) {
      return CA_PROVINCE_TZ[provMatch[1].toUpperCase()];
    }
    if (/vancouver|victoria|surrey|burnaby|kelowna/.test(lower)) return "America/Vancouver";
    if (/calgary|edmonton|red deer/.test(lower)) return "America/Edmonton";
    if (/winnipeg/.test(lower)) return "America/Winnipeg";
    if (/halifax/.test(lower)) return "America/Halifax";
    if (/saskatoon|regina/.test(lower)) return "America/Regina";
    return "America/Toronto";
  }

  if (country.code === "au") {
    const stMatch = rawCity.match(/,\s*(NSW|VIC|QLD|WA|SA|ACT|TAS)\b/i);
    if (stMatch && AU_STATE_TZ[stMatch[1].toUpperCase()]) {
      return AU_STATE_TZ[stMatch[1].toUpperCase()];
    }
    if (/perth|fremantle/.test(lower)) return "Australia/Perth";
    if (/brisbane|gold coast/.test(lower)) return "Australia/Brisbane";
    if (/adelaide/.test(lower)) return "Australia/Adelaide";
    if (/melbourne/.test(lower)) return "Australia/Melbourne";
    return "Australia/Sydney";
  }

  // US default
  const stateMatch = rawCity.match(/,\s*([A-Za-z]{2})\b/);
  if (stateMatch && US_STATE_TZ[stateMatch[1].toUpperCase()]) {
    return US_STATE_TZ[stateMatch[1].toUpperCase()];
  }
  if (/los angeles|san francisco|seattle|san diego|portland|las vegas|san jose|sacramento/.test(lower)) {
    return "America/Los_Angeles";
  }
  if (/phoenix|scottsdale|mesa|tempe|tucson|chandler/.test(lower)) {
    return "America/Phoenix";
  }
  if (/denver|aurora|salt lake|albuquerque|boise/.test(lower)) {
    return "America/Denver";
  }
  if (/chicago|dallas|houston|austin|san antonio|nashville|minneapolis|kansas city|birmingham|springdale|new orleans/.test(lower)) {
    return "America/Chicago";
  }
  if (/anchorage/.test(lower)) return "America/Anchorage";
  if (/honolulu/.test(lower)) return "Pacific/Honolulu";
  return "America/New_York";
}

// Cache Intl.DateTimeFormat instances per timezone so rendering 200+ leads allocates 0 formatters per keystroke
const partsFormatterCache = new Map<string, Intl.DateTimeFormat>();
const timeFormatterCache = new Map<string, Intl.DateTimeFormat>();

function getCachedPartsFormatter(timeZone: string): Intl.DateTimeFormat {
  let fmt = partsFormatterCache.get(timeZone);
  if (!fmt) {
    fmt = new Intl.DateTimeFormat("en-US", {
      timeZone,
      weekday: "short",
      hour: "numeric",
      minute: "2-digit",
      hour12: false,
    });
    partsFormatterCache.set(timeZone, fmt);
  }
  return fmt;
}

function getCachedTimeFormatter(timeZone: string): Intl.DateTimeFormat {
  let fmt = timeFormatterCache.get(timeZone);
  if (!fmt) {
    fmt = new Intl.DateTimeFormat("en-US", {
      timeZone,
      hour: "numeric",
      minute: "2-digit",
      hour12: true,
    });
    timeFormatterCache.set(timeZone, fmt);
  }
  return fmt;
}

export function getLeadLocalTimeInfo(
  city?: string | null,
  targetCountry?: TargetCountryCode | string | null,
  now = new Date()
): LeadLocalTimeInfo {
  const timeZone = resolveLeadTimeZone(city, targetCountry);
  try {
    const parts = getCachedPartsFormatter(timeZone).formatToParts(now);

    const dayShort = parts.find((p) => p.type === "weekday")?.value || "Mon";
    const rawHour = Number(parts.find((p) => p.type === "hour")?.value ?? 10);
    const hour24 = rawHour === 24 ? 0 : rawHour;
    const minute = Number(parts.find((p) => p.type === "minute")?.value ?? 0);

    const formattedTime = getCachedTimeFormatter(timeZone).format(now);

    const isWeekend = dayShort === "Sat" || dayShort === "Sun";
    const minsFromMidnight = hour24 * 60 + minute;
    // Prime sending window: Mon–Fri 8:30 AM (510) to 5:30 PM (1050) client's local time
    const isPrimeBusinessHours = !isWeekend && minsFromMidnight >= 510 && minsFromMidnight <= 1050;
    const statusLabel: LeadLocalTimeInfo["statusLabel"] = isWeekend
      ? "Weekend"
      : isPrimeBusinessHours
        ? "Prime"
        : "Off-Hours";

    return {
      timeZone,
      formattedTime,
      dayShort,
      hour24,
      minute,
      isWeekend,
      isPrimeBusinessHours,
      statusLabel,
    };
  } catch {
    return {
      timeZone: "America/New_York",
      formattedTime: "10:00 AM",
      dayShort: "Mon",
      hour24: 10,
      minute: 0,
      isWeekend: false,
      isPrimeBusinessHours: true,
      statusLabel: "Prime",
    };
  }
}
