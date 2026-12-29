
const joi = require('joi');

const studentFeeSchema = joi.object({
    group_id: joi.string().regex(/^(CLG)\d{6}$/).required(),
    term: joi.string().valid('first', 'second', 'third').required(),
    fee_name: joi.string().max(30).required(),
    amount: joi.number().positive().max(99999999.99).required()
});

const voidSchema = joi.object({
    payment_id: joi.number().integer().required(),
    reason: joi.string().max(255).required()
});

const studentFeePaymentSchema = joi.object({
    student_id: joi.string().regex(/^(STU)\d{6}$/).required(),
    fee_id: joi.number().integer().required(),
    amount_paid: joi.number().positive().max(99999999.99).required(),
    payment_date: joi.date().required(),
    method: joi.string().valid('cash', 'transfer', 'online').required(),
    reference: joi.string().max(50)
});

// net_payment is worked out as basic_salary - tax + bonus when it is left out
const staffPayroleSchema = joi.object({
    payment_date: joi.date().required(),
    payment_period: joi.string().max(20).required(),
    staff_id: joi.string().regex(/^STF\d{6}$/).required(),
    basic_salary: joi.number().min(0).required(),
    tax: joi.number().min(0).required(),
    bonus: joi.number().min(0).required(),
    net_payment: joi.number().min(0)
});

const expenditureSchema = joi.object({
    category: joi.string().max(20).required(),
    vendor: joi.string().max(50).required(),
    amount: joi.number().positive().max(99999999.99).required(),
    date_incurred: joi.date().required()
});

const budgetSchema = joi.object({
    category: joi.string().max(20).required(),
    term: joi.string().valid('first', 'second', 'third').required(),
    planned_amount: joi.number().min(0).max(99999999.99).required(),
    actual_amount: joi.number().min(0).max(99999999.99).default(0),
    description: joi.string().required()
});

module.exports = { expenditureSchema, budgetSchema, studentFeeSchema, studentFeePaymentSchema, voidSchema, staffPayroleSchema };
