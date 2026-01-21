import { createClient } from '@supabase/supabase-js'

const supabaseUrl = 'https://ntcegcrrcohdoizshzec.supabase.co'
const supabaseKey = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Im50Y2VnY3JyY29oZG9penNoemVjIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NjkwMzA0NzUsImV4cCI6MjA4NDYwNjQ3NX0.Gb4OJyVFnmFYZ9cfZnvtJ_0nkWEVPRVcIq6c8rRWhB8'

export const supabase = createClient(supabaseUrl, supabaseKey)