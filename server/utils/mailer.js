const nodemailer = require('nodemailer');
require('dotenv').config();

const transporter = nodemailer.createTransport({
  host: process.env.EMAIL_HOST || 'smtp.gmail.com',
  port: process.env.EMAIL_PORT || 587,
  secure: false, // true for 465, false for other ports
  auth: {
    user: process.env.EMAIL_USER,
    pass: process.env.EMAIL_PASS,
  },
});

/**
 * Send an email
 * @param {string} to - Recipient email
 * @param {string} subject - Email subject
 * @param {string} htmlBody - Email body in HTML format
 */
const sendMail = async (to, subject, htmlBody) => {
  try {
    // If credentials aren't provided, just log to console and return (useful for dev)
    if (!process.env.EMAIL_USER || process.env.EMAIL_USER === 'your_email@gmail.com' || process.env.EMAIL_USER === 'your_gmail@gmail.com') {
      console.log('----------------------------------------------------');
      console.log(`[Mock Email] To: ${to}`);
      console.log(`[Mock Email] Subject: ${subject}`);
      console.log(`[Mock Email] Body: HTML Content Provided`);
      console.log('----------------------------------------------------');
      return true;
    }

    const info = await transporter.sendMail({
      from: `"HRMS Notifications" <${process.env.EMAIL_USER}>`,
      to,
      subject,
      html: htmlBody,
    });

    console.log(`Email sent: ${info.messageId}`);
    return true;
  } catch (error) {
    console.error('Error sending email:', error);
    // Don't throw the error to prevent blocking the main response
    return false;
  }
};

module.exports = { sendMail };
