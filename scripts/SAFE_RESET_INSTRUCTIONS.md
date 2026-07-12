# Safe Lead Reset - Using Stored Procedure

## Why this is safe:
- The stored procedure only allows resetting leads by phone number
- It doesn't expose the full database
- No service role key needed in your code
- You control exactly what fields get reset

## Steps:

1. **Run the SQL function** (create-reset-lead-function.sql) in Supabase SQL Editor
   - This creates a safe stored procedure

2. **Call the function** to reset the lead:
```sql
SELECT * FROM reset_lead_by_phone('6393260332');
```

3. **Result** will show:
   - `success`: true/false
   - `message`: what happened
   - `lead_id`: the UUID that was reset

## If you want to call it from your app later:
You can create a simple API endpoint that calls this function with proper authentication.
