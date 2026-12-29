
const joi = require('joi');

exports.announcementSchemaAdmin = joi.object({
    title: joi.string().max(100).required(),
    body: joi.string().max(500).required(),
    audience: joi.string().valid('all', 'teachers', 'students', 'staff', 'guardians').required()
});

exports.announcementSchemaTeacher = joi.object({
    title: joi.string().max(100).required(),
    body: joi.string().max(500).required(),
    audience: joi.string().valid('students', 'guardians').default('students') // of that particular class
});
