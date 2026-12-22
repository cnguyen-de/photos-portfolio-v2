export function parseAdminEmails(value: string) {
  return value
    .split(',')
    .map((email) => email.trim().toLowerCase())
    .filter(Boolean)
}

export const isAdminEmail = (email: string, adminEmails: string) =>
  parseAdminEmails(adminEmails).includes(email.toLowerCase())
