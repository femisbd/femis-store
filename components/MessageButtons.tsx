"use client";

import { whatsappLink } from "@/lib/config";
import { useSettings } from "./cart-context";

// Two direct buttons: WhatsApp (with the message already typed) and Facebook Messenger.
// Messenger links cannot carry a typed message, so that one only opens the chat with the page.
export function MessageButtons({ text, label }: { text: string; label?: string }) {
  const config = useSettings();
  if (!config.whatsappNumber && !config.messengerUrl) return null;
  return (
    <div className="msg">
      {label && <span className="msg-label bn">{label}</span>}
      <div className="msg-row">
        {config.whatsappNumber && (
          <a className="msg-btn msg-wa" href={whatsappLink(config, text)} target="_blank" rel="noopener noreferrer">
            <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="currentColor"><path d="M12 2a10 10 0 0 0-8.6 15.1L2 22l5-1.3A10 10 0 1 0 12 2Zm0 18.2a8.2 8.2 0 0 1-4.2-1.2l-.3-.2-3 .8.8-2.9-.2-.3A8.2 8.2 0 1 1 12 20.2Zm4.5-6.1c-.2-.1-1.5-.7-1.7-.8-.2-.1-.4-.1-.6.1l-.8 1c-.1.2-.3.2-.5.1a6.7 6.7 0 0 1-3.3-2.9c-.3-.4.3-.4.7-1.4.1-.2 0-.3 0-.4l-.8-1.8c-.2-.5-.4-.4-.6-.4h-.5a1 1 0 0 0-.7.3 3 3 0 0 0-.9 2.2 5.2 5.2 0 0 0 1.1 2.7 11.8 11.8 0 0 0 4.5 4c1.7.7 2.4.8 3.2.6.5-.1 1.5-.6 1.7-1.2.2-.6.2-1.1.2-1.2-.1-.1-.3-.2-.5-.3Z"/></svg>
            WhatsApp
          </a>
        )}
        {config.messengerUrl && (
          <a className="msg-btn msg-fb" href={config.messengerUrl} target="_blank" rel="noopener noreferrer">
            <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="currentColor"><path d="M12 2C6.4 2 2 6.1 2 11.6c0 2.9 1.2 5.4 3.2 7.1V22l3-1.7c.9.3 1.8.4 2.8.4 5.6 0 10-4.1 10-9.6S17.6 2 12 2Zm1 12.9-2.6-2.7-5 2.7 5.5-5.8 2.6 2.7 4.9-2.7-5.4 5.8Z"/></svg>
            Messenger
          </a>
        )}
      </div>
    </div>
  );
}
