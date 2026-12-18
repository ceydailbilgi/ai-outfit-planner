import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';
import { t, temp } from '../i18n';
import type { DayForecast } from './weather';
import { localDate, upcomingMornings } from './morningPlan';

/**
 * Sabah bildirimi: yalnızca cihazda planlanan yerel bildirimler (sunucu yok, veri gönderilmez).
 * Uygulama her açıldığında önümüzdeki 14 sabah yeniden planlanır; hava tahmini olan günlerde
 * (yaklaşık 7 gün) metinde sıcaklık ve yağmur ihtimali yazar, sonrakilerde genel bir metin.
 */

const KEY = 'morning-reminder';
const PROMPT_KEY = 'morning-prompt-dismissed';
const CHANNEL = 'morning';

export type MorningSettings = { enabled: boolean; hour: number; minute: number };
export const DEFAULT_MORNING: MorningSettings = { enabled: false, hour: 8, minute: 0 };
export const MORNING_TIMES: { hour: number; minute: number }[] = [
  { hour: 7, minute: 0 },
  { hour: 7, minute: 30 },
  { hour: 8, minute: 0 },
  { hour: 8, minute: 30 },
  { hour: 9, minute: 0 },
];

export function timeLabel(hour: number, minute: number): string {
  return `${String(hour).padStart(2, '0')}:${String(minute).padStart(2, '0')}`;
}

export async function getMorning(): Promise<MorningSettings> {
  try {
    const raw = await AsyncStorage.getItem(KEY);
    if (!raw) return DEFAULT_MORNING;
    const v = JSON.parse(raw);
    const hour = Number.isInteger(v?.hour) && v.hour >= 0 && v.hour <= 23 ? v.hour : 8;
    const minute = Number.isInteger(v?.minute) && v.minute >= 0 && v.minute <= 59 ? v.minute : 0;
    return { enabled: v?.enabled === true, hour, minute };
  } catch {
    return DEFAULT_MORNING;
  }
}

export async function isPromptDismissed(): Promise<boolean> {
  return (await AsyncStorage.getItem(PROMPT_KEY).catch(() => null)) === '1';
}

export async function dismissPrompt(): Promise<void> {
  await AsyncStorage.setItem(PROMPT_KEY, '1').catch(() => {});
}

/** Bildirim metni; saf fonksiyon (test edilebilir). */
export function morningText(f: DayForecast | undefined): { title: string; body: string } {
  if (!f) return { title: t('morning.titleGeneric'), body: t('morning.bodyGeneric') };
  const range = `${temp(f.min)} / ${temp(f.max)}`;
  return {
    title: t('morning.title', { range }),
    body: f.rain >= 50 ? t('morning.bodyRain', { n: Math.round(f.rain) }) : t('morning.body'),
  };
}

async function ensureChannel() {
  if (Platform.OS !== 'android') return;
  await Notifications.setNotificationChannelAsync(CHANNEL, {
    name: t('morning.channel'),
    importance: Notifications.AndroidImportance.DEFAULT,
  });
}

/** Planlı sabah bildirimlerini siler ve ayar açıksa yeniden planlar. */
export async function rescheduleMorning(forecast: DayForecast[] = []): Promise<void> {
  const s = await getMorning();
  await Notifications.cancelAllScheduledNotificationsAsync();
  if (!s.enabled) return;
  const perm = await Notifications.getPermissionsAsync();
  if (!perm.granted) return;
  await ensureChannel();
  const byDate = new Map(forecast.map((f) => [f.date, f]));
  for (const date of upcomingMornings(new Date(), s.hour, s.minute, 14)) {
    await Notifications.scheduleNotificationAsync({
      content: { ...morningText(byDate.get(localDate(date))), data: { kind: 'morning' } },
      trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date, channelId: CHANNEL },
    });
  }
}

/**
 * Bildirimi açar (izin ister). İzin verilmezse false döner ve ayar kapalı kalır.
 */
export async function enableMorning(hour: number, minute: number, forecast: DayForecast[] = []): Promise<boolean> {
  await ensureChannel();
  let perm = await Notifications.getPermissionsAsync();
  if (!perm.granted && perm.canAskAgain) perm = await Notifications.requestPermissionsAsync();
  if (!perm.granted) return false;
  await AsyncStorage.setItem(KEY, JSON.stringify({ enabled: true, hour, minute }));
  await dismissPrompt();
  await rescheduleMorning(forecast);
  return true;
}

export async function disableMorning(): Promise<void> {
  const s = await getMorning();
  await AsyncStorage.setItem(KEY, JSON.stringify({ ...s, enabled: false }));
  await Notifications.cancelAllScheduledNotificationsAsync();
}
