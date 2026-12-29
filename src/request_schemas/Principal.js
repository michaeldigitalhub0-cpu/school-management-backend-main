const joi = require('joi');

exports.principalUpdateSchema = joi.object({
    class_domain: joi.string().regex(/^(CLD)\d{6}$/).required()
});

exports.principalSchema = joi.object({
    staff_id: joi.string().regex(/^(STF)\d{6}$/).required(),
    email: joi.string().email({ tlds: { allow: false } }).max(50).required(),
    class_domain: joi.string().regex(/^(CLD)\d{6}$/).required()
});
