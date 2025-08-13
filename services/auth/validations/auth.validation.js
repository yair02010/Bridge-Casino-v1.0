    const Joi = require('joi')

    const strongPass = Joi.string()
    .min(8)
    .regex(/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[@$!%*?&])/)
    .message('Password must include lowercase, uppercase, number, and special character')
    .required()

    const registerSchema = Joi.object({
    fullName: Joi.string().min(3).required(),
    username: Joi.string().alphanum().min(3).required(),
    email: Joi.string().email().required(),
    password: strongPass,
    country: Joi.string().required(),
    avatar: Joi.string().uri().optional()
    })

    const loginSchema = Joi.object({
    email: Joi.string().email().required(),
    password: Joi.string().required()
    })

    const twoFASchema = Joi.object({
    email: Joi.string().email().required(),
    code: Joi.string().length(6).required()
    })

    const resendSchema = Joi.object({ email: Joi.string().email().required() })
    const forgotSchema = Joi.object({ email: Joi.string().email().required() })

    const resetSchema = Joi.object({
    token: Joi.string().required(),
    newPassword: strongPass
    })

    const changePasswordConfirmSchema = Joi.object({
    oldPassword: Joi.string().required(),
    newPassword: strongPass,
    code: Joi.string().length(6).required()
    })

    module.exports = {
    registerSchema,
    loginSchema,
    twoFASchema,
    resendSchema,
    forgotSchema,
    resetSchema,
    changePasswordConfirmSchema
    }
