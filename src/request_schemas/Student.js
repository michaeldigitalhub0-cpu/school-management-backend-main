
const joi = require('joi');

exports.studentSchema = joi.object({
    student_data: joi.object({
        fName: joi.string().max(15).required(),
        lName: joi.string().max(15).required(),
        mName: joi.string().max(15),
        dob: joi.string().regex(/^\d{4}-\d{2}-\d{2}$/).required(),
        gender: joi.string().regex(/^M$|^F$/).required(),
        email: joi.string().email({ tlds: { allow: false } }).max(50),
        phone: joi.string().regex(/^\d{13}$/).required(),
        address: joi.string().required(),
        class_domain: joi.string().regex(/^(CLD)\d{6}$/).required(),
        class_group: joi.string().regex(/^(CLG)\d{6}$/).required(),
        class_arm: joi.string().regex(/^(CLA)\d{6}$/).required()
    }).required(),
    guardian_data: joi.object({
        fName: joi.string().max(15).required(),
        lName: joi.string().max(15).required(),
        mName: joi.string().max(15),
        dob: joi.string().regex(/^\d{4}-\d{2}-\d{2}$/).required(),
        gender: joi.string().regex(/^M$|^F$/).required(),
        relationship: joi.string().valid('father', 'mother', 'uncle', 'aunt', 'sibling', 'grandparent', 'other').required(),
        email: joi.string().email({ tlds: { allow: false } }).max(50),
        phone: joi.string().regex(/^\d{13}$/).required(),
        alt_contact: joi.string().regex(/^\d{13}$/),
        address: joi.string().required(),
    }).required()
});
