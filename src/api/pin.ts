/** Member signing PIN. The PIN is sent only to set it or to sign; the server stores a hash. */
import { apiJson, send } from "./maintenance";

export interface PinStatus {
  isSet: boolean;
  setAt: string | null;
  lockedUntil: string | null;
}

export const getMyPinStatus = () => apiJson<PinStatus>("/api/auth/pin");
export const setMyPin = (currentPassword: string, pin: string) =>
  apiJson<PinStatus>("/api/auth/pin", send("POST", { currentPassword, pin }));

export async function resetUserPin(userId: string): Promise<string> {
  const response = await fetch(`/api/users/${encodeURIComponent(userId)}/reset-pin`, send("POST"));
  const json = (await response.json().catch(() => null)) as { message?: string } | null;
  if (!response.ok) throw new Error(json?.message ?? `Request failed (${response.status}).`);
  return json?.message ?? "PIN cleared.";
}
