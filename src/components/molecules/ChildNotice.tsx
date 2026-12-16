type ChildNoticeProps = { text: string }

/** A single large sentence in a card, for the child screen's states without a trip. */
export function ChildNotice({ text }: ChildNoticeProps) {
  return (
    <div className="rounded-2xl bg-card p-4">
      <p className="text-xl font-semibold">{text}</p>
    </div>
  )
}
