import { NextResponse } from "next/server";
import { z } from "zod";

import { errorResponse, ApiError } from "@/lib/backend";
import { requireBusinessContext } from "@/lib/business-context";
import { runChatBrain } from "@/lib/ai-chat";

const chatSchema = z.object({
  message: z.string().trim().min(1).max(2000),
  session_id: z.string().uuid().optional(),
});

export async function POST(request: Request) {
  try {
    const context = await requireBusinessContext(request);
    const parsed = chatSchema.safeParse(await request.json());
    if (!parsed.success) {
      throw new ApiError(400, "invalid_chat_message", "Send a short message to TING.");
    }

    let sessionId = parsed.data.session_id;
    if (sessionId) {
      const { data: session, error } = await context.admin
        .from("chat_sessions")
        .select("id")
        .eq("id", sessionId)
        .eq("business_id", context.businessId)
        .maybeSingle();
      if (error) throw error;
      if (!session) throw new ApiError(404, "chat_session_not_found", "Chat not found.");
    } else {
      const { data: session, error } = await context.admin
        .from("chat_sessions")
        .insert({ business_id: context.businessId })
        .select("id")
        .single();
      if (error) throw error;
      sessionId = session.id as string;
    }

    const { error: userMessageError } = await context.admin.from("chat_messages").insert({
      session_id: sessionId,
      business_id: context.businessId,
      channel: "android",
      author: "user",
      body: parsed.data.message,
    });
    if (userMessageError) throw userMessageError;

    const brain = await runChatBrain({
      message: parsed.data.message,
      business: {
        name: context.businessName,
        category: context.businessCategory,
      },
    });
    const draftIntent = brain.draftIntent;
    const assistantMessage = brain.assistantMessage;

    const { error: assistantMessageError } = await context.admin.from("chat_messages").insert({
      session_id: sessionId,
      business_id: context.businessId,
      channel: "android",
      author: "assistant",
      body: assistantMessage,
    });
    if (assistantMessageError) throw assistantMessageError;

    let draft = null;
    if (draftIntent) {
      const { data: createdDraft, error: draftError } = await context.admin
        .from("campaign_drafts")
        .insert({
          business_id: context.businessId,
          session_id: sessionId,
          action_type: draftIntent.actionType,
          title: draftIntent.title,
          daily_budget_rupees: draftIntent.dailyBudgetRupees,
          intent_snapshot: { ...draftIntent.intentSnapshot, chat_brain_source: brain.source },
        })
        .select("id, title, daily_budget_rupees, created_at")
        .single();
      if (draftError) throw draftError;
      draft = createdDraft;
    }

    return NextResponse.json({
      session_id: sessionId,
      assistant_message: assistantMessage,
      draft,
      source: brain.source,
    });
  } catch (error) {
    return errorResponse(error);
  }
}

