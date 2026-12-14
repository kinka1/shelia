import { clsx, type ClassValue } from 'clsx'
import { extendTailwindMerge } from 'tailwind-merge'

// text-label is a font size (tailwind.config fontSize.label); without this, tailwind-merge reads it
// as a text colour and drops text-primary-foreground from small buttons.
const twMerge = extendTailwindMerge({ extend: { classGroups: { 'font-size': [{ text: ['label'] }] } } })

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}
