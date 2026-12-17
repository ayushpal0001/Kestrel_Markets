/** Original UI sounds generated for Kestrel (sine blips, no third-party samples). */
export type SoundName = "click" | "confirm" | "deny" | "notify";

export function playSound(name: SoundName, volume = 0.35): void {
  if (typeof window === "undefined") return;
  try {
    const audio = new Audio(`/audio/${name}.wav`);
    audio.volume = volume;
    void audio.play().catch(() => {
      // Autoplay policies can block audio until a user gesture; ignore silently.
    });
  } catch {
    // Sound is non-critical.
  }
}