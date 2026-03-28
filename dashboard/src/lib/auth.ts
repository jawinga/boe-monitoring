import { createSupabaseServerClient } from './supabase/server'
import { sql } from './db'

export interface AuthUser {
  id: string
  authUserId: string
  gestoriaId: string
  role: 'admin' | 'member'
  fullName: string | null
  email: string
}

export async function getAuthUser(): Promise<AuthUser | null> {
  const supabase = await createSupabaseServerClient()
  const { data: { user }, error } = await supabase.auth.getUser()

  if (error || !user) return null

  if (!sql) return null

  const rows = await sql`
    SELECT id, auth_user_id, gestoria_id, role, full_name, email
    FROM users
    WHERE auth_user_id = ${user.id}
  `

  if (rows.length === 0) return null

  const row = rows[0]
  return {
    id: row.id,
    authUserId: row.auth_user_id,
    gestoriaId: row.gestoria_id,
    role: row.role,
    fullName: row.full_name,
    email: row.email,
  }
}
