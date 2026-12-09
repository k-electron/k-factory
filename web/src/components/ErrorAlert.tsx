import { Alert, AlertDescription } from "@/components/ui/alert";

/** Why the last action failed, in the server's words, or nothing. */
export function ErrorAlert({ error }: { error: string | undefined }) {
  if (!error) return null;
  return (
    <Alert variant="destructive">
      <AlertDescription>{error}</AlertDescription>
    </Alert>
  );
}
