import { isAxiosError } from 'axios';
import apiClient from '@/lib/api-client';

export interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
}

export interface ConversationSummary {
  id: string;
  title: string;
  updatedAt: string;
}

export async function listConversations(): Promise<ConversationSummary[]> {
  const { data } = await apiClient.get('/api/chat/conversations');
  return data;
}

export async function getMessages(id: string): Promise<ChatMessage[]> {
  const { data } = await apiClient.get(`/api/chat/conversations/${id}`);
  return data.messages;
}

export async function deleteConversation(id: string): Promise<void> {
  await apiClient.delete(`/api/chat/conversations/${id}`);
}

export async function sendMessage(
  message: string,
  conversationId: string | null,
): Promise<{ conversationId: string; answer: string }> {
  const { data } = await apiClient.post(
    '/api/chat/messages',
    { message, conversationId: conversationId ?? undefined },
    { timeout: 60_000 },
  );
  return data;
}

/** Mensaje del backend cuando es útil para el usuario; si no, el texto de respaldo. */
export function chatErrorText(error: unknown, fallback: string): string {
  if (isAxiosError(error) && [404, 429, 503].includes(error.response?.status ?? 0)) {
    const message = error.response?.data?.message;
    // El 404 de ruta inexistente de Nest ("Cannot POST ...") no es para el usuario.
    if (typeof message === 'string' && !message.startsWith('Cannot ')) return message;
  }
  return fallback;
}
