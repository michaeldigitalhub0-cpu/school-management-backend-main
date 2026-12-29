const joi = require('joi');

// Fields shared by every kind of staff (teacher, principal, bursary)
exports.staffFields = {
    fName: joi.string().max(15).required(),
    lName: joi.string().max(15).required(),
    mName: joi.string().max(15),
    dob: joi.string().regex(/^\d{4}-\d{2}-\d{2}$/).required(),
    gender: joi.string().regex(/^M$|^F$/).required(),
    email: joi.string().email({ tlds: { allow: false } }).max(50),
    phone: joi.string().regex(/^\d{13}$/).required(),
    address: joi.string().required(),
    salary: joi.number().min(0).max(99999999.99)
};

exports.salarySchema = joi.object({
    salary: joi.number().min(0).max(99999999.99).required()
});
