'use client';

import { formatInstant } from '@/lib/dates';
import { useEffect, useRef, useState } from 'react';
import { History, MessageCircle, Send, SquarePen, Trash2, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Bubble, BubbleContent } from '@/components/ui/bubble';
import { Message, MessageContent } from '@/components/ui/message';
import {
  MessageScroller,
  MessageScrollerButton,
  MessageScrollerContent,
  MessageScrollerItem,
  MessageScrollerProvider,
  MessageScrollerViewport,
} from '@/components/ui/message-scroller';
import {
  chatErrorText,
  deleteConversation,
  getMessages,
  listConversations,
  sendMessage,
  type ChatMessage,
  type ConversationSummary,
} from '@/lib/chat-api';

export function ChatWidget() {
  const [open, setOpen] = useState(false);
  const [showHistory, setShowHistory] = useState(false);
  const [conversations, setConversations] = useState<ConversationSummary[] | null>(null);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [sending, setSending] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [draft, setDraft] = useState('');
  const inputRef = useRef<HTMLTextAreaElement>(null);
  // Descarta la carga de una conversación si el usuario ya cambió a otra.
  const view = useRef(0);

  useEffect(() => {
    if (open && !showHistory) inputRef.current?.focus();
  }, [open, showHistory, activeId]);

  const refreshList = async () => {
    try {
      setConversations(await listConversations());
    } catch (e) {
      setConversations((list) => list ?? []);
      setError(chatErrorText(e, 'No se pudieron cargar las conversaciones.'));
    }
  };

  const toggleHistory = () => {
    setError('');
    if (!showHistory) refreshList();
    setShowHistory(!showHistory);
  };

  const startNew = () => {
    view.current += 1;
    setActiveId(null);
    setMessages([]);
    setLoading(false);
    setError('');
    setShowHistory(false);
  };

  const openConversation = async (id: string) => {
    startNew();
    const current = view.current;
    setActiveId(id);
    setLoading(true);
    try {
      const loaded = await getMessages(id);
      if (current === view.current) setMessages(loaded);
    } catch (e) {
      if (current !== view.current) return;
      setActiveId(null);
      setError(chatErrorText(e, 'No se pudo abrir la conversación.'));
    }
    if (current === view.current) setLoading(false);
  };

  const send = async () => {
    const text = draft.trim();
    if (!text || sending || loading) return;
    const question: ChatMessage = { id: crypto.randomUUID(), role: 'user', content: text };
    setMessages((list) => [...list, question]);
    setDraft('');
    setError('');
    setSending(true);
    try {
      const { conversationId, answer } = await sendMessage(text, activeId);
      setActiveId(conversationId);
      setMessages((list) => [...list, { id: crypto.randomUUID(), role: 'assistant', content: answer }]);
    } catch (e) {
      // El backend no guarda nada si falla: se devuelve el texto para reintentar.
      setMessages((list) => list.filter((m) => m.id !== question.id));
      setDraft(text);
      setError(chatErrorText(e, 'No se pudo obtener respuesta. Inténtalo de nuevo.'));
    }
    setSending(false);
  };

  const remove = async (id: string) => {
    setError('');
    try {
      await deleteConversation(id);
      setConversations((list) => list?.filter((c) => c.id !== id) ?? null);
      if (id === activeId) {
        view.current += 1;
        setActiveId(null);
        setMessages([]);
      }
    } catch (e) {
      setError(chatErrorText(e, 'No se pudo borrar la conversación.'));
    }
  };

  // Queda por encima del botón flotante de ayuda que tienen algunas páginas.
  if (!open) {
    return (
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-label="Abrir el asistente"
        className="fixed bottom-20 right-4 z-40 flex h-14 w-14 cursor-pointer items-center justify-center rounded-full bg-primary text-primary-foreground shadow-lg transition-transform hover:scale-105 active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 sm:bottom-24 sm:right-6"
      >
        <MessageCircle className="h-6 w-6" />
      </button>
    );
  }

  return (
    <div
      role="dialog"
      aria-label="Asistente"
      onKeyDown={(e) => e.key === 'Escape' && setOpen(false)}
      className="fixed inset-0 z-50 flex flex-col bg-card text-card-foreground shadow-2xl sm:inset-auto sm:bottom-6 sm:right-6 sm:h-[min(600px,calc(100vh-3rem))] sm:w-96 sm:rounded-2xl sm:border sm:border-border"
    >
      <header className="flex items-center gap-1 border-b border-border px-3 py-2">
        <h2 className="mr-auto text-base font-semibold">{showHistory ? 'Conversaciones' : 'Asistente'}</h2>
        <Button variant="ghost" size="icon-sm" aria-label="Nueva conversación" title="Nueva conversación" disabled={sending} onClick={startNew}>
          <SquarePen className="h-4 w-4" />
        </Button>
        <Button
          variant="ghost"
          size="icon-sm"
          aria-label="Conversaciones guardadas"
          title="Conversaciones guardadas"
          aria-pressed={showHistory}
          disabled={sending}
          onClick={toggleHistory}
        >
          <History className="h-4 w-4" />
        </Button>
        <Button variant="ghost" size="icon-sm" aria-label="Cerrar" title="Cerrar" onClick={() => setOpen(false)}>
          <X className="h-4 w-4" />
        </Button>
      </header>

      {error && (
        <p role="alert" className="border-b border-border bg-destructive/10 px-3 py-2 text-sm text-destructive">
          {error}
        </p>
      )}

      {showHistory ? (
        <ul className="flex-1 overflow-y-auto p-2">
          {conversations === null && (
            <li className="p-4 text-center text-sm text-muted-foreground">Cargando…</li>
          )}
          {conversations?.length === 0 && (
            <li className="p-4 text-center text-sm text-muted-foreground">Aún no hay conversaciones guardadas.</li>
          )}
          {conversations?.map((c) => (
            <li key={c.id} className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => openConversation(c.id)}
                className="min-w-0 flex-1 cursor-pointer rounded-lg px-3 py-2 text-left hover:bg-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                <span className="block truncate text-sm font-medium">{c.title}</span>
                <span className="block text-xs text-muted-foreground">{formatInstant(c.updatedAt)}</span>
              </button>
              <Button variant="ghost" size="icon-sm" aria-label={`Borrar ${c.title}`} onClick={() => remove(c.id)}>
                <Trash2 className="h-4 w-4" />
              </Button>
            </li>
          ))}
        </ul>
      ) : (
        <>
          <div className="min-h-0 flex-1">
            <MessageScrollerProvider autoScroll>
              <MessageScroller>
                <MessageScrollerViewport>
                  <MessageScrollerContent className="gap-3 p-4" aria-busy={sending || loading}>
                    {loading && <p className="m-auto text-sm text-muted-foreground">Cargando…</p>}
                    {!loading && messages.length === 0 && (
                      <p className="m-auto text-center text-sm text-muted-foreground">
                        Pregunta sobre tus comprobantes o sobre cómo usar el sistema.
                      </p>
                    )}
                    {messages.map((m) => {
                      const align = m.role === 'user' ? 'end' : 'start';
                      return (
                        <MessageScrollerItem key={m.id} messageId={m.id}>
                          <Message align={align}>
                            <MessageContent>
                              <Bubble align={align} variant={m.role === 'user' ? 'default' : 'muted'}>
                                <BubbleContent className="whitespace-pre-wrap">{m.content}</BubbleContent>
                              </Bubble>
                            </MessageContent>
                          </Message>
                        </MessageScrollerItem>
                      );
                    })}
                    {sending && (
                      <MessageScrollerItem>
                        <Bubble variant="muted">
                          <BubbleContent className="animate-pulse">Escribiendo…</BubbleContent>
                        </Bubble>
                      </MessageScrollerItem>
                    )}
                  </MessageScrollerContent>
                </MessageScrollerViewport>
                <MessageScrollerButton />
              </MessageScroller>
            </MessageScrollerProvider>
          </div>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              send();
            }}
            className="flex items-end gap-2 border-t border-border p-3"
          >
            <textarea
              ref={inputRef}
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) {
                  e.preventDefault();
                  send();
                }
              }}
              rows={1}
              maxLength={1000}
              aria-label="Escribe tu mensaje"
              placeholder="Escribe tu mensaje…"
              className="max-h-32 min-h-10 flex-1 resize-none rounded-lg border border-input bg-card px-3 py-2 text-base field-sizing-content focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring sm:text-sm"
            />
            <Button type="submit" size="icon" aria-label="Enviar" disabled={!draft.trim() || sending || loading}>
              <Send className="h-4 w-4" />
            </Button>
          </form>
        </>
      )}
    </div>
  );
}
