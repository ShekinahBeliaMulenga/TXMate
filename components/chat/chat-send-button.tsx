import Spinner from "@/components/ui/spinner";
import { PaperJetIcon } from "./chat-icons";

/** The round send button every chat composer uses. */
export default function ChatSendButton({ sending, disabled }: { sending: boolean; disabled: boolean }) {
  return (
    <button
      type="submit"
      // Prevent the button from stealing focus, so the keyboard stays open after tapping send.
      onMouseDown={(event) => event.preventDefault()}
      disabled={disabled}
      aria-label={sending ? "Sending" : "Send message"}
      className="flex h-11 w-11 shrink-0 touch-manipulation items-center justify-center rounded-full bg-[#7d1f2a] text-white shadow-sm transition-colors hover:bg-[#681923] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#7d1f2a] active:scale-95 disabled:cursor-not-allowed disabled:bg-stone-200 disabled:text-stone-400"
    >
      {sending ? <Spinner size={20} color="currentColor" /> : <PaperJetIcon />}
    </button>
  );
}
