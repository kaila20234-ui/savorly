import nodemailer from 'nodemailer'
import { config } from '../config.js'

const transporter = config.supportEmailEnabled ? nodemailer.createTransport(config.smtpUrl) : null

export async function sendSupportReply(ticket) {
  if (!transporter) return false
  await transporter.sendMail({
    from: config.supportFromEmail,
    to: ticket.email,
    subject: `Savorly support update ${ticket.id.slice(-6).toUpperCase()}`,
    text: [
      `Hello ${ticket.name},`,
      '',
      'There is an update to your Savorly support request:',
      '',
      ticket.adminReply,
      '',
      `Request reference: ${ticket.id}`,
      'If you need more help, reply to the marketplace support team.',
    ].join('\n'),
  })
  return true
}
