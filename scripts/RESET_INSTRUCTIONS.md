# Reset Lead 6393260332 - Instructions

## Steps:

1. Go to your **Supabase Dashboard** (https://supabase.com/dashboard)
2. Select your project
3. Go to **SQL Editor** (left sidebar)
4. Copy and paste the contents of `scripts/reset-lead.sql`
5. Click **Run**

This will:
- Find the lead with phone `6393260332`
- Delete all appointments for that lead
- Delete all messages for that lead
- Reset the lead to a fresh state (status: 'new', all fields cleared)

After running the SQL, the bot will start fresh with that lead on next message.
