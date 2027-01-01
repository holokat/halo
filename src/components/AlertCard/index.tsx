/** Something to know before going on. It reads as a sentence, not a warning box. */
export default function AlertCard({ title, content }: { title: string; content: string }) {
  return (
    <div className="mt-6 border-l-2 border-[var(--pencil)] ps-4" role="note">
      <p className="font-medium">{title}</p>
      <p className="text-muted-foreground">{content}</p>
    </div>
  )
}
