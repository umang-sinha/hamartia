export function InlineError({ message }: { message: string | null }) {
  return message ? (
    <p role="alert" className="rounded-lg bg-[#fa412d]/15 px-3 py-2 text-sm text-[#ff9d92]">
      {message}
    </p>
  ) : null
}
