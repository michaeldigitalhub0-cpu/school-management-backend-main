
const joi = require('joi');

exports.classSchema = joi.object({
    domain_name: joi.string().regex(/^(junior|senior science|senior art)$/).required(),
    group_name: joi.string().regex(/^(JSS|SSS)\d{1}$/).required(),
    arm_name: joi.string().regex(/^[A-G]{1}$/).required(),
    // optional on create; on update, leaving it out removes the current form teacher
    form_teacher: joi.string().regex(/^(STF)\d{6}$/)
});
