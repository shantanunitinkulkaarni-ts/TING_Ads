export const dynamic = 'force-dynamic'
import { NextRequest, NextResponse } from 'next/server'
import { processPendingJobs } from '@/lib/jobs/processor'

const CRON_SECRET = process.env.CRON_SECRET

export async function GET(req: NextRequest) {
  const authHeader = req.headers.get('authorization')
  const secret = authHeader?.replace('Bearer ', '')
  
  if (!CRON_SECRET || secret !== CRON_SECRET) {
    const querySecret = req.nextUrl.searchParams.get('secret')
    if (!CRON_SECRET || querySecret !== CRON_SECRET) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }
  }
  
  try {
    const result = await processPendingJobs()
    
    console.log(`Job processing complete: ${result.processed} processed, ${result.failed} failed`)
    
    return NextResponse.json({
      success: true,
      ...result,
      timestamp: new Date().toISOString()
    })
  } catch (error: any) {
    console.error('Job processing error:', error)
    return NextResponse.json({ error: error.message }, { status: 500 })
  }
}
