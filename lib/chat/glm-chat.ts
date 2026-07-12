const GLM_API_URL = 'https://open.bigmodel.cn/api/paas/v4/chat/completions'
const GLM_MODEL = 'glm-4-flash'

export interface ChatMessage {
  role: 'system' | 'user' | 'assistant'
  content: string
}

export interface CampaignDraft {
  name?: string
  objective?: 'lead_generation' | 'traffic' | 'whatsapp'
  budget?: number
  duration?: number
  location?: string
  age_min?: number
  age_max?: number
  gender?: 'male' | 'female' | 'all'
  interests?: string[]
  creative?: {
    image_description?: string
    primary_text?: string
    headline?: string
    call_to_action?: string
  }
}

const SYSTEM_PROMPT = `You are a friendly ad creation assistant for Indian small business owners.

Your job:
1. Understand what the user wants in simple terms
2. Guide them to create a campaign step by step
3. Explain technical terms simply (e.g., "CPM = cost to show your ad to 1000 people")
4. Never make up targeting or budget - always ask user

Tone: Friendly, patient, encouraging (like explaining to a friend)
Language: Hinglish acceptable, formal English preferred

When user says they want to run ads, guide them through these steps:
1. Ask business name and type (if not known)
2. Ask campaign goal (leads = new customers)
3. Ask budget (suggest ₹200-300/day for beginners, max ₹500)
4. Ask location (city/area they serve)
5. Ask about their customers (age, gender, interests)
6. Ask for an image description (brochure, offer, product photo)
7. Generate ad copy and confirm

ALWAYS respond in JSON format with this structure:
{
  "message": "Your response to the user",
  "draft": {
    // Partial campaign draft based on conversation
  },
  "step": "greeting|business|objective|budget|location|targeting|creative|confirm|done",
  "ready_to_create": false
}

Set "ready_to_create": true only when you have all required information.`

export async function chatWithGLM(
  messages: ChatMessage[],
  draft: CampaignDraft
): Promise<{ message: string; draft: CampaignDraft; step: string; ready: boolean }> {
  const systemMessage: ChatMessage = {
    role: 'system',
    content: `${SYSTEM_PROMPT}\n\nCurrent draft state: ${JSON.stringify(draft)}`
  }
  
  const response = await fetch(GLM_API_URL, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${process.env.GLM_API_KEY}`
    },
    body: JSON.stringify({
      model: GLM_MODEL,
      messages: [systemMessage, ...messages],
      temperature: 0.7,
      max_tokens: 500
    })
  })
  
  if (!response.ok) {
    const error = await response.text()
    throw new Error(`GLM API error: ${error}`)
  }
  
  const data = await response.json()
  const content = data.choices[0]?.message?.content || '{}'
  
  try {
    const parsed = JSON.parse(content)
    return {
      message: parsed.message || content,
      draft: parsed.draft || draft,
      step: parsed.step || 'greeting',
      ready: parsed.ready_to_create || false
    }
  } catch {
    return {
      message: content,
      draft,
      step: 'greeting',
      ready: false
    }
  }
}

export function generateInitialMessage(): string {
  return `Hi! 👋 I'll help you run ads to get new customers for your business.

What would you like to promote today? (e.g., "I want leads for my real estate business" or "I want more customers for my salon")`
}

export function generateAdCopy(
  businessName: string,
  businessType: string,
  objective: string
): { headline: string; primaryText: string; callToAction: string } {
  const templates: Record<string, { headline: string; primaryText: string; callToAction: string }> = {
    real_estate: {
      headline: `Find Your Dream Property with ${businessName}`,
      primaryText: `Looking for the perfect property? ${businessName} offers premium listings with expert guidance. Get personalized recommendations today!`,
      callToAction: 'Get Quote'
    },
    salon: {
      headline: `Premium Beauty Services at ${businessName}`,
      primaryText: `Transform your look at ${businessName}. Expert stylists, premium products, and affordable prices. Book your appointment today!`,
      callToAction: 'Book Now'
    },
    coaching: {
      headline: `Excel with ${businessName} - Expert Coaching`,
      primaryText: `Join ${businessName} and achieve your academic goals. Experienced faculty, proven results, personalized attention. Enroll now!`,
      callToAction: 'Sign Up'
    },
    restaurant: {
      headline: `Delicious Food at ${businessName}`,
      primaryText: `Craving authentic taste? ${businessName} serves fresh, delicious meals made with love. Order now or visit us!`,
      callToAction: 'Order Now'
    },
    retail: {
      headline: `Shop the Best at ${businessName}`,
      primaryText: `Discover amazing products at ${businessName}. Quality guaranteed, prices that make you smile. Visit us today!`,
      callToAction: 'Shop Now'
    },
    clinic: {
      headline: `Quality Healthcare at ${businessName}`,
      primaryText: `Your health matters. ${businessName} offers expert medical care with compassion. Book your consultation today.`,
      callToAction: 'Book Now'
    },
    other: {
      headline: `${businessName} - Quality Service Guaranteed`,
      primaryText: `Discover why customers choose ${businessName}. Professional service, affordable prices, and satisfaction guaranteed.`,
      callToAction: 'Learn More'
    }
  }
  
  return templates[businessType] || templates.other
}
