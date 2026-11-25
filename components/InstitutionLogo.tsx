import { monogram, type Institution } from "@/lib/institutions"

type Props = {
  institution?: Institution
  /** Display name, for the monogram when there's no logo (e.g. "Other"). */
  name: string
  size?: "sm" | "md" | "lg"
}

const box = { sm: "h-8 w-8 rounded-md", md: "h-14 w-14 rounded-lg", lg: "h-24 w-24 rounded-xl" }
const img = { sm: "h-4 w-4", md: "h-7 w-7", lg: "h-12 w-12" }
const text = { sm: "text-[9px]", md: "text-xs", lg: "text-base" }

// Always a white tile, even in dark mode, so brand colours read correctly.
export function InstitutionLogo({ institution, name, size = "md" }: Props) {
  return (
    <span className={`flex shrink-0 items-center justify-center border border-black/10 bg-white text-black dark:border-white/10 ${box[size]}`}>
      {institution?.logo ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={institution.logo} alt={`${name} logo`} className={`${img[size]} object-contain`} />
      ) : (
        <span className={`font-medium tracking-widest ${text[size]}`}>{monogram(name)}</span>
      )}
    </span>
  )
}
