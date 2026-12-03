export type AdminState = { ok: boolean; message: string } | null;

export function FormStatus({ state }: { state: AdminState }) {
  if (!state) return null;
  return (
    <p role="status" className={`text-sm ${state.ok ? "text-green-700" : "text-red-700"}`}>
      {state.message}
    </p>
  );
}
