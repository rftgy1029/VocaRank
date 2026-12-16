import { createClient } from '@supabase/supabase-js'
import { z } from 'zod'
import { progressSchema } from '../domain/model'
import type { Cloud } from './studyStore'

const url = import.meta.env.VITE_SUPABASE_URL
const publishableKey = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY

export const supabase = url && publishableKey ? createClient(url, publishableKey) : null
export const googleEnabled = import.meta.env.VITE_GOOGLE_AUTH === 'true'

const remoteSchema = z.object({ revision: z.uuid(), progress: progressSchema })

export function accountCloud(userId: string): Cloud {
  const client = supabase
  if (!client) throw new Error('Supabase 연결 설정이 필요합니다.')
  return {
    async read() {
      const { data, error } = await client
        .from('user_progress')
        .select('revision,progress')
        .eq('user_id', userId)
        .maybeSingle()
      if (error) throw error
      return data ? remoteSchema.parse(data) : null
    },
    async write({ progress, sync }) {
      const { data, error } = await client.rpc('save_study', {
        p_user_id: userId,
        p_base: sync.base,
        p_revision: sync.revision,
        p_progress: progress,
        p_answers: sync.pending,
      })
      if (error) throw error
      if (typeof data !== 'boolean') throw new Error('저장 응답을 확인할 수 없습니다.')
      return data
    },
  }
}
