const joi = require('joi');
const { staffFields } = require('./Staff');

exports.teacherSchema = joi.object({
    ...staffFields,
    class_domain: joi.string().regex(/^(CLD)\d{6}$/).required(),
    class_group: joi.string().regex(/^(CLG)\d{6}$/).required(),
    class_arm: joi.string().regex(/^(CLA)\d{6}$/).required(),
    subject_id: joi.string().regex(/^(SUB)\d{6}$/).required()
});
