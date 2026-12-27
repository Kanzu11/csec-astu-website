declare module "*.css";
declare module "*.webp";

interface ImportMetaEnv {
  readonly VITE_API_URL?: string;
  readonly VITE_GOOGLE_SHEETS_CSV_URL?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
