import { shareCard } from "@/lib/share-card";

export const alt = "OneJoy — a Bible-reading companion";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default function OpengraphImage() {
  return shareCard();
}
