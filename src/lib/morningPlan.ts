/** Sabah bildirimi için saf tarih yardımcıları (birim testli). */

/** Yerel 'YYYY-MM-DD' (toISOString UTC'ye çevirdiği için kullanılmaz). */
export function localDate(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

/** Önümüzdeki [DAYS] sabahın tarihleri (bugünün saati geçtiyse yarından başlar). */
export function upcomingMornings(now: Date, hour: number, minute: number, days = 14): Date[] {
  const out: Date[] = [];
  for (let i = 0; out.length < days && i <= days; i++) {
    const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() + i, hour, minute, 0, 0);
    if (d.getTime() > now.getTime() + 60_000) out.push(d);
  }
  return out;
}

