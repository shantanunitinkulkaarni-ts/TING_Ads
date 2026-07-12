import { supabaseAdmin } from '../lib/supabase'

const phoneNumber = '6393260332'

async function resetLead() {
  console.log(`Resetting lead with phone: ${phoneNumber}`)

  const { data: lead, error: leadError } = await supabaseAdmin
    .from('leads')
    .select('*')
    .eq('phone', phoneNumber)
    .maybeSingle()

  if (leadError) {
    console.error('Error fetching lead:', leadError)
    return
  }

  if (!lead) {
    console.log('Lead not found')
    return
  }

  console.log('Found lead:', lead.id, lead.name, lead.phone)

  const leadId = lead.id

  console.log('Deleting appointments...')
  await supabaseAdmin.from('appointments').delete().eq('lead_id', leadId)

  console.log('Deleting messages...')
  await supabaseAdmin.from('messages').delete().eq('lead_id', leadId)

  console.log('Resetting lead...')
  const { error: updateError } = await supabaseAdmin
    .from('leads')
    .update({
      intent: null,
      property_category: null,
      preferred_areas: [],
      budget_min: null,
      budget_max: null,
      timeline: null,
      family_size: null,
      special_requirements: null,
      ai_score: 0,
      status: 'new',
      temperature: 'new',
      matched_property_id: null,
      notes: null,
      assigned_to: null,
      opted_in: false,
      opt_in_at: null,
      opt_in_source: null,
      consent_confirmed: false,
      consent_confirmed_at: null,
      last_nudge_at: null,
      window_nudge_count: 0,
      nurture_state: 'active',
      template_touches: 0,
      last_template_at: null,
      language: 'en',
      pending_appointment_time: null,
      pending_appointment_property_id: null,
      pending_appointment_set_at: null,
      conversation_summary: null,
      conversation_summary_message_count: null,
      updated_at: new Date().toISOString(),
    })
    .eq('id', leadId)

  if (updateError) {
    console.error('Error updating lead:', updateError)
    return
  }

  console.log('Lead reset successfully!')
}

resetLead()
