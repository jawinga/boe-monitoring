'use server'

import { sql } from '@/lib/db'

interface CreateUserProfileInput {
  authUserId: string
  email: string
  fullName: string
  gestoriaId: string
}

export async function createUserProfile(
  input: CreateUserProfileInput
): Promise<{ error: string | null }> {
  if (!sql) {
    return { error: 'Base de datos no disponible.' }
  }

  try {
    // Check if the gestoría exists
    const gestorias = await sql`
      SELECT id FROM gestorias WHERE id = ${input.gestoriaId}
    `
    if (gestorias.length === 0) {
      return { error: 'Gestoría no encontrada.' }
    }

    // Check if this is the first user for the gestoría → assign admin role
    const existingUsers = await sql`
      SELECT id FROM users WHERE gestoria_id = ${input.gestoriaId} LIMIT 1
    `
    const role = existingUsers.length === 0 ? 'admin' : 'member'

    await sql`
      INSERT INTO users (auth_user_id, gestoria_id, role, full_name, email)
      VALUES (${input.authUserId}, ${input.gestoriaId}, ${role}, ${input.fullName}, ${input.email})
    `

    return { error: null }
  } catch (error) {
    console.error('[auth] createUserProfile failed:', error)
    return { error: 'Error al crear el perfil. Inténtalo de nuevo.' }
  }
}
