/**
 * Utility functions for generating user initials consistently across the app
 */

/**
 * Generates initials from a full name
 * @param name - The full name (e.g., "John Doe", "Jane Smith")
 * @param fallback - Fallback initials if name is empty (default: "U" for User)
 * @returns First letter of first name + first letter of last name (e.g., "JD", "JS")
 */
export function getInitials(name: string | undefined | null, fallback: string = 'U'): string {
  if (!name || typeof name !== 'string') {
    return fallback;
  }

  const parts = name
    .trim()
    .split(/\s+/)
    .filter(Boolean);

  if (parts.length === 0) {
    return fallback;
  }

  const first = parts[0]?.[0] ?? '';
  const last = parts.length > 1 ? parts[parts.length - 1]?.[0] ?? '' : '';
  
  const initials = (first + last).toUpperCase();
  return initials || fallback;
}

/**
 * Generates initials with a specific maximum length
 * @param name - The full name
 * @param maxLength - Maximum number of characters (default: 2)
 * @param fallback - Fallback initials if name is empty
 * @returns Initials truncated to maxLength
 */
export function getInitialsWithMaxLength(
  name: string | undefined | null, 
  maxLength: number = 2, 
  fallback: string = 'U'
): string {
  const initials = getInitials(name, fallback);
  return initials.slice(0, maxLength);
}

/**
 * Generates initials for display in avatars with consistent styling
 * @param name - The full name
 * @param fallback - Fallback initials if name is empty
 * @returns Formatted initials for avatar display
 */
export function getAvatarInitials(name: string | undefined | null, fallback: string = 'U'): string {
  return getInitials(name, fallback);
}
