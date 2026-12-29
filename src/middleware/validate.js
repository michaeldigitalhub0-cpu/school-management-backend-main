const { ValidationErrorHandler } = require('./errorHandler');

const validateSchema = (schema) => async (req, res, next) => {
    try {
        await schema.validateAsync(req.body || {});
    } catch (error) {
        const message = error.details ? error.details[0].message : 'Invalid request';
        return next(new ValidationErrorHandler(message, 400));
    }
    next();
};

const validateRole = (...validRoles) => {
    return (req, res, next) => {
        if (!validRoles.includes(req.user.user_role)) {
            next(new ValidationErrorHandler('forbidden', 403));
            return;
        }
        next();
    };
}
module.exports = { validateSchema, validateRole };
