
const joi = require('joi');

exports.loginSchema = joi.object({
    user_id: joi.string().regex(/^(ADM|STF|STU|GUR)\d{6}$/).required(),
    // optional: when supplied, it must match the role stored for the account
    user_role: joi.string().valid('admin', 'teacher', 'student', 'principal', 'bursary', 'guardian'),
    user_password: joi.string().min(8).max(72).required()
});

exports.updateProfileSchema = joi.object({
    phone: joi.string().regex(/^\d{13}$/),
    email: joi.string().email({ tlds: { allow: false } }).max(50),
    currentPassword: joi.string().max(72),
    newPassword: joi.string().min(8).max(72)
}).with('newPassword', 'currentPassword').or('phone', 'email', 'newPassword');
