"use client"

import * as React from "react"
import { DownloadIcon, UploadIcon } from "lucide-react"

import { Button } from "@/components/ui/button"
import { isoDay, type Track } from "@/lib/track"
import { mergeTrack, readTrackFile, trackToFile } from "@/lib/track-file"

const companies = (n: number) => `${n} ${n === 1 ? "company" : "companies"}`

/** Save the tracking to a file, or bring it in from one. The file never leaves the browser. */
export function TrackFileActions({ track, onReplace }: { track: Track; onReplace: (next: Track) => void }) {
  const input = React.useRef<HTMLInputElement>(null)
  const [message, setMessage] = React.useState("")
  const [undo, setUndo] = React.useState<{ before: Track; after: Track } | null>(null)
  const count = Object.keys(track).length

  function save() {
    const url = URL.createObjectURL(new Blob([trackToFile(track)], { type: "application/json" }))
    const link = document.createElement("a")
    link.href = url
    link.download = `funding-radar-tracking-${isoDay(new Date())}.json`
    link.click()
    URL.revokeObjectURL(url)
    setUndo(null)
    setMessage(`Exported ${companies(count)}.`)
  }

  async function load(file: File) {
    const read = readTrackFile(await file.text().catch(() => ""))
    if (!read) {
      setUndo(null)
      setMessage("This is not a tracking file from Funding Radar. Nothing changed.")
      return
    }
    const { next, added, replaced } = mergeTrack(track, read.track)
    const changed = added + replaced > 0
    if (changed) onReplace(next)
    setUndo(changed ? { before: track, after: next } : null)
    setMessage(
      [
        changed ? `Imported: ${added} added, ${replaced} replaced.` : "Nothing new in this file.",
        read.skipped ? `${companies(read.skipped)} could not be read.` : "",
      ]
        .filter(Boolean)
        .join(" "),
    )
  }

  return (
    <div className="flex flex-wrap items-center gap-2">
      <Button variant="outline" size="sm" onClick={save} disabled={count === 0}>
        <DownloadIcon />
        Export tracking
      </Button>
      <Button variant="outline" size="sm" onClick={() => input.current?.click()}>
        <UploadIcon />
        Import tracking
      </Button>
      <input
        ref={input}
        type="file"
        accept="application/json,.json"
        className="hidden"
        aria-label="Tracking file"
        onChange={(e) => {
          const file = e.target.files?.[0]
          // Cleared so the same file can be picked again.
          e.target.value = ""
          if (file) void load(file)
        }}
      />
      <p role="status" className="text-sm text-muted-foreground">
        {message}
      </p>
      {/* Gone after the next edit, so undoing an import never drops that edit. */}
      {undo && undo.after === track && (
        <Button
          variant="ghost"
          size="sm"
          onClick={() => {
            onReplace(undo.before)
            setUndo(null)
            setMessage("Import undone.")
          }}
        >
          Undo import
        </Button>
      )}
    </div>
  )
}
