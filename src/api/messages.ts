/** Messaging (Stage 10): conversations sent to groups or to named people. */
import { apiJson, send } from "./maintenance";

export interface MessageGroupRef {
  id: string;
  name: string;
}

export interface MessagePersonRef {
  userId: string;
  fullName: string;
}

export interface ConversationSummary {
  id: string;
  subject: string;
  kind: "groups" | "people";
  title: string;
  groups: MessageGroupRef[];
  people: MessagePersonRef[];
  createdByName: string;
  lastMessageAt: string;
  lastMessage: { senderName: string; body: string } | null;
  unread: number;
}

export interface ConversationMessageRow {
  id: string;
  senderName: string;
  body: string;
  createdAt: string;
  mine: boolean;
}

export interface ConversationThread {
  id: string;
  subject: string;
  kind: "groups" | "people";
  title: string;
  groups: MessageGroupRef[];
  members: MessagePersonRef[];
  messages: ConversationMessageRow[];
}

export interface MessageRecipients {
  canSendGroup: boolean;
  groups: Array<MessageGroupRef & { memberCount: number }>;
  people: MessagePersonRef[];
}

export interface UnreadMessages {
  unread: number;
  conversations: number;
}

export interface NewConversationInput {
  subject: string;
  body: string;
  groupIds: string[];
  userIds: string[];
}

const conversationUrl = (id: string) => `/api/messages/conversations/${encodeURIComponent(id)}`;

export const getUnreadMessages = () => apiJson<UnreadMessages>("/api/messages/unread");
export const getConversations = () =>
  apiJson<{ conversations: ConversationSummary[] }>("/api/messages/conversations").then((data) => data.conversations);
export const getConversation = (id: string) => apiJson<ConversationThread>(conversationUrl(id));
export const getMessageRecipients = () => apiJson<MessageRecipients>("/api/messages/recipients");
export const createConversation = (input: NewConversationInput) =>
  apiJson<{ id: string }>("/api/messages/conversations", send("POST", input));
export const sendReply = (id: string, body: string) =>
  apiJson<{ id: string }>(`${conversationUrl(id)}/messages`, send("POST", { body }));
export const markConversationRead = (id: string) => apiJson<unknown>(`${conversationUrl(id)}/read`, send("POST"));
