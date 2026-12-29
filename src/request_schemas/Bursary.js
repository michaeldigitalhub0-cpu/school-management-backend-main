const joi = require('joi');
const { staffFields } = require('./Staff');

exports.bursarySchema = joi.object({
    ...staffFields
});
