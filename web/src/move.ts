import { api } from "./api";
import { navigate } from "./route";

/**
 * Moves the Idea to a Stage, or back to the Idea queue with null, and lands in the terminal
 * of the Session the Move opened or carried on, if it did.
 */
export async function moveIdeaAndLand(id: string, to: string | null): Promise<void> {
  const { sessionId } = await api.moveIdea(id, to);
  if (sessionId) navigate({ page: "terminal", sessionId });
}
