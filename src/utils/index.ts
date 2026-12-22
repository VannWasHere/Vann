import { clsx, type ClassValue } from 'clsx'

export function cn(...inputs: ClassValue[]) {
    return clsx(inputs)
}

/** Fills the {placeholders} in a line of copy from content.json */
export function fill(text: string, values: Record<string, string | number>) {
    return text.replace(/\{(\w+)\}/g, (placeholder, key: string) => String(values[key] ?? placeholder))
}
