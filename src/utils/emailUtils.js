const { Resend } = require('resend');
const { emailService, emailFrom } = require('../config/constants');

let client = null;

// Never throws: a failed email must not undo an account that was already created
const sendEmail = async (email, body, subject = 'Login Data') => {

    if (!email) return;

    if (!emailService) {
        console.warn('EMAIL_SERVICE is not set, skipping email to', email);
        return;
    }

    try {
        client = client || new Resend(emailService);
        const { error } = await client.emails.send({ from: emailFrom, to: email, subject, html: body });
        if (error) console.error('Email failed:', error);
    } catch (error) {
        console.error('Email failed:', error.message);
    }
};

const buildCredentialsEmail = ({ intro, id, password, role, note }) => `
    <p>${intro}</p>
    <p>
        <strong>User ID:</strong> ${id}<br>
        <strong>Password:</strong> ${password}<br>
        <strong>User Role:</strong> ${role}
    </p>
    ${note ? `<p>${note}</p>` : ''}
`;

module.exports = { sendEmail, buildCredentialsEmail };
