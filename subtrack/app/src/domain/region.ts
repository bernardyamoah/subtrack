// The phone's region ("GB" from "en-GB"), from the locale Intl reports. Undefined when it can't tell.
export function phoneRegion(): string | undefined {
  try {
    const locale = Intl.DateTimeFormat().resolvedOptions().locale;
    return /[-_]([A-Z]{2})\b/.exec(locale)?.[1];
  } catch {
    return undefined;
  }
}
