import type { EntryCategory } from "@/lib/types"
import { BagIcon, CarIcon, ClockIcon, EarnedIcon, FoodIcon, OtherIcon, TicketIcon } from "./icons"

export { ClockIcon as ExpectedIcon }

export const categoryIcons: Record<EntryCategory, (p: { className?: string }) => React.ReactNode> = {
  food: FoodIcon,
  transport: CarIcon,
  entertainment: TicketIcon,
  shopping: BagIcon,
  other: OtherIcon,
  earned: EarnedIcon,
}
