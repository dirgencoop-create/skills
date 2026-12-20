import type { NatalChart, MoonNow, LunarEvent } from '../../shared/astro';
import type { interpretChart } from '../../shared/i18n/interpret';

export interface Place {
  id: number; name: string; region: string | null; country: string; countryName: string;
  latitude: number; longitude: number; timezone: string; population: number;
}
export interface Profile {
  birth: { name: string; date: string; time: string | null; place: Place };
  chart: NatalChart;
  interpretation: ReturnType<typeof interpretChart>;
}
export interface Reflection { theme: string; text: string; prompts: string[] }
export type LunarEventWithReflection = LunarEvent & { reflection: Reflection };
export interface MoonNowResponse { moon: MoonNow; nextReflection: Reflection }
