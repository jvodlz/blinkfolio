import type { MigrationBuilder } from 'node-pg-migrate';

const TABLES = ['game_events', 'pgmigrations'];
const SUPABASE_API_ROLES = ['anon', 'authenticated'];

function enableRowLevelSecurity(table: string): string {
  return `ALTER TABLE public.${table} ENABLE ROW LEVEL SECURITY;`;
}

function revokeAccessIfRoleExists(role: string): string {
  return `
      DO $$
      BEGIN
        IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = '${role}') THEN
          REVOKE ALL ON TABLE public.game_events, public.pgmigrations FROM ${role};
          REVOKE ALL ON SEQUENCE public.pgmigrations_id_seq FROM ${role};
        END IF;
      END
      $$;
    `;
}

export const up = (pgm: MigrationBuilder): void => {
  for (const table of TABLES) {
    pgm.sql(enableRowLevelSecurity(table));
  }

  for (const role of SUPABASE_API_ROLES) {
    pgm.sql(revokeAccessIfRoleExists(role));
  }
};

export const down = false;
