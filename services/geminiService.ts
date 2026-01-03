
import { GoogleGenAI, Type } from "@google/genai";

// Always initialize GoogleGenAI with a named parameter using the API key from environment variables.
const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });

export const generateWeeklyMenu = async (preferences?: string) => {
  const response = await ai.models.generateContent({
    model: 'gemini-3-flash-preview',
    contents: `Gere um cardápio semanal completo para o CONSORCIO AERO MARAGOGI (canteiro de obras). 
               Para cada dia da semana (Segunda a Domingo) e cada refeição (Café, Almoço e Janta), forneça 3 opções diferentes de pratos/composições.
               As opções devem ser nutritivas e variadas.
               Preferências adicionais: ${preferences || 'Nenhuma'}.
               O cardápio deve ser em Português do Brasil.`,
    config: {
      responseMimeType: "application/json",
      responseSchema: {
        type: Type.ARRAY,
        items: {
          type: Type.OBJECT,
          properties: {
            dayOfWeek: { type: Type.STRING },
            breakfastOptions: { type: Type.ARRAY, items: { type: Type.STRING } },
            lunchOptions: { type: Type.ARRAY, items: { type: Type.STRING } },
            dinnerOptions: { type: Type.ARRAY, items: { type: Type.STRING } },
          },
          required: ["dayOfWeek", "breakfastOptions", "lunchOptions", "dinnerOptions"],
        },
      },
    },
  });

  try {
    // Correctly access .text property from GenerateContentResponse as per guidelines.
    const jsonStr = response.text || '[]';
    return JSON.parse(jsonStr);
  } catch (e) {
    console.error("Erro ao processar resposta do Gemini", e);
    return null;
  }
};
