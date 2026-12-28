// Stand-in for lib/emails/send: records emails instead of sending them
export const sentEmails: { to: string; subject: string; html: string }[] = []

export async function sendEmail(message: { to: string; subject: string; html: string }): Promise<void> {
  sentEmails.push(message)
}
