export type Profile = {
  user_id: string;
  display_name: string | null;
  height_cm: number | null;
  birth_date: string | null;
  resting_hr: number | null;
  max_hr: number | null;
  goals: string | null;
  injuries: string | null;
  onboarded_at?: string | null;
  current_sessions?: "0-1" | "2-3" | "4+" | null;
  current_km?: "0" | "1-10" | "10-25" | "25-40" | "40+" | null;
  gym_experience?: "ny" | "lite" | "van" | null;
  sessions_per_week?: number | null;
  available_days?: number[] | null;
  gym_access?: "fullt" | "hemma" | "inget" | null;
  training_focus?: "run" | "strength" | "both" | null;
  weather_place?: string | null;
  weather_lat?: number | null;
  weather_lon?: number | null;
  notify_weekly?: boolean;
  notify_medals?: boolean;
  ramadan_year?: number | null;
  ramadan_offset?: number;
  ramadan_asked?: number | null;
  updated_at: string;
};

export type WeightEntry = { id: string; measured_on: string; weight_kg: number };

export type Exercise = {
  id: string;
  name: string;
  muscle_group: string | null;
  is_bodyweight: boolean;
  archived: boolean;
};

export type GymSession = {
  id: string;
  started_at: string;
  ended_at: string | null;
  notes: string | null;
};

export type GymSet = {
  id: string;
  session_id: string;
  exercise_id: string;
  set_no: number;
  reps: number;
  weight_kg: number;
  rpe: number | null;
  is_warmup: boolean;
  duration_s?: number | null;
  created_at: string;
};

export type Split = { km: number; dist_m: number; time_s: number; pace_s: number; hr: number | null; elev_m: number | null };

export type Activity = {
  id: string;
  source: "intervals" | "apple_health" | "file";
  external_id: string;
  sport_type: string;
  name: string | null;
  start_time: string;
  distance_m: number | null;
  distance_override_m?: number | null;
  moving_time_s: number | null;
  elapsed_time_s: number | null;
  avg_hr: number | null;
  max_hr: number | null;
  elevation_gain_m: number | null;
  avg_pace_s_per_km: number | null;
  avg_cadence: number | null;
  calories: number | null;
  training_load: number | null;
  indoor: boolean;
  splits: Split[] | null;
  route: [number, number][] | null;
};

export type PlanItem = {
  id: string;
  plan_id: string;
  date: string;
  kind: "run" | "gym" | "rest" | "other";
  title: string;
  description: string | null;
  target: Record<string, unknown> | null;
  sort: number;
  watch_event_id?: string | null;
};

export type Plan = {
  id: string;
  week_start: string;
  status: "active" | "archived";
  summary: string | null;
  focus: string | null;
  model: string | null;
  created_at: string;
};

export type Memory = {
  id: string;
  kind: "advice" | "plan_decision" | "feedback" | "injury_note" | "preference" | "goal";
  content: string;
  importance: number;
  valid_until: string | null;
  archived: boolean;
  created_at: string;
};
