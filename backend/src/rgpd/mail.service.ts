import { Injectable, Logger } from '@nestjs/common';
import * as nodemailer from 'nodemailer';

@Injectable()
export class MailService {
	private readonly logger = new Logger(MailService.name);
	private readonly transporter: nodemailer.Transporter;

	constructor() {
		this.transporter = nodemailer.createTransport({
			host: process.env.SMTP_HOST || 'mailpit',
			port: Number(process.env.SMTP_PORT) || 1025,
			secure: false,
			...(process.env.SMTP_USER && process.env.SMTP_PASS
				? {
						auth: {
							user: process.env.SMTP_USER,
							pass: process.env.SMTP_PASS,
						},
					}
				: {}),
		});
	}

	async sendGdprConfirmation(
		toEmail: string,
		username: string,
		operation: 'EXPORT' | 'DELETE',
	): Promise<void> {
		const isExport = operation === 'EXPORT';
		const subject = isExport
			? 'TasteSync — Confirmation of Personal Data Export (GDPR)'
			: 'TasteSync — Confirmation of Account & Data Deletion (GDPR)';

		const text = isExport
			? `Hello ${username},\n\nWe confirm that your personal data export (GDPR Art. 15 & 20) was generated and downloaded on ${new Date().toISOString()}.\n\nIf you did not request this action, please secure your account immediately.\n\n— TasteSync Privacy Team`
			: `Hello ${username},\n\nWe confirm that your TasteSync account and all associated personal data have been permanently deleted on ${new Date().toISOString()} in compliance with GDPR Art. 17.\n\n— TasteSync Privacy Team`;

		try {
			await this.transporter.sendMail({
				from: process.env.SMTP_FROM || '"TasteSync Privacy" <privacy@tastesync.local>',
				to: toEmail,
				subject,
				text,
			});
			this.logger.log(`GDPR ${operation} confirmation email sent to ${toEmail}`);
		} catch (error) {
			this.logger.warn(
				`Could not deliver GDPR ${operation} confirmation email to ${toEmail}: ${
					error instanceof Error ? error.message : String(error)
				}`,
			);
		}
	}
}
