
import { GoogleGenAI, Type, GenerateContentResponse, Modality } from "@google/genai";

const getAI = () => new GoogleGenAI({ apiKey: process.env.API_KEY || '' });

export const analyzeServiceRequest = async (description: string, type: string) => {
  const ai = getAI();
  const response = await ai.models.generateContent({
    model: 'gemini-3-flash-preview',
    contents: `Analyze the following service request for a digital agency. Request Type: ${type}. Description: ${description}. 
    Please estimate a fair market price in ILS (Shekels) and provide 3 key insights/risks. 
    Use Google Search to check current market trends for this specific service in 2024-2025.`,
    config: {
      tools: [{ googleSearch: {} }],
      responseMimeType: "application/json",
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          suggestedPrice: { type: Type.NUMBER },
          insights: { type: Type.STRING },
          sources: { 
            type: Type.ARRAY,
            items: { type: Type.STRING }
          }
        },
        required: ["suggestedPrice", "insights"]
      }
    }
  });

  try {
    return JSON.parse(response.text || '{}');
  } catch (e) {
    console.error("Failed to parse AI response", e);
    return null;
  }
};

export const generateEmailContent = async (clientName: string, serviceType: string, description: string, target: 'client' | 'admin') => {
  const ai = getAI();
  const prompt = target === 'client' 
    ? `Write a professional confirmation email to ${clientName} in Hebrew. They just requested ${serviceType}. Description: ${description}. Mention that ServiceX received the request and our experts are working on a price quote. Keep it elegant and reassuring.`
    : `Write an urgent alert email to the admin of ServiceX in Hebrew. A new request from ${clientName} for ${serviceType} was received. Details: ${description}. Encourage the admin to check the portal and provide a quote.`;

  const response = await ai.models.generateContent({
    model: 'gemini-3-flash-preview',
    contents: prompt
  });

  return response.text || "תוכן המייל לא נוצר.";
};

export const generateDesignMockup = async (prompt: string, size: '1K' | '2K' | '4K' = '1K') => {
  const ai = getAI();
  const response = await ai.models.generateContent({
    model: 'gemini-3-pro-image-preview',
    contents: { parts: [{ text: `Professional digital agency mockup: ${prompt}` }] },
    config: {
      imageConfig: {
        aspectRatio: "16:9",
        imageSize: size
      }
    }
  });

  for (const part of response.candidates?.[0]?.content?.parts || []) {
    if (part.inlineData) {
      return `data:image/png;base64,${part.inlineData.data}`;
    }
  }
  return null;
};

export const animateMockup = async (imageBase64: string, prompt: string) => {
  const ai = getAI();
  // Remove data:image/png;base64, prefix
  const pureBase64 = imageBase64.split(',')[1];
  
  let operation = await ai.models.generateVideos({
    model: 'veo-3.1-fast-generate-preview',
    prompt: `Animate this design: ${prompt}. Professional, smooth transitions, high end marketing feel.`,
    image: {
      imageBytes: pureBase64,
      mimeType: 'image/png'
    },
    config: {
      numberOfVideos: 1,
      resolution: '720p',
      aspectRatio: '16:9'
    }
  });

  while (!operation.done) {
    await new Promise(resolve => setTimeout(resolve, 5000));
    operation = await ai.operations.getVideosOperation({ operation: operation });
  }

  const downloadLink = operation.response?.generatedVideos?.[0]?.video?.uri;
  if (!downloadLink) return null;
  
  const response = await fetch(`${downloadLink}&key=${process.env.API_KEY}`);
  const blob = await response.blob();
  return URL.createObjectURL(blob);
};

export const editImageWithAI = async (base64Data: string, editPrompt: string) => {
  const ai = getAI();
  const pureBase64 = base64Data.split(',')[1];

  const response = await ai.models.generateContent({
    model: 'gemini-2.5-flash-image',
    contents: {
      parts: [
        { inlineData: { data: pureBase64, mimeType: 'image/png' } },
        { text: editPrompt }
      ]
    }
  });

  for (const part of response.candidates?.[0]?.content?.parts || []) {
    if (part.inlineData) {
      return `data:image/png;base64,${part.inlineData.data}`;
    }
  }
  return null;
};
