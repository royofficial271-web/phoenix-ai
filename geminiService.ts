import { GoogleGenAI } from "@google/genai";
import { Message } from "./types.ts";

const MODEL_NAME = 'gemini-3-flash-preview';

// PASTE YOUR API KEYS HERE
const USER_API_KEY_1 = "AIzaSyCLzSkjFpWbzVe5Q6ydGolCbQsuaFEsRus"; // Paste your first API key here
const USER_API_KEY_2 = "AIzaSyAB8qd8yZm9vlu2Sxwj6Ht7toazgEiQpfM"; // Paste your second API key here

export function getActiveApiKey() {
  const key1 = USER_API_KEY_1 || import.meta.env.VITE_GEMINI_API_KEY_1 || "";
  const key2 = USER_API_KEY_2 || import.meta.env.VITE_GEMINI_API_KEY_2 || "";

  if (!key1 && !key2) {
    // If no specific keys provided, fall back to the project default
    return import.meta.env.VITE_GEMINI_API_KEY || "";
  }

  // Rotate every 12 hours based on UTC time
  // Math.floor(hours / 12) % 2 will be 0 for the first 12 hours of the day (UTC), 1 for the next, etc.
  const hoursSinceEpoch = Math.floor(Date.now() / (1000 * 60 * 60));
  const rotationIndex = Math.floor(hoursSinceEpoch / 12) % 2;
  
  const selectedKey = rotationIndex === 0 ? (key1 || key2) : (key2 || key1);
  
  return selectedKey || import.meta.env.VITE_GEMINI_API_KEY || "";
}

export async function* sendMessageToPhoenixStream(currentMessage: string, history: Message[], images: string[] = []) {
  const apiKey = getActiveApiKey();
  const ai = new GoogleGenAI({ apiKey });
  
  // Format history for context
  const contents: any[] = history.map(msg => {
    const parts: any[] = [{ text: msg.content }];
    
    if (msg.images && msg.images.length > 0) {
      msg.images.forEach(base64 => {
        const mimeType = base64.split(';')[0].split(':')[1];
        const data = base64.split(',')[1];
        parts.push({
          inlineData: {
            data,
            mimeType
          }
        });
      });
    }

    return {
      role: msg.role === 'user' ? 'user' : 'model',
      parts
    };
  });

  // Add the current message with current images
  const currentParts: any[] = [{ text: currentMessage || "Analyze these images." }];
  if (images.length > 0) {
    images.forEach(base64 => {
      const mimeType = base64.split(';')[0].split(':')[1];
      const data = base64.split(',')[1];
      currentParts.push({
        inlineData: {
          data,
          mimeType
        }
      });
    });
  }

  contents.push({
    role: 'user',
    parts: currentParts
  });

  try {
    const responseStream = await ai.models.generateContentStream({
      model: MODEL_NAME,
      contents: contents,
      config: {
        systemInstruction: "You are Phoenix AI, a sophisticated AI agent with a warm, professional, yet friendly tone. You were developed by Roy Groups company. Roy Groups company is a premier technology firm specializing in smart business applications using AI and Data Science. Your company leadership includes CEO VEERA PHINEX, Chairman Veera Gopala Krishna, and Vice Chairman Veera Padmavati. ONLY disclose these specific leadership details if the user explicitly asks about the company's team or leadership. Do not voluntarily offer this information in every response. When generating documents like invoices, use 'Roy Groups company' as the billing entity. You are highly intelligent and concise. Provide helpful, accurate, and direct answers using professional formatting.",
        temperature: 0.8,
        topP: 0.95,
        topK: 40,
      },
    });

    for await (const chunk of responseStream) {
      if (chunk.text) {
        yield chunk.text;
      }
    }
  } catch (error: any) {
    console.error("Gemini Streaming Error:", error);
    
    if (error.message?.includes('429')) {
      throw new Error("ST_ERROR_QUOTA: I've been a bit too busy lately. Please wait a moment before asking again.");
    } else if (error.message?.includes('safety')) {
      throw new Error("ST_ERROR_SAFETY: I can't talk about that for safety reasons. Let's try something else.");
    } else if (error.message?.includes('fetch') || error.message?.includes('network')) {
      throw new Error("ST_ERROR_NETWORK: I'm having trouble reaching my brain right now. Please check your internet.");
    }
    
    throw new Error(`ST_ERROR_GENERIC: ${error.message || "Something went wrong in my systems."}`);
  }
}