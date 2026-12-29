
const joi = require('joi');

const record = joi.object({
    student_id: joi.string().regex(/^(STU)\d{6}$/).required(),
    status: joi.string().valid('present', 'absent').required()
});

// form_teacher is still accepted for older clients, but the logged in teacher is what counts
exports.attendanceSchema = joi.object({
    form_teacher: joi.string().regex(/^(STF)\d{6}$/),
    class_domain: joi.string().regex(/^(CLD)\d{6}$/).required(),
    class_group: joi.string().regex(/^(CLG)\d{6}$/).required(),
    class_arm: joi.string().regex(/^(CLA)\d{6}$/).required(),
    attendance_record: joi.array().items(record).min(1).required()
});

exports.attendanceUpdateSchema = joi.object({
    form_teacher: joi.string().regex(/^(STF)\d{6}$/),
    attendance_record: joi.array().items(record).min(1).required()
});
