
const joi = require('joi');

exports.gradeSchema = joi.object({
    student_id: joi.string().regex(/^(STU)\d{6}$/).required(),
    subject_id: joi.string().regex(/^(SUB)\d{6}$/).required(),
    term: joi.string().valid('first', 'second', 'third').required(),
    firstCA: joi.number().min(0).max(20.0),
    secondCA: joi.number().min(0).max(20.0),
    exam: joi.number().min(0).max(60.0),
});

// term, student and subject cannot change once a record exists
exports.gradeUpdateSchema = joi.object({
    student_id: joi.string().regex(/^(STU)\d{6}$/),
    subject_id: joi.string().regex(/^(SUB)\d{6}$/),
    term: joi.string().valid('first', 'second', 'third'),
    firstCA: joi.number().min(0).max(20.0),
    secondCA: joi.number().min(0).max(20.0),
    exam: joi.number().min(0).max(60.0),
});
