/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_SUPABASE_URL?: string;
  readonly VITE_SUPABASE_ANON_KEY?: string;
  readonly VITE_DEMO_MODE?: string;
  readonly VITE_PUBLIC_URL?: string;
  readonly VITE_CAMPUS_NAME?: string;
  readonly VITE_CAMPUS_LAT?: string;
  readonly VITE_CAMPUS_LNG?: string;
  readonly VITE_CAMPUS_RADIUS_M?: string;
  readonly VITE_CAMPUS_BOUNDS?: string;
  readonly VITE_CAMPUS_ZONES?: string;
  readonly VITE_ALLOWED_EMAIL_DOMAINS?: string;
  readonly VITE_ALLOWED_EXTRA_EMAILS?: string;
  readonly VITE_USN_REGEX?: string;
  readonly VITE_CONTACT_EMAIL?: string;
  readonly VITE_CAMPUS_VERIFIED?: string;
  readonly VITE_OPERATOR_NAME?: string;
  readonly VITE_DATA_REGION?: string;
  readonly VITE_GRIEVANCE_OFFICER_NAME?: string;
  readonly VITE_GRIEVANCE_OFFICER_EMAIL?: string;
  readonly VITE_LEGAL_REVIEWED?: string;
  readonly VITE_MODERATION_SLA_HOURS?: string;
  readonly VITE_PUSH_ENABLED?: string;
  readonly VITE_MODERATOR_NAMES?: string;
  readonly VITE_SAFETY_CONTACT_NAME?: string;
  readonly VITE_SAFETY_CONTACT_PHONE?: string;
  readonly VITE_SAFETY_CONTACT_EMAIL?: string;
  readonly VITE_RELEASE_CHECK?: string;
  readonly VITE_ERROR_REPORT_URL?: string;
  readonly VITE_RELEASE?: string;
  readonly VITE_TILE_URL?: string;
  readonly VITE_TILE_ATTRIBUTION?: string;
  readonly VITE_BRANCHES?: string;
  readonly VITE_COURSES?: string;
}
interface ImportMeta {
  readonly env: ImportMetaEnv;
}
