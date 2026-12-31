/**
 * Remembers what each thing on screen is doing from one frame to the next, and tells when it is gone.
 */
export function createTracker<State>() {
  const seen = new Map<object, { state: State; frame: number }>();
  let frame = 0;
  return {
    /** The state of something that is on screen in this frame; "create" gives the first one. */
    follow(id: object, create: () => State): State {
      let entry = seen.get(id);
      if (!entry) {
        entry = { state: create(), frame };
        seen.set(id, entry);
      }
      entry.frame = frame;
      return entry.state;
    },
    /** Ends the frame: forgets who was not followed in it, calling "leave" for each one. */
    endFrame(leave: (state: State) => void): void {
      for (const [id, entry] of seen) {
        if (entry.frame === frame) continue;
        seen.delete(id);
        leave(entry.state);
      }
      frame++;
    },
  };
}
